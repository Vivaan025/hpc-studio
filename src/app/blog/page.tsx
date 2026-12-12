import Link from "next/link";
import type { Metadata } from "next";
import { BLOG_POSTS } from "@/data/blogPosts";

export const metadata: Metadata = {
  title: "Blog",
  description:
    "Deep dives into GPU computing: CUDA and Triton kernels, benchmarks against cuBLAS, memory access patterns, and optimization techniques.",
  alternates: { canonical: "/blog/" },
  openGraph: { title: "Blog | HPC Studio", url: "/blog/" },
};

const diffLabel: Record<string, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

export default function BlogPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6">
      <section className="py-12 border-b border-[#dccfb2]">
        <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#2a1c0d] mb-2">
          Blog
        </h1>
        <p className="text-sm text-[#5e4a30]">
          Deep dives into GPU computing concepts, optimization techniques, and CUDA programming patterns.
        </p>
      </section>

      <div className="space-y-0 border-t border-[#dccfb2]">
        {BLOG_POSTS.map((post) => (
          <article key={post.slug}>
            <Link
              href={`/blog/${post.slug}`}
              className="block py-6 border-b border-[#dccfb2] group"
            >
              <div className="flex items-center gap-3 mb-1.5 text-xs text-[#967f5e] font-mono">
                <span>{diffLabel[post.difficulty]}</span>
                <span>·</span>
                <span>{post.date}</span>
                <span>·</span>
                <span>{post.readTime}</span>
              </div>
              <h2 className="font-heading text-base font-semibold text-[#2a1c0d] mb-1.5 group-hover:underline">
                {post.title}
              </h2>
              <p className="text-sm text-[#5e4a30] leading-relaxed mb-2">
                {post.excerpt}
              </p>
              <div className="flex gap-3">
                {post.tags.map((tag) => (
                  <span key={tag} className="text-xs text-[#967f5e] font-mono">
                    {tag}
                  </span>
                ))}
              </div>
            </Link>
          </article>
        ))}
      </div>
    </div>
  );
}
