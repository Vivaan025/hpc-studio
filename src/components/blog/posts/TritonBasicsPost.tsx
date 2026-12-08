"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import BaseCodeBlock from "@/components/blog/CodeBlock";
import {
  ShapesDiagram,
  OutputTilesDiagram,
  TileShapesDiagram,
  ProgramsToSMsDiagram,
  JitPipelineDiagram,
  PidMapExplorer,
  KLoopStepper,
  AllIterationsDiagram,
  ProcessDiagram,
  RowMajorExplorer,
  BroadcastDiagram,
  Quiz,
} from "@/components/blog/posts/triton-basics/figures";

/* The shared code block, with room above and below it. */
const CodeBlock = (props: React.ComponentProps<typeof BaseCodeBlock>) => (
  <div className="my-6"><BaseCodeBlock {...props} /></div>
);

/* The part of the URL after #, kept in step with the address bar. */
const subscribeHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};
const useHash = () => useSyncExternalStore(subscribeHash, () => window.location.hash, () => "");

/* ── prose helpers, the same shapes the other posts use ── */
const P = ({ children }: { children: React.ReactNode }) => (
  <p className="text-[#5e4a30] leading-relaxed mb-4">{children}</p>
);
const Part = ({ n, children }: { n: number; children: React.ReactNode }) => (
  <div className="mt-16 mb-2 pt-6 border-t border-[#2a1c0d]">
    <div className="text-[10px] font-mono text-[#967f5e] uppercase tracking-widest mb-1">Part {n}</div>
    <h2 data-toc="part" data-toc-label={`Part ${n} · ${typeof children === "string" ? children : ""}`} className="font-heading text-2xl font-bold text-[#2a1c0d]">{children}</h2>
  </div>
);
const H2 = ({ children }: { children: React.ReactNode }) => (
  <h2 className="font-heading text-xl font-bold text-[#2a1c0d] mt-12 mb-4">{children}</h2>
);
const H3 = ({ children }: { children: React.ReactNode }) => (
  <h3 className="font-heading text-base font-semibold text-[#2a1c0d] mt-8 mb-3">{children}</h3>
);
const B = ({ children }: { children: React.ReactNode }) => (
  <strong className="text-[#2a1c0d] font-semibold">{children}</strong>
);
const C = ({ children }: { children: React.ReactNode }) => (
  <code className="px-1.5 py-0.5 bg-[#ebe0ca] text-[#2a1c0d] text-xs font-mono">{children}</code>
);
const A = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    className="text-[#2a1c0d] underline decoration-[#967f5e] underline-offset-2 hover:decoration-[#2a1c0d]"
  >
    {children}
  </a>
);
/* A jump to another place on this page. */
const Jump = ({ to, children }: { to: string; children: React.ReactNode }) => (
  <a href={`#${to}`} className="text-[#2a1c0d] underline decoration-[#967f5e] underline-offset-2 hover:decoration-[#2a1c0d]">
    {children}
  </a>
);
const Li = ({ children }: { children: React.ReactNode }) => (
  <li className="text-[#5e4a30] text-sm leading-relaxed list-disc">{children}</li>
);
const Ul = ({ children }: { children: React.ReactNode }) => (
  <ul className="space-y-2 mb-6 ml-4">{children}</ul>
);
const Figure = ({ title, caption, children }: { title: string; caption?: string; children: React.ReactNode }) => (
  <figure className="my-8 border border-[#dccfb2] p-4 sm:p-5">
    <div className="text-[10px] font-mono text-[#967f5e] uppercase tracking-widest mb-4">{title}</div>
    {children}
    {caption && <figcaption className="text-xs text-[#967f5e] mt-4 leading-relaxed">{caption}</figcaption>}
  </figure>
);
/* A formula set apart from the text. One line per child. */
const Formula = ({ children }: { children: React.ReactNode }) => (
  <div className="my-5 px-4 py-3 border border-[#dccfb2] bg-[#f1e7d5] font-mono text-sm text-[#2a1c0d] text-center leading-loose overflow-x-auto whitespace-pre">
    {children}
  </div>
);
const Table = ({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) => (
  <div className="my-6 overflow-x-auto">
    <table className="w-full text-sm border-collapse">
      <thead>
        <tr>
          {head.map((h) => (
            <th key={h} className="text-left text-[10px] font-mono uppercase tracking-wider text-[#967f5e] font-normal border-b border-[#2a1c0d] py-2 pr-4">{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            {r.map((cell, j) => (
              <td key={j} className={`border-b border-[#dccfb2] py-2 pr-4 text-[#5e4a30] ${j === 0 ? "font-mono text-xs text-[#2a1c0d]" : ""}`}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

/*
 * "Remember!" — a fact the text leans on, stated in a line or two, with the
 * full ground-up explanation folded underneath for readers who want it.
 */
function Remember({ id, topic, summary, children }: {
  id: string; topic: string; summary: React.ReactNode; children: React.ReactNode;
}) {
  /* Closed until the reader opens it, or follows a link on the page to it. */
  const hash = useHash();
  const [manual, setManual] = useState<boolean | null>(null);
  const open = manual ?? hash === `#${id}`;
  return (
    <aside id={id} className="my-8 border border-[#2a1c0d] bg-[#f1e7d5] scroll-mt-24">
      <div className="px-4 sm:px-5 py-4">
        <div className="text-[10px] font-mono text-[#2a1c0d] uppercase tracking-widest mb-2">
          <span className="font-bold">Remember!</span> · {topic}
        </div>
        <div className="text-sm text-[#5e4a30] leading-relaxed">{summary}</div>
        <button
          onClick={() => setManual(!open)}
          aria-expanded={open}
          className="mt-3 px-3 py-1 text-[11px] font-mono border border-[#2a1c0d] text-[#2a1c0d] hover:bg-[#ebe0ca] transition-colors"
        >
          {open ? "↑ Hide the explanation" : "↓ Explain this from the ground up"}
        </button>
      </div>
      {open && (
        <div className="border-t border-[#2a1c0d] bg-[#f7f0e1] px-4 sm:px-5 pt-2 pb-5">{children}</div>
      )}
    </aside>
  );
}

/* A question a reader is likely to have at this point, and the answer. */
const Ask = ({ question, children }: { question: string; children: React.ReactNode }) => (
  <aside className="my-8 border-l-2 border-[#2a1c0d] bg-[#f1e7d5] px-4 sm:px-5 py-4">
    <div className="text-[10px] font-mono text-[#967f5e] uppercase tracking-widest mb-2">You might be asking</div>
    <div className="font-heading text-base font-semibold text-[#2a1c0d] mb-3">“{question}”</div>
    <div className="text-sm text-[#5e4a30] leading-relaxed space-y-3">{children}</div>
  </aside>
);

/* A numbered step, used for the walk through one program at the end. */
const Step = ({ n, title, children }: { n: number; title: string; children: React.ReactNode }) => (
  <li className="flex gap-4">
    <div className="shrink-0 w-7 h-7 border border-[#2a1c0d] flex items-center justify-center font-mono text-xs text-[#2a1c0d]">{n}</div>
    <div>
      <div className="text-sm font-semibold text-[#2a1c0d]">{title}</div>
      <div className="text-sm text-[#5e4a30] leading-relaxed">{children}</div>
    </div>
  </li>
);

const L = {
  triton: "https://github.com/triton-lang/triton",
  tritonLang: "https://triton-lang.org/main/python-api/triton.language.html",
  tritonMatmul: "https://triton-lang.org/main/getting-started/tutorials/03-matrix-multiplication.html",
  rowMajor: "https://en.wikipedia.org/wiki/Row-_and_column-major_order",
  strides: "https://docs.pytorch.org/docs/stable/generated/torch.Tensor.stride.html",
};

/* ── code ── */

const SKELETON_CODE = `
import triton
import triton.language as tl

@triton.jit
def matmul_kernel(
    A, B, C,                    # pointers to the first element of each matrix
    M: tl.constexpr, N: tl.constexpr, K: tl.constexpr,
    BM: tl.constexpr, BN: tl.constexpr, BK: tl.constexpr,
):
    pid = tl.program_id(0)      # which output tile is this program?
    ...                         # find the tile, load A and B, multiply, store
`;

const PID_CODE = `
pid = tl.program_id(0)          # 0, 1, 2, ... one id per program

num_tiles_n = N // BN           # how many tiles fit across C
pid_m = pid // num_tiles_n      # tile row
pid_n = pid % num_tiles_n       # tile column
`;

const OFFS_CODE = `
offs_m = pid_m * BM + tl.arange(0, BM)    # the rows of C this program owns
offs_n = pid_n * BN + tl.arange(0, BN)    # the columns of C this program owns
`;

const LOAD_CODE = `
offs_k = tl.arange(0, BK)

a = tl.load(
    A + offs_m[:, None] * K + offs_k[None, :]
)

b = tl.load(
    B + offs_k[:, None] * N + offs_n[None, :]
)
`;

const LOOP_CODE = `
acc = tl.zeros((BM, BN), dtype=tl.float32)        # running total for this tile

for k in range(K // BK):
    k_offsets = k * BK + offs_k                   # slide along k by one chunk
    a = tl.load(A + offs_m[:, None] * K + k_offsets[None, :])   # (BM, BK)
    b = tl.load(B + k_offsets[:, None] * N + offs_n[None, :])   # (BK, BN)
    acc = tl.dot(a, b, acc)                       # acc + a @ b

tl.store(C + offs_m[:, None] * N + offs_n[None, :], acc)
`;

const FULL_CODE = `
import torch
import triton
import triton.language as tl

@triton.jit
def matmul_kernel(
    A, B, C,
    M: tl.constexpr, N: tl.constexpr, K: tl.constexpr,
    BM: tl.constexpr, BN: tl.constexpr, BK: tl.constexpr,
):
    # 1. which output tile is this program computing?
    pid = tl.program_id(0)
    num_tiles_n = N // BN
    pid_m = pid // num_tiles_n
    pid_n = pid % num_tiles_n

    # 2. the rows and columns of C that tile covers
    offs_m = pid_m * BM + tl.arange(0, BM)
    offs_n = pid_n * BN + tl.arange(0, BN)
    offs_k = tl.arange(0, BK)

    # 3. walk along k, one chunk of BK at a time
    acc = tl.zeros((BM, BN), dtype=tl.float32)
    for k in range(K // BK):
        k_offsets = k * BK + offs_k
        a = tl.load(A + offs_m[:, None] * K + k_offsets[None, :])
        b = tl.load(B + k_offsets[:, None] * N + offs_n[None, :])
        acc = tl.dot(a, b, acc)

    # 4. write the finished tile
    tl.store(C + offs_m[:, None] * N + offs_n[None, :], acc)
`;

const LAUNCH_CODE = `
M = N = K = 4096
BM, BN, BK = 64, 64, 32

A = torch.randn((M, K), device="cuda", dtype=torch.float16)
B = torch.randn((K, N), device="cuda", dtype=torch.float16)
C = torch.empty((M, N), device="cuda", dtype=torch.float32)

grid = ((M // BM) * (N // BN),)       # 64 * 64 = 4096 programs

matmul_kernel[grid](A, B, C, M, N, K, BM, BN, BK)
`;

export default function TritonBasicsPost() {
  return (
    <article className="max-w-3xl mx-auto">
      <P>
        This post explains how a matrix multiplication kernel written in{" "}
        <A href={L.triton}>Triton</A> works, starting from nothing. By the end you will be able to
        read every line of a small tiled matmul kernel and say what it does, which elements it
        touches, and why.
      </P>
      <P>
        It is the slow, careful companion to our worklog,{" "}
        <Link href="/blog/triton-vs-cublas-rtx-5090" className="text-[#2a1c0d] underline decoration-[#967f5e] underline-offset-2 hover:decoration-[#2a1c0d]">
          Outperforming cuBLAS on an RTX 5090 with Triton
        </Link>
        . That post covers this ground in a few paragraphs and then spends its time on speed.
        Here we do the opposite: no benchmarks, no tuning, only the foundation, one idea at a
        time. You do not need to know CUDA or Triton. A little Python and NumPy is enough.
      </P>
      <P>
        Most diagrams are interactive, and each part ends with a few questions. Where the
        explanation leans on a fact you may not have met, there is a <B>Remember!</B> note that
        states it in a line and opens into a full explanation if you want one.
      </P>

      {/* ═════════════ PART 1 ═════════════ */}
      <Part n={1}>The idea: tiles, not elements</Part>

      <H2>1. What are we trying to compute?</H2>
      <P>
        Matrix multiplication, <C>C = A × B</C>. Three sizes describe it:
      </P>
      <Ul>
        <Li>A has <C>M</C> rows and <C>K</C> columns.</Li>
        <Li>B has <C>K</C> rows and <C>N</C> columns.</Li>
        <Li>C, the result, has <C>M</C> rows and <C>N</C> columns.</Li>
      </Ul>
      <P>
        The inner sizes have to match: A is K wide and B is K tall. The outer sizes, M and N,
        become the shape of the output.
      </P>
      <Figure
        title="Diagram · the shapes · pick an element of C"
        caption="The inner dimensions (3) must match. The output is 4 × 4. The selected element of C reads one whole row of A and one whole column of B."
      >
        <ShapesDiagram />
      </Figure>
      <P>
        Each element of C is a dot product: one row of A paired with one column of B, multiplied
        element by element and added up.
      </P>
      <Formula>
        C[i, j] = A[i, 0]·B[0, j] + A[i, 1]·B[1, j] + … + A[i, K−1]·B[K−1, j]
      </Formula>
      <P>
        The index that runs along the sum is <C>k</C>, and it goes from 0 to K − 1. For the small
        example above:
      </P>
      <Formula>C[0, 0] = A[0, 0]·B[0, 0] + A[0, 1]·B[1, 0] + A[0, 2]·B[2, 0]</Formula>
      <P>
        This is the whole job. Every matmul implementation, whether it is written in CUDA or
        Triton or lives inside cuBLAS, has to do exactly this arithmetic. They differ only in how
        they organise it.
      </P>

      <H2>2. Why not compute one element at a time?</H2>
      <P>
        Take two large matrices, each 4096 × 4096. The output has
      </P>
      <Formula>4096 × 4096 = 16,777,216 elements</Formula>
      <P>
        The obvious plan is to hand each output element to its own worker. But look at what each
        worker reads:
      </P>
      <Ul>
        <Li>To compute one element, it reads a whole row of A and a whole column of B.</Li>
        <Li>The worker for the element next door reads that same row of A all over again.</Li>
        <Li>The worker for the element below reads that same column of B all over again.</Li>
      </Ul>
      <P>
        The same data is fetched from memory thousands of times. Fetching from memory is the
        slow part of a GPU kernel, so we would much prefer to fetch a piece of A and a piece of B
        once and use them for many outputs. That is what tiling does.
      </P>

      <H2>3. What is tiling?</H2>
      <P>
        In place of one output element, each worker computes a small rectangular block of C,
        called a <B>tile</B>. Take a 4 × 4 output and choose tiles that are 2 rows tall and 2
        columns wide. The output splits into four tiles.
      </P>
      <Figure
        title="Diagram · output matrix C, divided into tiles · pick a tile"
        caption="The selected tile is computed together, as one unit of work. The GPU handles the other tiles as separate units."
      >
        <OutputTilesDiagram />
      </Figure>
      <P>
        Now scale it up. For a 4096 × 4096 output and tiles of 64 × 64, the number of tiles is
      </P>
      <Formula>(4096 ÷ 64) × (4096 ÷ 64) = 64 × 64 = 4,096 tiles</Formula>
      <P>
        So we stop thinking about 16 million separate elements and think about 4,096 independent
        tile computations. Each one loads the rows of A and the columns of B that it needs and
        reuses them for all 4,096 elements in its tile. That is tiled matrix multiplication.
      </P>

      <H2>4. What do BM, BN and BK mean?</H2>
      <P>
        Three numbers describe a tiled kernel. They appear in every line of the code later, so it
        is worth getting them straight now.
      </P>
      <Table
        head={["Name", "Meaning", "What it controls"]}
        rows={[
          ["BM", "rows of the A tile and the C tile", "height of the output tile"],
          ["BN", "columns of the B tile and the C tile", "width of the output tile"],
          ["BK", "how many k values are read per step", "size of each chunk along the sum"],
        ]}
      />
      <Figure
        title="Diagram · one step of a tiled multiplication"
        caption="BK appears in both inputs and not in the output: it is the dimension being summed over. BM and BN survive and become the tile."
      >
        <TileShapesDiagram />
      </Figure>
      <P>
        One detail trips people up: <B>BK is not the whole K dimension.</B> If K = 4096 and
        BK = 32, the program cannot multiply everything in one go. It works through k in
      </P>
      <Formula>4096 ÷ 32 = 128 chunks</Formula>
      <P>
        Every chunk produces a <C>BM × BN</C> block of partial results for the <em>same</em>{" "}
        output tile, and the tile is the sum of all of them:
      </P>
      <Formula>C tile = A<sub>0</sub>·B<sub>0</sub> + A<sub>1</sub>·B<sub>1</sub> + … + A<sub>127</sub>·B<sub>127</sub></Formula>
      <P>
        Here A<sub>0</sub> is the first 32 columns of the tile&apos;s rows of A, B<sub>0</sub> is the first 32 rows of
        the tile&apos;s columns of B, and so on. This is why the kernel needs an{" "}
        <B>accumulator</B>: a running total that each chunk adds to.
      </P>

      <H2>5. How does Triton map this work onto the GPU?</H2>
      <P>
        So far this has been arithmetic. Now the implementation. Triton&apos;s unit of work is a{" "}
        <B>program</B> (the documentation also says program instance). You write the code for one
        program, and Triton runs many copies of it in parallel, each with a different id.
      </P>
      <P>
        In a matmul kernel, each program is responsible for one output tile. For a 4096 × 4096
        matrix with 64 × 64 tiles:
      </P>
      <Ul>
        <Li>There are 4,096 programs.</Li>
        <Li>Each program computes one 64 × 64 tile of C.</Li>
        <Li>The GPU schedules those programs onto its streaming multiprocessors (SMs).</Li>
      </Ul>
      <Figure
        title="Diagram · Triton programs → GPU SMs · schematic"
        caption="Eight SMs stand in for the real number: an RTX 5090 has 170. Each SM runs several programs at once and many more over time."
      >
        <ProgramsToSMsDiagram />
      </Figure>
      <P>
        The RTX 5090 has 170 SMs and we have 4,096 programs, so they do not all run at the same
        moment. The GPU starts as many as fit and starts more as earlier ones finish.
      </P>
      <P>Four words get mixed up here, and they are four different things:</P>
      <Ul>
        <Li><B>Program:</B> a logical unit of work. One output tile. In CUDA terms, a thread block.</Li>
        <Li><B>SM:</B> a physical piece of the GPU that executes programs.</Li>
        <Li><B>Warp:</B> a group of 32 GPU threads that execute together.</Li>
        <Li><B>Thread:</B> the thing that actually runs instructions.</Li>
      </Ul>
      <P>
        A program is not an SM and it is not a thread. A program is made of threads, grouped into
        warps, and it runs on whichever SM the GPU gives it.
      </P>

      <H2>6. Check your understanding</H2>
      <P>Three questions before we open a kernel.</P>
      <Quiz
        questions={[
          {
            q: "If BM = 64 and BN = 128, how many output elements does one program compute?",
            options: ["64", "128", "8,192", "16,384"],
            answer: 2,
            why: "A tile is BM × BN, so 64 × 128 = 8,192 output elements.",
          },
          {
            q: "If K = 4096 and BK = 32, how many chunks of k does a program process for its tile?",
            options: ["32", "64", "128", "4096"],
            answer: 2,
            why: "4096 ÷ 32 = 128 chunks, each one adding to the accumulator.",
          },
          {
            q: "Does one Triton program correspond to one physical SM?",
            options: ["Yes, always", "No, a program is scheduled onto an SM"],
            answer: 1,
            why: "Programs are logical units of work. An SM executes many programs over time.",
          },
        ]}
      />

      {/* ═════════════ PART 2 ═════════════ */}
      <Part n={2}>Your first Triton matmul kernel</Part>
      <P>
        Part 1 gave us the plan: cut C into tiles, give each tile to a program. Now we turn that
        into code. You write a Python-like function for one tile, and Triton compiles it into GPU
        instructions.
      </P>

      <H2>1. What does a Triton kernel look like?</H2>
      <CodeBlock code={SKELETON_CODE} language="python" title="the outline" />
      <P>
        <C>A</C>, <C>B</C> and <C>C</C> arrive as pointers to the first element of each matrix.{" "}
        <C>tl.constexpr</C> marks a value that is fixed when the kernel is compiled, such as a
        matrix size or a tile size. Everything a kernel can do comes from one module,{" "}
        <A href={L.tritonLang}>triton.language</A>, imported as <C>tl</C>.
      </P>

      <H2>2. What is @triton.jit?</H2>
      <P>
        JIT stands for just-in-time compilation. Ordinary Python is run line by line by the
        Python interpreter, which is far too slow for this and cannot run on a GPU at all. The
        decorator tells Triton to take over. The first time the kernel is called, Triton:
      </P>
      <Ul>
        <Li>reads the operations in the function,</Li>
        <Li>works out how the blocks of data are shared among GPU threads,</Li>
        <Li>optimises the result,</Li>
        <Li>and compiles it into instructions the GPU can run.</Li>
      </Ul>
      <Figure title="Diagram · from a Python function to the GPU">
        <JitPipelineDiagram />
      </Figure>
      <P>
        One caution. Triton does not make every kernel fast. The compiler improves what you
        wrote, but the algorithm, the pattern of memory accesses and the tile sizes are still
        your choices, and they decide most of the speed.
      </P>

      <H2>3. How does a program know which tile is its own?</H2>
      <P>
        Every program runs the same code. The only thing that differs is its id, which it reads
        with <C>tl.program_id(0)</C>. Programs are numbered 0, 1, 2 and so on, and the kernel
        turns that single number into a tile row and a tile column.
      </P>
      <CodeBlock code={PID_CODE} language="python" title="from a program id to a tile" />
      <H3>Step A: how many tiles fit across?</H3>
      <P>
        <C>num_tiles_n = N // BN</C>. For our running example, 4096 ÷ 64 = 64, so there are 64
        tiles in each row of tiles.
      </P>
      <H3>Step B: which tile row?</H3>
      <P>
        <C>pid_m = pid // num_tiles_n</C>. Integer division counts how many complete rows of
        tiles come before this one.
      </P>
      <H3>Step C: which tile column?</H3>
      <P>
        <C>pid_n = pid % num_tiles_n</C>. The remainder is how far along its row the tile sits.
      </P>
      <P>For 64 tiles per row, the mapping looks like this:</P>
      <Table
        head={["Program id", "Tile row (pid_m)", "Tile column (pid_n)"]}
        rows={[
          ["0", "0", "0"],
          ["1", "0", "1"],
          ["63", "0", "63"],
          ["64", "1", "0"],
          ["65", "1", "1"],
          ["128", "2", "0"],
          ["4095", "63", "63"],
        ]}
      />
      <P>
        Sixty-four tiles per row is too many to draw, so here is the same rule on a smaller
        grid: a 256 × 256 output with 64 × 64 tiles, four per row.
      </P>
      <Figure
        title="Diagram · how program ids map to output tiles · pick a program"
        caption="Ids run left to right, then top to bottom. The lighter cells share the selected program's tile row or tile column."
      >
        <PidMapExplorer />
      </Figure>
      <P>
        Notice that this numbering walks across the output a row at a time, which is the same{" "}
        <Jump to="row-major">row-major order</Jump> matrices use in memory. It is the simplest
        order, not the fastest. The{" "}
        <Link href="/blog/triton-vs-cublas-rtx-5090" className="text-[#2a1c0d] underline decoration-[#967f5e] underline-offset-2 hover:decoration-[#2a1c0d]">
          worklog
        </Link>{" "}
        changes it to get more out of the cache.
      </P>

      <H2>4. From a tile to actual rows and columns</H2>
      <P>
        Knowing the tile is not enough. The program needs the actual row and column numbers that
        tile covers.
      </P>
      <CodeBlock code={OFFS_CODE} language="python" title="the rows and columns this program owns" showLineNumbers={false} />
      <P>
        <C>tl.arange(0, BM)</C> is the vector 0, 1, …, BM − 1. Suppose <C>pid_m = 2</C> and{" "}
        <C>BM = 64</C>:
      </P>
      <Formula>
        offs_m = 2 × 64 + [0, 1, 2, …, 63] = [128, 129, …, 191]
      </Formula>
      <P>
        This program owns rows 128 to 191. In the same way, with <C>pid_n = 3</C> and{" "}
        <C>BN = 64</C>, <C>offs_n</C> is [192, 193, …, 255]. So this program computes
      </P>
      <Formula>C[128:192, 192:256]</Formula>
      <P>
        A note on <C>tl.arange</C>: it is not a Python list. It is a block of values that the
        compiler spreads across the program&apos;s GPU threads. You never write a loop over
        threads in Triton. You describe whole blocks and the compiler decides who does what.
      </P>
      <Quiz
        questions={[
          {
            q: "N = 4096 and BN = 64, so there are 64 tiles per row. Which tile does program 130 own?",
            options: ["tile row 0, tile column 130", "tile row 1, tile column 66", "tile row 2, tile column 2", "tile row 2, tile column 0"],
            answer: 2,
            why: "130 // 64 = 2 and 130 % 64 = 2. Two full rows of tiles (128 programs) come first, and this is the third tile in the next row.",
          },
          {
            q: "A program has pid_m = 5 and BM = 64. Which rows of C does it own?",
            options: ["5 to 68", "256 to 319", "320 to 383", "320 to 384"],
            answer: 2,
            why: "offs_m = 5 × 64 + [0 … 63] = [320 … 383]. Sixty-four rows, starting at 320.",
          },
        ]}
      />

      <H2>5. Loading the data</H2>
      <P>
        Now the program fetches the pieces of A and B it needs. These few lines carry most of
        the Triton syntax in the kernel.
      </P>
      <CodeBlock code={LOAD_CODE} language="python" title="loading one chunk of A and B" showLineNumbers={false} />
      <P>With BM = 64, BN = 64 and BK = 32, the pieces have these shapes:</P>
      <Table
        head={["Expression", "Shape", "What it holds"]}
        rows={[
          ["offs_m", "64", "64 row indices"],
          ["offs_n", "64", "64 column indices"],
          ["offs_k", "32", "32 indices along k"],
          ["a", "64 × 32", "a tile of A"],
          ["b", "32 × 64", "a tile of B"],
        ]}
      />
      <P>
        Why <C>[:, None]</C> and <C>[None, :]</C>? They add a dimension, exactly as in NumPy.{" "}
        <C>offs_m[:, None]</C> is a 64 × 1 column. <C>offs_k[None, :]</C> is a 1 × 32 row. Adding
        a column to a row gives every combination, a 64 × 32 grid, and each entry of that grid is
        the address of one element of A. A single <C>tl.load</C> on the grid fetches the whole
        block. The same trick with a 32 × 1 column and a 1 × 64 row gives the 32 × 64 block of B.
      </P>
      <P>
        But why is the address <C>offs_m * K + offs_k</C>? Where does the multiplication by K
        come from?
      </P>

      <Remember
        id="row-major"
        topic="row-major storage"
        summary={
          <>
            A matrix is stored in memory as one flat sequence, row after row. This is called{" "}
            <A href={L.rowMajor}>row-major order</A>. The element at row <C>i</C>, column{" "}
            <C>j</C> of a matrix with <C>K</C> columns sits at
            <span className="block my-3 font-mono text-sm text-[#2a1c0d] text-center">offset = i × K + j</span>
            from the start. Every address in the kernel is built from this one rule.
          </>
        }
      >
        <H3>1. Picture a 2D matrix</H3>
        <P>
          Take a matrix A with 3 rows and 4 columns, holding the values 10, 20, … 120. On paper
          it is a grid. A GPU does not store a grid. Memory is a single line of numbered
          locations, so the matrix has to be laid out along that line.
        </P>
        <H3>2. Rows, end to end</H3>
        <P>
          In row-major storage we write out the first row completely, then the second row, then
          the third. The matrix is still logically 3 × 4, but physically its twelve values
          occupy twelve consecutive positions.
        </P>
        <Figure
          title="Diagram · the grid and the line · pick an element"
          caption="Each row occupies four consecutive memory positions. Pick any element in the grid to see where it lands and how the position is worked out."
        >
          <RowMajorExplorer />
        </Figure>
        <H3>3. Finding one element</H3>
        <P>
          Say we want <C>A[1, 2]</C>: row 1, column 2. Its value is 70. Where is 70 in the flat
          sequence?
        </P>
        <Ul>
          <Li>First skip every row that comes before row 1. That is one row of 4 elements: 1 × 4 = 4.</Li>
          <Li>Then move 2 positions into the row: 4 + 2 = 6.</Li>
          <Li>So the element is at flat index 6, and position 6 does hold 70.</Li>
        </Ul>
        <Formula>offset = i × K + j        here: 1 × 4 + 2 = 6</Formula>
        <P>
          K is the number of columns, because that is how long one row is.
        </P>
        <H3>4. Why multiply by K?</H3>
        <P>
          Because reaching row <C>i</C> means stepping over <C>i</C> whole rows, and each of
          them is K elements long. Try <C>A[2, 3]</C>: skip row 0 (4 elements), skip row 1 (4
          elements), 8 skipped in total, then move 3 into row 2.
        </P>
        <Formula>2 × 4 + 3 = 11        and A[2, 3] = 120</Formula>
        <P>The rule works for any row and column. Click a few cells above to check.</P>
        <H3>5. Back to the Triton code</H3>
        <P>
          The load of A applies this rule to a whole block of rows and columns at once. A smaller
          example makes it concrete. Suppose A is 4 × 4 (so K = 4), <C>offs_m = [1, 2]</C> and{" "}
          <C>offs_k = [0, 1, 2]</C>. We want rows 1 and 2, columns 0 to 2.
        </P>
        <P>
          <C>offs_m[:, None]</C> is the column [1, 2]. <C>offs_k[None, :]</C> is the row
          [0, 1, 2]. Multiply the column by 4 and add the row, and broadcasting fills in every
          combination:
        </P>
        <Figure
          title="Diagram · the addresses being loaded"
          caption="Six addresses, arranged as 2 rows by 3 columns. tl.load fetches the six values and hands them back in the same 2 × 3 arrangement."
        >
          <BroadcastDiagram />
        </Figure>
        <P>
          That is all the address expression does: it builds a grid of flat positions, one per
          element, and <C>tl.load</C> fetches them as a block.
        </P>
        <H3>6. Why is B different?</H3>
        <P>
          For A the code multiplies by K, and for B it multiplies by N. The rule has not
          changed. The matrices have different widths: A is M × K, so one of its rows is K
          long, and B is K × N, so one of its rows is N long. Stated generally:
        </P>
        <Formula>offset = row × (number of columns) + column</Formula>
        <P>
          In <C>offs_k[:, None] * N + offs_n[None, :]</C>, the k indices are the rows of B and
          the n indices are its columns, so k is the one that gets multiplied.
        </P>
        <P>
          One last caveat. The rule assumes the matrix is stored contiguously in row-major
          order. A PyTorch tensor can be laid out differently, after a transpose for example,
          and a careful kernel then uses the tensor&apos;s <A href={L.strides}>strides</A> in
          place of the column count. For a freshly created tensor the two are the same.
        </P>
        <Quiz
          questions={[
            {
              q: "A matrix B has 5 rows and 8 columns. What is the flat offset of B[3, 2]?",
              options: ["13", "17", "26", "35"],
              answer: 2,
              why: "Skip 3 rows of 8 elements, then step 2 in: 3 × 8 + 2 = 26. The number of rows (5) does not appear in the rule at all.",
            },
          ]}
        />
      </Remember>

      <P>
        One thing to notice before moving on: with <C>offs_k = tl.arange(0, BK)</C>, these two
        loads fetch only the <em>first</em> chunk of k. A full tile needs all of k, which is
        where the loop comes in.
      </P>

      <Ask question="So the earlier steps were about getting the tile number right, and now, inside that tile, we get the values?">
        <p>
          Yes, that is the right way to see the transition. Sections 3 and 4 answered{" "}
          <B>where</B>: which block of C this program is responsible for. Nothing has been
          computed yet. From here on the program works out <B>what</B> goes in that block.
        </p>
        <p>
          One refinement. The program is not fetching values that already sit inside the
          output tile, because the tile is empty until we fill it. It fetches the matching
          regions of the <em>inputs</em>: the tile&apos;s rows from A and the tile&apos;s columns
          from B. Those are what it needs to calculate the tile.
        </p>
        <p>
          The <Jump to="worked-example">worked example</Jump> two sections down walks through
          this for one program, iteration by iteration.
        </p>
      </Ask>

      <H2>6. Multiply and accumulate</H2>
      <P>For one chunk of k, the program multiplies the two blocks it loaded:</P>
      <Formula>(64 × 32) × (32 × 64) → 64 × 64</Formula>
      <P>
        That 64 × 64 result has the shape of the output tile, but it is only a partial answer,
        because BK is 32 and K might be 4096. So the program repeats: slide along k by one
        chunk, load, multiply, add to the running total.
      </P>
      <CodeBlock code={LOOP_CODE} language="python" title="the loop along k" highlightedLines={[4, 7]} />
      <P>
        The first highlighted line is what moves the chunk. <C>offs_k</C> is always 0 to BK − 1,
        and adding <C>k * BK</C> shifts it to the right part of the matrix for this iteration.
        The second is the multiplication. <C>tl.dot(a, b, acc)</C> returns <C>acc + a @ b</C>,
        the old total plus this chunk&apos;s contribution.
      </P>
      <P>
        When the loop ends, <C>acc</C> holds the finished tile and <C>tl.store</C> writes it to
        C. The address uses the same row-major rule as the loads: C is M × N, so a row is N
        long and the row indices are multiplied by N.
      </P>

      <div id="worked-example" className="scroll-mt-24" />
      <H2>7. A worked example: one program, four iterations</H2>
      <P>
        Small numbers make the loop easy to follow. Let A, B and C all be 128 × 128, with{" "}
        <C>BM = 64</C>, <C>BN = 64</C> and <C>BK = 32</C>. The output has (128 ÷ 64) × (128 ÷ 64)
        = 4 tiles, so there are four programs. We follow the one with <C>pid = 1</C>.
      </P>
      <H3>Where is its tile?</H3>
      <Formula>
        num_tiles_n = 128 // 64 = 2<br />
        pid_m = 1 // 2 = 0        pid_n = 1 % 2 = 1
      </Formula>
      <P>
        Tile row 0, tile column 1: the top-right quarter of C. Its rows and columns are
      </P>
      <Formula>
        offs_m = 0 × 64 + [0 … 63] = [0, 1, …, 63]<br />
        offs_n = 1 × 64 + [0 … 63] = [64, 65, …, 127]
      </Formula>
      <P>
        So this program computes <C>C[0:64, 64:128]</C>. That is the destination, and it stays
        fixed for the rest of the program&apos;s life.
      </P>
      <H3>Now the loop</H3>
      <P>
        K = 128 and BK = 32, so the loop runs 128 ÷ 32 = 4 times. Step through it:
      </P>
      <Figure
        title="Diagram · the four iterations of program 1 · step through k"
        caption="The light strips are everything this tile needs: its 64 rows of A and its 64 columns of B. Each iteration loads the dark chunk of both and adds their product to acc. The tile in C never moves."
      >
        <KLoopStepper />
      </Figure>
      <P>And the same four iterations side by side, so you can compare them:</P>
      <Figure
        title="Diagram · watch the four iterations"
        caption="The only thing that differs from one iteration to the next is which quarter of k is loaded."
      >
        <AllIterationsDiagram />
      </Figure>
      <P>
        Across the four iterations the output tile is exactly the same. What changes is the
        slice of k being loaded from A and B. The accumulator collects one partial product per
        iteration:
      </P>
      <Formula>
        after k = 0:   acc = P0<br />
        after k = 1:   acc = P0 + P1<br />
        after k = 2:   acc = P0 + P1 + P2<br />
        after k = 3:   acc = P0 + P1 + P2 + P3 = C[0:64, 64:128]
      </Formula>
      <H3>The same thing for a single element</H3>
      <P>
        Follow one element of the tile, <C>C[0, 64]</C>. Its full value is a sum of 128
        products:
      </P>
      <Formula>C[0, 64] = A[0, 0]·B[0, 64] + A[0, 1]·B[1, 64] + … + A[0, 127]·B[127, 64]</Formula>
      <P>
        The first iteration only covers k = 0 to 31, so it contributes just the first 32 of
        those products. Call that partial sum P0:
      </P>
      <Formula>P0 = A[0, 0]·B[0, 64] + A[0, 1]·B[1, 64] + … + A[0, 31]·B[31, 64]</Formula>
      <P>
        The second iteration contributes the next 32 (P1), and so on. After four iterations all 128
        are in. The program does this for all 4,096 elements of its tile at the same time,
        which is what <C>tl.dot</C> on two blocks means.
      </P>
      <H3>The entire process in one picture</H3>
      <Figure title="Diagram · one program, from tile to store">
        <ProcessDiagram />
      </Figure>
      <P>To keep the roles straight:</P>
      <Ul>
        <Li><C>pid_m</C>, <C>pid_n</C>: which output tile.</Li>
        <Li><C>offs_m</C>, <C>offs_n</C>: which output rows and columns that tile covers.</Li>
        <Li><C>k_offsets</C>: which part of the sum we are on.</Li>
        <Li><C>tl.load</C>: fetches the matching input values from A and B.</Li>
        <Li><C>tl.dot</C>: computes partial output values from them.</Li>
        <Li><C>acc</C>: adds up the partial values until the tile is complete.</Li>
      </Ul>
      <Quiz
        questions={[
          {
            q: "Keep everything in the worked example the same, but change BK from 32 to 64. What changes?",
            options: [
              "The output tile becomes 64 × 128.",
              "The loop runs 2 times in place of 4, and the output tile is still 64 × 64.",
              "The kernel computes twice as many output tiles.",
            ],
            answer: 1,
            why: "BK only decides how k is cut up: 128 ÷ 64 = 2 chunks, each twice as wide. The tile shape is BM × BN, and the number of tiles depends on BM and BN alone.",
          },
        ]}
      />

      <H2>8. The whole kernel</H2>
      <P>
        Here it is in one piece. Inputs are fp16 and the accumulator is fp32, the same choice the
        worklog makes.
      </P>
      <CodeBlock code={FULL_CODE} language="python" title="a complete teaching kernel" />
      <P>And the launch:</P>
      <CodeBlock code={LAUNCH_CODE} language="python" title="launching it" />
      <P>
        <C>grid</C> is how many programs to run: one per tile, 4,096 here. The square brackets
        pass the grid, and the parentheses pass the arguments.
      </P>
      <P>
        This is a teaching kernel. It assumes M, N and K are exact multiples of the tile sizes,
        so no program ever reads past the edge of a matrix, and it makes no attempt to be fast.
        The <A href={L.tritonMatmul}>official Triton tutorial</A> shows the extra lines that
        handle ragged edges.
      </P>

      <H2>9. One program, start to finish</H2>
      <P>If you remember one thing from this post, make it this sequence:</P>
      <ol className="space-y-4 my-6">
        <Step n={1} title="Get the program id">
          <C>tl.program_id(0)</C> tells the program which copy it is.
        </Step>
        <Step n={2} title="Find its output tile">
          <C>pid_m</C> and <C>pid_n</C> place the tile in C.
        </Step>
        <Step n={3} title="Generate coordinates">
          <C>tl.arange</C> builds the row, column and k indices.
        </Step>
        <Step n={4} title="Load data">
          <C>tl.load</C> fetches the matching block of A and block of B.
        </Step>
        <Step n={5} title="Compute">
          <C>tl.dot</C> multiplies the blocks and adds to the accumulator. Steps 4 and 5 repeat
          along k.
        </Step>
        <Step n={6} title="Store">
          <C>tl.store</C> writes the finished tile into C.
        </Step>
      </ol>
      <P>
        Every faster kernel is a refinement of this sequence. The steps stay; what changes is
        how each one is carried out.
      </P>

      <H2>Where to go next</H2>
      <P>
        The biggest single question left open is why <C>tl.dot</C> matters so much. Written as
        ordinary multiplies and adds, this same kernel is many times slower. The difference is
        tensor cores, hardware built to multiply small matrices in one instruction. That, along
        with tile sizes, pipelining and the order in which tiles are visited, is the subject of
        the worklog:{" "}
        <Link href="/blog/triton-vs-cublas-rtx-5090" className="text-[#2a1c0d] underline decoration-[#967f5e] underline-offset-2 hover:decoration-[#2a1c0d]">
          Outperforming cuBLAS on an RTX 5090 with Triton
        </Link>
        . With this post behind you, every kernel in it should read as a variation on the one
        above.
      </P>
    </article>
  );
}
