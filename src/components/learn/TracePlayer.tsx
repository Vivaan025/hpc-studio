"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import SimulationControls from "@/components/simulations/SimulationControls";
import type { Step } from "@/data/learn";
import type { StepResult } from "@/lib/cuda/check";
import type { ThreadEvent } from "@/lib/cuda/interpreter";

/*
  Plays a trace: thread strip, memory arrays, shared arrays, registers of the
  selected thread, and a scrubber. Reports the active lines for the editor.
*/

interface Props {
  step: Step;
  result: StepResult | null;
  tick: number;
  onTick: (t: number) => void;
  autoplayKey?: number;        // bump to restart playback from 0
}

const EMPTY: ThreadEvent[] = [];
const fmt = (n: number | undefined) => n === undefined || Number.isNaN(n) ? "·" : Number.isInteger(n) ? String(n) : n.toFixed(2);

export function activeLinesAt(result: StepResult | null, tick: number): Set<number> {
  const s = new Set<number>();
  const t = result?.run.ticks[tick];
  if (!t) return s;
  for (const e of t.events) if (e.line != null && e.status !== "done") s.add(e.line);
  return s;
}

export default function TracePlayer({ step, result, tick, onTick, autoplayKey = 0 }: Props) {
  const ticks = result?.run.ticks ?? [];
  const total = ticks.length;
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(6);
  const [selected, setSelected] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  // restart playback whenever the code produced a new trace
  const lastKey = useRef(-1);
  useEffect(() => {
    if (autoplayKey !== lastKey.current) {
      lastKey.current = autoplayKey;
      const id = window.setTimeout(() => { onTick(0); setPlaying(total > 1); }, 0);
      return () => window.clearTimeout(id);
    }
  }, [autoplayKey, total, onTick]);

  useEffect(() => {
    if (!playing) { if (timer.current) clearInterval(timer.current); return; }
    timer.current = setInterval(() => {
      onTick(Math.min(total - 1, tick + 1));
      if (tick + 1 >= total - 1) setPlaying(false);
    }, 1500 - speed * 130);
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [playing, speed, tick, total, onTick]);

  const cur = ticks[tick];
  const events = useMemo(() => cur?.events ?? EMPTY, [cur]);
  const bdx = step.blockDim.x, bdy = step.blockDim.y, tpb = bdx * bdy;
  const nb = step.gridDim.x * step.gridDim.y;
  const warp = step.warpSize ?? 32;

  // per-cell access sets at this tick
  const { reads, writes, touchedBy } = useMemo(() => {
    const reads = new Set<string>(), writes = new Set<string>(); const touchedBy = new Map<string, number[]>();
    for (const e of events) {
      for (const r of e.reads) { const k = `${r.space}:${r.block}:${r.name}:${r.idx}`; reads.add(k); (touchedBy.get(k) ?? touchedBy.set(k, []).get(k)!).push(e.tid); }
      for (const w of e.writes) { const k = `${w.space}:${w.block}:${w.name}:${w.idx}`; writes.add(k); (touchedBy.get(k) ?? touchedBy.set(k, []).get(k)!).push(e.tid); }
    }
    return { reads, writes, touchedBy };
  }, [events]);

  const selEvent: ThreadEvent | undefined = events[selected];
  const status = !result ? "Type some code to run it" : !result.run.ok && total === 0 ? "Fix the error to see a trace" : cur ? describeTick(cur.events, cur.barrier, tick, total) : "Press RUN";

  const cell = (key: string, v: number | undefined, extra = "") => {
    const w = writes.has(key), r = reads.has(key);
    const who = touchedBy.get(key);
    return (
      <div
        key={key}
        title={who ? `thread${who.length > 1 ? "s" : ""} ${who.join(", ")}` : undefined}
        className={`h-8 min-w-[2.25rem] px-1 flex items-center justify-center text-[11px] font-mono border transition-colors duration-150 ${extra} ${
          w ? "bg-[#2a1c0d] text-[#f7f0e1] border-[#2a1c0d] font-semibold" : r ? "bg-[#cbbb98] text-[#2a1c0d] border-[#b3a07a]" : "bg-[#f7f0e1] text-[#5e4a30] border-[#dccfb2]"
        }`}
      >
        {fmt(v)}
      </div>
    );
  };

  const renderArray = (name: string, values: number[] | undefined, cols: number | undefined, space: "global" | "shared", block: number, label: string) => {
    const n = values?.length ?? 0;
    const c = cols ?? n;
    return (
      <div key={`${space}:${block}:${name}`}>
        <div className="flex items-baseline gap-2 mb-1">
          <span className="text-[10px] font-mono font-semibold text-[#5e4a30]">{label}</span>
          {cols && <span className="text-[10px] font-mono text-[#bfad88]">{n / cols}×{cols}</span>}
        </div>
        {n === 0 ? (
          <div className="text-[10px] font-mono text-[#bfad88] border border-dashed border-[#dccfb2] px-2 py-1 inline-block">not declared yet</div>
        ) : (
          <div className="grid gap-[2px]" style={{ gridTemplateColumns: `repeat(${Math.min(c, 16)}, minmax(2.25rem, max-content))` }}>
            {values!.map((v, i) => cell(`${space}:${block}:${name}:${i}`, v))}
          </div>
        )}
      </div>
    );
  };

  const statusCls = (e: ThreadEvent, isSel: boolean) => {
    const base = "h-7 min-w-[1.75rem] px-1 flex items-center justify-center text-[10px] font-mono border cursor-pointer transition-colors";
    const ring = isSel ? " outline outline-2 outline-[#2a1c0d] outline-offset-1" : "";
    if (e.status === "done") return `${base}${ring} bg-[#f1e7d5] text-[#bfad88] border-[#dccfb2]`;
    if (e.status === "sync") return `${base}${ring} bg-[repeating-linear-gradient(45deg,#e5d9c0_0,#e5d9c0_3px,#f3eadb_3px,#f3eadb_6px)] text-[#5e4a30] border-[#cbbb98]`;
    if (e.status === "shfl") return `${base}${ring} bg-[#cbbb98] text-[#2a1c0d] border-[#b3a07a]`;
    return `${base}${ring} bg-[#2a1c0d] text-[#f7f0e1] border-[#2a1c0d]`;
  };

  return (
    <div className="space-y-4">
      {/* Thread strip */}
      <div className="border border-[#dccfb2] p-3">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-mono text-[#967f5e] uppercase tracking-widest">Threads · line each one is on</span>
          <span className="text-[10px] font-mono text-[#bfad88]">{nb} block{nb > 1 ? "s" : ""} × {tpb} threads · warp = {warp}</span>
        </div>
        <div className="space-y-2">
          {Array.from({ length: nb }, (_, b) => (
            <div key={b} className="flex items-center gap-2 flex-wrap">
              <span className="w-12 text-[10px] font-mono text-[#967f5e]">block {b}</span>
              {Array.from({ length: tpb }, (_, lane) => {
                const tid = b * tpb + lane;
                const e = events[tid];
                const warpBreak = lane > 0 && lane % warp === 0;
                return (
                  <div key={lane} className={`flex items-center ${warpBreak ? "ml-2" : ""}`}>
                    <div
                      className={e ? statusCls(e, selected === tid) : "h-7 min-w-[1.75rem] border border-dashed border-[#dccfb2] text-[10px] font-mono text-[#bfad88] flex items-center justify-center"}
                      onClick={() => setSelected(tid)}
                      title={e ? `thread ${tid} (block ${b}, lane ${lane}): ${e.status}${e.line != null ? ` line ${e.line}` : ""}` : `thread ${tid}`}
                    >
                      {e ? (e.status === "done" ? "✓" : e.status === "sync" ? "⏸" : e.line ?? "·") : lane}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        <div className="flex gap-4 mt-2 text-[10px] font-mono text-[#967f5e]">
          <span><span className="inline-block w-2.5 h-2.5 bg-[#2a1c0d] align-middle mr-1" />running (number = line)</span>
          <span><span className="inline-block w-2.5 h-2.5 bg-[repeating-linear-gradient(45deg,#e5d9c0_0,#e5d9c0_2px,#f3eadb_2px,#f3eadb_4px)] border border-[#cbbb98] align-middle mr-1" />waiting at barrier</span>
          <span><span className="inline-block w-2.5 h-2.5 bg-[#f1e7d5] border border-[#dccfb2] align-middle mr-1" />done</span>
        </div>
      </div>

      {/* Memory */}
      <div className="border border-[#dccfb2] p-3 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono text-[#967f5e] uppercase tracking-widest">Global memory</span>
          <span className="text-[10px] font-mono text-[#bfad88]">light = read this step · dark = written this step</span>
        </div>
        {step.arrays.filter((a) => a.role !== "scalar").map((a) =>
          renderArray(a.name, cur?.global[a.name] ?? (step.params[a.name] as number[]), a.cols, "global", 0, `${a.name}${a.role === "output" ? " (output)" : ""}`)
        )}
        {(() => {
          const shared = cur?.shared ?? [];
          const names = new Set<string>(); shared.forEach((m) => Object.keys(m).forEach((k) => names.add(k)));
          if (!names.size) return null;
          return (
            <div className="pt-2 border-t border-[#dccfb2] space-y-3">
              <span className="text-[10px] font-mono text-[#967f5e] uppercase tracking-widest">Shared memory (per block)</span>
              {shared.map((m, b) => [...names].map((n) => renderArray(n, m[n], undefined, "shared", b, `${n} · block ${b}`)))}
            </div>
          );
        })()}
      </div>

      {/* Registers of the selected thread */}
      <div className="border border-[#dccfb2] p-3">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-mono text-[#967f5e] uppercase tracking-widest">Thread {selected} · registers</span>
          <span className="text-[10px] font-mono text-[#bfad88]">click a thread above to inspect it</span>
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-[11px] font-mono">
          <span className="text-[#967f5e]">blockIdx.x=<b className="text-[#2a1c0d]">{Math.floor(selected / tpb) % step.gridDim.x}</b></span>
          {step.gridDim.y > 1 && <span className="text-[#967f5e]">blockIdx.y=<b className="text-[#2a1c0d]">{Math.floor(Math.floor(selected / tpb) / step.gridDim.x)}</b></span>}
          <span className="text-[#967f5e]">threadIdx.x=<b className="text-[#2a1c0d]">{(selected % tpb) % bdx}</b></span>
          {bdy > 1 && <span className="text-[#967f5e]">threadIdx.y=<b className="text-[#2a1c0d]">{Math.floor((selected % tpb) / bdx)}</b></span>}
          {selEvent && Object.entries(selEvent.locals).map(([k, v]) => (
            <span key={k} className="text-[#967f5e]">{k}=<b className="text-[#2a1c0d]">{fmt(v)}</b></span>
          ))}
          {selEvent && Object.keys(selEvent.locals).length === 0 && <span className="text-[#bfad88]">no locals yet</span>}
        </div>
        {selEvent?.hazard && <div className="mt-2 text-[11px] text-[#b9452b]">⚠ {selEvent.hazard}</div>}
      </div>

      <SimulationControls
        isPlaying={playing}
        onPlay={() => { if (tick >= total - 1) onTick(0); setPlaying(true); }}
        onPause={() => setPlaying(false)}
        onStep={() => { setPlaying(false); onTick(Math.min(total - 1, tick + 1)); }}
        onBack={() => { setPlaying(false); onTick(Math.max(0, tick - 1)); }}
        onReset={() => { setPlaying(false); onTick(0); }}
        currentStep={Math.max(0, tick)}
        totalSteps={Math.max(1, total)}
        speed={speed}
        onSpeedChange={setSpeed}
        statusText={status}
      />
    </div>
  );
}

function describeTick(events: ThreadEvent[], barrier: boolean, tick: number, total: number) {
  const running = events.filter((e) => e.status === "run");
  const waiting = events.filter((e) => e.status === "sync").length;
  const done = events.filter((e) => e.status === "done").length;
  const lines = [...new Set(running.map((e) => e.line))].filter((l) => l != null) as number[];
  const parts: string[] = [];
  if (running.length) parts.push(`${running.length} thread${running.length > 1 ? "s" : ""} on line${lines.length > 1 ? "s" : ""} ${lines.sort((a, b) => a - b).join(", ")}`);
  if (waiting) parts.push(`${waiting} waiting`);
  if (barrier) parts.push("barrier released");
  if (done === events.length) parts.push("all threads finished");
  return `step ${tick + 1}/${total} · ${parts.join(" · ")}`;
}
