"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { PROBLEMS, type Problem, type Step } from "@/data/learn";
import { exportProgress, importProgress, loadProgress, onProgressChange, resetProblem, type Progress } from "@/lib/learn/progress";
import { runStep, type StepResult } from "@/lib/cuda/check";
import CodeEditor from "./CodeEditor";
import TracePlayer, { activeLinesAt } from "./TracePlayer";
import { Rich } from "./LessonRunner";

/* Replays one saved step: the learner's own code, animated again. */
function StepReplay({ step, code }: { step: Step; code: string }) {
  const [tick, setTick] = useState(0);
  const result: StepResult = useMemo(() => runStep(step, code), [step, code]);
  const onTick = useCallback((t: number) => setTick(t), []);
  const active = useMemo(() => activeLinesAt(result, tick), [result, tick]);
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="space-y-3 min-w-0">
        {step.explain.map((p, i) => <p key={i} className="text-[12px] text-[#5e4a30] leading-relaxed"><Rich text={p} /></p>)}
        <div className="text-[11px] font-mono text-[#967f5e] whitespace-pre overflow-x-auto">{step.signature} {"{"}</div>
        <CodeEditor value={code} onChange={() => {}} readOnly activeLines={active} minRows={4} />
        <div className="text-[11px] font-mono text-[#967f5e]">{"}"}</div>
        <div className="border border-[#2a1c0d] p-3">
          <div className="text-[10px] font-mono text-[#967f5e] uppercase tracking-widest mb-1">Takeaway</div>
          <p className="text-[12px] text-[#2a1c0d] leading-relaxed"><Rich text={step.takeaway} /></p>
        </div>
      </div>
      <div className="min-w-0">
        <TracePlayer step={step} result={result} tick={tick} onTick={onTick} autoplayKey={1} />
      </div>
    </div>
  );
}

export default function HistoryClient() {
  const [prog, setProg] = useState<Progress>({ v: 1, problems: {} });
  const [open, setOpen] = useState<string | null>(null);
  const [openStep, setOpenStep] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const id = window.setTimeout(() => setProg(loadProgress()), 0);
    const off = onProgressChange(() => setProg(loadProgress()));
    return () => { window.clearTimeout(id); off(); };
  }, []);

  const entries = useMemo(() => {
    return PROBLEMS
      .map((p) => ({ p, pp: prog.problems[p.slug] }))
      .filter((e): e is { p: Problem; pp: NonNullable<typeof e.pp> } => !!e.pp && e.pp.completed.length > 0)
      .sort((a, b) => (b.pp.completedAt ?? b.pp.startedAt).localeCompare(a.pp.completedAt ?? a.pp.startedAt));
  }, [prog]);

  const doExport = () => {
    const blob = new Blob([exportProgress()], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "hpc-studio-progress.json"; a.click();
    URL.revokeObjectURL(a.href);
  };
  const doImport = async (f: File) => {
    const ok = importProgress(await f.text());
    setMsg(ok ? "Progress imported." : "That file is not an HPC Studio progress export.");
    window.setTimeout(() => setMsg(null), 3000);
  };

  const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6">
      <section className="py-12 border-b border-[#dccfb2]">
        <Link href="/learn" className="text-xs text-[#967f5e] hover:text-[#5e4a30] font-mono">← Learn</Link>
        <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#2a1c0d] mt-3 mb-2">History</h1>
        <p className="text-sm text-[#5e4a30] max-w-2xl leading-relaxed">
          Every problem you have worked on, with the code you wrote at each step. Open one to replay your own solution, animated, from baseline to optimal.
        </p>
        <div className="flex items-center gap-3 mt-4 text-[11px] font-mono">
          <button onClick={doExport} className="px-3 py-1.5 border border-[#cbbb98] text-[#5e4a30] hover:border-[#967f5e] uppercase tracking-wider">Export</button>
          <button onClick={() => fileRef.current?.click()} className="px-3 py-1.5 border border-[#cbbb98] text-[#5e4a30] hover:border-[#967f5e] uppercase tracking-wider">Import</button>
          <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) doImport(f); e.target.value = ""; }} />
          <span className="text-[#bfad88]">progress lives in this browser; export to move it</span>
          {msg && <span className="text-[#2a1c0d]">{msg}</span>}
        </div>
      </section>

      <section className="py-8">
        {entries.length === 0 && (
          <div className="text-sm text-[#967f5e]">Nothing here yet. <Link href="/learn" className="underline hover:text-[#2a1c0d]">Start with Vector Addition.</Link></div>
        )}
        <div className="border-t border-[#dccfb2]">
          {entries.map(({ p, pp }) => {
            const done = pp.completed.length >= p.steps.length;
            const isOpen = open === p.slug;
            return (
              <div key={p.slug} className="border-b border-[#dccfb2]">
                <button onClick={() => { setOpen(isOpen ? null : p.slug); setOpenStep(null); }} className="w-full text-left py-4 flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-3 mb-1">
                      <span className="font-heading text-sm font-semibold text-[#2a1c0d]">{p.title}</span>
                      <span className={`text-[10px] font-mono ${done ? "text-[#2a1c0d]" : "text-[#967f5e]"}`}>{done ? "✓ completed" : `${pp.completed.length}/${p.steps.length} steps`}</span>
                    </div>
                    <div className="text-[10px] font-mono text-[#967f5e]">
                      started {fmtDate(pp.startedAt)}{pp.completedAt ? ` · finished ${fmtDate(pp.completedAt)}` : ""}
                    </div>
                  </div>
                  <span className="text-[#967f5e] text-xs font-mono mt-1">{isOpen ? "▲" : "▼"}</span>
                </button>
                {isOpen && (
                  <div className="pb-6 space-y-3">
                    <div className="flex items-center gap-1 flex-wrap">
                      {p.steps.map((s, i) => {
                        const has = pp.completed.includes(s.id) || !!pp.code[s.id];
                        const cur = openStep === s.id;
                        return (
                          <button key={s.id} disabled={!has} onClick={() => setOpenStep(cur ? null : s.id)}
                            className={`px-2.5 py-1 text-[11px] font-mono border ${cur ? "bg-[#2a1c0d] text-[#f7f0e1] border-[#2a1c0d]" : has ? "border-[#cbbb98] text-[#5e4a30] hover:border-[#967f5e]" : "border-[#dccfb2] text-[#bfad88] cursor-not-allowed"}`}>
                            {pp.completed.includes(s.id) ? "✓ " : ""}{i + 1}. {s.title}
                          </button>
                        );
                      })}
                      <div className="flex-1" />
                      {!done && <Link href={`/learn/${p.slug}`} className="text-[11px] font-mono underline text-[#5e4a30] hover:text-[#2a1c0d]">continue</Link>}
                      <button onClick={() => { if (window.confirm(`Reset your progress on ${p.title}?`)) { resetProblem(p.slug); setOpen(null); } }} className="text-[11px] font-mono text-[#967f5e] hover:text-[#b9452b]">reset</button>
                    </div>
                    {openStep && (() => {
                      const s = p.steps.find((x) => x.id === openStep)!;
                      return (
                        <div className="border border-[#dccfb2] p-4">
                          <div className="text-[10px] font-mono text-[#967f5e] uppercase tracking-widest mb-1">Replay · step {p.steps.indexOf(s) + 1}</div>
                          <h3 className="font-heading text-base font-bold text-[#2a1c0d] mb-3">{s.title}</h3>
                          <StepReplay step={s} code={pp.code[s.id] ?? s.solution} />
                        </div>
                      );
                    })()}
                    {!openStep && <div className="text-[11px] font-mono text-[#bfad88]">pick a step to replay it</div>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
