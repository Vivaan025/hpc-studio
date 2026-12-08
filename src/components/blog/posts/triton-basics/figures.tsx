"use client";

/*
 * Diagrams and exercises for the "Triton matmul from the ground up" post.
 *
 * Everything here is schematic: small matrices and round numbers chosen to
 * explain an idea, not measurements. Colours are the site's own inks, and a
 * highlighted cell is always told apart by its fill as well as a label.
 */

import { useId, useState } from "react";

const INK = "#2a1c0d";
const BODY = "#5e4a30";
const MUTED = "#967f5e";
const RULE = "#dccfb2";
const SOFT = "#ebe0ca";
const PAPER = "#f7f0e1";
const MONO = "JetBrains Mono, monospace";

/* The four fills a cell can have, lightest to darkest. */
const tone = {
  plain: "bg-[#f7f0e1] border-[#cbbb98] text-[#5e4a30]",
  soft: "bg-[#ebe0ca] border-[#2a1c0d] text-[#2a1c0d]",
  mid: "bg-[#dccfb2] border-[#2a1c0d] text-[#2a1c0d]",
  dark: "bg-[#2a1c0d] border-[#2a1c0d] text-[#f7f0e1]",
} as const;

/* ── tiny shared pieces ── */

function Grid({ rows, cols, cell }: {
  rows: number; cols: number; cell: (r: number, c: number) => React.ReactNode;
}) {
  return (
    <div className="inline-grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${cols}, auto)` }}>
      {Array.from({ length: rows * cols }, (_, i) => cell(Math.floor(i / cols), i % cols))}
    </div>
  );
}

function Labeled({ name, dims, children }: { name: string; dims: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="text-xs font-mono font-semibold text-[#2a1c0d]">{name}</div>
      {children}
      <div className="text-[11px] font-mono text-[#967f5e]">{dims}</div>
    </div>
  );
}

const Sym = ({ children }: { children: React.ReactNode }) => (
  <div className="font-mono text-base text-[#2a1c0d]">{children}</div>
);

function Toggle({ options, value, onChange }: {
  options: string[]; value: number; onChange: (i: number) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o, i) => (
        <button
          key={o}
          onClick={() => onChange(i)}
          aria-pressed={value === i}
          className={`px-3 py-1 text-[11px] font-mono border border-[#2a1c0d] transition-colors ${value === i ? "bg-[#2a1c0d] text-[#f7f0e1]" : "text-[#2a1c0d] hover:bg-[#ebe0ca]"}`}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

/* A readout line under an interactive figure. */
const Readout = ({ children }: { children: React.ReactNode }) => (
  <div className="mt-4 border-l-2 border-[#2a1c0d] pl-3 font-mono text-xs text-[#2a1c0d] leading-relaxed space-y-0.5 whitespace-pre-wrap">
    {children}
  </div>
);

function ST({ x, y, children, anchor = "middle", size = 10, fill = BODY, weight = 400 }: {
  x: number; y: number; children: React.ReactNode;
  anchor?: "start" | "middle" | "end"; size?: number; fill?: string; weight?: number;
}) {
  return (
    <text x={x} y={y} textAnchor={anchor} fontSize={size} fontFamily={MONO} fill={fill} fontWeight={weight}>
      {children}
    </text>
  );
}

/* A small bracketed matrix, for showing index arithmetic. */
function Mat({ rows, dark = false }: { rows: (number | string)[][]; dark?: boolean }) {
  return (
    <div className="inline-block border-x-2 border-[#2a1c0d] px-2 py-1 align-middle">
      <div className="inline-grid gap-x-3 gap-y-1" style={{ gridTemplateColumns: `repeat(${rows[0].length}, auto)` }}>
        {rows.flat().map((v, i) => (
          <span key={i} className={`font-mono text-xs text-center ${dark ? "font-semibold text-[#2a1c0d]" : "text-[#5e4a30]"}`}>{v}</span>
        ))}
      </div>
    </div>
  );
}

/* ══════════════════════ part 1 ══════════════════════ */

/** A (4 x 3) times B (3 x 4) gives C (4 x 4). Pick an element of C to see what it reads. */
export function ShapesDiagram() {
  const [sel, setSel] = useState({ i: 0, j: 0 });
  const box = "w-6 h-6 sm:w-9 sm:h-9 border";
  return (
    <div>
      <div className="flex items-center justify-center gap-2 sm:gap-4">
        <Labeled name="A" dims="4 × 3">
          <Grid rows={4} cols={3} cell={(r, c) => (
            <div key={`${r}-${c}`} className={`${box} ${r === sel.i ? tone.soft : tone.plain}`} />
          )} />
        </Labeled>
        <Sym>×</Sym>
        <Labeled name="B" dims="3 × 4">
          <Grid rows={3} cols={4} cell={(r, c) => (
            <div key={`${r}-${c}`} className={`${box} ${c === sel.j ? tone.soft : tone.plain}`} />
          )} />
        </Labeled>
        <Sym>=</Sym>
        <Labeled name="C" dims="4 × 4">
          <Grid rows={4} cols={4} cell={(r, c) => {
            const on = r === sel.i && c === sel.j;
            return (
              <button
                key={`${r}-${c}`}
                onClick={() => setSel({ i: r, j: c })}
                aria-label={`C[${r}, ${c}]`}
                aria-pressed={on}
                className={`${box} cursor-pointer ${on ? tone.dark : `${tone.plain} hover:bg-[#ebe0ca]`}`}
              />
            );
          }} />
        </Labeled>
      </div>
      <Readout>
        <div>
          C[{sel.i}, {sel.j}] = A[{sel.i}, 0]·B[0, {sel.j}] + A[{sel.i}, 1]·B[1, {sel.j}] + A[{sel.i}, 2]·B[2, {sel.j}]
        </div>
        <div className="text-[#967f5e]">row {sel.i} of A, paired with column {sel.j} of B</div>
      </Readout>
    </div>
  );
}

/** A 4 x 4 output cut into four 2 x 2 tiles. */
export function OutputTilesDiagram() {
  const [tile, setTile] = useState(0);
  const r0 = Math.floor(tile / 2) * 2;
  const c0 = (tile % 2) * 2;
  return (
    <div>
      <div className="flex justify-center">
        <div className="inline-grid grid-cols-2 gap-2">
          {[0, 1, 2, 3].map((t) => {
            const on = t === tile;
            return (
              <button
                key={t}
                onClick={() => setTile(t)}
                aria-pressed={on}
                aria-label={`Tile ${t}`}
                className={`p-1.5 border-2 cursor-pointer ${on ? "border-[#2a1c0d]" : "border-transparent hover:border-[#cbbb98]"}`}
              >
                <div className="grid grid-cols-2 gap-[3px]">
                  {[0, 1, 2, 3].map((k) => (
                    <div key={k} className={`w-10 h-10 sm:w-14 sm:h-14 border ${on ? tone.dark : tone.plain}`} />
                  ))}
                </div>
                <div className={`font-mono text-[11px] mt-1.5 ${on ? "font-semibold text-[#2a1c0d]" : "text-[#967f5e]"}`}>
                  Tile {t}
                </div>
              </button>
            );
          })}
        </div>
      </div>
      <Readout>
        <div>Tile {tile} computes C[{r0}:{r0 + 2}, {c0}:{c0 + 2}]</div>
        <div className="text-[#967f5e]">rows {r0} to {r0 + 1}, columns {c0} to {c0 + 1}, as one unit of work</div>
      </Readout>
    </div>
  );
}

/** The three blocks of one step: BM x BK times BK x BN gives BM x BN. */
export function TileShapesDiagram() {
  return (
    <svg viewBox="0 0 440 172" className="w-full max-w-[440px] mx-auto block" role="img"
      aria-label="An A tile of BM by BK, times a B tile of BK by BN, gives a C tile of BM by BN">
      {/* A tile */}
      <rect x={60} y={32} width={45} height={90} fill={SOFT} stroke={INK} strokeWidth={1.5} />
      <ST x={82} y={24} fill={MUTED}>BK</ST>
      <ST x={52} y={80} anchor="end" fill={MUTED}>BM</ST>
      <ST x={82} y={142} fill={INK} weight={600} size={11}>A tile</ST>
      <ST x={82} y={158}>BM × BK</ST>
      <ST x={135} y={82} fill={INK} size={16}>×</ST>
      {/* B tile */}
      <rect x={165} y={54} width={90} height={45} fill={SOFT} stroke={INK} strokeWidth={1.5} />
      <ST x={210} y={46} fill={MUTED}>BN</ST>
      <ST x={210} y={142} fill={INK} weight={600} size={11}>B tile</ST>
      <ST x={210} y={158}>BK × BN</ST>
      <ST x={285} y={82} fill={INK} size={16}>=</ST>
      {/* C tile */}
      <rect x={315} y={32} width={90} height={90} fill={INK} stroke={INK} strokeWidth={1.5} />
      <ST x={360} y={24} fill={MUTED}>BN</ST>
      <ST x={413} y={80} anchor="start" fill={MUTED}>BM</ST>
      <ST x={360} y={142} fill={INK} weight={600} size={11}>C tile</ST>
      <ST x={360} y={158}>BM × BN</ST>
    </svg>
  );
}

/** Programs are logical; SMs are physical. Eight SMs stand in for 170. */
export function ProgramsToSMsDiagram() {
  return (
    <div>
      <div className="mx-auto max-w-xs border border-[#2a1c0d] bg-[#ebe0ca] px-4 py-3 text-center">
        <div className="font-mono text-sm font-semibold text-[#2a1c0d]">4,096 output tiles</div>
        <div className="font-mono text-[11px] text-[#5e4a30]">one program per output tile</div>
      </div>
      <div className="text-center font-mono text-[#2a1c0d] my-2" aria-hidden>↓</div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="border border-[#2a1c0d] px-2 py-3 text-center">
            <div className="font-mono text-xs font-semibold text-[#2a1c0d]">SM {i + 1}</div>
            <div className="font-mono text-[10px] text-[#967f5e]">programs</div>
            <div className="font-mono text-xs text-[#2a1c0d] leading-none mt-1" aria-hidden>● ● ●</div>
          </div>
        ))}
      </div>
      <div className="text-center font-mono text-[11px] text-[#967f5e] mt-2">… and 162 more SMs</div>
    </div>
  );
}

/* ══════════════════════ part 2 ══════════════════════ */

/** From a Python function to instructions the card runs. */
export function JitPipelineDiagram() {
  const steps = [
    { top: "Python-like Triton kernel", bottom: "matmul_kernel()" },
    { top: "Triton compiler", bottom: "optimisation and GPU code generation" },
    { top: "GPU machine instructions", bottom: "run on the RTX 5090" },
  ];
  return (
    <div className="flex flex-col items-center">
      {steps.map((s, i) => (
        <div key={s.top} className="flex flex-col items-center w-full">
          {i > 0 && (
            <div className="font-mono text-[11px] text-[#967f5e] my-1.5">
              {i === 1 ? "↓  first call: JIT compilation" : "↓"}
            </div>
          )}
          <div className={`w-full max-w-sm border border-[#2a1c0d] px-4 py-3 text-center ${i === 1 ? "bg-[#ebe0ca]" : ""}`}>
            <div className="font-mono text-xs font-semibold text-[#2a1c0d]">{s.top}</div>
            <div className="font-mono text-[11px] text-[#5e4a30]">{s.bottom}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Sixteen programs on a 4 x 4 grid of tiles. Pick one to see its row and column. */
export function PidMapExplorer() {
  const per = 4;           // tiles per row
  const BM = 64, BN = 64;
  const [pid, setPid] = useState(6);
  const pm = Math.floor(pid / per);
  const pn = pid % per;
  return (
    <div>
      <div className="flex justify-center">
        <Grid rows={4} cols={per} cell={(r, c) => {
          const id = r * per + c;
          const on = id === pid;
          const lit = r === pm || c === pn;
          return (
            <button
              key={id}
              onClick={() => setPid(id)}
              aria-pressed={on}
              aria-label={`Program ${id}`}
              className={`w-12 h-12 sm:w-16 sm:h-16 border font-mono text-xs cursor-pointer ${on ? tone.dark : lit ? tone.soft : `${tone.plain} hover:bg-[#ebe0ca]`}`}
            >
              {id}
            </button>
          );
        }} />
      </div>
      <Readout>
        <div>pid = {pid}</div>
        <div>pid_m = {pid} {"//"} {per} = {pm}   <span className="text-[#967f5e]">(tile row)</span></div>
        <div>pid_n = {pid} % {per} = {pn}   <span className="text-[#967f5e]">(tile column)</span></div>
        <div>owns C[{pm * BM}:{pm * BM + BM}, {pn * BN}:{pn * BN + BN}]</div>
      </Readout>
    </div>
  );
}

/** One program, four trips round the k loop. The output tile never moves; the chunk of k does. */
export function KLoopStepper() {
  const [it, setIt] = useState(0);
  const k0 = it * 32, k1 = k0 + 32;
  const u = 30;            // 32 elements drawn as 30 px
  const ax = 20, bx = 200, cx = 380, top = 30, side = 120;
  const partial = Array.from({ length: it + 1 }, (_, i) => `P${i}`).join(" + ");
  return (
    <div>
      <Toggle options={["k = 0", "k = 1", "k = 2", "k = 3"]} value={it} onChange={setIt} />
      <svg viewBox="0 0 520 190" className="w-full block mt-4" role="img"
        aria-label={`Iteration ${it}: the program loads columns ${k0} to ${k1 - 1} of its rows of A and rows ${k0} to ${k1 - 1} of its columns of B`}>
        {/* A: the tile's rows, all of k */}
        <ST x={ax + side / 2} y={20} fill={INK} weight={600}>A (128 × 128)</ST>
        <rect x={ax} y={top} width={side} height={side} fill={PAPER} />
        <rect x={ax} y={top} width={side} height={60} fill={SOFT} />
        {Array.from({ length: it }, (_, d) => (
          <rect key={d} x={ax + d * u} y={top} width={u} height={60} fill={RULE} stroke={MUTED} strokeWidth={0.5} />
        ))}
        <rect x={ax + it * u} y={top} width={u} height={60} fill={INK} />
        <rect x={ax} y={top} width={side} height={side} fill="none" stroke={INK} />
        <ST x={ax + side / 2} y={166} fill={INK}>A[0:64, {k0}:{k1}]</ST>
        <ST x={ax + side / 2} y={180} fill={MUTED}>64 × 32</ST>

        <ST x={170} y={top + 64} fill={INK} size={16}>×</ST>

        {/* B: all of k, the tile's columns */}
        <ST x={bx + side / 2} y={20} fill={INK} weight={600}>B (128 × 128)</ST>
        <rect x={bx} y={top} width={side} height={side} fill={PAPER} />
        <rect x={bx + 60} y={top} width={60} height={side} fill={SOFT} />
        {Array.from({ length: it }, (_, d) => (
          <rect key={d} x={bx + 60} y={top + d * u} width={60} height={u} fill={RULE} stroke={MUTED} strokeWidth={0.5} />
        ))}
        <rect x={bx + 60} y={top + it * u} width={60} height={u} fill={INK} />
        <rect x={bx} y={top} width={side} height={side} fill="none" stroke={INK} />
        <ST x={bx + side / 2} y={166} fill={INK}>B[{k0}:{k1}, 64:128]</ST>
        <ST x={bx + side / 2} y={180} fill={MUTED}>32 × 64</ST>

        <ST x={350} y={top + 64} fill={INK} size={16}>→</ST>

        {/* C: the same tile every time */}
        <ST x={cx + side / 2} y={20} fill={INK} weight={600}>C (128 × 128)</ST>
        <rect x={cx} y={top} width={side} height={side} fill={PAPER} stroke={INK} />
        <rect x={cx + 60} y={top} width={60} height={60} fill={SOFT} stroke={INK} strokeWidth={2} />
        <ST x={cx + 90} y={top + 28} fill={INK} weight={600}>acc</ST>
        <ST x={cx + 90} y={top + 42} fill={INK} size={9}>{it + 1} of 4</ST>
        <ST x={cx + side / 2} y={166} fill={INK}>C[0:64, 64:128]</ST>
        <ST x={cx + side / 2} y={180} fill={MUTED}>same tile every time</ST>
      </svg>

      {/* where we are along k */}
      <div className="grid grid-cols-4 gap-1 mt-3">
        {[0, 1, 2, 3].map((s) => (
          <div
            key={s}
            className={`border px-1 py-1.5 text-center font-mono text-[11px] ${s === it ? tone.dark : s < it ? tone.mid : tone.plain}`}
          >
            k {s * 32}–{s * 32 + 31}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 font-mono text-[10px] text-[#967f5e]">
        <span><span className="inline-block w-2.5 h-2.5 bg-[#2a1c0d] align-middle mr-1" />loading now</span>
        <span><span className="inline-block w-2.5 h-2.5 bg-[#dccfb2] border border-[#967f5e] align-middle mr-1" />already added to acc</span>
        <span><span className="inline-block w-2.5 h-2.5 bg-[#ebe0ca] border border-[#cbbb98] align-middle mr-1" />still to come</span>
      </div>

      <Readout>
        <div>k_offsets = {it} × 32 + [0, 1, …, 31] = [{k0}, {k0 + 1}, …, {k1 - 1}]</div>
        <div>a = A[0:64, {k0}:{k1}]     b = B[{k0}:{k1}, 64:128]</div>
        <div>acc = {partial}{it === 3 ? "   = the finished tile" : ""}</div>
      </Readout>
    </div>
  );
}

/** The same four iterations laid out together, for comparing them at a glance. */
export function AllIterationsDiagram() {
  return (
    <div className="space-y-5">
      {[0, 1, 2, 3].map((it) => {
        const k0 = it * 32, k1 = k0 + 32;
        return (
          <div key={it}>
            <div className="flex items-baseline justify-between mb-1">
              <span className="font-mono text-xs font-semibold text-[#2a1c0d]">Iteration {it}</span>
              <span className="font-mono text-[10px] border border-[#2a1c0d] px-1.5 py-0.5 text-[#2a1c0d]">k = {it}</span>
            </div>
            <div className="font-mono text-[11px] text-[#5e4a30] mb-1.5">
              k_offsets = {it} × 32 + [0, 1, …, 31]
            </div>
            <div className="grid grid-cols-4 gap-1">
              {[0, 1, 2, 3].map((s) => (
                <div key={s} className={`border px-1 py-1 text-center font-mono text-[11px] ${s === it ? tone.dark : tone.plain}`}>
                  {s * 32}–{s * 32 + 31}
                </div>
              ))}
            </div>
            <div className="font-mono text-[11px] text-[#967f5e] mt-1.5">
              loads A[0:64, {k0}:{k1}] and B[{k0}:{k1}, 64:128]
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** The life of one program in four steps. */
export function ProcessDiagram() {
  const arrow = <div className="text-center font-mono text-[#2a1c0d] my-2" aria-hidden>↓</div>;
  const head = "font-mono text-[11px] font-semibold text-[#2a1c0d]";
  return (
    <div className="max-w-md mx-auto text-center">
      <div className={head}>Step 1 · identify the output tile</div>
      <div className="font-mono text-sm text-[#2a1c0d] mt-1">C[0:64, 64:128]</div>
      {arrow}
      <div className={head}>Step 2 · load the matching A and B tiles</div>
      <div className="font-mono text-sm text-[#2a1c0d] mt-1">64 × 32 and 32 × 64</div>
      {arrow}
      <div className="border border-[#2a1c0d] p-3">
        <div className={`${head} text-left mb-2`}>Step 3 · repeat across k</div>
        <div className="grid grid-cols-4 gap-1">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className={`border px-1 py-1 font-mono text-[10px] ${tone.soft}`}>iteration {i}</div>
          ))}
        </div>
        <div className="font-mono text-[10px] text-[#967f5e] mt-2">each iteration adds to the same accumulator</div>
      </div>
      {arrow}
      <div className={head}>Step 4 · store the finished tile</div>
      <div className={`inline-block border px-3 py-1 font-mono text-sm mt-1 ${tone.dark}`}>C[0:64, 64:128]</div>
    </div>
  );
}

/* ══════════════════════ the row-major aside ══════════════════════ */

const ROW_TONES = [tone.plain, tone.soft, tone.mid] as const;

/** A 3 x 4 matrix and the same twelve values as they sit in memory. Pick an element. */
export function RowMajorExplorer() {
  const cols = 4;
  const [sel, setSel] = useState({ i: 1, j: 2 });
  const flat = sel.i * cols + sel.j;
  const value = (flat + 1) * 10;
  return (
    <div>
      <div className="text-[10px] font-mono text-[#967f5e] uppercase tracking-widest mb-2">The matrix as we picture it</div>
      <div className="flex justify-center">
        <Grid rows={3} cols={cols} cell={(r, c) => {
          const on = r === sel.i && c === sel.j;
          return (
            <button
              key={`${r}-${c}`}
              onClick={() => setSel({ i: r, j: c })}
              aria-pressed={on}
              aria-label={`A[${r}, ${c}]`}
              className={`w-12 h-10 sm:w-16 sm:h-12 border font-mono text-sm cursor-pointer ${on ? tone.dark : ROW_TONES[r]}`}
            >
              {(r * cols + c + 1) * 10}
            </button>
          );
        }} />
      </div>

      <div className="text-center font-mono text-[#2a1c0d] my-2" aria-hidden>↓</div>

      <div className="text-[10px] font-mono text-[#967f5e] uppercase tracking-widest mb-2">The same values in memory</div>
      <div className="overflow-x-auto">
        <div className="inline-grid gap-[3px] min-w-full" style={{ gridTemplateColumns: "repeat(12, minmax(34px, 1fr))" }}>
          {Array.from({ length: 12 }, (_, i) => {
            const r = Math.floor(i / cols);
            return (
              <div key={i} className="text-center">
                <div className={`border py-1.5 font-mono text-[11px] ${i === flat ? tone.dark : ROW_TONES[r]}`}>{(i + 1) * 10}</div>
                <div className={`font-mono text-[10px] mt-1 ${i === flat ? "text-[#2a1c0d] font-semibold" : "text-[#967f5e]"}`}>{i}</div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 font-mono text-[10px] text-[#5e4a30]">
        {[0, 1, 2].map((r) => (
          <span key={r}>
            <span className={`inline-block w-2.5 h-2.5 border align-middle mr-1 ${ROW_TONES[r]}`} />
            row {r}: indices {r * cols}–{r * cols + cols - 1}
          </span>
        ))}
      </div>

      <Readout>
        <div>A[{sel.i}, {sel.j}] = {value}</div>
        <div>skip {sel.i} whole row{sel.i === 1 ? "" : "s"} of {cols}:   {sel.i} × {cols} = {sel.i * cols}</div>
        <div>step {sel.j} into the row:      {sel.i * cols} + {sel.j} = {flat}</div>
        <div>flat index = {sel.i} × {cols} + {sel.j} = {flat}</div>
      </Readout>
    </div>
  );
}

/** offs_m[:, None] * K + offs_k[None, :] on a 4 x 4 matrix: a grid of six addresses. */
export function BroadcastDiagram() {
  const hit = (r: number, c: number) => (r === 1 || r === 2) && c <= 2;
  return (
    <div>
      <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-3">
        <Mat rows={[[1], [2]]} />
        <span className="font-mono text-xs text-[#2a1c0d]">× 4 +</span>
        <Mat rows={[[0, 1, 2]]} />
        <span className="font-mono text-xs text-[#2a1c0d]">=</span>
        <Mat rows={[[4, 5, 6], [8, 9, 10]]} dark />
      </div>
      <div className="text-center font-mono text-[10px] text-[#967f5e] mt-2 mb-5">
        offs_m[:, None] × K + offs_k[None, :]  =  a 2 × 3 grid of flat addresses
      </div>

      <div className="flex justify-center">
        <Grid rows={4} cols={4} cell={(r, c) => {
          const i = r * 4 + c;
          return (
            <div key={i} className={`w-14 h-12 sm:w-16 sm:h-14 border flex flex-col items-center justify-center ${hit(r, c) ? tone.soft : tone.plain}`}>
              <span className={`font-mono text-sm ${hit(r, c) ? "font-semibold" : ""}`}>{(i + 1) * 10}</span>
              <span className="font-mono text-[9px] text-[#967f5e]">addr {i}</span>
            </div>
          );
        }} />
      </div>
      <div className="text-center font-mono text-[11px] text-[#2a1c0d] mt-3">
        rows 1 to 2, columns 0 to 2 · flat addresses 4, 5, 6, 8, 9, 10
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2 mt-5">
        <span className="font-mono text-xs text-[#2a1c0d]">tl.load(…) →  a =</span>
        <Mat rows={[[50, 60, 70], [90, 100, 110]]} dark />
      </div>
    </div>
  );
}

/* ══════════════════════ exercises ══════════════════════ */

export interface QuizQuestion {
  q: string;
  options: string[];
  answer: number;   // index into options
  why: string;      // shown once the reader has it right
}

/** Multiple-choice questions. Nothing is revealed until the reader checks. */
export function Quiz({ questions }: { questions: QuizQuestion[] }) {
  const name = useId();
  const [picked, setPicked] = useState<(number | null)[]>(() => questions.map(() => null));
  const [checked, setChecked] = useState(false);
  const score = questions.filter((q, i) => picked[i] === q.answer).length;
  const allAnswered = picked.every((p) => p !== null);

  return (
    <div className="my-8 border border-[#2a1c0d] p-4 sm:p-5">
      <div className="text-[10px] font-mono text-[#2a1c0d] uppercase tracking-widest mb-4">Check your understanding</div>
      <div className="space-y-6">
        {questions.map((q, qi) => {
          const right = picked[qi] === q.answer;
          return (
            <fieldset key={q.q}>
              <legend className="text-sm font-semibold text-[#2a1c0d] mb-2">
                {questions.length > 1 ? `${qi + 1}. ` : ""}{q.q}
              </legend>
              <div className="space-y-1">
                {q.options.map((o, oi) => (
                  <label key={o} className="flex items-center gap-2.5 text-sm text-[#5e4a30] cursor-pointer py-0.5">
                    <input
                      type="radio"
                      name={`${name}-${qi}`}
                      checked={picked[qi] === oi}
                      onChange={() => {
                        setPicked((p) => p.map((v, i) => (i === qi ? oi : v)));
                        setChecked(false);
                      }}
                      className="accent-[#2a1c0d]"
                    />
                    <span className="font-mono text-xs">{o}</span>
                  </label>
                ))}
              </div>
              {checked && picked[qi] !== null && (
                <div className={`mt-2 border-l-2 pl-3 text-xs leading-relaxed ${right ? "border-[#2a1c0d] text-[#2a1c0d]" : "border-[#967f5e] text-[#5e4a30]"}`}>
                  <span className="font-mono font-semibold">{right ? "✓ Correct. " : "✗ Not quite. "}</span>
                  {right ? q.why : "Have another go, then check again."}
                </div>
              )}
            </fieldset>
          );
        })}
      </div>
      <div className="flex items-center gap-4 mt-6">
        <button
          onClick={() => setChecked(true)}
          disabled={!allAnswered}
          className="px-4 py-1.5 text-[11px] font-mono border border-[#2a1c0d] bg-[#2a1c0d] text-[#f7f0e1] hover:bg-[#41301c] disabled:bg-transparent disabled:text-[#967f5e] disabled:border-[#cbbb98] disabled:cursor-not-allowed transition-colors"
        >
          {questions.length > 1 ? "Check answers" : "Check answer"}
        </button>
        {checked && (
          <span className="font-mono text-xs text-[#2a1c0d]" role="status">
            {score}/{questions.length} correct
          </span>
        )}
      </div>
    </div>
  );
}
