"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FOLDERS, PROBLEMS, type Problem } from "@/data/learn";
import { isProblemDone, loadProgress, onProgressChange, type Progress } from "@/lib/learn/progress";

type Status = "done" | "current" | "available" | "locked" | "soon";

function statusOf(p: Problem, prog: Progress): Status {
  if (p.steps.length === 0) return "soon";
  if (isProblemDone(prog, p.slug, p.steps.length)) return "done";
  const unlocked = p.prereqs.every((q) => { const pre = PROBLEMS.find((x) => x.slug === q); return pre ? isProblemDone(prog, q, pre.steps.length) : true; });
  if (!unlocked) return "locked";
  return prog.problems[p.slug]?.completed.length ? "current" : "available";
}

const diffLabel = { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" };

export default function LearnMap() {
  const [prog, setProg] = useState<Progress>({ v: 1, problems: {} });
  useEffect(() => {
    const id = window.setTimeout(() => setProg(loadProgress()), 0);
    const off = onProgressChange(() => setProg(loadProgress()));
    return () => { window.clearTimeout(id); off(); };
  }, []);

  const status = useMemo(() => Object.fromEntries(PROBLEMS.map((p) => [p.slug, statusOf(p, prog)])) as Record<string, Status>, [prog]);

  // ── tree layout: depth = longest prerequisite chain ──
  const depth = useMemo(() => {
    const d: Record<string, number> = {};
    const get = (slug: string): number => {
      if (d[slug] != null) return d[slug];
      const p = PROBLEMS.find((x) => x.slug === slug)!;
      d[slug] = p.prereqs.length ? 1 + Math.max(...p.prereqs.map(get)) : 0;
      return d[slug];
    };
    PROBLEMS.forEach((p) => get(p.slug));
    return d;
  }, []);
  const cols = Math.max(...Object.values(depth)) + 1;
  const byCol: Problem[][] = Array.from({ length: cols }, () => []);
  PROBLEMS.forEach((p) => byCol[depth[p.slug]].push(p));
  const rows = Math.max(...byCol.map((c) => c.length));
  const W = 760, COLW = W / cols, ROWH = 64, H = rows * ROWH + 16;
  const pos: Record<string, { x: number; y: number }> = {};
  byCol.forEach((col, c) => col.forEach((p, r) => { pos[p.slug] = { x: COLW * c + COLW / 2, y: 8 + (r + 0.5) * ROWH + ((rows - col.length) * ROWH) / 2 }; }));

  const doneCount = PROBLEMS.filter((p) => status[p.slug] === "done").length;
  const totalSteps = PROBLEMS.reduce((a, p) => a + p.steps.length, 0);
  const doneSteps = PROBLEMS.reduce((a, p) => a + Math.min(p.steps.length, prog.problems[p.slug]?.completed.length ?? 0), 0);

  const nodeFill = (s: Status) => s === "done" ? "#2a1c0d" : s === "current" ? "#5e4a30" : s === "available" ? "#f7f0e1" : "#f1e7d5";
  const nodeStroke = (s: Status) => s === "locked" || s === "soon" ? "#cbbb98" : "#2a1c0d";
  const nodeText = (s: Status) => s === "done" || s === "current" ? "#f7f0e1" : s === "available" ? "#2a1c0d" : "#b3a07a";

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6">
      <section className="py-12 border-b border-[#dccfb2]">
        <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#2a1c0d] mb-2">Learn</h1>
        <p className="text-sm text-[#5e4a30] max-w-2xl leading-relaxed">
          Write the kernel yourself, one line at a time, and watch every thread react as you type. Each problem walks from a baseline
          to an optimised version. Finish one to unlock the next.
        </p>
        <div className="flex items-center gap-4 mt-4 text-xs font-mono text-[#967f5e]">
          <span><b className="text-[#2a1c0d]">{doneCount}</b>/{PROBLEMS.filter((p) => p.steps.length).length} problems</span>
          <span><b className="text-[#2a1c0d]">{doneSteps}</b>/{totalSteps} steps</span>
          <Link href="/learn/history" className="underline hover:text-[#2a1c0d]">history &amp; replays</Link>
        </div>
      </section>

      {/* tree map */}
      <section className="py-8 border-b border-[#dccfb2]">
        <div className="text-[10px] font-mono text-[#967f5e] uppercase tracking-widest mb-3">Path</div>
        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[640px]" role="img" aria-label="Problem dependency map">
            <defs>
              <marker id="learn-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 z" fill="#b3a07a" /></marker>
            </defs>
            {PROBLEMS.flatMap((p) => p.prereqs.map((q) => {
              const a = pos[q], b = pos[p.slug];
              return <line key={`${q}-${p.slug}`} x1={a.x + 70} y1={a.y} x2={b.x - 74} y2={b.y} stroke="#cbbb98" strokeWidth="1.5" markerEnd="url(#learn-arrow)" />;
            }))}
            {PROBLEMS.map((p) => {
              const s = status[p.slug]; const { x, y } = pos[p.slug];
              const clickable = s !== "locked" && s !== "soon";
              const node = (
                <g key={p.slug} style={{ cursor: clickable ? "pointer" : "default" }}>
                  <rect x={x - 70} y={y - 18} width={140} height={36} rx={3} fill={nodeFill(s)} stroke={nodeStroke(s)} strokeWidth={1.2} strokeDasharray={s === "soon" ? "4 3" : undefined} />
                  <text x={x} y={y - 3} textAnchor="middle" fontSize="10.5" fontWeight="600" fontFamily="Space Grotesk, Inter, sans-serif" fill={nodeText(s)}>{p.title}</text>
                  <text x={x} y={y + 10} textAnchor="middle" fontSize="8.5" fontFamily="JetBrains Mono, monospace" fill={nodeText(s)} opacity={0.8}>
                    {s === "done" ? "completed" : s === "current" ? `${prog.problems[p.slug]?.completed.length ?? 0}/${p.steps.length} steps` : s === "available" ? `${p.steps.length} steps · start` : s === "locked" ? "locked" : "coming soon"}
                  </text>
                </g>
              );
              return clickable ? <Link key={p.slug} href={`/learn/${p.slug}`}>{node}</Link> : node;
            })}
          </svg>
        </div>
      </section>

      {/* folders */}
      <section className="py-8 space-y-10">
        {FOLDERS.map((f) => {
          const items = PROBLEMS.filter((p) => p.folder === f.id);
          if (!items.length) return null;
          return (
            <div key={f.id}>
              <div className="flex items-baseline justify-between mb-1">
                <h2 className="font-heading text-lg font-bold text-[#2a1c0d]">{f.title}</h2>
                <span className="text-[10px] font-mono text-[#967f5e]">{items.filter((p) => status[p.slug] === "done").length}/{items.filter((p) => p.steps.length).length} done</span>
              </div>
              <p className="text-xs text-[#967f5e] mb-4">{f.blurb}</p>
              <div className="border-t border-[#dccfb2]">
                {items.map((p) => {
                  const s = status[p.slug];
                  const clickable = s !== "locked" && s !== "soon";
                  const inner = (
                    <div className="flex items-start justify-between gap-4 py-4 border-b border-[#dccfb2]">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 mb-1 flex-wrap">
                          <span className={`font-heading text-sm font-semibold ${clickable ? "text-[#2a1c0d] group-hover:underline" : "text-[#b3a07a]"}`}>{p.title}</span>
                          <span className="text-[10px] text-[#967f5e] font-mono">{diffLabel[p.difficulty]}</span>
                          {p.tags.map((t) => <span key={t} className="text-[10px] font-mono px-1.5 py-0.5 border border-[#dccfb2] text-[#967f5e]">{t}</span>)}
                        </div>
                        <p className={`text-xs leading-relaxed ${clickable ? "text-[#5e4a30]" : "text-[#b3a07a]"}`}>{p.summary}</p>
                        {s === "locked" && <p className="text-[10px] font-mono text-[#967f5e] mt-1">unlocks after: {p.prereqs.map((q) => PROBLEMS.find((x) => x.slug === q)?.title).join(", ")}</p>}
                      </div>
                      <div className="shrink-0 text-[10px] font-mono text-right">
                        {s === "done" && <span className="text-[#2a1c0d] font-semibold">✓ done</span>}
                        {s === "current" && <span className="text-[#5e4a30]">{prog.problems[p.slug]?.completed.length}/{p.steps.length} · continue</span>}
                        {s === "available" && <span className="text-[#5e4a30]">{p.steps.length} steps</span>}
                        {s === "locked" && <span className="text-[#bfad88]">locked</span>}
                        {s === "soon" && <span className="text-[#bfad88]">soon</span>}
                      </div>
                    </div>
                  );
                  return clickable ? <Link key={p.slug} href={`/learn/${p.slug}`} className="block group">{inner}</Link> : <div key={p.slug}>{inner}</div>;
                })}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
