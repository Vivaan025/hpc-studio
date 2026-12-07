"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { getProblem, type Step } from "@/data/learn";
import { runStep, type StepResult } from "@/lib/cuda/check";
import { getProblemProgress, markStepComplete, saveStepCode } from "@/lib/learn/progress";
import CodeEditor from "./CodeEditor";
import TracePlayer, { activeLinesAt } from "./TracePlayer";

/* inline **bold** and `code` */
export function Rich({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("**") ? <strong key={i} className="text-[#2a1c0d] font-semibold">{p.slice(2, -2)}</strong>
        : p.startsWith("`") ? <code key={i} className="px-1 py-0.5 bg-[#ebe0ca] text-[#2a1c0d] text-[11px] font-mono">{p.slice(1, -1)}</code>
        : <span key={i}>{p}</span>
      )}
    </>
  );
}

export default function LessonRunner({ slug }: { slug: string }) {
  const problem = getProblem(slug)!;
  const steps = problem.steps;
  const [stepIdx, setStepIdx] = useState(0);
  const step: Step = steps[stepIdx];
  const [code, setCode] = useState(step.starter);
  const [result, setResult] = useState<StepResult | null>(null);
  const [tick, setTick] = useState(0);
  const [runKey, setRunKey] = useState(0);
  const [hintsShown, setHintsShown] = useState(0);
  const [showSolution, setShowSolution] = useState(false);
  const [completed, setCompleted] = useState<Set<string>>(new Set());
  const [justPassed, setJustPassed] = useState(false);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hydrated = useRef(false);

  // restore progress on mount: resume at first incomplete step
  useEffect(() => {
    const pp = getProblemProgress(problem.slug);
    const done = new Set(pp?.completed ?? []);
    const first = steps.findIndex((s) => !done.has(s.id));
    const idx = first < 0 ? steps.length - 1 : first;
    const id = window.setTimeout(() => {
      setCompleted(done);
      setStepIdx(idx);
      setCode(pp?.code[steps[idx].id] ?? steps[idx].starter);
      hydrated.current = true;
    }, 0);
    return () => window.clearTimeout(id);
  }, [problem.slug, steps]);

  // run on every change (debounced)
  useEffect(() => {
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(() => {
      const r = runStep(step, code);
      setResult(r);
      setRunKey((k) => k + 1);
      if (hydrated.current) saveStepCode(problem.slug, step.id, code);
    }, 250);
    return () => { if (debounce.current) clearTimeout(debounce.current); };
  }, [code, step, problem.slug]);

  const onTick = useCallback((t: number) => setTick(t), []);

  const goTo = (i: number) => {
    const s = steps[i];
    const pp = getProblemProgress(problem.slug);
    setStepIdx(i);
    setCode(pp?.code[s.id] ?? s.starter);
    setHintsShown(0); setShowSolution(false); setJustPassed(false); setTick(0);
  };

  const complete = () => {
    markStepComplete(problem.slug, step.id, code, steps.length);
    setCompleted((c) => new Set([...c, step.id]));
    setJustPassed(true);
  };

  const activeLines = useMemo(() => activeLinesAt(result, tick), [result, tick]);
  const errorLine = result && !result.run.ok ? result.run.error?.line ?? null : null;
  const passed = !!result?.passed;
  const isLast = stepIdx === steps.length - 1;
  const allDone = completed.size >= steps.length;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6">
      {/* header */}
      <section className="py-6 border-b border-[#dccfb2]">
        <div className="flex items-center gap-2 text-xs text-[#967f5e] font-mono mb-3">
          <Link href="/learn" className="hover:text-[#5e4a30]">Learn</Link><span>/</span>
          <span className="capitalize">{problem.folder.replace("-", " ")}</span><span>/</span>
          <span className="text-[#5e4a30]">{problem.title}</span>
        </div>
        <h1 className="font-heading text-2xl font-bold text-[#2a1c0d] mb-3">{problem.title}</h1>
        {/* step rail */}
        <div className="flex items-center gap-1 flex-wrap">
          {steps.map((s, i) => {
            const done = completed.has(s.id);
            const cur = i === stepIdx;
            const reachable = i === 0 || completed.has(steps[i - 1].id) || done;
            return (
              <button
                key={s.id}
                disabled={!reachable}
                onClick={() => goTo(i)}
                className={`px-2.5 py-1 text-[11px] font-mono border transition-colors ${
                  cur ? "bg-[#2a1c0d] text-[#f7f0e1] border-[#2a1c0d]" : done ? "border-[#2a1c0d] text-[#2a1c0d] hover:bg-[#ebe0ca]" : reachable ? "border-[#cbbb98] text-[#5e4a30] hover:border-[#967f5e]" : "border-[#dccfb2] text-[#bfad88] cursor-not-allowed"
                }`}
              >
                {done ? "✓ " : ""}{i + 1}. {s.title}
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 py-6">
        {/* left: lesson + editor */}
        <div className="space-y-5 min-w-0">
          <div>
            <div className="text-[10px] font-mono text-[#967f5e] uppercase tracking-widest mb-1">Step {stepIdx + 1} of {steps.length}</div>
            <h2 className="font-heading text-lg font-bold text-[#2a1c0d] mb-3">{step.title}</h2>
            <div className="space-y-3">
              {step.explain.map((p, i) => <p key={i} className="text-sm text-[#5e4a30] leading-relaxed"><Rich text={p} /></p>)}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-mono text-[#967f5e] mb-1 whitespace-pre overflow-x-auto">{step.signature} {"{"}</div>
            <CodeEditor value={code} onChange={setCode} activeLines={activeLines} errorLine={errorLine} />
            <div className="text-[11px] font-mono text-[#967f5e] mt-1">{"}"}</div>
            <div className="flex items-center justify-between mt-2 text-[10px] font-mono text-[#bfad88]">
              <span>runs on every keystroke · {step.gridDim.x}{step.gridDim.y > 1 ? `×${step.gridDim.y}` : ""} block{step.gridDim.x * step.gridDim.y > 1 ? "s" : ""} of {step.blockDim.x}{step.blockDim.y > 1 ? `×${step.blockDim.y}` : ""} threads</span>
              <button onClick={() => setCode(step.starter)} className="hover:text-[#5e4a30]">reset code</button>
            </div>
          </div>

          {/* checks */}
          <div className="border border-[#dccfb2]">
            <div className="flex items-center justify-between px-3 py-2 border-b border-[#dccfb2]">
              <span className="text-[10px] font-mono text-[#967f5e] uppercase tracking-widest">Checks</span>
              {result && <span className={`text-[10px] font-mono ${passed ? "text-[#4f7a4a]" : "text-[#967f5e]"}`}>{result.checks.filter((c) => c.ok).length}/{result.checks.length} passed</span>}
            </div>
            <ul className="divide-y divide-[#dccfb2]">
              {(result?.checks ?? []).map((c, i) => (
                <li key={i} className="px-3 py-2 text-[12px]">
                  <div className="flex items-start gap-2">
                    <span className={`font-mono ${c.ok ? "text-[#4f7a4a]" : "text-[#b9452b]"}`}>{c.ok ? "✓" : "✗"}</span>
                    <div>
                      <div className={c.ok ? "text-[#5e4a30]" : "text-[#2a1c0d] font-medium"}>{c.label}</div>
                      {c.detail && !c.ok && <div className="text-[11px] text-[#967f5e] mt-0.5 font-mono">{c.detail}</div>}
                    </div>
                  </div>
                </li>
              ))}
              {!result && <li className="px-3 py-2 text-[12px] text-[#bfad88]">waiting for code…</li>}
            </ul>
            {result && result.findings.filter((f) => f.severity !== "error" && !result.checks.some((c) => !c.ok && c.detail === f.message)).length > 0 && (
              <div className="px-3 py-2 border-t border-[#dccfb2] space-y-1">
                {result.findings.filter((f) => f.severity !== "error" && !result.checks.some((c) => !c.ok && c.detail === f.message)).map((f, i) => (
                  <div key={i} className="text-[11px] text-[#5e4a30] flex gap-2">
                    <span className="font-mono text-[#967f5e]">{f.severity === "warn" ? "⚠" : "ℹ"}</span>
                    <span>{f.message}{f.tick != null && <button onClick={() => setTick(f.tick!)} className="ml-1 underline text-[#967f5e] hover:text-[#2a1c0d]">jump to step {f.tick + 1}</button>}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* hints / solution / next */}
          <div className="flex items-center gap-2 flex-wrap">
            {hintsShown < step.hints.length && (
              <button onClick={() => setHintsShown((h) => h + 1)} className="px-3 py-1.5 text-[11px] font-mono uppercase tracking-wider border border-[#cbbb98] text-[#5e4a30] hover:border-[#967f5e]">
                Hint {hintsShown + 1}/{step.hints.length}
              </button>
            )}
            {!showSolution && hintsShown >= step.hints.length && !passed && (
              <button onClick={() => setShowSolution(true)} className="px-3 py-1.5 text-[11px] font-mono uppercase tracking-wider border border-[#cbbb98] text-[#5e4a30] hover:border-[#967f5e]">
                Show solution
              </button>
            )}
            <div className="flex-1" />
            {passed && !completed.has(step.id) && (
              <button onClick={complete} className="px-4 py-1.5 text-[11px] font-mono uppercase tracking-wider border border-[#2a1c0d] bg-[#2a1c0d] text-[#f7f0e1] hover:bg-[#41301c]">
                Mark step complete
              </button>
            )}
            {completed.has(step.id) && !isLast && (
              <button onClick={() => goTo(stepIdx + 1)} className="px-4 py-1.5 text-[11px] font-mono uppercase tracking-wider border border-[#2a1c0d] bg-[#2a1c0d] text-[#f7f0e1] hover:bg-[#41301c]">
                Next step →
              </button>
            )}
          </div>

          {hintsShown > 0 && (
            <div className="border-l-2 border-[#cbbb98] pl-3 space-y-1.5">
              {step.hints.slice(0, hintsShown).map((h, i) => <p key={i} className="text-[12px] text-[#5e4a30]"><span className="font-mono text-[#967f5e]">hint {i + 1}:</span> <Rich text={h} /></p>)}
            </div>
          )}
          {showSolution && (
            <div>
              <div className="text-[10px] font-mono text-[#967f5e] uppercase tracking-widest mb-1">Reference solution</div>
              <pre className="border border-[#dccfb2] bg-[#f3eadb] p-3 text-[12px] font-mono text-[#2a1c0d] overflow-x-auto whitespace-pre">{step.solution.trim()}</pre>
              <button onClick={() => setCode(step.solution)} className="mt-1 text-[10px] font-mono text-[#967f5e] hover:text-[#2a1c0d]">copy into editor</button>
            </div>
          )}

          {(justPassed || completed.has(step.id)) && (
            <div className="border border-[#2a1c0d] p-3">
              <div className="text-[10px] font-mono text-[#967f5e] uppercase tracking-widest mb-1">Takeaway</div>
              <p className="text-sm text-[#2a1c0d] leading-relaxed"><Rich text={step.takeaway} /></p>
              {isLast && allDone && (
                <div className="mt-3 flex items-center gap-3 text-[11px] font-mono">
                  <span className="text-[#4f7a4a] font-semibold">Problem complete.</span>
                  <Link href="/learn" className="underline text-[#5e4a30] hover:text-[#2a1c0d]">back to the map</Link>
                  <Link href="/learn/history" className="underline text-[#5e4a30] hover:text-[#2a1c0d]">replay it in history</Link>
                </div>
              )}
            </div>
          )}
        </div>

        {/* right: visualizer */}
        <div className="min-w-0 lg:sticky lg:top-20 self-start">
          {result && !result.run.ok && (
            <div className="mb-3 border border-[#b9452b] bg-[#f3d9cf] px-3 py-2 text-[12px] text-[#2a1c0d] font-mono">
              {result.run.error?.line ? `line ${result.run.error.line}: ` : ""}{result.run.error?.message}
            </div>
          )}
          <TracePlayer step={step} result={result} tick={tick} onTick={onTick} autoplayKey={runKey} />
        </div>
      </div>
    </div>
  );
}
