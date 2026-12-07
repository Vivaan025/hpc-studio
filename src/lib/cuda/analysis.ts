import type { RunResult, Tick } from "./interpreter";

/*
  Trace analyzers. Each one looks at the full run and produces a short,
  specific finding the learner can act on, pointing at threads and cells.
*/

export interface Finding {
  kind: "coalescing" | "bank" | "hazard" | "divergence" | "oob" | "info";
  severity: "error" | "warn" | "info";
  message: string;
  line?: number | null;
  tick?: number;
}

export interface Metrics {
  ticks: number;
  globalReads: number;
  globalWrites: number;
  sharedReads: number;
  sharedWrites: number;
  uncoalescedWarpAccesses: number;
  totalWarpGlobalAccesses: number;
  bankConflictWarpAccesses: number;
  divergentTicks: number;
  hazards: number;
  barriers: number;
}

function warpOf(lane: number, warpSize: number) { return Math.floor(lane / warpSize); }

export function analyze(run: RunResult, warpSize: number): { findings: Finding[]; metrics: Metrics } {
  const findings: Finding[] = [];
  const m: Metrics = {
    ticks: run.ticks.length, globalReads: 0, globalWrites: 0, sharedReads: 0, sharedWrites: 0,
    uncoalescedWarpAccesses: 0, totalWarpGlobalAccesses: 0, bankConflictWarpAccesses: 0, divergentTicks: 0, hazards: 0, barriers: 0,
  };
  if (run.error) findings.push({ kind: "oob", severity: "error", message: run.error.message, line: run.error.line });

  let firstUncoalesced: { tick: Tick; name: string; idxs: number[]; line: number | null } | null = null;
  let firstBank: { tick: Tick; name: string; bank: number; idxs: number[]; line: number | null } | null = null;
  let firstHazard: { msg: string; line: number | null; tick: number } | null = null;
  let firstDivergence: { tick: number; lines: number[] } | null = null;

  for (const t of run.ticks) {
    if (t.barrier) m.barriers++;
    // group events by (block, warp)
    const groups = new Map<string, typeof t.events>();
    for (const e of t.events) {
      for (const r of e.reads) { if (r.space === "global") m.globalReads++; else m.sharedReads++; }
      for (const w of e.writes) { if (w.space === "global") m.globalWrites++; else m.sharedWrites++; }
      if (e.hazard) { m.hazards++; if (!firstHazard) firstHazard = { msg: e.hazard, line: e.line, tick: t.i }; }
      const key = `${e.block}:${warpOf(e.lane, warpSize)}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(e);
    }
    for (const evs of groups.values()) {
      // divergence: running lanes on different lines
      const lines = new Set(evs.filter((e) => e.status === "run" && e.line != null).map((e) => e.line as number));
      if (lines.size > 1) { m.divergentTicks++; if (!firstDivergence) firstDivergence = { tick: t.i, lines: [...lines] }; }

      // coalescing: per array and per thread row (same threadIdx.y), the global
      // indices touched this tick. Grouping by row keeps the 1D case exact and
      // makes the 2D lesson about "consecutive threadIdx.x -> consecutive
      // addresses", which is the rule learners need; a 2D warp legitimately
      // spans a few rows.
      const byArr = new Map<string, { idxs: number[]; line: number | null }>();
      for (const e of evs) for (const a of [...e.reads, ...e.writes]) {
        if (a.space !== "global") continue;
        const key = `${a.name}#${Math.floor(e.lane / run.blockDimX)}`;
        if (!byArr.has(key)) byArr.set(key, { idxs: [], line: e.line });
        byArr.get(key)!.idxs.push(a.idx);
      }
      for (const [key, { idxs, line }] of byArr) {
        const name = key.split("#")[0];
        if (idxs.length < 2) continue;
        m.totalWarpGlobalAccesses++;
        const sorted = [...new Set(idxs)].sort((a, b) => a - b);
        const span = sorted[sorted.length - 1] - sorted[0] + 1;
        // contiguous (or broadcast of one address) counts as coalesced
        const coalesced = span <= idxs.length || sorted.length === 1;
        if (!coalesced) { m.uncoalescedWarpAccesses++; if (!firstUncoalesced) firstUncoalesced = { tick: t, name, idxs: sorted, line }; }
      }

      // bank conflicts: shared accesses in one tick mapping to the same bank with different addresses
      const byShared = new Map<string, { idxs: number[]; line: number | null }>();
      for (const e of evs) for (const a of [...e.reads, ...e.writes]) {
        if (a.space !== "shared") continue;
        if (!byShared.has(a.name)) byShared.set(a.name, { idxs: [], line: e.line });
        byShared.get(a.name)!.idxs.push(a.idx);
      }
      for (const [name, { idxs, line }] of byShared) {
        const banks = new Map<number, Set<number>>();
        for (const i of idxs) { const b = i % 32; if (!banks.has(b)) banks.set(b, new Set()); banks.get(b)!.add(i); }
        for (const [bank, addrs] of banks) {
          if (addrs.size > 1) { m.bankConflictWarpAccesses++; if (!firstBank) firstBank = { tick: t, name, bank, idxs: [...addrs], line }; break; }
        }
      }
    }
  }

  if (firstHazard) {
    const h = firstHazard as { msg: string; line: number | null; tick: number };
    findings.push({ kind: "hazard", severity: "error", message: `Race on shared memory: ${h.msg}.`, line: h.line, tick: h.tick });
  }
  if (firstUncoalesced) {
    const u = firstUncoalesced as { tick: Tick; name: string; idxs: number[]; line: number | null };
    const shown = u.idxs.slice(0, 6).join(", ") + (u.idxs.length > 6 ? ", …" : "");
    findings.push({
      kind: "coalescing", severity: "warn",
      message: `Uncoalesced access to ${u.name}: in one step a warp touched indices ${shown}. Neighbouring threads should touch neighbouring addresses.`,
      line: u.line, tick: u.tick.i,
    });
  }
  if (firstBank) {
    const b = firstBank as { tick: Tick; name: string; bank: number; idxs: number[]; line: number | null };
    findings.push({
      kind: "bank", severity: "warn",
      message: `Shared memory bank conflict on ${b.name}: indices ${b.idxs.join(", ")} all map to bank ${b.bank} in the same step, so they are served one after another.`,
      line: b.line, tick: b.tick.i,
    });
  }
  if (firstDivergence && m.divergentTicks > 0) {
    const d = firstDivergence as { tick: number; lines: number[] };
    findings.push({
      kind: "divergence", severity: "info",
      message: `Warp divergence in ${m.divergentTicks} of ${m.ticks} steps: lanes of the same warp were on lines ${d.lines.join(" and ")} at once, so they execute one path at a time.`,
      tick: d.tick,
    });
  }
  return { findings, metrics: m };
}

/** Compare an output array against an expected one with a tolerance. */
export function compareArrays(actual: number[] | undefined, expected: number[], tol = 1e-4): { ok: boolean; firstBad?: { idx: number; got: number; want: number }; bad: number } {
  if (!actual) return { ok: false, bad: expected.length };
  let bad = 0; let firstBad: { idx: number; got: number; want: number } | undefined;
  for (let i = 0; i < expected.length; i++) {
    const g = actual[i] ?? NaN;
    if (!(Math.abs(g - expected[i]) <= tol * Math.max(1, Math.abs(expected[i])))) { bad++; if (!firstBad) firstBad = { idx: i, got: g, want: expected[i] }; }
  }
  return { ok: bad === 0, firstBad, bad };
}
