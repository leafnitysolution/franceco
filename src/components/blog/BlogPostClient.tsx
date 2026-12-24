'use client';

import { useState } from 'react';
import Link from 'next/link';
import { PublicBlogComment, PublicBlogPostSummary } from '@/lib/blogs';
import { estimateReadMinutes, getEmbedVideoUrl } from '@/lib/blogsShared';
import { sanitizeBlogHtml } from '@/lib/blogSanitizer';
import { submitBlogCommentAction } from '@/lib/actions/blogs';
import {
  ArrowLeft,
  Calendar,
  Clock,
  User,
  MessageSquare,
  Send,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Loader2,
} from 'lucide-react';

interface BlogPostClientProps {
  post: PublicBlogPostSummary;
  initialComments: PublicBlogComment[];
}

export function BlogPostClient({ post, initialComments }: BlogPostClientProps) {
  const [comments, setComments] = useState<PublicBlogComment[]>(initialComments);
  const [authorName, setAuthorName] = useState('');
  const [authorEmail, setAuthorEmail] = useState('');
  const [commentContent, setCommentContent] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const safeArticleHtml = sanitizeBlogHtml(post.content);
  const readMins = estimateReadMinutes(post.content);

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSubmitting(true);

    try {
      const res = await submitBlogCommentAction({
        postId: post.id,
        authorName,
        authorEmail,
        content: commentContent,
        website_url: honeypot,
      });

      if (!res.success) {
        setErrorMsg(res.error || 'Could not submit comment.');
        return;
      }

      if (res.comment) {
        setComments((prev) => [res.comment!, ...prev]);
      }

      setAuthorName('');
      setAuthorEmail('');
      setCommentContent('');
      setSuccessMsg(res.message || 'Comment submitted!');
    } catch {
      setErrorMsg('Unexpected error submitting comment. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
      {/* Back Link */}
      <div>
        <Link
          href="/blog"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to All Articles</span>
        </Link>
      </div>

      {/* Article Header */}
      <header className="space-y-4">
        <span className="inline-block px-3 py-1 rounded-full bg-gold-100 text-gold-900 border border-gold-300 text-xs font-black uppercase tracking-wider">
          {post.category}
        </span>

        <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-black text-slate-900 leading-tight">
          {post.title}
        </h1>

        <p className="text-base sm:text-lg text-slate-600 font-medium leading-relaxed">
          {post.excerpt}
        </p>

        <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-slate-500 pt-2 border-t border-slate-200">
          <span className="flex items-center gap-1.5">
            <User className="w-4 h-4 text-gold-600" />
            {post.authorName}
          </span>
          <span className="flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-gold-600" />
            {new Date(post.publishedAt).toLocaleDateString('en-US', {
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
          </span>
          <span className="flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-slate-400" />
            {readMins} min read
          </span>
          <span className="flex items-center gap-1.5">
            <MessageSquare className="w-4 h-4 text-slate-400" />
            {comments.length} {comments.length === 1 ? 'Comment' : 'Comments'}
          </span>
        </div>
      </header>

      {/* Cover Image */}
      {post.coverImageUrl && (
        <div className="aspect-[16/9] max-h-[520px] w-full rounded-3xl overflow-hidden border border-slate-200 shadow-lg bg-slate-900">
          <img
            src={post.coverImageUrl}
            alt={post.title}
            decoding="async"
            className="w-full h-full object-cover"
          />
        </div>
      )}

      {/* Article Body */}
      <div
        className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-10 shadow-xs blog-prose"
        dangerouslySetInnerHTML={{ __html: safeArticleHtml }}
      />

      {/* Photos & Videos Gallery */}
      {post.mediaItems.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-serif text-2xl font-black text-slate-900">
            Photos &amp; Videos Gallery
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {post.mediaItems.map((item) => {
              const embedUrl = item.type === 'video' ? getEmbedVideoUrl(item.url) : null;

              return (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs flex flex-col"
                >
                  {item.type === 'image' ? (
                    <div className="aspect-[16/10] w-full bg-slate-100 overflow-hidden">
                      <img
                        src={item.url}
                        alt={item.caption || post.title}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : embedUrl ? (
                    <div className="aspect-video bg-black">
                      <iframe
                        src={embedUrl}
                        title={item.caption || post.title}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        className="w-full h-full border-0"
                      />
                    </div>
                  ) : (
                    <video
                      src={item.url}
                      controls
                      playsInline
                      preload="metadata"
                      className="w-full max-h-80 bg-black"
                    />
                  )}

                  {item.caption && (
                    <div className="p-3.5 text-xs font-semibold text-slate-700 border-t border-slate-100">
                      {item.caption}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Booking CTA Banner */}
      <section className="bg-gradient-to-r from-[#0B192C] via-[#132338] to-[#0B192C] text-white rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
        <div className="space-y-1">
          <div className="text-[11px] font-black uppercase tracking-widest text-gold-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Planning Your Disneyland Paris or Paris Trip?</span>
          </div>
          <h3 className="text-lg sm:text-xl font-black">
            Book a Private Door-to-Door Transfer with Free Child Seats
          </h3>
        </div>
        <Link
          href="/book"
          className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#D4AF37] via-[#C5A059] to-[#B08B43] hover:brightness-105 text-slate-950 font-black text-xs uppercase tracking-wider shrink-0 text-center shadow-md"
        >
          Book Transfer Now
        </Link>
      </section>

      {/* Comments Section */}
      <section id="comments" className="space-y-6 pt-4 border-t border-slate-200">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl font-black text-slate-900 flex items-center gap-2">
            <MessageSquare className="w-6 h-6 text-gold-600" />
            <span>Reader Comments ({comments.length})</span>
          </h2>
        </div>

        {/* Add Comment Form */}
        <form
          onSubmit={handleSubmitComment}
          className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4"
        >
          <h3 className="text-base font-black text-slate-900">Leave a Comment or Question</h3>

          {/* Honeypot */}
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
            className="hidden"
          />

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 block">Your Name *</label>
              <input
                type="text"
                required
                maxLength={80}
                placeholder="e.g. Sophie Martin"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none focus:border-slate-900"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 block">
                Your Email * <span className="text-slate-400 font-normal">(kept private)</span>
              </label>
              <input
                type="email"
                required
                maxLength={150}
                placeholder="sophie@example.com"
                value={authorEmail}
                onChange={(e) => setAuthorEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700 block">Comment *</label>
            <textarea
              rows={4}
              required
              maxLength={1500}
              placeholder="Share your Disneyland Paris experience or ask our chauffeur team a question..."
              value={commentContent}
              onChange={(e) => setCommentContent(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-medium text-slate-900 focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>{isSubmitting ? 'Posting...' : 'Post Comment'}</span>
            </button>
          </div>
        </form>

        {/* Approved Comments List */}
        {comments.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs font-semibold text-slate-500">
            Be the first reader to leave a comment on this article!
          </div>
        ) : (
          <div className="space-y-3">
            {comments.map((comment) => (
              <div
                key={comment.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-gold-100 text-gold-900 font-black text-xs flex items-center justify-center">
                      {comment.authorName.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <span className="text-sm font-black text-slate-900 block leading-tight">
                        {comment.authorName}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-400">
                        {new Date(comment.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                        {comment.isEdited ? ' • Edited' : ''}
                      </span>
                    </div>
                  </div>
                </div>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-wrap pl-10">
                  {comment.content}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </article>
  );
}
