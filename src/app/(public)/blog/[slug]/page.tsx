import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPublicBlogPostBySlug } from '@/lib/blogs';
import { BlogPostClient } from '@/components/blog/BlogPostClient';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface BlogPostPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const result = await getPublicBlogPostBySlug(slug);
  if (!result) {
    return { title: 'Article Not Found' };
  }
  const { post } = result;
  return {
    title: post.metaTitle || post.title,
    description: post.metaDescription || post.excerpt,
    alternates: {
      canonical: `/blog/${post.slug}`,
    },
    openGraph: {
      title: post.metaTitle || post.title,
      description: post.metaDescription || post.excerpt,
      images: post.coverImageUrl ? [{ url: post.coverImageUrl }] : undefined,
    },
  };
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params;
  const result = await getPublicBlogPostBySlug(slug);

  if (!result) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <BlogPostClient post={result.post} initialComments={result.comments} />
    </div>
  );
}
