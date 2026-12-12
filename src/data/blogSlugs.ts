import { BLOG_POSTS } from "./blogPosts";

// Slugs of every blog post. Used to pre-render /blog/[slug] for static export.
export const BLOG_SLUGS = BLOG_POSTS.map((p) => p.slug);
