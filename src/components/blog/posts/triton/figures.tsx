"use client";

/*
 * Diagrams and charts for the Triton matmul post.
 *
 * Every number in a chart is copied from a recorded run on the RTX 5090
 * (driver 595.99.02, torch 2.11.0+cu130, triton 3.6.0). Diagrams marked
 * "schematic" explain an idea and are not drawn from measurements.
 *
 * Colours are the site's own inks. Two series are always told apart by more
 * than colour: filled against hollow marks, solid against dashed lines, and
 * a direct label.
 */

import { useEffect, useState } from "react";

const INK = "#2a1c0d";
const BODY = "#5e4a30";
const MUTED = "#967f5e";
const RULE = "#dccfb2";
const SOFT = "#ebe0ca";
const TRACK = "#f3eadb";
const PAPER = "#f7f0e1";
const MONO = "JetBrains Mono, monospace";

/* ── tiny shared pieces ── */

function T({
  x, y, children, anchor = "start", size = 10, fill = BODY, weight = 400,
}: {
  x: number; y: number; children: React.ReactNode;
  anchor?: "start" | "middle" | "end"; size?: number; fill?: string; weight?: number;
}) {
  return (
    <text x={x} y={y} textAnchor={anchor} fontSize={size} fontFamily={MONO} fill={fill} fontWeight={weight}>
      {children}
    </text>
  );
}

function Toggle<K extends string>({ options, value, onChange }: {
  options: { key: K; label: string }[]; value: K; onChange: (k: K) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.key}
          onClick={() => onChange(o.key)}
          className={`px-3 py-1 text-[11px] font-mono border border-[#2a1c0d] transition-colors ${value === o.key ? "bg-[#2a1c0d] text-[#f7f0e1]" : "text-[#2a1c0d] hover:bg-[#ebe0ca]"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Mark({ kind }: { kind: "filled" | "hollow" }) {
  return (
    <span
      className="inline-block w-3 h-3 rounded-full border-2 border-[#2a1c0d] align-middle"
      style={{ background: kind === "filled" ? INK : PAPER }}
    />
  );
}

function Legend({ items }: { items: { kind: "filled" | "hollow"; label: string }[] }) {
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-1 text-[11px] font-mono text-[#5e4a30]">
      {items.map((i) => (
        <span key={i.label} className="flex items-center gap-1.5">
          <Mark kind={i.kind} /> {i.label}
        </span>
      ))}
    </div>
  );
}

/*
 * Dot rows on a zoomed axis. Used wherever the interesting differences are a
 * few percent: dots may sit on a cut axis, bars may not.
 */
interface DotRow {
  label: string;
  marks: { v: number; kind: "filled" | "hollow"; name: string }[];
  note?: string;
}

function DotRows({ rows, min, max, ticks, refLine, unit = "%", legend }: {
  rows: DotRow[]; min: number; max: number; ticks: number[]; refLine?: number; unit?: string;
  legend?: { kind: "filled" | "hollow"; label: string }[];
}) {
  const pos = (v: number) => ((v - min) / (max - min)) * 100;
  return (
    <div>
      {legend && <div className="mb-3"><Legend items={legend} /></div>}
      <div className="space-y-1.5">
        {rows.map((r) => {
          const vs = r.marks.map((m) => m.v);
          const lo = Math.min(...vs);
          const hi = Math.max(...vs);
          return (
            <div key={r.label} className="flex items-center gap-3">
              <div className="w-36 sm:w-52 text-[11px] font-mono text-[#5e4a30] shrink-0">{r.label}</div>
              <div className="flex-1 h-6 relative border-b border-[#dccfb2]">
                {refLine !== undefined && (
                  <div className="absolute top-0 bottom-0 border-l border-dashed border-[#2a1c0d]" style={{ left: `${pos(refLine)}%` }} />
                )}
                {r.marks.length > 1 && (
                  <div className="absolute top-1/2 h-[2px] bg-[#967f5e]" style={{ left: `${pos(lo)}%`, width: `${pos(hi) - pos(lo)}%` }} />
                )}
                {r.marks.map((m) => (
                  <div
                    key={m.name}
                    title={`${r.label} · ${m.name}: ${m.v}${unit}`}
                    className="absolute top-1/2 w-3 h-3 -mt-1.5 -ml-1.5 rounded-full border-2 border-[#2a1c0d]"
                    style={{ left: `${pos(m.v)}%`, background: m.kind === "filled" ? INK : PAPER }}
                  />
                ))}
              </div>
              <div className="w-32 sm:w-40 text-right text-[11px] font-mono text-[#2a1c0d] shrink-0">
                {r.note ?? r.marks.map((m) => `${m.v}${unit}`).join(" → ")}
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex items-center gap-3 mt-1">
        <div className="w-36 sm:w-52 shrink-0" />
        <div className="flex-1 relative h-4">
          {ticks.map((t) => (
            <span key={t} className="absolute text-[10px] font-mono text-[#967f5e] -translate-x-1/2" style={{ left: `${pos(t)}%` }}>
              {t}{unit}
            </span>
          ))}
        </div>
        <div className="w-32 sm:w-40 shrink-0" />
      </div>
    </div>
  );
}

/* A small line chart: categorical x, one y axis, direct labels at the right. */
interface Series { name: string; values: number[]; kind: "filled" | "hollow" }

function LineChart({ series, xLabels, xTitle, yMin, yMax, yTicks, yUnit, refY, refLabel }: {
  series: Series[]; xLabels: string[]; xTitle: string; yMin: number; yMax: number;
  yTicks: number[]; yUnit: string; refY?: number; refLabel?: string;
}) {
  const W = 640, H = 300, L = 52, R = 120, TOP = 16, BOT = 44;
  const x = (i: number) => L + (i * (W - L - R)) / (xLabels.length - 1);
  const y = (v: number) => TOP + ((yMax - v) / (yMax - yMin)) * (H - TOP - BOT);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full block" role="img" aria-label={`${series.map((s) => s.name).join(" and ")} against ${xTitle}`}>
      {yTicks.map((t) => (
        <g key={t}>
          <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke={RULE} strokeWidth={1} />
          <T x={L - 8} y={y(t) + 3} anchor="end" fill={MUTED}>{t}{yUnit}</T>
        </g>
      ))}
      {refY !== undefined && (
        <g>
          <line x1={L} x2={W - R} y1={y(refY)} y2={y(refY)} stroke={INK} strokeWidth={1} strokeDasharray="4 3" />
          {refLabel && <T x={W - R + 8} y={y(refY) + 3} fill={MUTED}>{refLabel}</T>}
        </g>
      )}
      {xLabels.map((l, i) => (
        <T key={l} x={x(i)} y={H - BOT + 16} anchor="middle" fill={MUTED}>{l}</T>
      ))}
      <T x={(L + W - R) / 2} y={H - 6} anchor="middle" fill={MUTED}>{xTitle}</T>
      {series.map((s) => (
        <g key={s.name}>
          <polyline
            fill="none"
            stroke={INK}
            strokeWidth={2}
            strokeDasharray={s.kind === "hollow" ? "5 4" : undefined}
            points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
          />
          {s.values.map((v, i) => (
            <circle key={i} cx={x(i)} cy={y(v)} r={4.5} fill={s.kind === "filled" ? INK : PAPER} stroke={INK} strokeWidth={2}>
              <title>{`${s.name} · ${xTitle} ${xLabels[i]}: ${v}${yUnit}`}</title>
            </circle>
          ))}
          <T x={W - R + 8} y={y(s.values[s.values.length - 1]) + 3} fill={INK} weight={600}>{s.name}</T>
        </g>
      ))}
    </svg>
  );
}

/* ══════════════════════ diagrams ══════════════════════ */

/** How C = A x B is cut into tiles and k-chunks. */
export function MatmulTilesDiagram() {
  return (
    <svg viewBox="0 0 560 470" className="w-full max-w-[560px] mx-auto block" role="img"
      aria-label="One tile of C needs a horizontal strip of A and a vertical strip of B, read in chunks of BK">
      {/* B */}
      <rect x={300} y={20} width={200} height={200} fill={PAPER} stroke={INK} />
      <rect x={390} y={20} width={44} height={200} fill={SOFT} />
      <rect x={390} y={90} width={44} height={30} fill={MUTED} />
      <rect x={300} y={20} width={200} height={200} fill="none" stroke={INK} />
      <T x={308} y={38} fill={INK} weight={600}>B  (K × N)</T>
      <T x={412} y={14} anchor="middle">BN</T>
      <T x={442} y={109}>BK</T>
      {/* A */}
      <rect x={60} y={250} width={200} height={200} fill={PAPER} stroke={INK} />
      <rect x={60} y={310} width={200} height={44} fill={SOFT} />
      <rect x={130} y={310} width={30} height={44} fill={MUTED} />
      <rect x={60} y={250} width={200} height={200} fill="none" stroke={INK} />
      <T x={68} y={268} fill={INK} weight={600}>A  (M × K)</T>
      <T x={52} y={336} anchor="end">BM</T>
      <T x={145} y={370} anchor="middle">BK</T>
      {/* C */}
      <rect x={300} y={250} width={200} height={200} fill={PAPER} stroke={INK} />
      <rect x={390} y={310} width={44} height={44} fill={INK} />
      <T x={308} y={268} fill={INK} weight={600}>C  (M × N)</T>
      <T x={442} y={330}>one tile</T>
      <T x={442} y={344}>BM × BN</T>
      {/* guides */}
      <line x1={260} y1={310} x2={390} y2={310} stroke={MUTED} strokeDasharray="3 3" />
      <line x1={260} y1={354} x2={390} y2={354} stroke={MUTED} strokeDasharray="3 3" />
      <line x1={390} y1={220} x2={390} y2={310} stroke={MUTED} strokeDasharray="3 3" />
      <line x1={434} y1={220} x2={434} y2={310} stroke={MUTED} strokeDasharray="3 3" />
      <T x={60} y={466}>strip of A the tile needs (BM × K)</T>
      <T x={300} y={236}>strip of B the tile needs (K × BN)</T>
    </svg>
  );
}

/** The card from the outside in: SMs, L2, main memory, and what is inside one SM. Schematic. */
export function GpuAnatomyDiagram() {
  const cell = 14, cols = 17, rows = 10;       // 17 x 10 = 170 SMs
  const ox = 40, oy = 50;
  const hi = { c: 12, r: 3 };                  // the SM we zoom into
  const gridW = cell * cols, gridH = cell * rows;
  const mid = ox + gridW / 2;
  const sx = 372, sw = 356;                    // inside of the zoomed SM
  return (
    <svg viewBox="0 0 760 345" className="w-full block" role="img"
      aria-label="An RTX 5090 has 170 streaming multiprocessors that share one L2 cache and 32 GB of memory. Inside one SM are threads in warps of 32, registers, tensor cores and shared memory">
      <T x={20} y={18} fill={INK} weight={600}>RTX 5090</T>
      <T x={750} y={18} anchor="end" fill={MUTED}>schematic, not to scale</T>

      {/* the whole card */}
      <rect x={20} y={28} width={278} height={300} fill="none" stroke={INK} />
      <T x={ox} y={43} fill={MUTED} size={9}>170 SMs (streaming multiprocessors)</T>
      {Array.from({ length: cols * rows }, (_, i) => {
        const r = Math.floor(i / cols), c = i % cols;
        const on = r === hi.r && c === hi.c;
        return <rect key={i} x={ox + c * cell} y={oy + r * cell} width={cell} height={cell} fill={on ? INK : PAPER} stroke={RULE} />;
      })}
      <rect x={ox} y={oy} width={gridW} height={gridH} fill="none" stroke={INK} />

      <line x1={mid} y1={oy + gridH} x2={mid} y2={214} stroke={INK} />
      <T x={mid + 8} y={206} fill={MUTED} size={9}>every load and store</T>
      <rect x={ox} y={214} width={gridW} height={30} fill={SOFT} stroke={INK} />
      <T x={mid} y={233} anchor="middle" fill={INK} weight={600}>L2 cache · 96 MB · shared</T>

      <line x1={mid} y1={244} x2={mid} y2={268} stroke={INK} />
      <T x={mid + 8} y={260} fill={MUTED} size={9}>only when L2 does not have it</T>
      <rect x={ox} y={268} width={gridW} height={44} fill={PAPER} stroke={INK} />
      <T x={mid} y={286} anchor="middle" fill={INK} weight={600}>32 GB main memory</T>
      <T x={mid} y={302} anchor="middle" fill={MUTED} size={9}>A, B and C live here</T>

      {/* zoom */}
      <line x1={ox + (hi.c + 1) * cell} y1={oy + hi.r * cell} x2={360} y2={28} stroke={MUTED} strokeDasharray="3 3" />
      <line x1={ox + (hi.c + 1) * cell} y1={oy + (hi.r + 1) * cell} x2={360} y2={328} stroke={MUTED} strokeDasharray="3 3" />

      {/* one SM */}
      <rect x={360} y={28} width={380} height={300} fill={TRACK} stroke={INK} />
      <T x={sx} y={46} fill={INK} weight={600}>inside one SM</T>
      <T x={sx} y={66} fill={MUTED} size={9}>up to 1,536 threads, in warps of 32 (8 of 48 warps drawn)</T>
      {Array.from({ length: 8 }, (_, i) => {
        const ours = i < 4;
        return (
          <g key={i}>
            <rect x={sx + i * 45} y={74} width={41} height={22} fill={ours ? INK : PAPER} stroke={INK} />
            <T x={sx + i * 45 + 20.5} y={89} anchor="middle" size={9} fill={ours ? PAPER : MUTED}>warp</T>
          </g>
        );
      })}
      <line x1={sx} y1={102} x2={sx + 3 * 45 + 41} y2={102} stroke={INK} />
      <T x={sx} y={116} fill={INK} size={9}>one program with num_warps = 4: 128 threads</T>

      <rect x={sx} y={130} width={sw} height={40} fill={SOFT} stroke={INK} />
      <T x={sx + 12} y={147} fill={INK} weight={600}>65,536 registers</T>
      <T x={sx + 12} y={161} size={9}>private to each thread · the running total lives here</T>

      <rect x={sx} y={178} width={sw} height={40} fill={INK} />
      <T x={sx + 12} y={195} fill={PAPER} weight={600}>tensor cores</T>
      <T x={sx + 12} y={209} size={9} fill={SOFT}>small matrix multiplies in one instruction</T>

      <rect x={sx} y={226} width={sw} height={40} fill={PAPER} stroke={INK} />
      <T x={sx + 12} y={243} fill={INK} weight={600}>shared memory · 100 KB</T>
      <T x={sx + 12} y={257} size={9}>scratch space shared by the threads of one program</T>

      <T x={sx} y={290} fill={MUTED} size={9}>L2 and main memory sit outside the SM,</T>
      <T x={sx} y={304} fill={MUTED} size={9}>and are shared with the other 169.</T>
    </svg>
  );
}

/** The grid of programs, and which part of C one of them owns. */
export function ProgramGridDiagram() {
  const cell = 26;
  const ox = 70, oy = 36;
  return (
    <svg viewBox="0 0 600 270" className="w-full max-w-[600px] mx-auto block" role="img"
      aria-label="A grid of programs. The program with pid_m 2 and pid_n 5 owns rows 64 to 95 and columns 160 to 191">
      <T x={ox + cell * 4} y={22} anchor="middle" fill={MUTED}>pid_n →</T>
      <T x={ox - 12} y={oy + cell * 4} anchor="end" fill={MUTED}>pid_m ↓</T>
      {Array.from({ length: 64 }, (_, i) => {
        const m = Math.floor(i / 8), n = i % 8;
        const on = m === 2 && n === 5;
        return <rect key={i} x={ox + n * cell} y={oy + m * cell} width={cell} height={cell} fill={on ? INK : PAPER} stroke={RULE} />;
      })}
      <rect x={ox} y={oy} width={cell * 8} height={cell * 8} fill="none" stroke={INK} />
      <line x1={ox + 6 * cell} y1={oy + 2.5 * cell} x2={320} y2={oy + 2.5 * cell} stroke={INK} />
      <T x={328} y={oy + 2.5 * cell - 22} fill={INK} weight={600}>program  pid_m = 2, pid_n = 5</T>
      <T x={328} y={oy + 2.5 * cell - 6}>rows  2·32 + [0..31]  =  64 to 95</T>
      <T x={328} y={oy + 2.5 * cell + 10}>cols  5·32 + [0..31]  =  160 to 191</T>
      <T x={328} y={oy + 2.5 * cell + 42} fill={MUTED}>one program per tile of C</T>
      <T x={328} y={oy + 2.5 * cell + 58} fill={MUTED}>every program runs the same code</T>
      <T x={328} y={oy + 2.5 * cell + 74} fill={MUTED}>(32 × 32 tiles shown, 8 × 8 of them)</T>
    </svg>
  );
}

/** Row-major storage: why the address is i * N + k. */
export function FlatMemoryDiagram() {
  const shades = [PAPER, SOFT, RULE, "#cbbb98"];
  const c = 30;
  return (
    <svg viewBox="0 0 540 250" className="w-full max-w-[540px] mx-auto block" role="img"
      aria-label="A 4 by 4 matrix stored as one line of 16 elements. Element row 2 column 1 is at position 9">
      <T x={20} y={18} fill={MUTED}>the matrix as you think of it</T>
      {Array.from({ length: 16 }, (_, i) => {
        const r = Math.floor(i / 4), k = i % 4;
        return (
          <g key={i}>
            <rect x={20 + k * c} y={28 + r * c} width={c} height={c} fill={shades[r]} stroke={r === 2 && k === 1 ? INK : MUTED} strokeWidth={r === 2 && k === 1 ? 2.5 : 0.5} />
            <T x={20 + k * c + c / 2} y={28 + r * c + 19} anchor="middle" size={9}>{r},{k}</T>
          </g>
        );
      })}
      <T x={170} y={70} fill={INK} weight={600}>A[2][1]</T>
      <T x={170} y={88}>row 2 starts 2 · N elements in</T>
      <T x={170} y={104}>then step 1 along the row</T>
      <T x={170} y={124} fill={INK} weight={600}>address = 2 · 4 + 1 = 9</T>
      <T x={20} y={178} fill={MUTED}>the same matrix as it sits in memory: rows laid end to end</T>
      {Array.from({ length: 16 }, (_, i) => {
        const r = Math.floor(i / 4);
        return (
          <g key={i}>
            <rect x={20 + i * c} y={188} width={c} height={c} fill={shades[r]} stroke={i === 9 ? INK : MUTED} strokeWidth={i === 9 ? 2.5 : 0.5} />
            <T x={20 + i * c + c / 2} y={236} anchor="middle" size={9} fill={i === 9 ? INK : MUTED} weight={i === 9 ? 700 : 400}>{i}</T>
          </g>
        );
      })}
    </svg>
  );
}

/** Kernel 1: one k at a time is an outer product. */
export function OuterProductDiagram() {
  const c = 20, n = 6;
  return (
    <svg viewBox="0 0 560 210" className="w-full max-w-[560px] mx-auto block" role="img"
      aria-label="A column of A times a row of B gives a full block that is added into the tile">
      {Array.from({ length: n }, (_, i) => <rect key={i} x={50} y={44 + i * c} width={c} height={c} fill={MUTED} stroke={PAPER} />)}
      <T x={60} y={34} anchor="middle">A[rows, k]</T>
      <T x={60} y={184} anchor="middle" fill={MUTED}>BM values</T>
      <T x={104} y={110} anchor="middle" size={16} fill={INK}>×</T>
      {Array.from({ length: n }, (_, i) => <rect key={i} x={130 + i * c} y={94} width={c} height={c} fill={MUTED} stroke={PAPER} />)}
      <T x={190} y={84} anchor="middle">B[k, cols]</T>
      <T x={190} y={132} anchor="middle" fill={MUTED}>BN values</T>
      <T x={286} y={110} anchor="middle" size={16} fill={INK}>=</T>
      {Array.from({ length: n * n }, (_, i) => (
        <rect key={i} x={320 + (i % n) * c} y={44 + Math.floor(i / n) * c} width={c} height={c} fill={SOFT} stroke={MUTED} strokeWidth={0.5} />
      ))}
      <T x={380} y={34} anchor="middle">BM × BN block</T>
      <T x={380} y={184} anchor="middle" fill={MUTED}>added into the running total</T>
      <T x={460} y={100} fill={INK} weight={600}>repeat for</T>
      <T x={460} y={116} fill={INK} weight={600}>every k</T>
    </svg>
  );
}

/** What one mma.sync m16n8k16 instruction computes. */
export function MmaDiagram() {
  const u = 5;
  const box = (x: number, rows: number, cols: number, fill: string) => (
    <rect x={x} y={40} width={cols * u} height={rows * u} fill={fill} stroke={INK} />
  );
  return (
    <svg viewBox="0 0 560 180" className="w-full max-w-[560px] mx-auto block" role="img"
      aria-label="One instruction: a 16 by 16 piece of A times a 16 by 8 piece of B, added to a 16 by 8 running total">
      {box(30, 16, 16, SOFT)}
      <T x={70} y={140} anchor="middle" fill={INK} weight={600}>piece of A</T>
      <T x={70} y={154} anchor="middle">16 × 16 · fp16</T>
      <T x={136} y={86} anchor="middle" size={16} fill={INK}>×</T>
      {box(160, 16, 8, SOFT)}
      <T x={180} y={140} anchor="middle" fill={INK} weight={600}>piece of B</T>
      <T x={180} y={154} anchor="middle">16 × 8 · fp16</T>
      <T x={232} y={86} anchor="middle" size={16} fill={INK}>+</T>
      {box(262, 16, 8, RULE)}
      <T x={282} y={140} anchor="middle" fill={INK} weight={600}>running total</T>
      <T x={282} y={154} anchor="middle">16 × 8 · fp32</T>
      <T x={346} y={86} anchor="middle" size={16} fill={INK}>→</T>
      {box(380, 16, 8, INK)}
      <T x={400} y={140} anchor="middle" fill={INK} weight={600}>new total</T>
      <T x={400} y={154} anchor="middle">16 × 8 · fp32</T>
      <T x={450} y={70} fill={MUTED}>one instruction,</T>
      <T x={450} y={84} fill={MUTED}>one warp</T>
      <T x={450} y={98} fill={MUTED}>(32 threads)</T>
    </svg>
  );
}

/** Output block of one instruction, drawn to scale: 5090 mma against the largest H100 wgmma. */
export function InstructionScaleDiagram() {
  const s = 1.7;
  return (
    <svg viewBox="0 0 560 200" className="w-full max-w-[560px] mx-auto block" role="img"
      aria-label="To scale: the 16 by 8 output of mma next to the 64 by 256 output of the largest wgmma">
      <rect x={30} y={40} width={8 * s} height={16 * s} fill={INK} />
      <T x={30} y={30} fill={INK} weight={600}>mma</T>
      <T x={30} y={90}>16 × 8</T>
      <T x={30} y={104} fill={MUTED}>128 outputs</T>
      <T x={30} y={118} fill={MUTED}>RTX 5090,</T>
      <T x={30} y={132} fill={MUTED}>Triton 3.6</T>
      <rect x={110} y={40} width={256 * s} height={64 * s} fill={SOFT} stroke={INK} />
      <T x={110} y={30} fill={INK} weight={600}>wgmma, largest shape</T>
      <T x={110} y={166}>64 × 256 · 16,384 outputs per instruction · H100, hand-written PTX</T>
      <T x={110} y={182} fill={MUTED}>both drawn to the same scale</T>
    </svg>
  );
}

/** A 64 x 128 tile cut into 16 x 8 instruction blocks. */
export function TileCoverageDiagram() {
  const s = 3.4;
  const bw = 8 * s, bh = 16 * s;
  return (
    <svg viewBox="0 0 520 290" className="w-full max-w-[520px] mx-auto block" role="img"
      aria-label="A 64 by 128 tile is 4 rows and 16 columns of 16 by 8 blocks, 64 blocks in all">
      <T x={40} y={20} fill={INK} weight={600}>one 64 × 128 tile of C</T>
      {Array.from({ length: 64 }, (_, i) => {
        const r = Math.floor(i / 16), c = i % 16;
        return <rect key={i} x={40 + c * bw} y={30 + r * bh} width={bw} height={bh} fill={i === 0 ? INK : PAPER} stroke={MUTED} strokeWidth={0.6} />;
      })}
      <rect x={40} y={30} width={16 * bw} height={4 * bh} fill="none" stroke={INK} />
      <T x={32} y={30 + 2 * bh} anchor="end">64</T>
      <T x={40 + 8 * bw} y={30 + 4 * bh + 16} anchor="middle">128</T>
      <T x={40} y={278} fill={MUTED}>dark block = one mma instruction · 4 × 16 = 64 instructions per 16-deep slice of k</T>
    </svg>
  );
}

/** Loading and computing in turn, against loading ahead. Schematic. */
export function PipelineDiagram() {
  const k = 1.9;
  const load = (x: number, y: number, label: string) => (
    <g key={`l${x}${y}`}>
      <rect x={x} y={y} width={50 * k} height={18} fill={PAPER} stroke={INK} />
      <T x={x + 25 * k} y={y + 13} anchor="middle" size={9}>{label}</T>
    </g>
  );
  const comp = (x: number, y: number, label: string) => (
    <g key={`c${x}${y}`}>
      <rect x={x} y={y} width={30 * k} height={18} fill={INK} />
      <T x={x + 15 * k} y={y + 13} anchor="middle" size={9} fill={PAPER}>{label}</T>
    </g>
  );
  const x0 = 110;
  return (
    <svg viewBox="0 0 760 250" className="w-full block" role="img"
      aria-label="With one stage loads and tensor core work alternate. With three stages loads run ahead and tensor core work is back to back">
      <T x={10} y={18} fill={INK} weight={600}>num_stages = 1</T>
      <T x={10} y={52} fill={MUTED}>one program</T>
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          {load(x0 + i * 80 * k, 38, `load ${i + 1}`)}
          {comp(x0 + i * 80 * k + 50 * k, 38, `mul ${i + 1}`)}
        </g>
      ))}
      <T x={x0} y={76} fill={MUTED}>the tensor core waits during every load</T>

      <T x={10} y={122} fill={INK} weight={600}>num_stages = 3</T>
      <T x={10} y={150} fill={MUTED}>loads</T>
      {[0, 1, 2, 3].map((i) => load(x0 + i * 30 * k, 136 + (i % 2) * 22, `load ${i + 1}`))}
      <T x={10} y={206} fill={MUTED}>tensor core</T>
      {[0, 1, 2, 3].map((i) => comp(x0 + 50 * k + i * 30 * k, 192, `mul ${i + 1}`))}
      <T x={x0} y={232} fill={MUTED}>the next chunks are already on their way, so the multiplies run back to back</T>
      <T x={750} y={18} anchor="end" fill={MUTED}>schematic, not to scale</T>
    </svg>
  );
}

/** Why ten queued calls hide the cost of starting a kernel. Schematic. */
export function LaunchDiagram() {
  const lw = 16, kw = 110;
  return (
    <svg viewBox="0 0 760 250" className="w-full block" role="img"
      aria-label="Timed one at a time, each measurement includes the launch. Queued back to back, launches overlap with GPU work">
      <T x={10} y={18} fill={INK} weight={600}>one call per measurement</T>
      <T x={10} y={48} fill={MUTED}>Python</T>
      <T x={10} y={76} fill={MUTED}>GPU</T>
      {[0, 1, 2].map((i) => {
        const x = 90 + i * (lw + kw + 40);
        return (
          <g key={i}>
            <rect x={x} y={36} width={lw} height={18} fill={PAPER} stroke={INK} />
            <rect x={x + lw} y={64} width={kw} height={18} fill={INK} />
            <line x1={x} y1={94} x2={x + lw + kw} y2={94} stroke={MUTED} />
            <line x1={x} y1={90} x2={x} y2={98} stroke={MUTED} />
            <line x1={x + lw + kw} y1={90} x2={x + lw + kw} y2={98} stroke={MUTED} />
            <T x={x + (lw + kw) / 2} y={108} anchor="middle" fill={MUTED} size={9}>clock: launch + kernel</T>
          </g>
        );
      })}
      <T x={10} y={146} fill={INK} weight={600}>ten calls queued back to back (three shown)</T>
      <T x={10} y={176} fill={MUTED}>Python</T>
      <T x={10} y={204} fill={MUTED}>GPU</T>
      {[0, 1, 2].map((i) => <rect key={i} x={90 + i * (lw + 4)} y={164} width={lw} height={18} fill={PAPER} stroke={INK} />)}
      {[0, 1, 2].map((i) => <rect key={i} x={90 + lw + i * kw} y={192} width={kw - 2} height={18} fill={INK} />)}
      <line x1={90} y1={222} x2={90 + lw + 3 * kw} y2={222} stroke={MUTED} />
      <line x1={90} y1={218} x2={90} y2={226} stroke={MUTED} />
      <line x1={90 + lw + 3 * kw} y1={218} x2={90 + lw + 3 * kw} y2={226} stroke={MUTED} />
      <T x={90 + (lw + 3 * kw) / 2} y={238} anchor="middle" fill={MUTED} size={9}>clock: one launch + three kernels · the other launches hide behind GPU work</T>
      <T x={750} y={18} anchor="end" fill={MUTED}>schematic, not to scale</T>
    </svg>
  );
}

/* ── interactive: tile orders ── */

const GRID = 8;
const BATCH = 16;

function hilbertD2xy(side: number, dIn: number): [number, number] {
  let x = 0, y = 0, d = dIn;
  for (let s = 1; s < side; s *= 2) {
    const rx = 1 & (d >> 1);
    const ry = 1 & (d ^ rx);
    if (ry === 0) {
      if (rx === 1) { x = s - 1 - x; y = s - 1 - y; }
      [x, y] = [y, x];
    }
    x += s * rx;
    y += s * ry;
    d >>= 2;
  }
  return [x, y];
}

function groupedOrder(groupM: number): [number, number][] {
  const out: [number, number][] = [];
  for (let first = 0; first < GRID; first += groupM)
    for (let n = 0; n < GRID; n++)
      for (let m = first; m < Math.min(first + groupM, GRID); m++) out.push([m, n]);
  return out;
}

type OrderKey = "row" | "grouped" | "column" | "hilbert";
const ORDERS: Record<OrderKey, { label: string; build: () => [number, number][] }> = {
  row: { label: "row by row", build: () => groupedOrder(1) },
  grouped: { label: "grouped, bands of 4", build: () => groupedOrder(4) },
  column: { label: "column by column", build: () => groupedOrder(GRID) },
  hilbert: {
    label: "Hilbert curve",
    build: () => Array.from({ length: GRID * GRID }, (_, d) => {
      const [x, y] = hilbertD2xy(GRID, d);
      return [y, x] as [number, number];
    }),
  },
};

/** Pick an order, step through batches, and count the strips of A and B in use. */
export function TileOrderExplorer({ only }: { only?: OrderKey[] }) {
  const keys = only ?? (Object.keys(ORDERS) as OrderKey[]);
  const [kind, setKind] = useState<OrderKey>(keys[0]);
  const [batch, setBatch] = useState(0);
  const [playing, setPlaying] = useState(false);
  const batches = (GRID * GRID) / BATCH;

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setBatch((b) => (b + 1) % batches), 900);
    return () => clearInterval(id);
  }, [playing, batches]);

  const order = ORDERS[kind].build();
  const running = order.slice(batch * BATCH, (batch + 1) * BATCH);
  const rowsUsed = new Set(running.map(([m]) => m));
  const colsUsed = new Set(running.map(([, n]) => n));
  const c = 34, ox = 44, oy = 44;
  const centre = ([m, n]: [number, number]) => `${ox + n * c + c / 2},${oy + m * c + c / 2}`;

  return (
    <div className="grid md:grid-cols-[auto_1fr] gap-6 items-start">
      <svg viewBox={`0 0 ${ox + GRID * c + 12} ${oy + GRID * c + 12}`} className="w-full max-w-[340px] block" role="img"
        aria-label={`Tiles numbered in ${ORDERS[kind].label} order, with the running batch highlighted`}>
        <T x={ox + (GRID * c) / 2} y={12} anchor="middle" fill={MUTED} size={9}>strips of B in use</T>
        <T x={10} y={oy + (GRID * c) / 2} anchor="middle" fill={MUTED} size={9}>A</T>
        {Array.from({ length: GRID }, (_, i) => (
          <g key={i}>
            <rect x={ox + i * c + 4} y={20} width={c - 8} height={14} fill={colsUsed.has(i) ? MUTED : TRACK} />
            <rect x={20} y={oy + i * c + 4} width={14} height={c - 8} fill={rowsUsed.has(i) ? MUTED : TRACK} />
          </g>
        ))}
        {order.map(([m, n], id) => {
          const on = id >= batch * BATCH && id < (batch + 1) * BATCH;
          return (
            <g key={id}>
              <rect x={ox + n * c} y={oy + m * c} width={c} height={c} fill={on ? INK : PAPER} stroke={RULE} />
              <T x={ox + n * c + c / 2} y={oy + m * c + c / 2 + 4} anchor="middle" size={10} fill={on ? PAPER : MUTED}>{id}</T>
            </g>
          );
        })}
        <polyline points={order.map(centre).join(" ")} fill="none" stroke={MUTED} strokeWidth={1.5} opacity={0.55} />
      </svg>

      <div>
        <Toggle
          options={keys.map((k) => ({ key: k, label: ORDERS[k].label }))}
          value={kind}
          onChange={(k) => { setKind(k); setBatch(0); }}
        />
        <div className="flex items-center gap-2 mt-4">
          <button
            onClick={() => setPlaying((p) => !p)}
            className="px-4 py-1.5 text-xs font-mono font-semibold uppercase tracking-wider border border-[#2a1c0d] bg-[#2a1c0d] text-white hover:bg-[#41301c] transition-colors"
          >
            {playing ? "Pause" : "Run"}
          </button>
          <button
            onClick={() => setBatch((b) => (b + batches - 1) % batches)}
            className="px-3 py-1.5 text-xs font-mono uppercase tracking-wider border border-[#cfc09e] text-[#5e4a30] hover:border-[#967f5e] hover:text-[#2a1c0d] transition-colors"
          >
            ‹ Prev
          </button>
          <button
            onClick={() => setBatch((b) => (b + 1) % batches)}
            className="px-3 py-1.5 text-xs font-mono uppercase tracking-wider border border-[#cfc09e] text-[#5e4a30] hover:border-[#967f5e] hover:text-[#2a1c0d] transition-colors"
          >
            Next ›
          </button>
          <span className="text-xs text-[#967f5e] font-mono">batch {batch + 1}/{batches}</span>
        </div>
        <div className="mt-4 text-sm text-[#2a1c0d] font-mono space-y-1">
          <div>programs {batch * BATCH} to {(batch + 1) * BATCH - 1} are running</div>
          <div>strips of A in use: {rowsUsed.size}</div>
          <div>strips of B in use: {colsUsed.size}</div>
          <div className="font-semibold">different strips in flight: {rowsUsed.size + colsUsed.size}</div>
        </div>
        <p className="text-xs text-[#967f5e] mt-3 leading-relaxed">
          Each cell is one tile of C and its number is the order it runs in. The faint line is
          the path through the tiles. The small bars on the edges light up for every strip of A
          (left) and B (top) that the running batch needs.
        </p>
      </div>
    </div>
  );
}

/* ══════════════════════ charts (measured) ══════════════════════ */

/** Registers per thread needed for the running total. Arithmetic, not a measurement. */
export function RegisterChart() {
  const tiles = [
    { label: "64 × 64", values: 64 * 64 },
    { label: "64 × 128", values: 64 * 128 },
    { label: "128 × 128", values: 128 * 128 },
    { label: "128 × 256", values: 128 * 256 },
    { label: "256 × 256", values: 256 * 256 },
  ];
  const max = 540, limit = 255;
  const bar = (name: string, v: number, kind: "filled" | "hollow") => (
    <div className="flex items-center gap-3">
      <div className="w-16 text-[10px] font-mono text-[#967f5e] shrink-0">{name}</div>
      <div className="flex-1 h-4 bg-[#f3eadb] relative">
        <div
          title={`${name}: ${v} registers per thread`}
          className="h-full border-2 border-[#2a1c0d]"
          style={{ width: `${Math.min(100, (v / max) * 100)}%`, background: kind === "filled" ? INK : PAPER }}
        />
        <div className="absolute top-0 bottom-0 border-l border-dashed border-[#2a1c0d]" style={{ left: `${(limit / max) * 100}%` }} />
      </div>
      <div className="w-24 text-right text-[11px] font-mono text-[#2a1c0d] shrink-0">{v}{v > limit ? "  over" : ""}</div>
    </div>
  );
  return (
    <div>
      <div className="mb-3"><Legend items={[{ kind: "filled", label: "4 warps (128 threads)" }, { kind: "hollow", label: "8 warps (256 threads)" }]} /></div>
      <div className="space-y-3">
        {tiles.map((t) => (
          <div key={t.label}>
            <div className="text-[11px] font-mono text-[#2a1c0d] mb-1">tile {t.label} · {t.values.toLocaleString()} running totals</div>
            <div className="space-y-1">
              {bar("4 warps", t.values / 128, "filled")}
              {bar("8 warps", t.values / 256, "hollow")}
            </div>
          </div>
        ))}
      </div>
      <div className="text-[11px] font-mono text-[#967f5e] mt-3">dashed line = 255 registers, the most one thread can have</div>
    </div>
  );
}

/** Top settings from the sweep at N = 4096 (single quick pass). */
export function SweepChart() {
  const top = [
    ["64 × 128, BK 32, 4 warps", 214.1, 205.0],
    ["128 × 64, BK 32, 4 warps", 213.5, 202.1],
    ["64 × 128, BK 64, 4 warps", 212.2, 200.0],
    ["128 × 64, BK 64, 4 warps", 211.6, 204.9],
  ] as const;
  return (
    <DotRows
      min={196} max={216} ticks={[196, 200, 204, 208, 212, 216]} unit=""
      legend={[{ kind: "hollow", label: "1 stage (pipelining off)" }, { kind: "filled", label: "3 stages" }]}
      rows={top.map(([label, on, off]) => ({
        label,
        marks: [{ v: off, kind: "hollow" as const, name: "1 stage" }, { v: on, kind: "filled" as const, name: "3 stages" }],
        note: `${off} → ${on} TFLOPS`,
      }))}
    />
  );
}

/** Pipelining off against on, same tile, paired rounds from final.py. */
export function StagesChart() {
  return (
    <DotRows
      min={86} max={102} ticks={[86, 90, 94, 98, 102]} refLine={100}
      legend={[{ kind: "hollow", label: "num_stages = 1" }, { kind: "filled", label: "num_stages = 3" }]}
      rows={[
        { label: "N = 4096", marks: [{ v: 95.1, kind: "hollow", name: "1 stage" }, { v: 99.8, kind: "filled", name: "3 stages" }] },
        { label: "N = 8192", marks: [{ v: 88.3, kind: "hollow", name: "1 stage" }, { v: 92.1, kind: "filled", name: "3 stages" }] },
      ]}
    />
  );
}

/** Size of one fp16 matrix. Arithmetic: N * N * 2 bytes. */
export function MatrixSizeChart() {
  const rows = [[2048, 8], [4096, 32], [8192, 128], [16384, 512]] as const;
  const L2 = 96;                               // MB, reported by the CUDA driver
  const l2Left = `${(L2 / 512) * 100}%`;
  return (
    <div>
      <div className="space-y-1.5">
        {rows.map(([n, mb]) => (
          <div key={n} className="flex items-center gap-3">
            <div className="w-24 text-[11px] font-mono text-[#5e4a30] shrink-0">N = {n}</div>
            <div className="flex-1 h-5 bg-[#f3eadb] relative">
              <div title={`N = ${n}: ${mb} MB per matrix`} className="h-full bg-[#2a1c0d]" style={{ width: `${(mb / 512) * 100}%`, minWidth: 3 }} />
              <div className="absolute -top-1 -bottom-1 border-l-2 border-dashed border-[#967f5e]" style={{ left: l2Left }} />
            </div>
            <div className="w-28 sm:w-52 text-right text-[11px] font-mono text-[#2a1c0d] shrink-0">
              {mb} MB<span className="hidden sm:inline text-[#967f5e]"> · all three: {3 * mb} MB</span>
            </div>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-3 mt-1">
        <div className="w-24 shrink-0" />
        <div className="flex-1 relative h-4">
          <span className="absolute text-[10px] font-mono text-[#967f5e] pl-1.5" style={{ left: l2Left }}>L2 cache: 96 MB</span>
        </div>
        <div className="w-28 sm:w-52 shrink-0" />
      </div>
    </div>
  );
}

/** One fixed configuration at every size: N known at compile time against N passed at run time. */
export function FixedConfigChart() {
  const row = (n: number, runtimeN: number, constN: number): DotRow => ({
    label: `N = ${n}`,
    marks: [
      { name: "compiled once, N at run time", v: runtimeN, kind: "hollow" },
      { name: "N known at compile time", v: constN, kind: "filled" },
    ],
    note: `${runtimeN}% · ${constN}%`,
  });
  return (
    <DotRows
      min={88} max={104} ticks={[88, 92, 96, 100, 104]} refLine={100}
      legend={[
        { kind: "hollow", label: "compiled once, N at run time" },
        { kind: "filled", label: "N known at compile time" },
      ]}
      rows={[
        row(1024, 90.6, 89.7),
        row(2048, 97.8, 99.2),
        row(4096, 99.5, 101.2),
        row(8192, 100.5, 102.4),
        row(16384, 98.5, 100.4),
      ]}
    />
  );
}

/** Speed against band height GROUP_M, at two sizes (20 paired rounds). */
export function GroupSweepChart() {
  return (
    <LineChart
      xLabels={["1", "8", "16", "32", "64", "128"]}
      xTitle="GROUP_M (rows of tiles per band)"
      yMin={92} yMax={104} yTicks={[92, 94, 96, 98, 100, 102, 104]} yUnit="%"
      refY={100} refLabel="cuBLAS"
      series={[
        { name: "N = 8192", kind: "filled", values: [93.8, 98.4, 101.0, 102.1, 102.7, 94.6] },
        { name: "N = 4096", kind: "hollow", values: [98.6, 98.7, 98.8, 98.9, 98.9, 98.9] },
      ]}
    />
  );
}

/** One call per measurement against ten back to back, Kernel 6 at N = 4096. */
export function LaunchChart() {
  return (
    <DotRows
      min={98} max={102} ticks={[98, 99, 100, 101, 102]} refLine={100}
      legend={[{ kind: "hollow", label: "one call per measurement" }, { kind: "filled", label: "ten calls back to back" }]}
      rows={[
        { label: "N = 4096", marks: [{ v: 98.9, kind: "hollow", name: "single" }, { v: 99.7, kind: "filled", name: "back to back" }] },
        { label: "N = 8192", marks: [{ v: 101.4, kind: "hollow", name: "single" }, { v: 101.6, kind: "filled", name: "back to back" }] },
      ]}
    />
  );
}

/** Before and after telling the compiler N. */
export function ConstNChart() {
  return (
    <DotRows
      min={98} max={104} ticks={[98, 99, 100, 101, 102, 103, 104]} refLine={100}
      legend={[{ kind: "hollow", label: "N passed at run time" }, { kind: "filled", label: "N known at compile time" }]}
      rows={[
        { label: "N = 4096", marks: [{ v: 99.7, kind: "hollow", name: "runtime N" }, { v: 101.3, kind: "filled", name: "compile-time N" }] },
        { label: "N = 8192", marks: [{ v: 101.6, kind: "hollow", name: "runtime N" }, { v: 103.2, kind: "filled", name: "compile-time N" }] },
      ]}
    />
  );
}

/** Grouped (band of 64) against Hilbert at three sizes. */
export function HilbertChart() {
  return (
    <DotRows
      min={94} max={104} ticks={[94, 96, 98, 100, 102, 104]} refLine={100}
      legend={[{ kind: "hollow", label: "grouped, GROUP_M = 64" }, { kind: "filled", label: "Hilbert curve" }]}
      rows={[
        { label: "N = 4096", marks: [{ v: 101.2, kind: "hollow", name: "grouped" }, { v: 101.3, kind: "filled", name: "Hilbert" }], note: "101.2% · 101.3%" },
        { label: "N = 8192", marks: [{ v: 103.2, kind: "hollow", name: "grouped" }, { v: 102.4, kind: "filled", name: "Hilbert" }], note: "103.2% · 102.4%" },
        { label: "N = 16384", marks: [{ v: 95.9, kind: "hollow", name: "grouped" }, { v: 100.6, kind: "filled", name: "Hilbert" }], note: "95.9% · 100.6%" },
      ]}
    />
  );
}

/** Every kernel in one session (final.py, 10 paired rounds, back-to-back timing). */
const LADDER = [
  { name: "Kernel 1 · no tensor cores", n4096: 11.8, n8192: 10.7 },
  { name: "Kernel 2 · compiler-found tf32", n4096: 62.0, n8192: 49.3 },
  { name: "Kernel 3 · tl.dot", n4096: 199.3, n8192: 154.5 },
  { name: "Kernel 4 · tuned tile, pipelining off", n4096: 197.5, n8192: 186.0 },
  { name: "Kernel 5 · pipelining on", n4096: 207.1, n8192: 194.2 },
  { name: "Kernel 6 · grouped tile order", n4096: 207.2, n8192: 214.5 },
  { name: "Kernel 7 · N known at compile time", n4096: 210.3, n8192: 217.3 },
  { name: "Kernel 8 · Hilbert tile order", n4096: 210.3, n8192: 215.3 },
];
const LADDER_CUBLAS = { n4096: 207.5, n8192: 210.7 };

export function LadderChart({ upTo }: { upTo?: number }) {
  const [size, setSize] = useState<"n4096" | "n8192">("n8192");
  const base = LADDER_CUBLAS[size];
  const max = 230;
  const rows = upTo ? LADDER.slice(0, upTo) : LADDER;
  return (
    <div>
      <div className="mb-4">
        <Toggle options={[{ key: "n4096", label: "N = 4096" }, { key: "n8192", label: "N = 8192" }]} value={size} onChange={setSize} />
      </div>
      <div className="space-y-1.5">
        {rows.map((k) => {
          const v = k[size];
          return (
            <div key={k.name} className="flex items-center gap-3">
              <div className="w-44 sm:w-64 text-[11px] font-mono text-[#5e4a30] shrink-0">{k.name}</div>
              <div className="flex-1 h-6 bg-[#f3eadb] relative">
                <div
                  title={`${k.name}: ${v} TFLOPS, ${((v / base) * 100).toFixed(1)}% of cuBLAS`}
                  className="h-full border-2 border-[#2a1c0d]"
                  style={{ width: `${(v / max) * 100}%`, background: v >= base ? INK : MUTED }}
                />
                <div className="absolute top-0 bottom-0 border-l border-dashed border-[#2a1c0d]" style={{ left: `${(base / max) * 100}%` }} />
              </div>
              <div className="w-28 text-right text-[11px] font-mono text-[#2a1c0d] shrink-0">
                {v.toFixed(1)} · {((v / base) * 100).toFixed(1)}%
              </div>
            </div>
          );
        })}
      </div>
      <div className="text-[11px] font-mono text-[#967f5e] mt-3">
        TFLOPS and % of cuBLAS · dashed line = cuBLAS at {base.toFixed(1)} TFLOPS · dark bars are at or above it
      </div>
    </div>
  );
}

/** Final results (final.py): 20 paired rounds per size. */
const FINAL = [
  { n: 512, cublas: 46.9, ours: 28.2, b2b: 60.1, b2bWorst: 58.7, single: 82.1, singleWorst: 80.7, wCublas: 252, wOurs: 184 },
  { n: 1024, cublas: 144.3, ours: 143.4, b2b: 99.3, b2bWorst: 99.0, single: 85.7, singleWorst: 82.9, wCublas: 387, wOurs: 364 },
  { n: 2048, cublas: 172.0, ours: 185.4, b2b: 107.8, b2bWorst: 107.3, single: 104.2, singleWorst: 103.7, wCublas: 475, wOurs: 575 },
  { n: 4096, cublas: 203.8, ours: 206.6, b2b: 101.4, b2bWorst: 101.1, single: 100.6, singleWorst: 100.5, wCublas: 575, wOurs: 575 },
  { n: 8192, cublas: 209.2, ours: 218.4, b2b: 104.4, b2bWorst: 104.3, single: 103.3, singleWorst: 103.2, wCublas: 575, wOurs: 575 },
  { n: 16384, cublas: 212.6, ours: 219.9, b2b: 103.4, b2bWorst: 103.4, single: 103.4, singleWorst: 103.3, wCublas: 575, wOurs: 575 },
];

/** TFLOPS against matrix size, cuBLAS and the tuned Triton kernel. */
export function SpeedVsSizeChart() {
  return (
    <LineChart
      xLabels={FINAL.map((r) => String(r.n))}
      xTitle="N (square matrices, fp16)"
      yMin={0} yMax={240} yTicks={[0, 60, 120, 180, 240]} yUnit=""
      series={[
        { name: "Triton kernel", kind: "filled", values: FINAL.map((r) => r.ours) },
        { name: "cuBLAS", kind: "hollow", values: FINAL.map((r) => r.cublas) },
      ]}
    />
  );
}

/** Percent of cuBLAS at each size, both timing methods, with the worst round. */
export function FinalChart() {
  const max = 115;
  const bar = (label: string, v: number, worst: number) => (
    <div className="flex items-center gap-3">
      <div className="w-24 text-[11px] font-mono text-[#5e4a30] shrink-0">{label}</div>
      <div className="flex-1 h-5 bg-[#f3eadb] relative">
        <div
          title={`${label}: median ${v}%, worst round ${worst}%`}
          className="h-full border-2 border-[#2a1c0d]"
          style={{ width: `${(v / max) * 100}%`, background: v >= 100 ? INK : MUTED }}
        />
        <div className="absolute top-0 bottom-0 border-l border-dashed border-[#2a1c0d]" style={{ left: `${(100 / max) * 100}%` }} />
      </div>
      <div className="w-40 text-right text-[11px] font-mono text-[#2a1c0d] shrink-0">
        {v.toFixed(1)}% <span className="text-[#967f5e]">worst {worst.toFixed(1)}%</span>
      </div>
    </div>
  );
  return (
    <div className="space-y-4">
      {FINAL.map((r) => (
        <div key={r.n}>
          <div className="text-xs font-semibold text-[#2a1c0d] mb-1.5">N = {r.n}</div>
          <div className="space-y-1">
            {bar("back-to-back", r.b2b, r.b2bWorst)}
            {bar("single call", r.single, r.singleWorst)}
          </div>
        </div>
      ))}
      <div className="text-[11px] font-mono text-[#967f5e]">dashed line = cuBLAS (100%) · dark bars beat it · worst = slowest of 20 rounds</div>
    </div>
  );
}

/** Power drawn while each kernel runs. */
export function PowerChart() {
  const max = 620, cap = 575;
  const bar = (name: string, w: number, kind: "filled" | "hollow") => (
    <div className="flex items-center gap-3">
      <div className="w-16 text-[10px] font-mono text-[#967f5e] shrink-0">{name}</div>
      <div className="flex-1 h-4 bg-[#f3eadb] relative">
        <div title={`${name}: ${w} W`} className="h-full border-2 border-[#2a1c0d]" style={{ width: `${(w / max) * 100}%`, background: kind === "filled" ? INK : PAPER }} />
        <div className="absolute top-0 bottom-0 border-l border-dashed border-[#2a1c0d]" style={{ left: `${(cap / max) * 100}%` }} />
      </div>
      <div className="w-16 text-right text-[11px] font-mono text-[#2a1c0d] shrink-0">{w} W</div>
    </div>
  );
  return (
    <div>
      <div className="mb-3"><Legend items={[{ kind: "hollow", label: "cuBLAS" }, { kind: "filled", label: "Triton kernel" }]} /></div>
      <div className="space-y-3">
        {FINAL.map((r) => (
          <div key={r.n}>
            <div className="text-[11px] font-mono text-[#2a1c0d] mb-1">N = {r.n}</div>
            <div className="space-y-1">
              {bar("cuBLAS", r.wCublas, "hollow")}
              {bar("Triton", r.wOurs, "filled")}
            </div>
          </div>
        ))}
      </div>
      <div className="text-[11px] font-mono text-[#967f5e] mt-3">dashed line = 575 W, the power cap nvidia-smi reports for this card</div>
    </div>
  );
}

/** Nsight Systems: kernel durations recorded by the driver, 33 runs each. */
const NSYS = [
  { n: 2048, cublas: [96768, 97504, 99968], ours: [87840, 88512, 91712] },
  { n: 4096, cublas: [621729, 627938, 636801], ours: [615553, 618753, 626338] },
  { n: 8192, cublas: [4794155, 4985163, 5073835], ours: [4688138, 4811883, 4870251] },
];

export function NsysChart() {
  const min = 88, max = 104;
  const pos = (v: number) => ((v - min) / (max - min)) * 100;
  const fmt = (ns: number) => (ns >= 1e6 ? `${(ns / 1e6).toFixed(2)} ms` : `${(ns / 1e3).toFixed(1)} µs`);
  const row = (name: string, [lo, med, hi]: number[], base: number, kind: "filled" | "hollow") => {
    const p = (v: number) => (v / base) * 100;
    return (
      <div className="flex items-center gap-3">
        <div className="w-16 text-[10px] font-mono text-[#967f5e] shrink-0">{name}</div>
        <div className="flex-1 h-5 relative border-b border-[#dccfb2]">
          <div className="absolute top-0 bottom-0 border-l border-dashed border-[#2a1c0d]" style={{ left: `${pos(100)}%` }} />
          <div className="absolute top-1/2 h-[2px] bg-[#967f5e]" style={{ left: `${pos(p(lo))}%`, width: `${pos(p(hi)) - pos(p(lo))}%` }} />
          <div
            title={`${name}: median ${fmt(med)}, fastest ${fmt(lo)}, slowest ${fmt(hi)}`}
            className="absolute top-1/2 w-3 h-3 -mt-1.5 -ml-1.5 rounded-full border-2 border-[#2a1c0d]"
            style={{ left: `${pos(p(med))}%`, background: kind === "filled" ? INK : PAPER }}
          />
        </div>
        <div className="w-28 text-right text-[11px] font-mono text-[#2a1c0d] shrink-0">{fmt(med)}</div>
      </div>
    );
  };
  return (
    <div>
      <div className="mb-3"><Legend items={[{ kind: "hollow", label: "cuBLAS kernel" }, { kind: "filled", label: "Triton kernel" }]} /></div>
      <div className="space-y-3">
        {NSYS.map((r) => (
          <div key={r.n}>
            <div className="text-[11px] font-mono text-[#2a1c0d] mb-1">
              N = {r.n} · Triton kernel takes {((r.ours[1] / r.cublas[1]) * 100).toFixed(1)}% of the cuBLAS time
            </div>
            <div className="space-y-1">
              {row("cuBLAS", r.cublas, r.cublas[1], "hollow")}
              {row("Triton", r.ours, r.cublas[1], "filled")}
            </div>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-3 mt-1">
        <div className="w-16 shrink-0" />
        <div className="flex-1 relative h-4">
          {[88, 92, 96, 100, 104].map((t) => (
            <span key={t} className="absolute text-[10px] font-mono text-[#967f5e] -translate-x-1/2" style={{ left: `${pos(t)}%` }}>{t}%</span>
          ))}
        </div>
        <div className="w-28 shrink-0" />
      </div>
      <div className="text-[11px] font-mono text-[#967f5e] mt-2">
        kernel time as % of the cuBLAS median · further left is faster · dot = median, line = fastest to slowest of 33 runs
      </div>
    </div>
  );
}
