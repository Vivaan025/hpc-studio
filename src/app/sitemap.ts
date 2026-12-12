import type { MetadataRoute } from "next";
import { BLOG_POSTS } from "@/data/blogPosts";
import { KERNELS } from "@/data/kernels";
import { SITE } from "@/lib/constants";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const latestPost = BLOG_POSTS.map((p) => p.date).sort().at(-1);

  return [
    { url: `${SITE.url}/`, lastModified: latestPost, priority: 1 },
    { url: `${SITE.url}/blog/`, lastModified: latestPost, priority: 0.9 },
    ...BLOG_POSTS.map((post) => ({
      url: `${SITE.url}/blog/${post.slug}/`,
      lastModified: post.date,
      priority: 0.8,
    })),
    { url: `${SITE.url}/kernels/`, priority: 0.7 },
    ...KERNELS.map((kernel) => ({
      url: `${SITE.url}/kernels/${kernel.slug}/`,
      priority: 0.6,
    })),
    { url: `${SITE.url}/about/`, priority: 0.3 },
  ];
}
