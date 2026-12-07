import { runKernel, type RunResult } from "./interpreter";
import { analyze, compareArrays, type Finding, type Metrics } from "./analysis";
import type { Step } from "@/data/learn";

export interface CheckItem { label: string; ok: boolean; detail?: string }
export interface StepResult {
  run: RunResult;
  findings: Finding[];
  metrics: Metrics;
  checks: CheckItem[];
  passed: boolean;
}

/** Run a learner's kernel body for a step and grade it. Pure, synchronous, no React. */
export function runStep(step: Step, code: string): StepResult {
  const warp = step.warpSize ?? 32;
  const run = runKernel(code, { gridDim: step.gridDim, blockDim: step.blockDim, params: step.params, warpSize: warp, maxTicks: 800 });
  const { findings, metrics } = analyze(run, warp);
  const checks: CheckItem[] = [];

  if (!run.ok) {
    checks.push({ label: "Kernel runs without errors", ok: false, detail: run.error?.message });
  } else {
    checks.push({ label: "Kernel runs without errors", ok: true });
    const expected = step.expected(step.params);
    for (const [name, want] of Object.entries(expected)) {
      const cmp = compareArrays(run.global[name], want);
      checks.push({
        label: `${name} matches the reference`,
        ok: cmp.ok,
        detail: cmp.ok ? undefined : cmp.firstBad ? `${name}[${cmp.firstBad.idx}] = ${fmt(cmp.firstBad.got)}, expected ${fmt(cmp.firstBad.want)}${cmp.bad > 1 ? ` (${cmp.bad} cells wrong)` : ""}` : "no output",
      });
    }
    // shared-memory staging step: compare each block's shared array to its slice of the input
    if (step.id === "load") {
      const x = step.params.x as number[];
      const ok = run.shared.length > 0 && run.shared.every((sm) => { const s = sm["s"]; return s && s.length === x.length && s.every((v, i) => v === x[i]); });
      checks.push({ label: "s[] equals x after the run", ok, detail: ok ? undefined : "shared array s is missing, the wrong size, or holds the wrong values" });
    }
    const r = step.require ?? {};
    if (r.usesShared) checks.push({ label: "Uses __shared__ memory", ok: run.usedShared });
    if (r.usesSync) checks.push({ label: "Uses __syncthreads()", ok: run.usedSync });
    if (r.usesShuffle) checks.push({ label: "Uses a warp shuffle", ok: run.usedShuffle });
    if (r.noHazard) checks.push({ label: "No race on shared memory", ok: metrics.hazards === 0, detail: findings.find((f) => f.kind === "hazard")?.message });
    if (r.coalesced) checks.push({ label: "All global accesses coalesced", ok: metrics.uncoalescedWarpAccesses === 0, detail: findings.find((f) => f.kind === "coalescing")?.message });
    if (r.noBankConflict) checks.push({ label: "No shared-memory bank conflicts", ok: metrics.bankConflictWarpAccesses === 0, detail: findings.find((f) => f.kind === "bank")?.message });
    if (r.maxDivergentTicks != null) checks.push({ label: `Divergent steps ≤ ${r.maxDivergentTicks}`, ok: metrics.divergentTicks <= r.maxDivergentTicks, detail: `${metrics.divergentTicks} divergent steps` });
    if (r.minWritesPerThread != null) {
      const per = new Map<number, number>();
      for (const t of run.ticks) for (const e of t.events) for (const w of e.writes) if (w.space === "global") per.set(e.tid, (per.get(e.tid) ?? 0) + 1);
      const ok = per.size === run.totalThreads && [...per.values()].every((n) => n >= r.minWritesPerThread!);
      checks.push({ label: `Every thread writes ≥ ${r.minWritesPerThread} elements`, ok, detail: ok ? undefined : `${per.size}/${run.totalThreads} threads wrote; min ${Math.min(0, ...per.values())}` });
    }
  }
  return { run, findings, metrics, checks, passed: checks.every((c) => c.ok) };
}

function fmt(n: number) { return Number.isInteger(n) ? String(n) : n.toFixed(3); }
