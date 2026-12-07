"use client";

import CodeBlock from "@/components/blog/CodeBlock";
import {
  GpuAnatomyDiagram,
  MatmulTilesDiagram,
  ProgramGridDiagram,
  FlatMemoryDiagram,
  OuterProductDiagram,
  MmaDiagram,
  InstructionScaleDiagram,
  TileCoverageDiagram,
  PipelineDiagram,
  LaunchDiagram,
  TileOrderExplorer,
  RegisterChart,
  SweepChart,
  StagesChart,
  MatrixSizeChart,
  FixedConfigChart,
  GroupSweepChart,
  LaunchChart,
  ConstNChart,
  HilbertChart,
  LadderChart,
  SpeedVsSizeChart,
  FinalChart,
  PowerChart,
  NsysChart,
} from "@/components/blog/posts/triton/figures";

/* ── small prose helpers so the post reads like the rest of the site ── */
const P = ({ children }: { children: React.ReactNode }) => (
  <p className="text-[#5e4a30] leading-relaxed mb-4">{children}</p>
);
const H2 = ({ children }: { children: React.ReactNode }) => (
  <h2 className="font-heading text-xl font-bold text-[#2a1c0d] mt-14 mb-4">{children}</h2>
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
/* An outside link. Opens in a new tab so the reader keeps their place. */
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

/* Every outside page the post links to, in one place. */
const L = {
  pranjal: "https://cudaforfun.substack.com/p/outperforming-cublas-on-h100-a-worklog",
  simon: "https://siboehm.com/articles/22/CUDA-MMM",
  triton: "https://github.com/triton-lang/triton",
  tritonLang: "https://triton-lang.org/main/python-api/triton.language.html",
  tritonDot: "https://triton-lang.org/main/python-api/generated/triton.language.dot.html",
  tritonMatmul: "https://triton-lang.org/main/getting-started/tutorials/03-matrix-multiplication.html",
  cublas: "https://docs.nvidia.com/cuda/cublas/index.html",
  cutlass: "https://github.com/NVIDIA/cutlass",
  ptx: "https://docs.nvidia.com/cuda/parallel-thread-execution/index.html",
  ptxMma: "https://docs.nvidia.com/cuda/parallel-thread-execution/index.html#warp-level-matrix-instructions-mma",
  ptxWgmma: "https://docs.nvidia.com/cuda/parallel-thread-execution/index.html#asynchronous-warpgroup-level-matrix-instructions",
  cudaGrids: "https://docs.nvidia.com/cuda/cuda-programming-guide/01-introduction/programming-model.html#thread-blocks-and-grids",
  cudaWarps: "https://docs.nvidia.com/cuda/cuda-programming-guide/01-introduction/programming-model.html#warps-and-simt",
  cudaCaps: "https://docs.nvidia.com/cuda/cuda-programming-guide/05-appendices/compute-capabilities.html#compute-capabilities",
  cudaGpus: "https://developer.nvidia.com/cuda-gpus",
  rtx5090: "https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-5090/",
  tensorCores: "https://developer.nvidia.com/blog/programming-tensor-cores-cuda-9/",
  nsys: "https://docs.nvidia.com/nsight-systems/UserGuide/index.html",
  nvidiaSmi: "https://docs.nvidia.com/deploy/nvidia-smi/index.html",
  torchMatmul: "https://docs.pytorch.org/docs/stable/generated/torch.matmul.html",
  torchSync: "https://docs.pytorch.org/docs/stable/generated/torch.cuda.synchronize.html",
  hilbert: "https://en.wikipedia.org/wiki/Hilbert_curve",
  rowMajor: "https://en.wikipedia.org/wiki/Row-_and_column-major_order",
  fp16: "https://en.wikipedia.org/wiki/Half-precision_floating-point_format",
};

const Quote = ({ children }: { children: React.ReactNode }) => (
  <blockquote className="border-l-2 border-[#2a1c0d] pl-4 italic text-[#5e4a30] my-6">{children}</blockquote>
);
const Li = ({ children }: { children: React.ReactNode }) => (
  <li className="text-[#5e4a30] text-sm leading-relaxed list-disc">{children}</li>
);
const Ul = ({ children }: { children: React.ReactNode }) => (
  <ul className="space-y-2 mb-6 ml-4">{children}</ul>
);
const Figure = ({ title, caption, children }: { title: string; caption?: string; children: React.ReactNode }) => (
  <figure className="my-8 border border-[#dccfb2] p-4 sm:p-5 lg:-mx-32">
    <div className="text-[10px] font-mono text-[#967f5e] uppercase tracking-widest mb-4">{title}</div>
    {children}
    {caption && <figcaption className="text-xs text-[#967f5e] mt-4 leading-relaxed">{caption}</figcaption>}
  </figure>
);
/* The headline number at the end of each kernel section. */
const Perf = ({ value, note }: { value: string; note: string }) => (
  <div className="my-6 border-l-2 border-[#2a1c0d] pl-4">
    <div className="font-heading text-2xl font-bold text-[#2a1c0d]">{value}</div>
    <div className="text-xs font-mono text-[#967f5e] mt-1">{note}</div>
  </div>
);

/* ── code and terminal output, copied from the repo and the recorded runs ── */

const SKELETON_CODE = `
@triton.jit
def matmul_kernel(a_ptr, b_ptr, c_ptr, N,
                  BM: tl.constexpr, BN: tl.constexpr, BK: tl.constexpr):
    pid_m = tl.program_id(0)                 # which tile row am I?
    pid_n = tl.program_id(1)                 # which tile column am I?
    rows = pid_m * BM + tl.arange(0, BM)     # rows of C I own, shape (BM,)
    cols = pid_n * BN + tl.arange(0, BN)     # cols of C I own, shape (BN,)

    acc = tl.zeros((BM, BN), dtype=tl.float32)   # running total for my tile

    for k0 in range(0, N, BK):               # walk along k in chunks of BK
        ks = k0 + tl.arange(0, BK)
        a = tl.load(a_ptr + rows[:, None] * N + ks[None, :])   # A[rows, ks] -> (BM, BK)
        b = tl.load(b_ptr + ks[:, None] * N + cols[None, :])   # B[ks, cols] -> (BK, BN)
        acc = ...                            # add a @ b to the running total

    tl.store(c_ptr + rows[:, None] * N + cols[None, :], acc.to(tl.float16))
`;

const TIMER_CODE = `
def time_fn(fn, warmup=3, runs=20, inner=1):
    for _ in range(warmup):               # pay the one-time costs, throw them away
        fn()
    times = []
    for _ in range(runs):
        torch.cuda.synchronize()          # GPU is idle before we start
        t0 = time.perf_counter()
        for _ in range(inner):
            fn()                          # only queues the work
        torch.cuda.synchronize()          # wait until it has finished
        times.append((time.perf_counter() - t0) / inner)
    return times

def tflops(n, seconds):
    return 2 * n**3 / seconds / 1e12
`;

const K1_CODE = `
    for k in range(0, N):                    # one k at a time
        a = tl.load(a_ptr + rows * N + k)    # A[rows, k], shape (BM,)
        b = tl.load(b_ptr + k * N + cols)    # B[k, cols], shape (BN,)
        a = a.to(tl.float32)
        b = b.to(tl.float32)
        acc += a[:, None] * b[None, :]       # outer product, shape (BM, BN)
`;

const K2_CODE = `
    for k0 in range(0, N, BK):
        ks = k0 + tl.arange(0, BK)
        a = tl.load(a_ptr + rows[:, None] * N + ks[None, :])   # (BM, BK)
        b = tl.load(b_ptr + ks[:, None] * N + cols[None, :])   # (BK, BN)

        a = a.to(tl.float32)
        b = b.to(tl.float32)
        prod = a[:, :, None] * b[None, :, :]   # every a[i,k] * b[k,j], shape (BM, BK, BN)
        acc += tl.sum(prod, axis=1)            # sum over k -> (BM, BN)
`;

const PTX_OUTPUT = `
$ python inspect_ptx.py
k0 {'mma': 0, 'fma': 4, 'mul.f32': 0, 'add.f32': 0}
k1 {'mma': 2, 'fma': 0, 'mul.f32': 0, 'add.f32': 0}
   first mma line: mma.sync.aligned.m16n8k8.row.col.f32.tf32.tf32.f32 { %r98, %r99, %r100, %r101 }, ...
k2 {'mma': 16, 'fma': 0, 'mul.f32': 0, 'add.f32': 0}
   first mma line: mma.sync.aligned.m16n8k16.row.col.f32.f16.f16.f32 { %r168, %r169, %r170, %r171 }, ...
`;

const K3_CODE = `
    for k0 in range(0, N, BK):
        ks = k0 + tl.arange(0, BK)
        a = tl.load(a_ptr + rows[:, None] * N + ks[None, :])   # stays fp16
        b = tl.load(b_ptr + ks[:, None] * N + cols[None, :])   # stays fp16
        acc = tl.dot(a, b, acc)              # tensor core: returns acc + a @ b
`;

const K3_OUTPUT = `
     N     kernel  median TFLOPS      min      max   rel err
  1024     cublas           97.9     86.0     99.8   0.0e+00
  1024     k2_dot           83.0     73.3     84.9   0.0e+00
  2048     cublas          162.9    161.7    163.5   0.0e+00
  2048     k2_dot          156.6    155.2    157.2   0.0e+00
  4096     cublas          216.2    215.2    216.6   0.0e+00
  4096     k2_dot          205.4    204.5    205.9   0.0e+00
`;

const SWEEP_OUTPUT = `
== Finalists, interleaved (10 rounds x 5 runs) ==
cublas                                      212.0 TFLOPS   100.0% of cublas
BM=64  BN=128 BK=32 warps=4 stages=3        209.9 TFLOPS    99.0% of cublas
BM=128 BN=64  BK=32 warps=4 stages=3        209.0 TFLOPS    98.6% of cublas
BM=128 BN=64  BK=32 warps=4 stages=4        208.3 TFLOPS    98.2% of cublas
BM=64  BN=128 BK=32 warps=4 stages=4        208.0 TFLOPS    98.1% of cublas
BM=64  BN=128 BK=64 warps=4 stages=3        207.6 TFLOPS    97.9% of cublas
`;

const STAGES_CODE = `
# num_warps and num_stages are compiler options, passed when the kernel is launched
matmul_kernel[grid](a, b, c, n, BM=64, BN=128, BK=32,
                    num_warps=4, num_stages=3)
`;

const K6_CODE = `
    pid = tl.program_id(0)                       # my id: 0, 1, 2, ...
    num_m = N // BM                              # tiles down
    num_n = N // BN                              # tiles across
    num_in_group = GROUP_M * num_n               # tiles in one band of rows
    group_id = pid // num_in_group               # which band am I in?
    first_m = group_id * GROUP_M                 # first row of that band
    group_size = min(num_m - first_m, GROUP_M)   # last band may be shorter
    pid_in_group = pid % num_in_group            # my position inside the band
    pid_m = first_m + pid_in_group % group_size  # go down the band first
    pid_n = pid_in_group // group_size           # then step across
`;

const GROUP_OUTPUT = `
== N=8192, interleaved (20 rounds x 5 runs) ==
kernel                TFLOPS   % of baseline: median   worst    best  err
cublas                 211.7                   100.0   100.0   100.0  0.0e+00
k2 (2D grid)           200.0                    94.5    93.9    95.3  0.0e+00
k3 GROUP_M=1           198.7                    93.8    92.0    95.1  0.0e+00
k3 GROUP_M=8           208.1                    98.4    94.8    99.3  0.0e+00
k3 GROUP_M=16          213.8                   101.0    97.4   102.0  0.0e+00
k3 GROUP_M=32          215.9                   102.1    98.6   103.0  0.0e+00
k3 GROUP_M=64          217.2                   102.7    99.4   103.6  0.0e+00
k3 GROUP_M=128         200.2                    94.6    91.5    95.5  0.0e+00
`;

const K7_CODE = `
@triton.jit
def matmul_kernel4(a_ptr, b_ptr, c_ptr,
                   N: tl.constexpr,              # was a plain run-time argument
                   BM: tl.constexpr, BN: tl.constexpr, BK: tl.constexpr,
                   GROUP_M: tl.constexpr, STORE_MOD: tl.constexpr):
    ...
`;

const K7_OUTPUT = `
== N=4096, interleaved (20 rounds x 5 runs, 10 call(s) per measurement) ==
kernel                TFLOPS   % of baseline: median   worst    best  err
cublas                 207.6                   100.0   100.0   100.0  0.0e+00
k3                     207.0                    99.7    99.0    99.8  0.0e+00
k4 const N             210.2                   101.3    99.7   101.4  0.0e+00

== N=8192, interleaved (20 rounds x 5 runs, 10 call(s) per measurement) ==
cublas                 212.0                   100.0   100.0   100.0  0.0e+00
k3                     215.5                   101.6    99.6   101.7  0.0e+00
k4 const N             218.8                   103.2   100.9   103.3  0.0e+00
`;

const K8_KERNEL_CODE = `
    # The order is a table built once in Python: table[pid] = (tile row, tile col)
    pid = tl.program_id(0)
    pid_m = tl.load(order_ptr + 2 * pid)
    pid_n = tl.load(order_ptr + 2 * pid + 1)
`;

const HILBERT_CODE = `
def _hilbert_d2xy(side, d):
    """Position number d along a Hilbert curve -> (x, y) on a side x side grid."""
    x = y = 0
    s = 1
    while s < side:
        rx = 1 & (d // 2)
        ry = 1 & (d ^ rx)
        if ry == 0:
            if rx == 1:
                x = s - 1 - x
                y = s - 1 - y
            x, y = y, x
        x += s * rx
        y += s * ry
        d //= 4
        s *= 2
    return x, y

def hilbert_order(num_m, num_n):
    r_m = max(1, num_m // num_n)             # tiles per square cell, vertically
    r_n = max(1, num_n // num_m)             # tiles per square cell, horizontally
    side = num_m // r_m
    order = []
    for d in range(side * side):
        x, y = _hilbert_d2xy(side, d)
        for i in range(r_m):
            for j in range(r_n):
                order.append((y * r_m + i, x * r_n + j))
    return order
`;

const HILBERT_OUTPUT = `
== N=16384, interleaved (20 rounds x 5 runs, 10 call(s) per measurement) ==
kernel                TFLOPS   % of baseline: median   worst    best  err
cublas                 212.8                   100.0   100.0   100.0  0.0e+00
k4 (grouped)           204.0                    95.9    95.7    96.7  0.0e+00
k5 grouped table       204.1                    95.9    95.8    96.6  0.0e+00
k5 hilbert             214.1                   100.6   100.3   100.7  0.0e+00
`;

const FINAL_OUTPUT = `
================ FINAL ================
b2b = 10 back-to-back calls per measurement, single = 1 call
     N  cublas    ours  b2b med%  worst   best  single med%  worst  W cublas  W ours  err      config
   512    46.9    28.2      60.1   58.7   61.2         82.1   80.7       252     184  0.0e+00  BM=32  BN=64  BK=32 warps=4 stages=4 grouped:32
  1024   144.3   143.4      99.3   99.0   99.9         85.7   82.9       387     364  0.0e+00  BM=128 BN=64  BK=32 warps=8 stages=3 grouped:8
  2048   172.0   185.4     107.8  107.3  108.2        104.2  103.7       475     575  0.0e+00  BM=64  BN=64  BK=64 warps=4 stages=3 grouped:16
  4096   203.8   206.6     101.4  101.1  101.4        100.6  100.5       575     575  0.0e+00  BM=64  BN=128 BK=32 warps=4 stages=3 hilbert
  8192   209.2   218.4     104.4  104.3  104.4        103.3  103.2       575     575  0.0e+00  BM=128 BN=128 BK=32 warps=4 stages=3 grouped:32
 16384   212.6   219.9     103.4  103.4  103.5        103.4  103.3       575     575  0.0e+00  BM=128 BN=128 BK=32 warps=4 stages=3 grouped:16
`;

const DEVICE_OUTPUT = `
>>> p = torch.cuda.get_device_properties(0)
name                               NVIDIA GeForce RTX 5090
major, minor                       12, 0
multi_processor_count              170
total_memory                       32102 MB
L2_cache_size                      96 MB
warp_size                          32
max_threads_per_multi_processor    1536
regs_per_multiprocessor            65536
shared_memory_per_multiprocessor   102400
memory_bus_width                   512
`;

const FIXED_OUTPUT = `
fixed settings: {'BM': 64, 'BN': 128, 'BK': 32, 'order': 'hilbert', 'num_warps': 4, 'num_stages': 3}

== 10 call(s) per measurement, 20 paired rounds ==
     N  cublas | one kernel   med%  worst | one config   med%  worst | err
   512    48.1 |       27.7   57.6   54.1 |       28.1   58.5   57.4 | 0.0e+00
  1024   145.9 |      132.2   90.6   90.1 |      130.9   89.7   89.4 | 0.0e+00
  2048   173.4 |      169.5   97.8   97.1 |      171.8   99.2   98.3 | 0.0e+00
  4096   209.4 |      208.3   99.5   99.0 |      211.9  101.2  100.1 | 0.0e+00
  8192   213.5 |      214.6  100.5  100.3 |      218.5  102.4  102.1 | 0.0e+00
 16384   214.1 |      210.8   98.5   98.3 |      215.0  100.4  100.2 | 0.0e+00

== 1 call(s) per measurement, 20 paired rounds ==
     N  cublas | one kernel   med%  worst | one config   med%  worst | err
   512    20.7 |       13.0   62.7   60.7 |       13.6   65.9   62.9 | 0.0e+00
  1024    95.6 |       76.1   79.7   77.7 |       76.3   80.1   77.5 | 0.0e+00
  2048   159.4 |      150.6   94.4   93.5 |      152.7   95.8   95.0 | 0.0e+00
  4096   204.7 |      202.4   98.8   98.3 |      205.8  100.5   99.9 | 0.0e+00
  8192   208.7 |      209.8  100.5  100.3 |      213.4  102.3  102.0 | 0.0e+00
 16384   212.7 |      209.7   98.6   98.4 |      213.9  100.6  100.4 | 0.0e+00
`;

const NSYS_OUTPUT = `
$ nsys profile -o nsys_8192 --trace=cuda python trace_run.py both 8192
$ nsys stats --report cuda_gpu_kern_sum nsys_8192.nsys-rep

 ** CUDA GPU Kernel Summary (cuda_gpu_kern_sum):

 Instances   Avg (ns)     Med (ns)    Min (ns)   Max (ns)   Name
        33  4,953,815.5  4,985,163.0  4,794,155  5,073,835  void cutlass::Kernel2<cutlass_80_tensorop_f16_s16816gemm_relu_f16_128x64_64x3_nn_align8>(T1::Params)
        33  4,790,186.6  4,811,883.0  4,688,138  4,870,251  matmul_kernel5

# N = 4096
        33    628,384.4    627,938.0    621,729    636,801  void cutlass::Kernel2<cutlass_80_tensorop_f16_s16816gemm_relu_f16_128x64_64x3_nn_align8>(T1::Params)
        33    619,234.3    618,753.0    615,553    626,338  matmul_kernel5

# N = 2048
        33     97,549.8     97,504.0     96,768     99,968  void cutlass::Kernel2<cutlass_80_tensorop_f16_s16816gemm_relu_f16_128x128_32x4_nn_align8>(T1::Param...
        33     88,755.6     88,512.0     87,840     91,712  matmul_kernel5
`;

const PAIRED_CODE = `
# Every kernel takes a turn in every round, so drift hits all of them equally.
per_round = {name: [] for name in calls}
for _ in range(rounds):
    for name, call in calls.items():
        per_round[name].append(
            statistics.median(time_fn(call, warmup=1, runs=runs, inner=inner)))

# Compare each kernel with cuBLAS measured in the SAME round.
base = per_round["cublas"]
pct = [100 * b / t for b, t in zip(base, per_round[name])]
print(statistics.median(pct), min(pct), max(pct))    # median, worst, best round
`;

export default function TritonMatmulPost() {
  return (
    <article className="max-w-3xl mx-auto">
      <P>
        In this post we will build a matrix multiplication kernel for the RTX 5090, one step at a
        time, in <A href={L.triton}>Triton</A>. We start from a kernel that reaches 5% of cuBLAS
        and finish with one that outperforms cuBLAS by 1 to 8% for N = 2048 up to 16384. The
        kernel is a few dozen lines of Python, and every number below comes from a real run with
        its terminal output next to it.
      </P>
      <P>
        <A href={L.cublas}>cuBLAS </A> is NVIDIA&apos;s own library of linear-algebra kernels. When
        PyTorch multiplies two matrices on a GPU, cuBLAS is what runs. It is written by the people
        who design the hardware and has been tuned for years, which makes it the natural thing to
        measure against.
      </P>
      <P>
        The idea is borrowed. Pranjal Shankhdhar wrote a worklog called{" "}
        <A href={L.pranjal}>Outperforming cuBLAS on H100</A>, itself a sequel to{" "}
        <A href={L.simon}>Simon Boehm&apos;s matmul worklog</A>, where a CUDA kernel is improved step
        by step until it beats NVIDIA&apos;s library on a data-center GPU. That post is written in CUDA
        and PTX for Hopper. This one asks what the same journey looks like with two things
        changed: Triton in place of CUDA, and a consumer GPU in place of an H100. The answer turns
        out to be a different set of optimizations, because the hardware path is different.
      </P>
      <P>
        You do not need to have read either post, or to know CUDA or Triton. Each idea is explained
        when it is first needed, with a diagram, and each claim is followed by the measurement
        that backs it. Links go to the official documentation where there is more to read.
      </P>

      <Figure
        title="Where we end up · tuned Triton kernel as a percentage of cuBLAS"
        caption="Median of 20 paired rounds per size, with the slowest round next to it. fp16 inputs, fp32 accumulation, square matrices. Two timing methods are shown and both are explained in the appendix."
      >
        <FinalChart />
      </Figure>

      <P>
        Our aim is not a cuBLAS replacement. cuBLAS works for every shape and size without being
        told anything. Our kernel handles square power-of-two matrices, is compiled for one size,
        and is tuned for that size. The aim is a small kernel that is slightly faster on large
        matrices, and to understand exactly where each percent comes from.
      </P>

      <H2>Quick recap: how a matmul kernel is structured</H2>
      <P>
        We compute <C>C = A × B</C>. Each element of C is one row of A paired with one column of
        B: multiply them element by element and add up the products.
      </P>
      <CodeBlock code={"C[i, j] = A[i, 0]·B[0, j] + A[i, 1]·B[1, j] + ... + A[i, N-1]·B[N-1, j]"} language="bash" title="one output element" showLineNumbers={false} />
      <P>
        The index that runs along the sum is called k. For N = 4096, one element of C is 4,096
        multiplies and 4,096 adds. There are 4096 × 4096, about 16.8 million, elements. That is
        68.7 billion multiply-adds for one matrix product, and a good kernel on this card finishes
        them in about two thirds of a millisecond.
      </P>
      <P>
        Nobody computes the elements one by one. The large multiplication is broken into output
        tiles. Each tile is a <C>BM × BN</C> piece of C, and one small program computes it.
      </P>
      <Figure
        title="Diagram · one tile of C and the data it needs"
        caption="To compute the dark tile we need the light strip of A (the tile's rows, all of k) and the light strip of B (all of k, the tile's columns). The strips are too long to hold at once, so they are read in chunks of BK, shown darker."
      >
        <MatmulTilesDiagram />
      </Figure>
      <P>
        For each chunk we multiply a <C>BM × BK</C> piece of A by a <C>BK × BN</C> piece of B and
        get a <C>BM × BN</C> block. The chunks run along k, so the final tile is simply the sum of
        all those blocks. The program keeps a running total in registers, adds to it chunk after
        chunk, and writes it to C at the end. Every kernel in this post has this shape.
      </P>
      <P>
        Three sizes describe a kernel, and they come up in every section. <C>BM</C> and{" "}
        <C>BN</C> are the height and width of the tile. <C>BK</C> is how much of k is read per
        step. With a 64 × 128 tile and BK = 32 at N = 4096, one program owns 8,192 elements of C
        and takes 4096 ÷ 32 = 128 steps along k to finish them.
      </P>

      <H2>Triton in four ideas</H2>
      <P>
        Triton is a small language inside Python for writing GPU kernels. You decorate a Python
        function with <C>@triton.jit</C>, and the first time it is called Triton compiles it to
        GPU code. Everything the kernel can do is in one module,{" "}
        <A href={L.tritonLang}>triton.language</A>, imported as <C>tl</C>. If you have only
        written CUDA, or neither, these four ideas are all the Triton you need.
      </P>
      <H3>1. You write one tile; Triton runs it everywhere</H3>
      <P>
        A Triton kernel is a function that runs many times in parallel. Each copy is called a
        program, and the set of all of them is the grid. A program asks which one it is with{" "}
        <C>tl.program_id</C> and works out which rows and columns of C it owns. In CUDA terms a
        program is a{" "}<A href={L.cudaGrids}>thread block</A>, and the grid is the same grid.
      </P>
      <P>
        You choose the grid when you launch the kernel. For a 4096 × 4096 matrix and 32 × 32
        tiles it is 128 × 128, so 16,384 copies of the same function, each with a different id.
      </P>
      <Figure title="Diagram · the grid of programs">
        <ProgramGridDiagram />
      </Figure>
      <H3>2. You work with whole blocks</H3>
      <P>
        <C>tl.arange(0, 32)</C> is the vector 0 to 31. So <C>pid_m * 32 + tl.arange(0, 32)</C> is
        every row the program owns, in one value. Loads, multiplies and stores all act on blocks
        like this. There is no loop over threads; the compiler decides how threads share the block.
      </P>
      <P>
        If you know NumPy this will feel familiar, and the same broadcasting rules apply. The
        difference is that the sizes must be known when the kernel is compiled. That is what{" "}
        <C>tl.constexpr</C> marks in the code below: a value fixed at compile time, like a tile
        size.
      </P>
      <H3>3. Memory is one long line</H3>
      <P>
        A matrix arrives as a pointer to its first element, with the rows laid end to end. This
        layout is called <A href={L.rowMajor}>row-major</A>. Element (row, col) of an N-wide
        matrix sits at position <C>row * N + col</C> from the start.
      </P>
      <P>
        To load a 2D block you build a 2D block of addresses. <C>rows[:, None]</C> turns the rows
        into a column, <C>ks[None, :]</C> turns the k indices into a row, and adding a column to a
        row gives every combination. So <C>rows[:, None] * N + ks[None, :]</C> is the address of
        every (row, k) pair, and a single <C>tl.load</C> on it fetches the whole block.
      </P>
      <Figure title="Diagram · why the address is row · N + column">
        <FlatMemoryDiagram />
      </Figure>
      <H3>4. The compiler picks the instructions</H3>
      <P>
        This is the big difference from the CUDA post. There you choose the tensor-core
        instruction, write the barriers and schedule the warps by hand. In Triton you describe
        the math and a handful of knobs, and the compiler emits the PTX.
      </P>
      <P>
        <A href={L.ptx}>PTX</A> is NVIDIA&apos;s assembly language for GPUs: the list of low-level
        instructions the hardware will actually run. Triton keeps the PTX of every kernel it
        compiles, so we can open it and look. Part of this worklog is doing exactly that, to see
        what we were given.
      </P>
      <P>Put together, the skeleton shared by every kernel below is this:</P>
      <CodeBlock code={SKELETON_CODE} language="python" title="the shape of every kernel" highlightedLines={[15]} />
      <P>
        Only the highlighted line, and a few lines at the top that decide which tile a program
        owns, change from kernel to kernel.
      </P>

      <H2>The machine: an RTX 5090</H2>
      <P>
        Before the first kernel, a look at the card it runs on, the{" "}
        <A href={L.rtx5090}>GeForce RTX 5090</A>. Every kernel in this post is an answer to some
        limit of this hardware, so it helps to have the picture in mind.
      </P>
      <Figure
        title="Diagram · an RTX 5090 from the outside in"
        caption="Left: the whole card. Right: one of its 170 SMs. The numbers are what the CUDA driver reports for this card, listed below; the layout is a schematic."
      >
        <GpuAnatomyDiagram />
      </Figure>
      <CodeBlock code={DEVICE_OUTPUT} language="bash" title="terminal · what the driver reports (fields picked from torch.cuda.get_device_properties)" showLineNumbers={false} />
      <P>
        A GPU is not one fast processor. It is many small ones side by side. NVIDIA calls each one
        a <B>streaming multiprocessor</B>, or SM, and the 5090 has 170 of them. Each SM has its
        own arithmetic units, its own tensor cores, 65,536 registers and 100 KB of scratch memory.
        All 170 share two things: a 96 MB <B>L2 cache</B> and, behind it, the 32 GB of main
        memory where our matrices live.
      </P>
      <P>
        Threads on an SM run in groups of 32 called <A href={L.cudaWarps}>warps</A>. All 32
        threads of a warp execute
        the same instruction at the same moment, each on its own data. This is where the hardware
        meets Triton: one Triton program is a team of <C>num_warps</C> warps, and it runs from
        start to finish on a single SM. With <C>num_warps = 4</C> that is 128 threads computing
        one tile of C.
      </P>
      <P>
        The matrix is cut into far more tiles than there are SMs. At N = 4096 with 64 × 128 tiles
        there are 2,048 programs for 170 SMs. So the programs queue up. An SM holds at most
        1,536 threads, which is 12 of our 128-thread programs, and fewer if they need more
        registers or scratch memory than it has. When one finishes the next one in line takes its place.
      </P>
      <P>
        It also helps to see the storage as a ladder, from fast and tiny to slow and huge. A
        value a thread is working on sits in a <B>register</B>. Data that the threads of one
        program pass between themselves sits in <B>shared memory</B>. Data that was used recently
        by anyone sits in the <B>L2 cache</B>. Everything else is in <B>main memory</B>. Each
        step down is larger and slower, and most of the work in this post is about keeping the
        data we need on the upper steps. NVIDIA lists these limits for every generation in the{" "}
        <A href={L.cudaCaps}>compute capabilities tables</A> of the CUDA guide.
      </P>
      <P>
        The parts of this picture come back one by one in the kernels that follow:
      </P>
      <Ul>
        <Li><B>Tensor cores</B> do a small matrix multiply in a single instruction. Getting the compiler to use them is the whole story of Kernels 2 and 3. On this card the instruction is <C>mma</C>, not the larger <C>wgmma</C> of the H100, which shapes everything after.</Li>
        <Li><B>Registers</B> are the fastest storage there is, and private to a thread. A thread has at most 255 of them. They hold the running total for the tile, which is what limits the tile size in Kernel 4.</Li>
        <Li><B>Main memory</B> is big and far away. A load takes long enough that the tensor cores would sit idle waiting for it. Kernel 5 overlaps the loads with the arithmetic.</Li>
        <Li><B>The L2 cache</B> is 96 MB and shared by all 170 SMs, so what it holds depends on which tiles are running at the same moment. Kernels 6 and 8 choose that on purpose.</Li>
        <Li><B>Power</B> is capped at 575 W. From N = 4096 up, both cuBLAS and our kernel run at that cap, so neither wins by drawing more.</Li>
      </Ul>

      <H2>Setup</H2>
      <Ul>
        <Li><B>GPU:</B> NVIDIA GeForce RTX 5090, 32 GB, power cap 575 W. Driver 595.99.02.</Li>
        <Li><B>Software:</B> PyTorch 2.11.0+cu130, Triton 3.6.0, Python 3.12.</Li>
        <Li><B>Matrices:</B> square, M = N = K. fp16 inputs, fp32 accumulation, fp16 output. All row-major. Filled from a normal distribution with mean 0 and standard deviation 1.</Li>
        <Li><B>Baseline:</B> <A href={L.torchMatmul}>torch.matmul</A>, which calls cuBLAS.</Li>
        <Li><B>Speed:</B> TFLOPS, computed as <C>2 · N³ / time</C>. One multiply and one add for each of the N³ terms.</Li>
        <Li><B>Correctness:</B> every kernel is compared with the cuBLAS result on every run.</Li>
      </Ul>
      <P>
        Two of those lines deserve a sentence each. <B>fp16</B> is{" "}
        <A href={L.fp16}>half precision</A>: a 16-bit number with about three significant decimal
        digits. It is the usual format for neural-network inference, it takes half the memory of
        fp32, and it is what the tensor cores are fastest at. <B>TFLOPS</B> means trillions of
        floating-point operations per second. A matrix product of size N is 2 · N³ operations, so
        for N = 4096 that is 137 billion, and a kernel that finishes in 0.66 milliseconds is
        running at about 207 TFLOPS. Higher is better, and it lets us compare different sizes on
        one scale.
      </P>
      <P>
        All percentages in this post are against cuBLAS on this same 5090. They are not comparable
        with H100 numbers: the original post measures cuBLAS at 716 TFLOPS there, and on this card
        cuBLAS reaches about 210.
      </P>
      <P>
        One thing about measurement is worth saying up front, because every comparison depends on
        it. A GPU drifts as it warms up, by more than the few percent we are fighting over. So the
        kernels are never timed one after another. They take turns, round after round, and each
        kernel is compared with the cuBLAS time from the same round. I report the median round and
        the slowest round. The details are in the appendix.
      </P>

      <H2>Kernel 1: no tensor cores</H2>
      <P>
        We start with plain arithmetic, the equivalent of the starting point in the original post.
        The simplest way to fill a tile is to take one value of k at a time. For a single k, the
        contribution to the tile is an outer product: the column of A for our rows, times the row
        of B for our columns.
      </P>
      <P>
        An outer product multiplies every element of a column by every element of a row. The
        column (1, 2) times the row (3, 4, 5) gives a 2 × 3 block: (3, 4, 5) on top and (6, 8, 10)
        below. In the kernel, <C>a[:, None] * b[None, :]</C> does this for a column of 32 and a
        row of 32, giving the 32 × 32 contribution of one k. Add up the contributions of all 4,096
        values of k and the tile is done.
      </P>
      <Figure title="Diagram · one k at a time">
        <OuterProductDiagram />
      </Figure>
      <CodeBlock code={K1_CODE} language="python" title="k0_naive.py · the loop" />
      <P>
        Two things make this slow, and both are instructive. First, each multiply-add is done by
        an ordinary <C>fma</C> instruction. <C>fma</C> is fused multiply-add: it computes{" "}
        <C>a · b + c</C> for one pair of numbers. It is what a GPU thread uses for everyday
        arithmetic, and the tensor cores are not involved at all.
      </P>
      <P>
        Second, look at the two loads. <C>B[k, cols]</C> reads 32 neighbours from one row: 64
        bytes in a single stretch of memory. <C>A[rows, k]</C> reads one element from each of 32
        different rows. A row at N = 4096 is 4096 × 2 bytes long, so consecutive elements of that
        load are 8 KB apart. Same number of values, very different cost: memory is fetched in
        stretches, and the first load needs one stretch where the second needs 32.
      </P>
      <P>
        This kernel is our floor. It is correct, it uses the same tiles as everything that
        follows, and it shows what the card does without its special hardware.
      </P>
      <Perf value="11.8 TFLOPS · 5.7% of cuBLAS" note="N = 4096, 32 × 32 tiles. PTX: mma 0, fma 4." />

      <H2>Kernel 2: the compiler finds the tensor cores</H2>
      <P>
        The natural next step is to stop going one k at a time. Load a whole <C>BM × BK</C> chunk
        of A and a <C>BK × BN</C> chunk of B, build every product as a 3D block, and sum over the k
        axis. This is the textbook definition of matmul written with broadcasting.
      </P>
      <CodeBlock code={K2_CODE} language="python" title="k1_naive.py · the loop" highlightedLines={[8, 9]} />
      <P>
        The two highlighted lines are the whole idea, so here they are slowly. <C>a</C> has shape
        (BM, BK) and <C>b</C> has shape (BK, BN). Adding an empty axis to each lines them up:{" "}
        <C>a[:, :, None]</C> is (BM, BK, 1) and <C>b[None, :, :]</C> is (1, BK, BN). Multiplying
        them gives a (BM, BK, BN) block holding every product <C>a[i, k] · b[k, j]</C>. Summing
        over the middle axis adds up the k terms for each (i, j), which is exactly the formula
        for one element of C. It also fixes the second problem of Kernel 1: both loads now read
        rows of neighbours.
      </P>
      <P>
        There is no tensor-core call anywhere in that code. It is a multiply and a sum. But it
        runs more than five times faster than Kernel 1, and the reason is in the PTX. Triton keeps
        the assembly it generates for each compiled kernel, so a short script can count the
        instructions in it:
      </P>
      <CodeBlock code={PTX_OUTPUT} language="bash" title="terminal · instruction counts in the generated PTX" showLineNumbers={false} />
      <P>
        <C>k0</C> is Kernel 1 and contains only <C>fma</C>. <C>k1</C> is this kernel, and it
        contains <C>mma</C> and no <C>fma</C> at all.{" "}
        <A href={L.ptxMma}>mma</A> is matrix-multiply-accumulate:
        a whole small matrix product in one instruction, executed by the tensor cores. Triton
        recognised the multiply-then-sum pattern as a matrix product and emitted a tensor-core
        instruction in <C>tf32</C> mode, the tensor-core format for fp32 inputs.
      </P>
      <Quote>
        Write the math plainly and the compiler may hand you the tensor cores without being asked.
        Reading the PTX is how you find out what you were actually given.
      </Quote>
      <Perf value="62.0 TFLOPS · 29.9% of cuBLAS" note="N = 4096, 32 × 32 tiles, BK = 8. PTX: mma.sync m16n8k8, tf32." />

      <H2>The tensor core on an RTX 5090</H2>
      <P>
        A <A href={L.tensorCores}>tensor core</A> is a circuit inside each SM that does one thing:
        multiply two small matrices and add the result to a third. Ordinary arithmetic units
        handle one pair of numbers per instruction. A tensor core handles a whole small matrix
        product per instruction, which is why it is so much faster for this job. NVIDIA added
        them for deep learning, where almost all the time goes into matrix products.
      </P>
      <P>
        Before using the tensor cores on purpose, it helps to see what one instruction does. This
        is the fp16 instruction Triton emits on this card:
      </P>
      <CodeBlock code={"mma.sync.aligned.m16n8k16.row.col.f32.f16.f16.f32"} language="bash" title="the instruction" showLineNumbers={false} />
      <Ul>
        <Li><C>m16n8k16</C>: m = 16, n = 8, k = 16. A 16 × 16 piece of A times a 16 × 8 piece of B gives a 16 × 8 piece of C.</Li>
        <Li><C>f32.f16.f16.f32</C>: fp32 result, fp16 A, fp16 B, fp32 running total. The inputs are half precision; the accumulation is not.</Li>
        <Li><C>sync</C>: the instruction completes before the thread moves on.</Li>
        <Li>It is executed by one warp, 32 threads working together.</Li>
      </Ul>
      <Figure title="Diagram · what one mma instruction computes">
        <MmaDiagram />
      </Figure>
      <P>
        Count what that one instruction does. It produces 16 × 8 = 128 outputs, and each output
        is a sum of 16 products. That is 2,048 multiply-adds in a single instruction, against one
        for the <C>fma</C> of Kernel 1. The word accumulate matters too: the instruction adds its
        result to the running total it is given, so a chain of them along k builds up the tile
        with no separate add step.
      </P>
      <H3>mma and wgmma</H3>
      <P>
        This is where the 5090 story parts from the H100 story. There are two families of
        tensor-core instruction, and which one you get depends on the chip.
      </P>
      <P>
        <C>mma</C> stands for matrix multiply-accumulate. It is the older family. One warp runs
        it, the inputs sit in that warp&apos;s registers, and the thread waits until it is done. Its
        output block is small and fixed: 16 × 8.
      </P>
      <P>
        <A href={L.ptxWgmma}>wgmma</A> is warp-group <C>mma</C>, added for Hopper, the generation
        of the H100. A
        group of four warps runs one instruction together. It can read its inputs directly from
        shared memory, it runs asynchronously so the threads can do other work meanwhile, and one
        instruction can produce up to a 64 × 256 block. The original post is built on it. Much of
        that post is about feeding it: bigger tiles so a bigger <C>wgmma</C> fits, extra
        warp-groups so the registers fit.
      </P>
      <div className="my-6 overflow-x-auto">
        <table className="w-full text-xs font-mono border border-[#dccfb2]">
          <thead>
            <tr className="bg-[#ebe0ca] text-[#2a1c0d] text-left">
              <th className="p-2 font-semibold"></th>
              <th className="p-2 font-semibold">mma (this post)</th>
              <th className="p-2 font-semibold">wgmma (original post)</th>
            </tr>
          </thead>
          <tbody className="text-[#5e4a30]">
            {[
              ["runs on", "RTX 5090", "H100 (Hopper)"],
              ["who executes it", "one warp, 32 threads", "a warp-group, 128 threads"],
              ["output of one instruction", "16 × 8", "up to 64 × 256"],
              ["inputs come from", "registers", "shared memory or registers"],
              ["waits for the result", "yes (sync)", "no (async)"],
            ].map((r) => (
              <tr key={r[0]} className="border-t border-[#dccfb2]">
                <td className="p-2 text-[#2a1c0d]">{r[0]}</td>
                <td className="p-2">{r[1]}</td>
                <td className="p-2">{r[2]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <P>
        We could not use <C>wgmma</C> here, and it is not a Triton setting we missed.{" "}
        <C>wgmma</C> is an instruction of the Hopper chip. The 5090 is a different chip (the
        driver reports it as compute capability 12.0, where the H100 is 9.0, as in{" "}
        <A href={L.cudaGpus}>NVIDIA&apos;s list</A>) and does not have it.
        So Triton emits <C>mma</C> for this card, which is what the PTX above shows. NVIDIA&apos;s own
        library does the same: later in this post a trace shows cuBLAS running a kernel built on
        the 16 × 8 × 16 <C>mma</C> on this card too.
      </P>
      <P>
        Two things follow for the rest of this post. The big lever of the original, growing the
        tile to unlock a larger instruction, does not exist here. And both sides of our comparison
        are built from the same small instruction, so whatever separates them has to come from
        everything around it: how data is loaded, how many registers are used, and the order the
        tiles run in.
      </P>
      <Figure
        title="Diagram · output of one instruction, drawn to scale"
        caption="The largest wgmma shape produces 128 times as many outputs per instruction as mma. On the 5090, a bigger tile does not unlock a bigger instruction; it only means more of the same small ones."
      >
        <InstructionScaleDiagram />
      </Figure>
      <P>
        So a tile is covered by many small instructions. A 64 × 128 tile needs 4 × 16 = 64 of them
        for every 16-deep slice of k.
      </P>
      <Figure title="Diagram · a tile is covered by many mma instructions">
        <TileCoverageDiagram />
      </Figure>
      <P>
        The PTX confirms the arithmetic. For a 64 × 64 tile with BK = 32, we expect 32 instructions
        per slice and two slices, so 64. The instruction count printed above for that kernel is 16,
        because PTX is the code for a single warp and four warps share the tile: 64 ÷ 4 = 16.
      </P>

      <H2>Kernel 3: tl.dot</H2>
      <P>
        Now we ask for the tensor core directly. Three changes to Kernel 2: keep the loaded chunks
        in fp16 (drop the casts), keep the running total in fp32, and replace the multiply-and-sum
        with one call.
      </P>
      <CodeBlock code={K3_CODE} language="python" title="k2_dot.py · the loop" highlightedLines={[5]} />
      <P>
        <A href={L.tritonDot}>tl.dot(a, b, acc)</A> means <C>acc + a @ b</C>: the matrix product
        of the two chunks, added to the running total. It returns the new total, which is why it
        is assigned back to <C>acc</C>. This is the same shape as the <C>mma</C> instruction
        itself, multiply two matrices and accumulate, so the compiler can map one onto the other
        directly: it cuts the chunk into 16 × 8 pieces and emits one <C>mma</C> for each.
      </P>
      <P>
        The mix of types is deliberate. fp16 inputs halve the memory traffic and are what the
        tensor core is built for. But fp16 holds only about three significant digits, and each
        element of C is a sum of 4,096 products. Adding thousands of small terms into a
        three-digit total would lose most of them. So the running total is kept in fp32, and the
        result is rounded to fp16 once, at the final store.
      </P>
      <CodeBlock code={K3_OUTPUT} language="bash" title="terminal · first run of Kernel 3" showLineNumbers={false} />
      <P>
        Two things in that output. The speed: one line took us from 30% to 95% of cuBLAS. And the
        last column: the relative error against cuBLAS is exactly zero at every size. The output
        is bit-identical. Kernels 1 and 2 differ from cuBLAS in the last fp16 digit, as any two
        correct kernels that add in different orders will. This one does not differ at all, which
        suggests it performs the same additions in the same order as cuBLAS does. We will see
        further down that cuBLAS does use the same instruction.
      </P>
      <Perf value="199.3 TFLOPS · 96.0% of cuBLAS" note="N = 4096, 64 × 64 tiles, BK = 32, compiler options at their defaults. PTX: mma.sync m16n8k16, fp16." />
      <P>
        At the same stage the original post is at 317 of 716 TFLOPS. The 5090 is a much easier
        machine to get close on. It also means everything from here is a fight for the last few
        percent, so the measurements have to be careful and the gains will be small.
      </P>

      <H2>Kernel 4: tile size and team size</H2>
      <P>
        Kernel 3 used tile sizes picked by guess. There are two related knobs. Think of one
        program as a small team computing one tile.
      </P>
      <Ul>
        <Li><B>Tile size (BM, BN, BK)</B> is how big a piece of the answer each team takes. A bigger tile reuses every loaded chunk for more outputs, so there is less memory traffic per unit of work.</Li>
        <Li><B>num_warps</B> is the team size, in groups of 32 threads. More threads share the work, but fewer teams fit on the GPU at once.</Li>
      </Ul>
      <P>
        Here is why a bigger tile means less memory traffic. In one step along k a program loads
        a BM × BK chunk of A and a BK × BN chunk of B, and uses them for BM × BN × BK
        multiply-adds. Divide the work by the values loaded and BK cancels, leaving{" "}
        <C>BM · BN / (BM + BN)</C> multiply-adds per value loaded. For a 64 × 64 tile that is 32.
        For 64 × 128 it is about 43. For 128 × 128 it is 64. The bigger the tile, the more use
        each loaded value gets.
      </P>
      <P>
        The limit on tile size is registers. The running total lives in registers, one value per
        output element, spread over the team&apos;s threads, and a thread has{" "}
        <A href={L.cudaCaps}>at most 255</A>. When a thread
        runs out, values spill to memory and the kernel slows down sharply. This is the same wall
        the original post hits when it grows its tile, and its fix is the same idea as raising
        <C>num_warps</C>: more threads, fewer registers each.
      </P>
      <Figure
        title="Arithmetic · registers per thread just for the running total"
        caption="Tile area divided by the number of threads. This counts only the running total; the kernel needs more registers for addresses and loaded data. A 256 × 256 tile does not fit even with 8 warps."
      >
        <RegisterChart />
      </Figure>
      <P>
        Rather than reason about the best combination, I measured all of them: 216 settings at
        N = 4096, with BM and BN from 64, 128, 256, BK from 16, 32, 64, 4 or 8 warps, and the
        pipelining depth from the next section. The winner is a <B>64 × 128 tile, BK = 32, 4
        warps</B>. That is 64 registers per thread for the running total, comfortably inside the
        limit.
      </P>
      <P>
        The interesting part is what did not win. Nothing with a 128 × 128 or larger tile made the
        top ten at this size, and 4 warps beat 8. On the H100 a bigger tile pays for itself by
        unlocking a bigger <C>wgmma</C>. Here the instruction is fixed at 16 × 8, so beyond a point
        a bigger tile only costs registers. Later we will see the best tile does grow with the
        matrix, for a different reason.
      </P>

      <H2>Kernel 5: hiding load latencies</H2>
      <P>
        Each trip round the loop does two things: load a chunk of A and B, then multiply. Done in
        turn, the tensor cores sit idle during every load. The original post spends a whole
        section on this. It splits the thread block into a producer warp-group that loads and a
        consumer that multiplies, with a circular buffer and barriers between them, so that loads
        and tensor-core work overlap.
      </P>
      <P>
        Triton has the same idea as a compiler option. <C>num_stages</C> is how many chunks are in
        flight at once. With 1, the program loads, waits, multiplies. With 3, the loads for the
        next two iterations are already under way while the current chunk is being multiplied.
      </P>
      <P>
        Think of a kitchen. With one stage the cook asks for the next ingredient only after
        finishing the current dish, and stands idle until it arrives. With three stages the next
        two ingredients were ordered while the cook was still busy, so there is always something
        ready to work on. The cost is counter space: every chunk in flight has to wait somewhere,
        which is why more stages are not automatically better.
      </P>
      <P>
        The kernel code does not change at all. The loop is the same; the compiler reorders the
        loads inside it.
      </P>
      <Figure title="Diagram · num_stages = 1 against num_stages = 3">
        <PipelineDiagram />
      </Figure>
      <CodeBlock code={STAGES_CODE} language="python" title="pipelining is one argument" showLineNumbers={false} />
      <P>
        The sweep measured every tile with 1, 2, 3 and 4 stages. Here are the four best tiles with
        pipelining off and on:
      </P>
      <Figure
        title="Measured · the best tiles with 1 stage and with 3 stages, N = 4096"
        caption="TFLOPS from one quick pass of the sweep. Every tile gains 7 to 12 TFLOPS from pipelining. Going to 4 stages gave nothing more."
      >
        <SweepChart />
      </Figure>
      <P>
        Those are single quick measurements, good for ranking. For the real number, the finalists
        were re-measured against cuBLAS in paired rounds:
      </P>
      <CodeBlock code={SWEEP_OUTPUT} language="bash" title="terminal · sweep finalists, paired with cuBLAS" showLineNumbers={false} />
      <P>
        And here is pipelining isolated, same tile, off against on, at two sizes:
      </P>
      <Figure title="Measured · what pipelining is worth, as % of cuBLAS" caption="64 × 128 tile, BK = 32, 4 warps. Paired rounds from the final benchmark script.">
        <StagesChart />
      </Figure>
      <Perf value="207.1 TFLOPS · 99.8% of cuBLAS" note="N = 4096, 64 × 128 tile, BK = 32, 4 warps, 3 stages. With 1 stage: 197.5 TFLOPS, 95.1%." />
      <P>
        At N = 4096 we are now level with cuBLAS. At N = 8192 the same kernel is only at 92.1%.
        Something gets worse as the matrices grow, and it is not the arithmetic.
      </P>

      <H2>Kernel 6: scheduling tiles for the L2 cache</H2>
      <P>
        Here is how big one of our matrices is:
      </P>
      <Figure title="Arithmetic · size of one fp16 matrix against the L2 cache" caption="N × N × 2 bytes. Three of these are involved in every multiply. The dashed line is the 96 MB the driver reports for the L2 cache.">
        <MatrixSizeChart />
      </Figure>
      <P>
        Between the GPU&apos;s main memory and the programs sits the L2 cache: a fast shelf of recently
        used data, shared by all programs. A load that finds its data on the shelf is quick. On
        this card the shelf is 96 MB.
      </P>
      <P>
        Put that next to the sizes above. At N = 4096, A, B and C together are 96 MB, the size of
        the whole shelf. At N = 8192 a single matrix is 128 MB and no longer fits by itself. That
        is the step between the two sizes where our kernel fell from 99.8% to 92.1%. Once the
        data cannot all stay on the shelf, what is on it depends on which programs are asking at
        the same time.
      </P>
      <P>
        Recall the recap diagram. A tile needs the strip of A for its row and the strip of B for
        its column. So two tiles in the same row of C share their A strip, and two tiles in the
        same column share their B strip. Programs start roughly in order of their id, many at a
        time. If the tiles running together are one long row, they share a single A strip and each
        needs a different B strip. If they form a compact block, they share a few of both.
      </P>
      <Figure
        title="Animation · which tiles run together, and what they need"
        caption="A toy 8 × 8 grid of tiles with 16 programs running at a time. Press Run, or step through the batches. Row order and column order keep 10 different strips in flight; the grouped order keeps 8. The real grid at N = 8192 has 128 × 64 tiles and the GPU does not run in strict batches, but the idea carries over."
      >
        <TileOrderExplorer only={["row", "grouped", "column"]} />
      </Figure>
      <P>
        So we choose the order. Use a 1D grid, so each program has a single id, and translate the
        id into a tile row and column so that ids fill a band of <C>GROUP_M</C> rows at a time,
        going down the band first and then stepping across. It is ten lines at the top of the
        kernel, and nothing else changes. The trick comes from the{" "}
        <A href={L.tritonMatmul}>Triton matrix multiplication tutorial</A>.
      </P>
      <CodeBlock code={K6_CODE} language="python" title="k3_grouped.py · from program id to tile" />
      <P>
        A worked example makes the mapping concrete. At N = 8192 with 64 × 128 tiles there are
        128 tile rows and 64 tile columns. Take <C>GROUP_M = 64</C>, so a band is 64 rows tall
        and holds 64 × 64 = 4,096 tiles. Programs 0 to 63 get tile rows 0 to 63 in column 0.
        Program 64 goes back to row 0 and moves to column 1. This continues across the band, and
        program 4,096 starts the second band at row 64, column 0. At any moment the tiles that
        are running sit in a few neighbouring columns of one band.
      </P>
      <P>
        <C>GROUP_M = 1</C> is plain row order. <C>GROUP_M</C> equal to the number of tile rows is
        plain column order. Everything in between is a band. Here is the speed for each band
        height, at two matrix sizes:
      </P>
      <Figure
        title="Measured · speed against band height"
        caption="20 paired rounds per point. At N = 8192 the band height moves the kernel by 9 points. At N = 4096 the line is flat: the order does not matter at all."
      >
        <GroupSweepChart />
      </Figure>
      <CodeBlock code={GROUP_OUTPUT} language="bash" title="terminal · N = 8192" showLineNumbers={false} />
      <P>
        Look at what stayed the same in that table. The error column is zero in every row: the
        output is bit-identical. The instructions are the same. The work is the same. Only the
        order in which tiles run changed, and the kernel went from 93.8% to 102.7% of cuBLAS.
      </P>
      <P>
        Both ends of the curve are bad for mirror-image reasons. Row order shares A perfectly and
        B not at all. Column order shares B perfectly and A not at all. The best band sits in
        between. And the effect appears only at the size where the matrices are 128 MB each, not
        at 32 MB, which is what you would expect if the cause is how much of A and B the cache can
        hold at once.
      </P>
      <Perf value="214.5 TFLOPS · 101.7% of cuBLAS" note="N = 8192, GROUP_M = 64. The first kernel to pass cuBLAS. At N = 4096 it is unchanged at 99.8%." />

      <H2>A closer look at the clock</H2>
      <P>
        At N = 4096 the kernel was stuck a steady 1% behind in the earlier runs, whatever the tile
        order. Before changing the kernel again, it is worth asking what exactly the stopwatch
        measures.
      </P>
      <P>
        Every call has a fixed starting cost. Python packages the arguments and hands the job to
        the driver. It is a few microseconds whatever the matrix size. At N = 8192 one multiply
        takes about 5,000 microseconds and the cost disappears. At N = 4096 it takes about 650,
        and the same few microseconds become a visible slice. Five microseconds is 0.8% of 650
        and 0.1% of 5,000.
      </P>
      <P>
        A GPU call also returns before the work is finished. The call only puts the job in a
        queue, and{" "}<A href={L.torchSync}>torch.cuda.synchronize</A> is what waits for the
        queue to empty. That gives two honest ways to time a kernel.
      </P>
      <Figure title="Diagram · what the clock covers">
        <LaunchDiagram />
      </Figure>
      <P>
        If we queue ten calls and wait once at the end, the GPU is still busy with the first call
        while Python hands over the rest. The starting cost hides behind real work and we measure
        what the GPU itself can do.
      </P>
      <Figure title="Measured · Kernel 6, one call per measurement against ten back to back" caption="As % of cuBLAS, which gets the same treatment in each case. At N = 4096 the gap shrinks from 1.1% to 0.3%. At N = 8192 it barely moves.">
        <LaunchChart />
      </Figure>
      <P>
        So most of that 1% was about five microseconds per call of launch overhead, which is
        larger for a Triton kernel than for PyTorch calling cuBLAS. The kernel itself was only
        0.3% behind. Both ways of timing are fair, and the final results report both. From here on
        the kernel comparisons use back-to-back timing, because it measures the kernel and gives
        much tighter numbers.
      </P>

      <H2>Kernel 7: tell the compiler the matrix size</H2>
      <P>
        Every address in the kernel is <C>row * N + col</C>, and the loop runs <C>N / BK</C> times.
        So far N has been an ordinary argument, a value the kernel only learns when it runs. The
        tile sizes were already compile-time constants. Making N one too is a single annotation:
      </P>
      <CodeBlock code={K7_CODE} language="python" title="k4_micro.py · the signature" highlightedLines={[3]} />
      <P>
        Now the compiler knows the matrix width and the loop length while it builds the kernel,
        and can simplify the address arithmetic around every load and store. The price is one
        compile per matrix size, which is paid once and discarded in warm-up.
      </P>
      <P>
        Why would a constant help? When N is unknown, <C>row * N</C> has to be a real
        multiplication, and the loop has to check a value it only learns at run time. When N is
        the constant 4096, a compiler is free to fold it into the surrounding arithmetic, and it
        knows the loop runs exactly 128 times. I did not read the PTX to see which of these it
        did. What I measured is the result:
      </P>
      <Figure title="Measured · before and after, as % of cuBLAS" caption="20 paired rounds, back-to-back timing. The same 1.6 points at both sizes.">
        <ConstNChart />
      </Figure>
      <CodeBlock code={K7_OUTPUT} language="bash" title="terminal" showLineNumbers={false} />
      <P>
        I also tried the store hint from the original post: writing C with a cache modifier so the
        output does not occupy cache space that A and B could use. With <C>.wt</C> and with
        <C>.cs</C> on the final <C>tl.store</C>, the numbers were the same as without: 101.3% and
        103.2%. On this GPU the gain came entirely from the constant.
      </P>
      <Perf value="210.3 TFLOPS · 101.4% of cuBLAS" note="N = 4096. At N = 8192: 217.3 TFLOPS, 103.2%. Ahead of cuBLAS at both sizes." />

      <H2>Kernel 8: Hilbert curves</H2>
      <P>
        The grouped order has one weakness. When a band of rows is finished, the next id jumps
        back to the far edge to start a new band, and tiles on either side of that jump share
        nothing. The band height is also a setting, and the right height depends on the matrix
        size.
      </P>
      <P>
        Filling a grid so that nearby positions in the order are nearby in space is a
        well-studied problem, and the classic answer is the{" "}
        <A href={L.hilbert}>Hilbert curve</A>. It visits every cell
        of a square grid by only ever stepping to a neighbouring cell. Take any stretch of the
        curve and the cells it covers form a compact patch. It is the final optimization in the
        original post, and it has no setting to tune.
      </P>
      <P>
        The curve is built by repetition. On a 2 × 2 grid it is a U shape through the four cells.
        To cover a 4 × 4 grid, put a small U in each quarter, turn the two at the open end so the
        ends meet, and join them. Repeat for 8 × 8, 16 × 16 and so on. Because every level is
        made of compact quarters, any run of consecutive cells stays inside a small area.
      </P>
      <Figure
        title="Animation · grouped bands against a Hilbert curve"
        caption="Follow the faint path. The grouped order makes a long jump back at the end of each band; the Hilbert curve never jumps. Every batch of the Hilbert order is a compact square."
      >
        <TileOrderExplorer only={["grouped", "hilbert"]} />
      </Figure>
      <P>
        A Hilbert formula is awkward to write inside a kernel, so the order moves out of the
        kernel altogether. Python builds a table once: entry <C>pid</C> holds the tile that
        program <C>pid</C> should compute. The kernel loads its two numbers and carries on exactly
        as before. Any order you can write in Python now runs on the same kernel.
      </P>
      <CodeBlock code={K8_KERNEL_CODE} language="python" title="k5_order.py · in the kernel" />
      <CodeBlock code={HILBERT_CODE} language="python" title="k5_order.py · building the order" />
      <P>
        A Hilbert curve needs a square grid and ours is not: with 64 × 128 tiles there are twice
        as many tile rows as tile columns. So <C>hilbert_order</C> glues neighbouring tiles into
        square cells and runs the curve over the cells.
      </P>
      <P>
        To be sure the table itself costs nothing, I also ran the grouped order through the table.
        It matched the formula version to the decimal at every size (101.2%, 103.2%, 95.9%), so a
        table lookup per program is free.
      </P>
      <Figure
        title="Measured · grouped (band of 64) against Hilbert, as % of cuBLAS"
        caption="20 paired rounds, back-to-back timing, 64 × 128 tiles. The band height of 64 was chosen at N = 8192."
      >
        <HilbertChart />
      </Figure>
      <CodeBlock code={HILBERT_OUTPUT} language="bash" title="terminal · N = 16384" showLineNumbers={false} />
      <P>
        At N = 16384 the band that was best at 8192 falls 4% behind cuBLAS, and the Hilbert order
        is ahead of cuBLAS in all 20 rounds. At N = 8192 the hand-tuned band is still 0.8 points
        better than Hilbert. That is the trade: a tuned band is the best at the size it was tuned
        for, and the Hilbert order is close to the best everywhere without tuning anything.
      </P>
      <Perf value="214.1 TFLOPS · 100.6% of cuBLAS" note="N = 16384, Hilbert order. The grouped order with the band tuned at 8192: 204.0 TFLOPS, 95.9%." />

      <H2>All eight kernels, side by side</H2>
      <P>
        The numbers so far came from separate runs. Here is every kernel measured in a single
        session, taking turns with cuBLAS, so the bars can be compared with one another.
      </P>
      <Figure
        title="Measured · every kernel, TFLOPS and % of cuBLAS"
        caption="10 paired rounds, back-to-back timing. From Kernel 4 on the tile is 64 × 128 with BK = 32 and 4 warps. Switch sizes: at N = 8192 every step climbs. At N = 4096 the tile order does nothing, so Kernel 6 is flat, and Kernel 3 is already close because its compiler options were left at their defaults."
      >
        <LadderChart />
      </Figure>

      <H2>Tuning every size</H2>
      <P>
        Everything above was tuned at N = 4096 and reused at other sizes. For the final comparison
        each size gets its own search, in three phases:
      </P>
      <Ul>
        <Li><B>Phase 1:</B> 108 combinations of tile size, warps and stages, with the Hilbert order.</Li>
        <Li><B>Phase 2:</B> the three best, each with every tile order: Hilbert, and bands of 4 to 128.</Li>
        <Li><B>Phase 3:</B> the winner against cuBLAS for 20 fresh paired rounds, timed both ways.</Li>
      </Ul>
      <P>
        The winners differ by size. N = 2048 chose a 64 × 64 tile. N = 8192 and 16384 chose
        128 × 128, the tile that lost at 4096: with larger matrices, reusing each loaded chunk for
        more outputs is worth the extra registers. The best band height changed with size too
        (16 at 2048, 32 at 8192, 16 at 16384 with the larger tile), and N = 4096 chose Hilbert.
      </P>
      <CodeBlock code={FINAL_OUTPUT} language="bash" title="terminal · final benchmark, one session (temperature column trimmed)" showLineNumbers={false} />
      <P>
        The search and the final benchmark are separate scripts run at different times, and they
        agree: the search measured 60.1%, 99.4%, 106.7%, 101.4%, 104.2% and 103.4%, and the final
        run above 60.1%, 99.3%, 107.8%, 101.4%, 104.4% and 103.4%.
      </P>

      <H2>One configuration for every size</H2>
      <P>
        A library cannot search for the best settings each time it is called. So here is the
        stricter test: one set of settings for every size, with no tuning. The settings are the
        N = 4096 winner, a 64 × 128 tile with BK = 32, 4 warps, 3 stages and the Hilbert order,
        which needs no parameter. Two versions take turns with cuBLAS:
      </P>
      <Ul>
        <Li><B>One config:</B> Kernel 8 with those settings. N is still known at compile time, so there is one compiled kernel per size.</Li>
        <Li><B>One kernel:</B> the same code with N passed as an ordinary argument. It is compiled once and that one binary runs every size.</Li>
      </Ul>
      <CodeBlock code={FIXED_OUTPUT} language="bash" title="terminal · general.py, one session" showLineNumbers={false} />
      <Figure
        title="Measured · one fixed configuration, as % of cuBLAS"
        caption="Median of 20 paired rounds, back-to-back timing. N = 512 is left off the chart: both versions are near 58% there."
      >
        <FixedConfigChart />
      </Figure>
      <P>
        With N known at compile time, the untuned kernel is still ahead of cuBLAS at the three
        largest sizes: <B>101.2%</B> at 4096, <B>102.4%</B> at 8192 and <B>100.4%</B> at 16384,
        and ahead in the slowest round at each of them. Timed one call at a time it is 100.5%,
        102.3% and 100.6%.
      </P>
      <P>
        Compiled once for all sizes, it is level with cuBLAS but no longer clearly ahead: 99.5%,
        100.5% and 98.5%. The gap between the two versions is 1.7 to 1.9 points at every large
        size, which matches what Kernel 7 measured for telling the compiler N.
      </P>
      <P>
        Below N = 4096 the fixed settings lose: 99.2% at 2048 and about 90% at 1024. Those are
        the sizes where the per-size search chose a different tile, and where it gained the most.
        At N = 2048 the tuned kernel reached 107.8% in the earlier session with a 64 × 64 tile.
      </P>
      <P>
        So the result has three layers. A single binary matches cuBLAS at large sizes. Knowing N
        at compile time puts it 0.4 to 2.4% ahead. Tuning per size adds the rest.
      </P>

      <H2>Proof: a second stopwatch</H2>
      <P>
        A few percent over NVIDIA&apos;s own library, from Python, deserves a check with an instrument
        that is not ours. <A href={L.nsys}>Nsight Systems</A> is NVIDIA&apos;s own profiler. It
        records when every GPU kernel starts and ends, as seen by
        the driver. Python, PyTorch, the Triton launcher and our timer are all outside that
        measurement. cuBLAS and our kernel were run in turns inside one process, 33 times each.
      </P>
      <CodeBlock code={NSYS_OUTPUT} language="bash" title="terminal · Nsight Systems kernel summary (columns trimmed)" showLineNumbers={false} />
      <Figure
        title="Measured by Nsight Systems · kernel duration relative to cuBLAS"
        caption="Lower is faster. At N = 2048 the slowest run of the Triton kernel is faster than the fastest run of cuBLAS. At N = 4096 the ranges overlap slightly, as you would expect from a 1.5% lead."
      >
        <NsysChart />
      </Figure>
      <P>
        Turning the median durations into speed, the Triton kernel runs at <B>110.2%</B> of cuBLAS
        at N = 2048, <B>101.5%</B> at 4096 and <B>103.6%</B> at 8192. Our own stopwatch said
        107.8%, 101.4% and 104.4%. Two independent instruments, the same answer. Each multiply is
        exactly one cuBLAS kernel against one of ours, so the difference is in the kernels and not
        in anything around them. The lead at 2048 is larger here than in our own timing because
        this measurement leaves out the launch cost, which is higher on the Triton side.
      </P>
      <H3>What cuBLAS runs</H3>
      <P>
        The trace also shows the name of the kernel cuBLAS launches:
      </P>
      <CodeBlock code={"cutlass_80_tensorop_f16_s16816gemm_relu_f16_128x64_64x3_nn_align8"} language="bash" title="the cuBLAS kernel at N = 4096 and 8192" showLineNumbers={false} />
      <Ul>
        <Li><C>cutlass</C>: it comes from <A href={L.cutlass}>CUTLASS</A>, NVIDIA&apos;s open-source template library for matrix multiplication.</Li>
        <Li><C>_80_</C>: it is built for the sm_80 generation.</Li>
        <Li><C>s16816</C>: the 16 × 8 × 16 tensor-core instruction. The same <C>mma</C> shape Triton emits for us, which fits the bit-identical output we saw in Kernel 3.</Li>
        <Li><C>128x64_64x3</C>: I read this as a 128 × 64 tile, k-chunks of 64 and 3 stages, the same family of settings our sweep explored. At N = 2048 the name changes to <C>128x128_32x4</C>.</Li>
      </Ul>
      <P>
        So the two kernels use the same instruction and similar tiles. cuBLAS does not use
        <C>wgmma</C> on this card either. cuBLAS runs one
        configuration for both 4096 and 8192. Ours is tuned for each size, knows N at compile
        time, and chooses the order its tiles run in. Those are the differences that are left,
        and they are where the few percent come from.
      </P>

      <H2>Conclusion</H2>
      <P>Here is the tuned kernel against cuBLAS across matrix sizes.</P>
      <Figure
        title="Measured · speed against matrix size"
        caption="TFLOPS from the final benchmark, back-to-back timing, 20 paired rounds per size."
      >
        <SpeedVsSizeChart />
      </Figure>
      <P>The kernel&apos;s performance varies with N:</P>
      <Ul>
        <Li><B>N = 2048:</B> 4 to 8% faster, depending on the timing method.</Li>
        <Li><B>N = 4096:</B> about 1% faster.</Li>
        <Li><B>N = 8192 and 16384:</B> 3 to 4% faster.</Li>
        <Li><B>N = 1024:</B> level with cuBLAS when calls are queued back to back, 14% slower one call at a time.</Li>
        <Li><B>N = 512:</B> slower. cuBLAS is clearly ahead.</Li>
      </Ul>
      <P>
        For small N a multiply takes only tens of microseconds, about as long as it takes to start
        a Triton kernel from Python, so the comparison is dominated by launch cost and not by the
        kernel.
      </P>
      <P>
        For large N the kernel is limited by power, as in the original post. The benchmark reads
        the GPU&apos;s power draw with <A href={L.nvidiaSmi}>nvidia-smi</A> while each kernel runs:
      </P>
      <Figure
        title="Measured · power draw while running"
        caption="Read from nvidia-smi during a few seconds of continuous running. From N = 4096 up, both kernels sit at the 575 W cap."
      >
        <PowerChart />
      </Figure>
      <P>
        From N = 4096 both cuBLAS and our kernel draw the full 575 W. With the same power budget
        there are only a few percent to be had, and they go to whichever kernel wastes less. At
        N = 2048 cuBLAS draws 475 W while our kernel draws 575 W, and that is also the size where
        our lead is largest.
      </P>
      <P>
        Looking back, almost all of the speed came from one line, <C>tl.dot</C>, which reaches
        96% of cuBLAS on its own at N = 4096. The rest came from four places: the tile size, the pipelining
        depth, the order the tiles run in, and telling the compiler the matrix size. Of these the
        tile order was the most striking. It changes nothing about the computation, and it is
        worth nothing at N = 4096 and 9 points at N = 8192.
      </P>
      <P>
        A fair reading of these results keeps three things in mind. The margins move by about a
        point from one session to the next, so they are best read as ranges. This is one GPU, one
        driver and one Triton version. And the kernel is a specialist tuned per size, against a
        library that has to handle everything. With one fixed configuration it is 0.4 to 2.4%
        ahead from N = 4096 up, and compiled once for all sizes it is level with cuBLAS there.
      </P>
      <P>
        All the code, the benchmark scripts and the raw output of every run are at{" "}
        <a href="https://github.com/Vivaan025/triton-cublas" className="underline text-[#2a1c0d]">
          github.com/Vivaan025/triton-cublas
        </a>
        . The kernel files there are numbered from <C>k0</C>, so Kernel 1 in this post is
        <C>k0_naive.py</C> and Kernel 8 is <C>k5_order.py</C>.
      </P>

      <H2>Resources</H2>
      <Ul>
        <Li>Pranjal Shankhdhar, <A href={L.pranjal}>Outperforming cuBLAS on H100: a Worklog</A>. The post this one follows.</Li>
        <Li>Simon Boehm, <A href={L.simon}>How to Optimize a CUDA Matmul Kernel for cuBLAS-like Performance: a Worklog</A>. The post that one follows.</Li>
        <Li>Triton: the <A href={L.triton}>source repository</A>, the <A href={L.tritonLang}>triton.language reference</A>, the page for <A href={L.tritonDot}>tl.dot</A>, and the <A href={L.tritonMatmul}>matrix multiplication tutorial</A>, which introduces grouped ordering.</Li>
        <Li>NVIDIA, <A href={L.ptx}>PTX ISA reference</A>, with the sections on <A href={L.ptxMma}>mma</A> and <A href={L.ptxWgmma}>wgmma</A>.</Li>
        <Li>NVIDIA, CUDA Programming Guide: <A href={L.cudaGrids}>thread blocks and grids</A>, <A href={L.cudaWarps}>warps</A>, and the <A href={L.cudaCaps}>compute capabilities tables</A> (registers per thread, shared memory per SM).</Li>
        <Li>NVIDIA, <A href={L.cudaGpus}>CUDA GPU compute capability list</A> and the <A href={L.rtx5090}>RTX 5090 product page</A>.</Li>
        <Li>NVIDIA, <A href={L.tensorCores}>Programming Tensor Cores in CUDA 9</A>, the original introduction to tensor cores.</Li>
        <Li>NVIDIA, <A href={L.cublas}>cuBLAS documentation</A>, and <A href={L.cutlass}>CUTLASS</A>, the library behind the cuBLAS kernel seen in the trace.</Li>
        <Li>NVIDIA, <A href={L.nsys}>Nsight Systems user guide</A> and the <A href={L.nvidiaSmi}>nvidia-smi manual</A>.</Li>
        <Li>PyTorch, <A href={L.torchMatmul}>torch.matmul</A> and <A href={L.torchSync}>torch.cuda.synchronize</A>.</Li>
        <Li>Wikipedia, <A href={L.hilbert}>Hilbert curve</A>, <A href={L.rowMajor}>row- and column-major order</A> and <A href={L.fp16}>half-precision floating point</A>.</Li>
      </Ul>

      <H2>Appendix: how the numbers are measured</H2>
      <H3>The stopwatch</H3>
      <P>
        Three rules. GPU calls return before the work is done, so the clock starts and stops
        around <C>torch.cuda.synchronize()</C>. The first calls pay one-time costs (for Triton,
        seconds of compilation), so warm-up calls are run and thrown away. And one measurement is
        not a result, so each kernel is timed many times and the median is reported.
      </P>
      <CodeBlock code={TIMER_CODE} language="python" title="bench.py" />
      <H3>Paired rounds</H3>
      <P>
        The same kernel, with no code changed, read 205.4 TFLOPS in one run and 196.0 in the next.
        Within a run the spread is tight, so it is the state of the GPU that differs between runs.
        A 5% drift is larger than the differences this post is about. So the kernels take turns,
        like two runners timed side by side instead of one in the cool morning and one in the hot
        afternoon. Each kernel is compared with cuBLAS measured in the same round.
      </P>
      <CodeBlock code={PAIRED_CODE} language="python" title="compare.py · the idea" />
      <P>
        The worst round is the number to watch. If even the slowest round of a kernel is above
        100%, it beat cuBLAS every single time. In the final benchmark that is true for all four
        winning sizes under both timing methods.
      </P>
      <H3>Two ways of timing</H3>
      <P>
        <B>Single call</B> times one multiply, including the cost of starting it from Python.
        <B> Back to back</B> queues ten and waits once, which hides that cost and measures the
        kernel. cuBLAS gets the same treatment in each. The first is what a program making one
        call would see; the second is what the kernel can do. Both are in the results.
      </P>
      <H3>Correctness</H3>
      <P>
        Every kernel&apos;s output is compared with the cuBLAS result on every run, as the largest
        absolute difference divided by the largest value. From Kernel 3 on, that difference is
        exactly zero.
      </P>
    </article>
  );
}
