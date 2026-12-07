/*
  Learn section content: folders (tags) → problems → steps.

  A problem is a path from a baseline kernel to an optimised one. Every step
  gives the learner a kernel body to complete, runs it on a tiny input through
  the in-browser interpreter, animates the trace, and checks the result.
*/

export interface ArrayMeta {
  name: string;
  role: "input" | "output" | "scalar";
  cols?: number;      // for 2D display
  label?: string;
}

export interface StepRequire {
  coalesced?: boolean;       // no uncoalesced warp accesses
  noHazard?: boolean;        // no shared-memory race
  noBankConflict?: boolean;
  usesShared?: boolean;
  usesShuffle?: boolean;
  usesSync?: boolean;
  maxDivergentTicks?: number;
  minWritesPerThread?: number; // every thread wrote at least this many global cells
}

export interface Step {
  id: string;
  title: string;
  /** short paragraphs; **bold** and `code` are rendered */
  explain: string[];
  signature: string;          // shown read-only above the editor
  starter: string;            // editable body
  solution: string;
  hints: string[];
  gridDim: { x: number; y: number };
  blockDim: { x: number; y: number };
  warpSize?: number;
  params: Record<string, number[] | number>;
  arrays: ArrayMeta[];
  expected: (p: Record<string, number[] | number>) => Record<string, number[]>;
  require?: StepRequire;
  /** what this step improves over the previous one, shown on completion */
  takeaway: string;
}

export interface Problem {
  slug: string;
  title: string;
  folder: string;             // primary folder
  tags: string[];
  difficulty: "beginner" | "intermediate" | "advanced";
  summary: string;
  prereqs: string[];          // problem slugs that must be completed first
  steps: Step[];              // empty = coming soon
}

export interface Folder { id: string; title: string; blurb: string }

export const FOLDERS: Folder[] = [
  { id: "fundamentals", title: "Fundamentals", blurb: "Thread indexing, bounds, grid-stride loops. Everything else builds on these." },
  { id: "memory-bound", title: "Memory-bound", blurb: "Kernels limited by how fast you can move bytes. Coalescing, shared memory, bank conflicts." },
  { id: "compute-bound", title: "Compute-bound", blurb: "Kernels limited by arithmetic. Data reuse, tiling, keeping the cores fed." },
  { id: "optimizations", title: "Optimizations", blurb: "Warp primitives, divergence, launch overhead. The last 2× nobody tells you about." },
];

// ── helpers ──
const range = (n: number, f: (i: number) => number) => Array.from({ length: n }, (_, i) => f(i));
const zeros = (n: number) => Array(n).fill(0);
const arr = (p: Record<string, number[] | number>, k: string) => p[k] as number[];
const num = (p: Record<string, number[] | number>, k: string) => p[k] as number;

// ───────────────────────── Vector add ─────────────────────────
const VA_A = range(16, (i) => i + 1);
const VA_B = range(16, (i) => (i * 3) % 7);

const vectorAdd: Problem = {
  slug: "vector-add",
  title: "Vector Addition",
  folder: "fundamentals",
  tags: ["indexing", "bounds", "grid-stride"],
  difficulty: "beginner",
  summary: "C[i] = A[i] + B[i]. The hello world of CUDA, and the place where thread indexing either clicks or doesn't.",
  prereqs: [],
  steps: [
    {
      id: "index",
      title: "One thread, one element",
      explain: [
        "A kernel runs once per thread. The thread doesn't know which element it owns until you tell it. **blockIdx.x** says which block it is in, **blockDim.x** says how big blocks are, **threadIdx.x** says its position inside the block.",
        "Combine them into a global index `i` so that thread 0 of block 0 gets element 0, thread 0 of block 1 gets element 4, and so on. Then write `C[i] = A[i] + B[i]`.",
        "Type the code and watch the picture. Every keystroke re-runs the kernel on these 16 elements with 4 blocks of 4 threads.",
      ],
      signature: "__global__ void vecadd(const float* A, const float* B, float* C, int N)",
      starter: "// compute the global index of this thread\nint i = threadIdx.x;\n\n// write one element of C\n",
      solution: "int i = blockIdx.x * blockDim.x + threadIdx.x;\nC[i] = A[i] + B[i];\n",
      hints: [
        "threadIdx.x alone repeats 0..3 in every block. You need to offset by how many threads came before this block.",
        "The number of threads before block b is b × blockDim.x.",
        "int i = blockIdx.x * blockDim.x + threadIdx.x;",
      ],
      gridDim: { x: 4, y: 1 }, blockDim: { x: 4, y: 1 }, warpSize: 4,
      params: { A: VA_A, B: VA_B, C: zeros(16), N: 16 },
      arrays: [{ name: "A", role: "input" }, { name: "B", role: "input" }, { name: "C", role: "output" }],
      expected: (p) => ({ C: arr(p, "A").map((a, i) => a + arr(p, "B")[i]) }),
      require: { coalesced: true },
      takeaway: "Global index = blockIdx.x × blockDim.x + threadIdx.x. Neighbouring threads hit neighbouring addresses, which is a coalesced access.",
    },
    {
      id: "bounds",
      title: "When N is not a multiple of the block size",
      explain: [
        "Same kernel, but now **N = 14** and we still launch 4 blocks of 4 threads, because you can only launch whole blocks. Threads 14 and 15 exist but have no element.",
        "Run the code from the last step as it is and look at what happens to the last two threads. Then fix it with a guard.",
      ],
      signature: "__global__ void vecadd(const float* A, const float* B, float* C, int N)",
      starter: "int i = blockIdx.x * blockDim.x + threadIdx.x;\nC[i] = A[i] + B[i];\n",
      solution: "int i = blockIdx.x * blockDim.x + threadIdx.x;\nif (i < N) {\n    C[i] = A[i] + B[i];\n}\n",
      hints: [
        "The error names the thread and index. 16 threads, 14 elements.",
        "Wrap the write in if (i < N).",
      ],
      gridDim: { x: 4, y: 1 }, blockDim: { x: 4, y: 1 }, warpSize: 4,
      params: { A: VA_A.slice(0, 14), B: VA_B.slice(0, 14), C: zeros(14), N: 14 },
      arrays: [{ name: "A", role: "input" }, { name: "B", role: "input" }, { name: "C", role: "output" }],
      expected: (p) => ({ C: arr(p, "A").map((a, i) => a + arr(p, "B")[i]) }),
      takeaway: "Always guard with if (i < N). Out-of-bounds writes on a real GPU don't throw, they silently corrupt memory or crash later.",
    },
    {
      id: "stride",
      title: "Fewer threads than elements: the grid-stride loop",
      explain: [
        "Now we launch only **2 blocks of 4 threads = 8 threads** for 16 elements. One element per thread no longer covers the array.",
        "Make each thread loop: start at its global index and jump forward by the total number of threads (`blockDim.x * gridDim.x`) until it runs off the end. This is the grid-stride loop, and it is how production kernels handle any N with a fixed launch size.",
        "Check: every C cell filled, every thread wrote exactly 2 elements.",
      ],
      signature: "__global__ void vecadd(const float* A, const float* B, float* C, int N)",
      starter: "int i = blockIdx.x * blockDim.x + threadIdx.x;\nif (i < N) {\n    C[i] = A[i] + B[i];\n}\n",
      solution: "int stride = blockDim.x * gridDim.x;\nfor (int i = blockIdx.x * blockDim.x + threadIdx.x; i < N; i += stride) {\n    C[i] = A[i] + B[i];\n}\n",
      hints: [
        "Replace the if with a for loop that has the same start and the same condition.",
        "The increment is the total thread count: blockDim.x * gridDim.x.",
      ],
      gridDim: { x: 2, y: 1 }, blockDim: { x: 4, y: 1 }, warpSize: 4,
      params: { A: VA_A, B: VA_B, C: zeros(16), N: 16 },
      arrays: [{ name: "A", role: "input" }, { name: "B", role: "input" }, { name: "C", role: "output" }],
      expected: (p) => ({ C: arr(p, "A").map((a, i) => a + arr(p, "B")[i]) }),
      require: { coalesced: true, minWritesPerThread: 2 },
      takeaway: "A grid-stride loop decouples launch size from problem size, and each iteration stays coalesced because the stride is the same for every thread.",
    },
  ],
};

// ───────────────────────── Parallel reduction ─────────────────────────
const RED_X = range(16, (i) => (i * 5) % 11 + 1);
const redSum = (p: Record<string, number[] | number>) => ({ out: [arr(p, "x").reduce((a, b) => a + b, 0)] });

const reduction: Problem = {
  slug: "parallel-reduction",
  title: "Parallel Reduction",
  folder: "memory-bound",
  tags: ["shared memory", "syncthreads", "divergence", "warp shuffle"],
  difficulty: "intermediate",
  summary: "Sum 16 numbers with 16 threads. Four versions, each fixing a real problem the previous one had: a race, warp divergence, then shared memory itself.",
  prereqs: ["vector-add"],
  steps: [
    {
      id: "load",
      title: "Stage the block's slice in shared memory",
      explain: [
        "Reduction needs threads to read each other's values. Global memory is slow for that; **shared memory** is a small per-block scratchpad every thread in the block can see.",
        "Declare `__shared__ float s[16]`, have each thread copy its element from `x` into `s[threadIdx.x]`, then call `__syncthreads()` so nobody reads `s` before everyone has written it.",
        "One block of 16 threads here. In this toy a warp is **4 lanes** wide, so the block is 4 warps; keep that in mind for the next two steps. There is no output to check yet: when the run finishes, `s` must equal `x`.",
      ],
      signature: "__global__ void reduce(const float* x, float* out)   // blockDim.x = 16, warp = 4 lanes",
      starter: "// 1. declare a shared array of 16 floats\n\n// 2. each thread copies x[global index] into s[threadIdx.x]\n\n// 3. wait for all threads\n",
      solution: "__shared__ float s[16];\nint tid = threadIdx.x;\nint i = blockIdx.x * blockDim.x + tid;\ns[tid] = x[i];\n__syncthreads();\n",
      hints: ["__shared__ float s[16];", "int i = blockIdx.x * blockDim.x + threadIdx.x;  s[threadIdx.x] = x[i];", "__syncthreads(); at the end."],
      gridDim: { x: 1, y: 1 }, blockDim: { x: 16, y: 1 }, warpSize: 4,
      params: { x: RED_X, out: zeros(1) },
      arrays: [{ name: "x", role: "input" }, { name: "out", role: "output" }],
      expected: () => ({}),
      require: { usesShared: true, usesSync: true, coalesced: true },
      takeaway: "__shared__ memory lives per block. __syncthreads() is the fence between 'everyone writes' and 'anyone reads'.",
    },
    {
      id: "interleaved",
      title: "Tree reduction (the obvious way)",
      explain: [
        "Now sum the 16 values in `s`. Pair them up: stride 1 adds neighbours, stride 2 adds pairs of pairs, and so on until stride 8 finishes. After the loop, `s[0]` holds the block's sum; thread 0 writes it to `out[blockIdx.x]`.",
        "The textbook first attempt: `for (stride = 1; stride < blockDim.x; stride *= 2) if (tid % (2*stride) == 0) s[tid] += s[tid + stride];` with a `__syncthreads()` after each round.",
        "Get it correct first. Then look at the divergence counter and the thread strip: in every round the active threads are spread across all four warps, so every warp has to run the round with most of its lanes idle.",
      ],
      signature: "__global__ void reduce(const float* x, float* out)   // blockDim.x = 16, warp = 4 lanes",
      starter: "__shared__ float s[16];\nint tid = threadIdx.x;\nint i = blockIdx.x * blockDim.x + tid;\ns[tid] = x[i];\n__syncthreads();\n\n// tree reduction over s, then thread 0 writes out[blockIdx.x]\n",
      solution: "__shared__ float s[16];\nint tid = threadIdx.x;\nint i = blockIdx.x * blockDim.x + tid;\ns[tid] = x[i];\n__syncthreads();\n\nfor (int stride = 1; stride < blockDim.x; stride *= 2) {\n    if (tid % (2 * stride) == 0) {\n        s[tid] += s[tid + stride];\n    }\n    __syncthreads();\n}\nif (tid == 0) out[blockIdx.x] = s[0];\n",
      hints: [
        "Loop stride = 1, 2, 4, 8. In each round only threads whose tid is a multiple of 2×stride do work.",
        "Put __syncthreads() after the if, inside the loop, so it is reached by every thread.",
        "If you get a hazard warning, a thread read a cell another thread wrote in the same round.",
      ],
      gridDim: { x: 1, y: 1 }, blockDim: { x: 16, y: 1 }, warpSize: 4,
      params: { x: RED_X, out: zeros(1) },
      arrays: [{ name: "x", role: "input" }, { name: "out", role: "output" }],
      expected: redSum,
      require: { usesShared: true, noHazard: true },
      takeaway: "Correct, but the active threads (0,2,4,… then 0,4,8,… then 0,8) are scattered across every warp. Each round, all four warps run with most lanes idle. That's divergence, and it is wasted issue slots.",
    },
    {
      id: "sequential",
      title: "Sequential addressing: pack the active threads together",
      explain: [
        "Same tree, opposite direction. Start with `stride = blockDim.x / 2` and halve it: `if (tid < stride) s[tid] += s[tid + stride];`.",
        "Now the active threads in each round are 0..7, then 0..3, then 0..1, then 0. They are contiguous: in the first two rounds whole warps are either fully busy or fully idle, and an idle warp costs nothing. Only the last rounds, inside one warp, still diverge.",
        "Check: still correct, and the divergent-step count must drop from 11 to 4 or fewer.",
      ],
      signature: "__global__ void reduce(const float* x, float* out)   // blockDim.x = 16, warp = 4 lanes",
      starter: "__shared__ float s[16];\nint tid = threadIdx.x;\nint i = blockIdx.x * blockDim.x + tid;\ns[tid] = x[i];\n__syncthreads();\n\nfor (int stride = 1; stride < blockDim.x; stride *= 2) {\n    if (tid % (2 * stride) == 0) {\n        s[tid] += s[tid + stride];\n    }\n    __syncthreads();\n}\nif (tid == 0) out[blockIdx.x] = s[0];\n",
      solution: "__shared__ float s[16];\nint tid = threadIdx.x;\nint i = blockIdx.x * blockDim.x + tid;\ns[tid] = x[i];\n__syncthreads();\n\nfor (int stride = blockDim.x / 2; stride > 0; stride >>= 1) {\n    if (tid < stride) {\n        s[tid] += s[tid + stride];\n    }\n    __syncthreads();\n}\nif (tid == 0) out[blockIdx.x] = s[0];\n",
      hints: ["for (int stride = blockDim.x / 2; stride > 0; stride >>= 1)", "if (tid < stride) s[tid] += s[tid + stride];"],
      gridDim: { x: 1, y: 1 }, blockDim: { x: 16, y: 1 }, warpSize: 4,
      params: { x: RED_X, out: zeros(1) },
      arrays: [{ name: "x", role: "input" }, { name: "out", role: "output" }],
      expected: redSum,
      require: { usesShared: true, noHazard: true, maxDivergentTicks: 4 },
      takeaway: "Which threads are active matters as much as how many. Keep them contiguous and the hardware can skip whole warps.",
    },
    {
      id: "shuffle",
      title: "Skip shared memory: warp shuffles",
      explain: [
        "Threads in a warp can read each other's registers directly with `__shfl_down_sync(mask, value, offset)`: it returns `value` from the lane `offset` positions above you. No shared memory, no `__syncthreads()`.",
        "For this step the whole block of 16 threads is one warp. Load `v = x[i]`, then for offset 8, 4, 2, 1 do `v += __shfl_down_sync(0xffffffff, v, offset)`. Lane 0 ends up with the warp's sum.",
        "Check: correct output, no shared memory used.",
      ],
      signature: "__global__ void reduce(const float* x, float* out)   // blockDim.x = 16 = one warp here",
      starter: "int tid = threadIdx.x;\nint i = blockIdx.x * blockDim.x + tid;\nfloat v = x[i];\n\n// shuffle-reduce v within the warp, then lane 0 writes out[blockIdx.x]\n",
      solution: "int tid = threadIdx.x;\nint i = blockIdx.x * blockDim.x + tid;\nfloat v = x[i];\n\nfor (int offset = 8; offset > 0; offset /= 2) {\n    v += __shfl_down_sync(0xffffffff, v, offset);\n}\nif (tid == 0) out[blockIdx.x] = v;\n",
      hints: ["for (int offset = 8; offset > 0; offset /= 2) v += __shfl_down_sync(0xffffffff, v, offset);", "Lanes above the top just get their own value back, which is harmless because lane 0 never reads them."],
      gridDim: { x: 1, y: 1 }, blockDim: { x: 16, y: 1 }, warpSize: 16,
      params: { x: RED_X, out: zeros(1) },
      arrays: [{ name: "x", role: "input" }, { name: "out", role: "output" }],
      expected: redSum,
      require: { usesShuffle: true },
      takeaway: "Within a warp, registers are the fastest shared memory there is. Real kernels do shared-memory reduction down to 32 values, then finish with shuffles.",
    },
  ],
};

// ───────────────────────── Matrix multiplication ─────────────────────────
const MM_A = range(16, (i) => (i % 4) + 1);               // rows 1 2 3 4
const MM_B = range(16, (i) => Math.floor(i / 4) + 1);     // row r = r+1
function matmulRef(p: Record<string, number[] | number>) {
  const A = arr(p, "A"), B = arr(p, "B"), N = num(p, "N"); const C = zeros(N * N);
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { let s = 0; for (let k = 0; k < N; k++) s += A[r * N + k] * B[k * N + c]; C[r * N + c] = s; }
  return { C };
}

const matmul: Problem = {
  slug: "matrix-multiplication",
  title: "Matrix Multiplication",
  folder: "compute-bound",
  tags: ["2D indexing", "coalescing", "tiling", "shared memory"],
  difficulty: "intermediate",
  summary: "4×4 matrices, 2×2 blocks of 2×2 threads. Naive, then the coalescing trap, then the tiled version that every GEMM is built on.",
  prereqs: ["vector-add"],
  steps: [
    {
      id: "naive",
      title: "One thread per output element",
      explain: [
        "Each thread computes one `C[row][col]` as a dot product of row `row` of A and column `col` of B. Matrices are stored row-major in a flat array: element (r, c) is at `r * N + c`.",
        "Use `threadIdx.y`/`blockIdx.y` for the row and `.x` for the column. That choice is not cosmetic, the next step shows why.",
      ],
      signature: "__global__ void matmul(const float* A, const float* B, float* C, int N)",
      starter: "// row from the y dimension, col from the x dimension\nint row = 0;\nint col = 0;\n\nfloat acc = 0.0f;\n// dot product over k\n\n// store\n",
      solution: "int row = blockIdx.y * blockDim.y + threadIdx.y;\nint col = blockIdx.x * blockDim.x + threadIdx.x;\n\nfloat acc = 0.0f;\nfor (int k = 0; k < N; k++) {\n    acc += A[row * N + k] * B[k * N + col];\n}\nC[row * N + col] = acc;\n",
      hints: ["row = blockIdx.y * blockDim.y + threadIdx.y; col = blockIdx.x * blockDim.x + threadIdx.x;", "A[row * N + k] * B[k * N + col], summed over k = 0..N-1."],
      gridDim: { x: 2, y: 2 }, blockDim: { x: 2, y: 2 }, warpSize: 4,
      params: { A: MM_A, B: MM_B, C: zeros(16), N: 4 },
      arrays: [{ name: "A", role: "input", cols: 4 }, { name: "B", role: "input", cols: 4 }, { name: "C", role: "output", cols: 4 }],
      expected: matmulRef,
      takeaway: "Correct. Every thread reads 2N values and writes 1: that's N² × 2N global reads for the whole matrix, most of them duplicates.",
    },
    {
      id: "coalesced",
      title: "The coalescing trap",
      explain: [
        "Swap the roles: compute `row` from x and `col` from y. The maths is identical and the result is still right. Run it and read the coalescing warning.",
        "Threads with consecutive `threadIdx.x` now have consecutive **rows**, so their reads of B[k*N+col] and writes of C[row*N+col] are N elements apart. The warp touches scattered addresses and the memory system serves them one by one.",
        "Then put it back the right way round (row from y, col from x) and watch the warning disappear. The check for this step is: correct **and** coalesced.",
      ],
      signature: "__global__ void matmul(const float* A, const float* B, float* C, int N)",
      starter: "int row = blockIdx.x * blockDim.x + threadIdx.x;   // swapped on purpose\nint col = blockIdx.y * blockDim.y + threadIdx.y;\n\nfloat acc = 0.0f;\nfor (int k = 0; k < N; k++) {\n    acc += A[row * N + k] * B[k * N + col];\n}\nC[row * N + col] = acc;\n",
      solution: "int row = blockIdx.y * blockDim.y + threadIdx.y;\nint col = blockIdx.x * blockDim.x + threadIdx.x;\n\nfloat acc = 0.0f;\nfor (int k = 0; k < N; k++) {\n    acc += A[row * N + k] * B[k * N + col];\n}\nC[row * N + col] = acc;\n",
      hints: ["The fastest-varying thread index (x) should map to the fastest-varying memory index (the column, for row-major).", "row from y, col from x."],
      gridDim: { x: 2, y: 2 }, blockDim: { x: 2, y: 2 }, warpSize: 4,
      params: { A: MM_A, B: MM_B, C: zeros(16), N: 4 },
      arrays: [{ name: "A", role: "input", cols: 4 }, { name: "B", role: "input", cols: 4 }, { name: "C", role: "output", cols: 4 }],
      expected: matmulRef,
      require: { coalesced: true },
      takeaway: "Map threadIdx.x to the contiguous dimension of memory. This one line is the difference between 10% and 80% of peak bandwidth.",
    },
    {
      id: "tiled",
      title: "Tiling: load once, reuse from shared memory",
      explain: [
        "Each block computes a 2×2 tile of C. It needs a 2×4 strip of A and a 4×2 strip of B, and in the naive version each thread fetches its share from global memory again and again.",
        "Instead, loop over the K dimension in tiles of 2. In each iteration every thread loads **one** element of A and one of B into `__shared__` tiles `As[2][2]` and `Bs[2][2]` (flattened to 4 here), `__syncthreads()`, accumulates over the tile, `__syncthreads()` again before the tile is overwritten.",
        "Check: correct, uses shared memory, no race between the two barriers, and fewer global reads than the naive step.",
      ],
      signature: "__global__ void matmul_tiled(const float* A, const float* B, float* C, int N)   // TILE = 2",
      starter: "__shared__ float As[4];   // 2x2 tile, flattened: As[ty * 2 + tx]\n__shared__ float Bs[4];\nint tx = threadIdx.x;\nint ty = threadIdx.y;\nint row = blockIdx.y * 2 + ty;\nint col = blockIdx.x * 2 + tx;\nfloat acc = 0.0f;\n\nfor (int t = 0; t < N / 2; t++) {\n    // load one element of A and one of B for this tile\n\n    // sync\n\n    // accumulate over the 2 elements of the tile\n\n    // sync before next tile overwrites As/Bs\n}\nC[row * N + col] = acc;\n",
      solution: "__shared__ float As[4];\n__shared__ float Bs[4];\nint tx = threadIdx.x;\nint ty = threadIdx.y;\nint row = blockIdx.y * 2 + ty;\nint col = blockIdx.x * 2 + tx;\nfloat acc = 0.0f;\n\nfor (int t = 0; t < N / 2; t++) {\n    As[ty * 2 + tx] = A[row * N + (t * 2 + tx)];\n    Bs[ty * 2 + tx] = B[(t * 2 + ty) * N + col];\n    __syncthreads();\n    for (int k = 0; k < 2; k++) {\n        acc += As[ty * 2 + k] * Bs[k * 2 + tx];\n    }\n    __syncthreads();\n}\nC[row * N + col] = acc;\n",
      hints: [
        "Thread (tx, ty) loads A[row][t*2 + tx] and B[t*2 + ty][col].",
        "Inner loop: acc += As[ty*2 + k] * Bs[k*2 + tx] for k = 0, 1.",
        "Two barriers per tile: one after loading, one after computing.",
      ],
      gridDim: { x: 2, y: 2 }, blockDim: { x: 2, y: 2 }, warpSize: 4,
      params: { A: MM_A, B: MM_B, C: zeros(16), N: 4 },
      arrays: [{ name: "A", role: "input", cols: 4 }, { name: "B", role: "input", cols: 4 }, { name: "C", role: "output", cols: 4 }],
      expected: matmulRef,
      require: { coalesced: true, usesShared: true, noHazard: true, usesSync: true },
      takeaway: "Global reads drop from 2N per thread to 2N/TILE. With TILE = 32 on a real GPU that's a 32× cut in memory traffic, which is why every fast GEMM starts here.",
    },
  ],
};

// ───────────────────────── Coming soon ─────────────────────────
const soon = (slug: string, title: string, folder: string, tags: string[], difficulty: Problem["difficulty"], summary: string, prereqs: string[]): Problem =>
  ({ slug, title, folder, tags, difficulty, summary, prereqs, steps: [] });

export const PROBLEMS: Problem[] = [
  vectorAdd,
  reduction,
  matmul,
  soon("matrix-transpose", "Matrix Transpose", "memory-bound", ["coalescing", "bank conflicts", "padding"], "intermediate", "Read rows, write columns. The cleanest demonstration of why shared-memory padding exists.", ["matrix-multiplication"]),
  soon("histogram", "Histogram", "memory-bound", ["atomics", "privatization"], "intermediate", "Count values with atomics, then privatize into shared memory to stop the contention.", ["parallel-reduction"]),
  soon("prefix-scan", "Prefix Scan", "optimizations", ["scan", "work efficiency"], "advanced", "Exclusive scan from Hillis-Steele to Blelloch, and why fewer operations beats fewer steps.", ["parallel-reduction"]),
  soon("conv-1d", "1D Convolution", "compute-bound", ["halo", "constant memory"], "intermediate", "Stencil with halo cells, constant memory for the filter, tiled input with ghost elements.", ["matrix-multiplication"]),
];

export const getProblem = (slug: string) => PROBLEMS.find((p) => p.slug === slug);
