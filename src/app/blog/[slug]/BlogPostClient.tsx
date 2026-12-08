"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import CudaGraphsPost from "@/components/blog/posts/CudaGraphsPost";
import TritonMatmulPost from "@/components/blog/posts/TritonMatmulPost";
import TritonBasicsPost from "@/components/blog/posts/TritonBasicsPost";

// Posts that are written as React components (so they can embed simulations)
const COMPONENT_POSTS: Record<string, { title: string; date: string; readTime: string; Component: React.ComponentType }> = {
  "triton-matmul-from-the-ground-up": {
    title: "Triton Matmul from the Ground Up",
    date: "Dec 8, 2026",
    readTime: "20 min",
    Component: TritonBasicsPost,
  },
  "triton-vs-cublas-rtx-5090": {
    title: "Outperforming cuBLAS on an RTX 5090 with Triton: a Worklog",
    date: "Dec 5, 2026",
    readTime: "40 min",
    Component: TritonMatmulPost,
  },
  "cuda-graphs-explained": {
    title: "CUDA Graphs: Stop Paying the Launch Tax",
    date: "Oct 31, 2026",
    readTime: "15 min",
    Component: CudaGraphsPost,
  },
};

const POSTS: Record<string, { title: string; date: string; readTime: string; content: string }> = {
  "understanding-gpu-architecture": {
    title: "Understanding GPU Architecture from Scratch",
    date: "May 8, 2026",
    readTime: "12 min",
    content: `
Modern GPUs are massively parallel processors designed to handle thousands of concurrent threads. Understanding the hardware architecture is essential for writing efficient CUDA kernels.

## The GPU Hierarchy

### Streaming Multiprocessors (SMs)
A GPU consists of multiple **Streaming Multiprocessors (SMs)**. Each SM contains:
- Multiple CUDA cores (32-128 depending on architecture)
- Shared memory / L1 cache (~48-164 KB)
- Register file (~64K 32-bit registers)
- Warp schedulers
- Special function units (SFUs)

### Warps
Threads are organized in groups of 32 called **warps**. All threads in a warp execute the same instruction simultaneously (SIMT — Single Instruction, Multiple Threads). This is why branch divergence within a warp is costly — both paths must be executed sequentially.

### Thread Blocks
A **thread block** is a group of threads that can cooperate via shared memory and synchronize using __syncthreads(). A block is assigned to a single SM and cannot migrate. Block sizes are typically multiples of 32 (the warp size).

### Grid
The **grid** is the collection of all thread blocks launched by a single kernel call. Grid dimensions define how many blocks exist in each dimension.

## Memory Hierarchy

| Memory Type | Scope | Speed | Size |
|-------------|-------|-------|------|
| Registers | Per thread | Fastest | ~255 per thread |
| Shared Memory | Per block | ~5ns | 48-164 KB |
| L1 Cache | Per SM | ~30ns | Combined with shared |
| L2 Cache | Device-wide | ~200ns | 4-40 MB |
| Global Memory | Device-wide | ~400ns | 8-80 GB |

The key to high-performance CUDA code is minimizing global memory access and maximizing data reuse through shared memory and registers.

## Key Takeaways

1. **Think in warps**: Always consider that 32 threads execute together
2. **Maximize occupancy**: Launch enough threads to keep the GPU busy
3. **Use shared memory**: Cache frequently accessed data close to the compute units
4. **Coalesce memory accesses**: Consecutive threads should access consecutive memory addresses
    `,
  },
  "memory-coalescing-deep-dive": {
    title: "Memory Coalescing: The #1 GPU Performance Trick",
    date: "May 6, 2026",
    readTime: "8 min",
    content: `
Memory coalescing is the single most impactful optimization for GPU kernels. A coalesced access pattern can be 10-20× faster than a non-coalesced one.

## What is Memory Coalescing?

When a warp (32 threads) accesses global memory, the GPU hardware combines individual thread requests into as few memory transactions as possible. This is called **coalescing**.

**Coalesced (Good):** Thread 0 reads address 0, thread 1 reads address 4, thread 2 reads address 8... The GPU combines this into a single 128-byte transaction.

**Non-Coalesced (Bad):** Thread 0 reads address 0, thread 1 reads address 1024, thread 2 reads address 2048... Each thread triggers a separate memory transaction.

## The Impact

For a matrix stored in row-major order:
- Accessing elements along a **row** → consecutive addresses → coalesced ✓
- Accessing elements along a **column** → strided addresses → NOT coalesced ✗

## How to Fix It

1. **Transpose your data** if your access pattern requires column access
2. **Use shared memory** as a staging buffer to reorganize data
3. **Change your algorithm** to access data in row-major order when possible

## Rule of Thumb

> If consecutive threads in a warp access consecutive memory addresses, the access is coalesced and achieves maximum bandwidth.
    `,
  },
  "shared-memory-bank-conflicts": {
    title: "Shared Memory Bank Conflicts Explained",
    date: "May 4, 2026",
    readTime: "10 min",
    content: `
Shared memory is organized into **banks** — typically 32 banks, each 4 bytes wide. Understanding banks is crucial for avoiding performance-killing conflicts.

## What are Bank Conflicts?

Shared memory is divided into 32 banks. If two or more threads in a warp access different addresses that map to the **same bank**, those accesses are serialized — this is a bank conflict.

**No conflict:** Each thread accesses a different bank (or all threads access the exact same address — broadcast)

**2-way conflict:** Two threads access different addresses in the same bank → 2× slower

**32-way conflict:** All threads access different addresses in the same bank → 32× slower!

## Bank Mapping

Address-to-bank mapping follows: bank = (address / 4) % 32

For a float array: element i maps to bank i % 32.

## Common Patterns

**Stride-1 access (no conflicts):**
sdata[threadIdx.x] — consecutive threads, consecutive banks ✓

**Stride-2 access (no conflicts on modern GPUs):**
sdata[2 * threadIdx.x] — skips every other bank, but still OK on Kepler+

**Stride-32 access (maximum conflicts!):**
sdata[32 * threadIdx.x] — all threads hit bank 0 ✗

## The Fix: Padding

Add 1 element of padding per row to shift the bank alignment:
__shared__ float tile[32][32 + 1]; // +1 padding eliminates conflicts
    `,
  },
};

interface IndexItem { id: string; label: string; part: boolean }

/* Top-level headings of the post that should appear in the index. */
function scanHeadings(root: HTMLElement): IndexItem[] {
  const seen = new Set<string>();
  return Array.from(root.querySelectorAll<HTMLElement>("h2"))
    .filter((h) => !h.closest("aside"))
    .map((h) => {
      const label = h.dataset.tocLabel || h.textContent || "";
      if (!h.id) {
        const base = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "section";
        let id = base;
        for (let n = 2; seen.has(id) || document.getElementById(id); n++) id = `${base}-${n}`;
        h.id = id;
      }
      seen.add(h.id);
      h.style.scrollMarginTop = "5.5rem";
      return { id: h.id, label, part: h.dataset.toc === "part" };
    });
}

/*
 * The index down the left side of a post. It is built from the post's own
 * headings once the post is on the page, so posts do not have to list them.
 * A heading marked data-toc="part" is shown as a part, with the headings
 * after it nested under it.
 */
function PostIndex({ contentId }: { contentId: string }) {
  const [items, setItems] = useState<IndexItem[]>([]);
  const [active, setActive] = useState("");

  useEffect(() => {
    const root = document.getElementById(contentId);
    if (!root) return;
    let found: IndexItem[] = [];
    const onScroll = () => {
      let current = "";
      for (const it of found) {
        const el = document.getElementById(it.id);
        if (el && el.getBoundingClientRect().top <= 120) current = it.id;
      }
      setActive(current);
    };
    const raf = requestAnimationFrame(() => {
      found = scanHeadings(root);
      setItems(found);
      // The ids did not exist when the page loaded, so honour a deep link now.
      const wanted = decodeURIComponent(window.location.hash.slice(1));
      if (found.some((it) => it.id === wanted)) document.getElementById(wanted)?.scrollIntoView();
      onScroll();
    });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, [contentId]);

  const hasParts = items.some((i) => i.part);
  return (
    <nav aria-label="In this post" className="hidden xl:block w-52 shrink-0 pt-10">
      <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pr-2">
        {items.length > 0 && (
          <>
            <div className="text-[10px] font-mono text-[#967f5e] uppercase tracking-widest mb-3">In this post</div>
            <ul className="space-y-1.5 border-l border-[#dccfb2]">
              {items.map((it) => {
                const on = it.id === active;
                return (
                  <li key={it.id}>
                    <a
                      href={`#${it.id}`}
                      aria-current={on ? "location" : undefined}
                      className={`block -ml-px border-l-2 text-xs leading-snug transition-colors ${
                        it.part ? "pl-3 mt-3 first:mt-0 font-semibold text-[#2a1c0d]" : hasParts ? "pl-6" : "pl-3"
                      } ${on ? "border-[#2a1c0d] text-[#2a1c0d] font-semibold" : `border-transparent hover:text-[#2a1c0d] ${it.part ? "" : "text-[#967f5e]"}`}`}
                    >
                      {it.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </nav>
  );
}

export default function BlogPostClient({ slug }: { slug: string }) {
  const componentPost = COMPONENT_POSTS[slug];
  const post = componentPost ?? POSTS[slug];

  if (!post) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-24 text-center">
        <h1 className="font-heading text-2xl font-bold text-[#2a1c0d] mb-4">Post Not Found</h1>
        <Link href="/blog" className="text-sm text-[#967f5e] hover:text-[#5e4a30] transition-colors">
          ← Back to Blog
        </Link>
      </div>
    );
  }

  const renderContent = (content: string) => {
    return content.split("\n").map((line, i) => {
      const trimmed = line.trim();
      if (!trimmed) return <br key={i} />;
      if (trimmed.startsWith("## ")) return <h2 key={i} className="font-heading text-xl font-bold text-[#2a1c0d] mt-10 mb-4">{trimmed.slice(3)}</h2>;
      if (trimmed.startsWith("### ")) return <h3 key={i} className="font-heading text-base font-semibold text-[#2a1c0d] mt-8 mb-3">{trimmed.slice(4)}</h3>;
      if (trimmed.startsWith("> ")) return <blockquote key={i} className="border-l-2 border-[#2a1c0d] pl-4 italic text-[#5e4a30] my-4">{trimmed.slice(2)}</blockquote>;
      if (trimmed.startsWith("| ")) {
        return <p key={i} className="font-mono text-xs text-[#5e4a30]">{trimmed}</p>;
      }
      if (trimmed.startsWith("- ") || trimmed.match(/^\d+\. /)) {
        const text = trimmed.replace(/^[-\d]+[.)]?\s/, "");
        return <li key={i} className="text-[#5e4a30] text-sm leading-relaxed ml-4 list-disc">{renderInline(text)}</li>;
      }
      return <p key={i} className="text-[#5e4a30] leading-relaxed mb-4">{renderInline(trimmed)}</p>;
    });
  };

  const renderInline = (text: string) => {
    const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return parts.map((part, i) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return <strong key={i} className="text-[#2a1c0d] font-semibold">{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith("`") && part.endsWith("`")) {
        return <code key={i} className="px-1.5 py-0.5 bg-[#ebe0ca] text-[#2a1c0d] text-xs font-mono">{part.slice(1, -1)}</code>;
      }
      return <span key={i}>{part}</span>;
    });
  };

  return (
    <div className="xl:flex xl:justify-center xl:gap-4 xl:px-4">
    <PostIndex key={slug} contentId="post-content" />
    <div className={`${componentPost ? "max-w-5xl" : "max-w-3xl"} w-full min-w-0 mx-auto xl:mx-0 px-4 sm:px-6`}>
      <section className="py-10 border-b border-[#dccfb2]">
        <Link href="/blog" className="text-xs text-[#967f5e] hover:text-[#5e4a30] transition-colors font-mono">
          ← Back to Blog
        </Link>
        <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#2a1c0d] mt-4 mb-2">
          {post.title}
        </h1>
        <div className="flex items-center gap-3 text-xs text-[#967f5e] font-mono">
          <span>{post.date}</span>
          <span>·</span>
          <span>{post.readTime} read</span>
        </div>
      </section>

      <section id="post-content" className="py-8">
        {componentPost ? <componentPost.Component /> : renderContent(POSTS[slug].content)}
      </section>
    </div>
    </div>
  );
}
