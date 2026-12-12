import { ImageResponse } from "next/og";
import { BLOG_POSTS, getBlogPost } from "@/data/blogPosts";
import { SITE } from "@/lib/constants";

// Social preview images (1200×630), written at build time to
// /og/<post-slug>.png and /og/default.png. The ".png" is part of the param so
// the exported files carry an extension and static hosts serve them as images.

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return [
    { file: "default.png" },
    ...BLOG_POSTS.map((post) => ({ file: `${post.slug}.png` })),
  ];
}

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const post = getBlogPost(file.replace(/\.png$/, ""));

  const title = post?.title ?? "Interactive CUDA Kernel Visualizations";
  const meta = post ? `${post.date}  ·  ${post.readTime} read` : SITE.description;
  const tags = post?.tags ?? ["CUDA", "GPU programming", "HPC"];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "#f7f0e1",
          color: "#2a1c0d",
          borderLeft: "20px solid #2a1c0d",
        }}
      >
        <div style={{ display: "flex", fontSize: 30, fontWeight: 700, letterSpacing: 1 }}>
          {SITE.name}
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              display: "flex",
              fontSize: title.length > 45 ? 60 : 72,
              fontWeight: 700,
              lineHeight: 1.12,
            }}
          >
            {title}
          </div>
          <div style={{ display: "flex", marginTop: 28, fontSize: 28, color: "#5e4a30" }}>
            {meta}
          </div>
        </div>

        <div style={{ display: "flex" }}>
          {tags.map((tag) => (
            <div
              key={tag}
              style={{
                display: "flex",
                marginRight: 14,
                padding: "8px 18px",
                fontSize: 24,
                color: "#5e4a30",
                background: "#ebe0ca",
                border: "1px solid #cbbb98",
              }}
            >
              {tag}
            </div>
          ))}
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
