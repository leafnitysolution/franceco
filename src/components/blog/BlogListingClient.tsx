'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { PublicBlogPostSummary } from '@/lib/blogs';
import { BLOG_CATEGORIES, estimateReadMinutes } from '@/lib/blogsShared';
import {
  BookOpen,
  Calendar,
  Clock,
  MessageSquare,
  ArrowRight,
  Search,
  Video,
  Image as ImageIcon,
} from 'lucide-react';

interface BlogListingClientProps {
  posts: PublicBlogPostSummary[];
}

const POSTS_PER_PAGE = 9;

export function BlogListingClient({ posts }: BlogListingClientProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [visibleCount, setVisibleCount] = useState(POSTS_PER_PAGE);

  const filteredPosts = useMemo(() => {
    return posts.filter((p) => {
      if (selectedCategory !== 'ALL' && p.category !== selectedCategory) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        return (
          p.title.toLowerCase().includes(q) ||
          p.excerpt.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [posts, selectedCategory, searchTerm]);

  const visiblePosts = useMemo(
    () => filteredPosts.slice(0, visibleCount),
    [filteredPosts, visibleCount]
  );
  const hasMorePosts = filteredPosts.length > visibleCount;

  return (
    <div className="space-y-8">
      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              selectedCategory === 'ALL'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            All Stories
          </button>
          {BLOG_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64 shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search guides & tips..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-slate-900"
          />
        </div>
      </div>

      {/* Articles Grid */}
      {filteredPosts.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-3">
          <BookOpen className="w-10 h-10 text-slate-300 mx-auto" />
          <h2 className="text-lg font-black text-slate-900">No stories published yet</h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Check back soon for fresh Disneyland Paris tips, seasonal guides, and insider Paris travel stories from our chauffeurs.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visiblePosts.map((post) => {
            const hasVideo = post.mediaItems.some((m) => m.type === 'video');
            const hasPhotos = post.mediaItems.some((m) => m.type === 'image');
            const readMins = estimateReadMinutes(post.content);

            return (
              <Link
                key={post.id}
                href={`/blog/${post.slug}`}
                className="group bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-xl hover:border-gold-300 transition-all flex flex-col"
              >
                <div className="relative h-52 bg-[#0B192C] overflow-hidden">
                  {post.coverImageUrl ? (
                    <img
                      src={post.coverImageUrl}
                      alt={post.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-gold-400/70 gap-2">
                      <BookOpen className="w-10 h-10" />
                      <span className="text-[11px] font-bold uppercase tracking-widest">FranceGo Journal</span>
                    </div>
                  )}

                  <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                    <span className="px-2.5 py-1 rounded-full bg-slate-950/80 backdrop-blur-xs text-gold-300 text-[10px] font-black uppercase tracking-wider">
                      {post.category}
                    </span>
                  </div>

                  {(hasVideo || hasPhotos) && (
                    <div className="absolute bottom-3 right-3 flex items-center gap-1.5">
                      {hasVideo && (
                        <span className="px-2 py-1 rounded-lg bg-black/75 text-white text-[10px] font-bold flex items-center gap-1">
                          <Video className="w-3 h-3 text-gold-400" />
                          <span>Video</span>
                        </span>
                      )}
                      {hasPhotos && (
                        <span className="px-2 py-1 rounded-lg bg-black/75 text-white text-[10px] font-bold flex items-center gap-1">
                          <ImageIcon className="w-3 h-3 text-emerald-400" />
                          <span>Photos</span>
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-500">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-gold-600" />
                        {new Date(post.publishedAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {readMins} min read
                      </span>
                      <span className="flex items-center gap-1">
                        <MessageSquare className="w-3.5 h-3.5 text-slate-400" />
                        {post.approvedCommentsCount}
                      </span>
                    </div>

                    <h2 className="text-lg font-black text-slate-900 group-hover:text-gold-700 transition-colors leading-snug line-clamp-2">
                      {post.title}
                    </h2>

                    <p className="text-xs text-slate-600 font-medium leading-relaxed line-clamp-3">
                      {post.excerpt}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-black text-navy-900 group-hover:text-gold-700">
                    <span>Read Full Story</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {hasMorePosts && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => setVisibleCount((prev) => prev + POSTS_PER_PAGE)}
            className="px-6 py-3 rounded-2xl bg-navy-900 hover:bg-navy-800 text-white font-black text-xs uppercase tracking-wider shadow-md transition-colors"
          >
            Load More Stories ({filteredPosts.length - visiblePosts.length} remaining)
          </button>
        </div>
      )}
    </div>
  );
}
