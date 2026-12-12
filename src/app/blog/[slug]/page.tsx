import type { Metadata } from "next";
import { BLOG_POSTS, getBlogPost } from "@/data/blogPosts";
import { SITE } from "@/lib/constants";
import BlogPostClient from "./BlogPostClient";

export const dynamicParams = false;

export function generateStaticParams() {
  return BLOG_POSTS.map((post) => ({ slug: post.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = getBlogPost(slug);
  if (!post) return {};

  const path = `/blog/${post.slug}/`;
  const image = { url: `/og/${post.slug}.png`, width: 1200, height: 630, alt: post.title };

  return {
    title: post.title,
    description: post.excerpt,
    keywords: post.tags,
    authors: [{ name: post.author }],
    alternates: { canonical: path },
    openGraph: {
      type: "article",
      url: path,
      siteName: SITE.name,
      locale: "en_US",
      title: post.title,
      description: post.excerpt,
      publishedTime: post.date,
      authors: [post.author],
      tags: post.tags,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.excerpt,
      images: [image],
    },
  };
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const post = getBlogPost(slug);

  const jsonLd = post && {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt,
    datePublished: post.date,
    dateModified: post.date,
    keywords: post.tags.join(", "),
    image: `${SITE.url}/og/${post.slug}.png`,
    url: `${SITE.url}/blog/${post.slug}/`,
    mainEntityOfPage: `${SITE.url}/blog/${post.slug}/`,
    author: { "@type": "Organization", name: post.author, url: `${SITE.url}/` },
    publisher: { "@type": "Organization", name: SITE.name, url: `${SITE.url}/` },
  };

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
      )}
      <BlogPostClient slug={slug} />
    </>
  );
}
