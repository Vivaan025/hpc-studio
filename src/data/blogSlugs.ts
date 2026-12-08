// Slugs of every blog post. Used to pre-render /blog/[slug] for static export.
// Keep in sync with BLOG_POSTS in src/app/blog/page.tsx.
export const BLOG_SLUGS = [
  "triton-matmul-from-the-ground-up",
  "triton-vs-cublas-rtx-5090",
  "cuda-graphs-explained",
  "understanding-gpu-architecture",
  "memory-coalescing-deep-dive",
  "shared-memory-bank-conflicts",
] as const;
