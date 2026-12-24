import type { Metadata } from 'next';
import { getPublicBlogPosts } from '@/lib/blogs';
import { BlogListingClient } from '@/components/blog/BlogListingClient';
import { Sparkles } from 'lucide-react';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: 'France & Disneyland Paris Travel Blog',
  description:
    'Daily Disneyland Paris tips, airport arrival guides, France day-trip inspiration, photos, videos, and local chauffeur advice from FranceGo.',
  alternates: {
    canonical: '/blog',
  },
};

export default async function BlogIndexPage() {
  const posts = await getPublicBlogPosts();

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      {/* Hero Banner */}
      <section className="bg-gradient-to-br from-[#0B192C] via-[#132338] to-[#0B192C] text-white py-14 sm:py-20 border-b border-gold-500/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-gold-500/15 border border-gold-400/30 text-gold-300 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            <span>FranceGo Daily Travel Journal</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-5xl font-black tracking-tight">
            Disneyland Paris &amp; France Guides
          </h1>
          <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto font-medium leading-relaxed">
            Insider tips, park arrival guides, photos, videos, and local travel stories shared directly by our Paris private chauffeur team.
          </p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10">
        <BlogListingClient posts={posts} />
      </div>
    </div>
  );
}
