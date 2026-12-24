'use client';

import { useState, useTransition, useMemo } from 'react';
import Link from 'next/link';
import {
  AdminBlogCommentRecord,
  AdminBlogPostRecord,
} from '@/lib/blogs';
import {
  BLOG_CATEGORIES,
  BlogMediaItem,
  BlogModerationConfig,
  slugifyBlogTitle,
} from '@/lib/blogsShared';
import {
  adminDeleteBlogPostAction,
  adminDeleteCommentAction,
  adminModerateCommentAction,
  adminSaveBlogModerationSettingsAction,
  adminSaveBlogPostAction,
  adminToggleBlogPublishAction,
} from '@/lib/actions/blogs';
import {
  BookOpen,
  Plus,
  Upload,
  Video,
  Image as ImageIcon,
  Trash2,
  Edit3,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  ShieldAlert,
  Eye,
  EyeOff,
  ExternalLink,
  Check,
  X,
  Loader2,
  Search,
  ArrowUp,
  ArrowDown,
  Save,
} from 'lucide-react';
import { RichBlogEditor } from './RichBlogEditor';

interface AdminBlogsClientProps {
  initialPosts: AdminBlogPostRecord[];
  initialComments: AdminBlogCommentRecord[];
  initialModerationConfig: BlogModerationConfig;
}

export function AdminBlogsClient({
  initialPosts,
  initialComments,
  initialModerationConfig,
}: AdminBlogsClientProps) {
  const [posts, setPosts] = useState<AdminBlogPostRecord[]>(initialPosts);
  const [comments, setComments] = useState<AdminBlogCommentRecord[]>(initialComments);
  const [activeTab, setActiveTab] = useState<'POSTS' | 'COMMENTS'>('POSTS');
  const [isPending, startTransition] = useTransition();

  // Editor state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editorResetCount, setEditorResetCount] = useState(0);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [category, setCategory] = useState<string>(BLOG_CATEGORIES[0]);
  const [authorName, setAuthorName] = useState('FranceGo Editorial');
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [mediaItems, setMediaItems] = useState<BlogMediaItem[]>([]);
  const [isPublished, setIsPublished] = useState(true);
  const [metaTitle, setMetaTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');

  // Upload & URL add state
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [externalMediaUrl, setExternalMediaUrl] = useState('');
  const [externalMediaType, setExternalMediaType] = useState<'image' | 'video'>('video');
  const [externalCaption, setExternalCaption] = useState('');

  // Moderation config state
  const [moderatedTerms, setModeratedTerms] = useState(initialModerationConfig.moderatedTerms);
  const [requireApproval, setRequireApproval] = useState(initialModerationConfig.requireApproval);

  // Comment filter & inline editing state
  const [commentStatusFilter, setCommentStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [commentSearch, setCommentSearch] = useState('');
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentText, setEditingCommentText] = useState('');
  const [confirmDeletePostId, setConfirmDeletePostId] = useState<string | null>(null);

  // Feedback
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const stats = useMemo(() => {
    const published = posts.filter((p) => p.isPublished).length;
    const pendingComments = comments.filter((c) => c.status === 'PENDING').length;
    return {
      totalPosts: posts.length,
      published,
      totalComments: comments.length,
      pendingComments,
    };
  }, [posts, comments]);

  const filteredComments = useMemo(() => {
    return comments.filter((c) => {
      if (commentStatusFilter !== 'ALL' && c.status !== commentStatusFilter) return false;
      if (commentSearch.trim()) {
        const q = commentSearch.trim().toLowerCase();
        return (
          c.authorName.toLowerCase().includes(q) ||
          c.authorEmail.toLowerCase().includes(q) ||
          c.content.toLowerCase().includes(q) ||
          c.postTitle.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [comments, commentStatusFilter, commentSearch]);

  const resetEditor = () => {
    setEditingId(null);
    setTitle('');
    setSlug('');
    setSlugTouched(false);
    setCategory(BLOG_CATEGORIES[0]);
    setAuthorName('FranceGo Editorial');
    setExcerpt('');
    setContent('');
    setCoverImageUrl('');
    setMediaItems([]);
    setIsPublished(true);
    setMetaTitle('');
    setMetaDescription('');
    setEditorResetCount((c) => c + 1);
  };

  const handleLoadPostForEdit = (post: AdminBlogPostRecord) => {
    setEditingId(post.id);
    setTitle(post.title);
    setSlug(post.slug);
    setSlugTouched(true);
    setCategory(post.category);
    setAuthorName(post.authorName);
    setExcerpt(post.excerpt);
    setContent(post.content);
    setCoverImageUrl(post.coverImageUrl || '');
    setMediaItems(post.mediaItems || []);
    setIsPublished(post.isPublished);
    setMetaTitle(post.metaTitle || '');
    setMetaDescription(post.metaDescription || '');
    setActiveTab('POSTS');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const uploadMediaFile = async (file: File, target: 'COVER' | 'GALLERY') => {
    setErrorMsg(null);
    if (target === 'COVER') setUploadingCover(true);
    else setUploadingMedia(true);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', 'blogs');

      const res = await fetch('/api/admin/upload-media', {
        method: 'POST',
        body: formData,
      });

      if (res.status === 413) {
        setErrorMsg('File exceeds server upload limit (check Nginx client_max_body_size or compress video under 10–50MB).');
        return;
      }

      const data = await res.json();
      if (!res.ok || !data.success || !data.url) {
        setErrorMsg(data.error || 'Media upload failed.');
        return;
      }

      if (target === 'COVER') {
        if (data.mediaType !== 'image') {
          setErrorMsg('Cover image must be a photo (JPG, PNG, WEBP, GIF). Videos can be added in the Gallery below.');
          return;
        }
        setCoverImageUrl(data.url);
      } else {
        setMediaItems((prev) => [
          ...prev,
          {
            id: `media_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            type: data.mediaType === 'video' ? 'video' : 'image',
            url: data.url,
            caption: '',
          },
        ]);
      }
      setSuccessMsg('Media uploaded safely to persistent server storage.');
    } catch {
      setErrorMsg('Network error while uploading media file.');
    } finally {
      if (target === 'COVER') setUploadingCover(false);
      else setUploadingMedia(false);
    }
  };

  const handleAddExternalMedia = () => {
    const trimmed = externalMediaUrl.trim();
    if (!trimmed) return;
    if (!trimmed.startsWith('https://') && !trimmed.startsWith('http://') && !trimmed.startsWith('/uploads/')) {
      setErrorMsg('Media URL must start with https://, http://, or /uploads/.');
      return;
    }
    setMediaItems((prev) => [
      ...prev,
      {
        id: `media_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: externalMediaType,
        url: trimmed,
        caption: externalCaption.trim(),
      },
    ]);
    setExternalMediaUrl('');
    setExternalCaption('');
    setErrorMsg(null);
  };

  const moveMediaItem = (index: number, dir: -1 | 1) => {
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= mediaItems.length) return;
    setMediaItems((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  };

  const handleSavePost = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    startTransition(async () => {
      const res = await adminSaveBlogPostAction({
        id: editingId || undefined,
        title,
        slug: slug || slugifyBlogTitle(title),
        category,
        excerpt,
        content,
        coverImageUrl: coverImageUrl || null,
        mediaItems,
        authorName,
        isPublished,
        metaTitle: metaTitle || null,
        metaDescription: metaDescription || null,
      });

      if (!res.success) {
        setErrorMsg(res.error || 'Could not save blog post.');
        return;
      }

      if (res.posts) setPosts(res.posts);
      setSuccessMsg(editingId ? 'Blog post updated!' : 'New blog post published!');
      resetEditor();
    });
  };

  const handleTogglePublish = (post: AdminBlogPostRecord) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await adminToggleBlogPublishAction(post.id);
      if (!res.success) {
        setErrorMsg(res.error || 'Failed to update status.');
        return;
      }
      if (res.posts) setPosts(res.posts);
      setSuccessMsg(post.isPublished ? 'Post moved to Drafts.' : 'Post published live.');
    });
  };

  const handleDeletePost = (postId: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await adminDeleteBlogPostAction(postId);
      if (!res.success) {
        setErrorMsg(res.error || 'Failed to delete post.');
        return;
      }
      if (res.posts) setPosts(res.posts);
      if (res.comments) setComments(res.comments);
      setConfirmDeletePostId(null);
      if (editingId === postId) resetEditor();
      setSuccessMsg('Blog post deleted.');
    });
  };

  const handleModerateComment = (
    commentId: string,
    updates: { status?: 'APPROVED' | 'PENDING' | 'REJECTED'; content?: string }
  ) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await adminModerateCommentAction(commentId, updates);
      if (!res.success) {
        setErrorMsg(res.error || 'Failed to update comment.');
        return;
      }
      if (res.comments) setComments(res.comments);
      if (res.posts) setPosts(res.posts);
      setEditingCommentId(null);
      setEditingCommentText('');
      setSuccessMsg('Comment moderation updated.');
    });
  };

  const handleDeleteComment = (commentId: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await adminDeleteCommentAction(commentId);
      if (!res.success) {
        setErrorMsg(res.error || 'Failed to delete comment.');
        return;
      }
      if (res.comments) setComments(res.comments);
      if (res.posts) setPosts(res.posts);
      setSuccessMsg('Comment deleted.');
    });
  };

  const handleSaveModerationSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await adminSaveBlogModerationSettingsAction({
        moderatedTerms,
        requireApproval,
      });
      if (!res.success) {
        setErrorMsg(res.error || 'Failed to save moderation rules.');
        return;
      }
      setSuccessMsg('Comment moderation rules and blocked terms updated.');
    });
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <BookOpen className="w-7 h-7 text-gold-600" />
            <span>Blog Posts &amp; Comment Moderation</span>
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Publish daily Disneyland Paris &amp; France stories with persistent photos &amp; videos, and moderate visitor comments or blocked terms.
          </p>
        </div>

        <Link
          href="/blog"
          target="_blank"
          className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold flex items-center gap-1.5 self-start sm:self-auto"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>View Public Blog</span>
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-1">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Articles</span>
          <div className="text-2xl font-black text-slate-900">{stats.totalPosts}</div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-emerald-200 shadow-xs space-y-1">
          <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">Published Live</span>
          <div className="text-2xl font-black text-emerald-700">{stats.published}</div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-amber-200 shadow-xs space-y-1">
          <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider">Pending Moderation</span>
          <div className="text-2xl font-black text-amber-700">{stats.pendingComments}</div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-1">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Comments</span>
          <div className="text-2xl font-black text-slate-900">{stats.totalComments}</div>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('POSTS')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 transition-all cursor-pointer ${
            activeTab === 'POSTS'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Posts &amp; Media ({posts.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('COMMENTS')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 transition-all cursor-pointer ${
            activeTab === 'COMMENTS'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>Comments &amp; Moderate Terms ({comments.length})</span>
          {stats.pendingComments > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black">
              {stats.pendingComments} Pending
            </span>
          )}
        </button>
      </div>

      {/* Alerts */}
      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 1: WRITE & MANAGE POSTS */}
      {/* ===================================================================== */}
      {activeTab === 'POSTS' && (
        <div className="space-y-8">
          <form
            onSubmit={handleSavePost}
            className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-6"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-black text-slate-900">
                  {editingId ? 'Edit Blog Post' : 'Write New Blog Post'}
                </h2>
                <p className="text-xs text-slate-500 font-medium">
                  Uploaded photos and videos are stored persistently in /public/uploads/blogs/ and kept safe across server updates.
                </p>
              </div>
              {editingId && (
                <button
                  type="button"
                  onClick={resetEditor}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">Article Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Disneyland Paris 2026: Complete Family Arrival & Transfer Guide"
                  value={title}
                  onChange={(e) => {
                    const next = e.target.value;
                    setTitle(next);
                    if (!slugTouched && !editingId) {
                      setSlug(slugifyBlogTitle(next));
                    }
                  }}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">URL Slug *</label>
                <input
                  type="text"
                  required
                  placeholder="disneyland-paris-family-guide"
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(slugifyBlogTitle(e.target.value));
                  }}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-mono font-bold text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">Category *</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold text-slate-900 focus:outline-none focus:border-slate-900"
                >
                  {BLOG_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">Author Name</label>
                <input
                  type="text"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 block">Short Excerpt / Summary *</label>
              <textarea
                rows={2}
                required
                placeholder="Brief summary shown on the blog listing page and search results..."
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-medium text-slate-900 focus:outline-none focus:border-slate-900"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 block">
                Full Article Story * <span className="text-slate-400 font-normal">(supports H1–H6, Bold, Italic, Underline, Lists, Links &amp; Inline Photos/Videos)</span>
              </label>
              <RichBlogEditor
                editorKey={editingId || `new_${editorResetCount}`}
                value={content}
                onChange={setContent}
                onUploadError={(msg) => setErrorMsg(msg)}
              />
            </div>

            {/* Cover Photo */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
                    Cover Photo (Persistent Upload)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Shown as the main hero image on the blog card and article header.
                  </p>
                </div>

                <label className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer self-start">
                  {uploadingCover ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  <span>{uploadingCover ? 'Uploading...' : 'Upload Cover Photo'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    disabled={uploadingCover}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) uploadMediaFile(f, 'COVER');
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>

              {coverImageUrl && (
                <div className="flex items-center gap-4 bg-white p-3 rounded-xl border border-slate-200">
                  <img
                    src={coverImageUrl}
                    alt="Cover preview"
                    className="w-24 h-16 object-cover rounded-lg bg-slate-100 shrink-0"
                  />
                  <div className="flex-1 min-w-0 text-xs font-mono text-slate-600 truncate">
                    {coverImageUrl}
                  </div>
                  <button
                    type="button"
                    onClick={() => setCoverImageUrl('')}
                    className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Photos & Videos Gallery */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                    <Video className="w-4 h-4 text-gold-600" />
                    <span>Photos &amp; Videos Gallery ({mediaItems.length})</span>
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Upload multiple photos (max 10MB) or videos (MP4/WEBM/MOV up to 50MB), or embed a YouTube/Vimeo link.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                    {uploadingMedia ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImageIcon className="w-3.5 h-3.5" />}
                    <span>Upload Photo / Video</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                      className="hidden"
                      disabled={uploadingMedia}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) uploadMediaFile(f, 'GALLERY');
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>

              {/* Optional external link (YouTube / Vimeo / direct URL) */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1">
                <select
                  value={externalMediaType}
                  onChange={(e) => setExternalMediaType(e.target.value as 'image' | 'video')}
                  className="sm:col-span-2 px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-900"
                >
                  <option value="video">Video URL</option>
                  <option value="image">Photo URL</option>
                </select>
                <input
                  type="url"
                  placeholder="Optional: Paste YouTube, Vimeo, or direct media URL..."
                  value={externalMediaUrl}
                  onChange={(e) => setExternalMediaUrl(e.target.value)}
                  className="sm:col-span-5 px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-medium text-slate-900"
                />
                <input
                  type="text"
                  placeholder="Caption (optional)"
                  value={externalCaption}
                  onChange={(e) => setExternalCaption(e.target.value)}
                  className="sm:col-span-3 px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-medium text-slate-900"
                />
                <button
                  type="button"
                  onClick={handleAddExternalMedia}
                  className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold cursor-pointer"
                >
                  Add Link
                </button>
              </div>

              {mediaItems.length > 0 && (
                <div className="space-y-2.5">
                  {mediaItems.map((item, idx) => (
                    <div
                      key={item.id}
                      className="bg-white p-3 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center gap-3"
                    >
                      <div className="w-28 h-20 rounded-lg overflow-hidden bg-slate-900 shrink-0 flex items-center justify-center">
                        {item.type === 'image' ? (
                          <img src={item.url} alt={item.caption || 'Blog media'} className="w-full h-full object-cover" />
                        ) : item.url.startsWith('/uploads/') || item.url.endsWith('.mp4') || item.url.endsWith('.webm') ? (
                          <video src={item.url} controls muted preload="metadata" className="w-full h-full object-cover" />
                        ) : (
                          <Video className="w-7 h-7 text-gold-400" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                            {item.type}
                          </span>
                          <span className="text-[11px] font-mono text-slate-500 truncate">{item.url}</span>
                        </div>
                        <input
                          type="text"
                          placeholder="Add photo/video caption..."
                          value={item.caption || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setMediaItems((prev) =>
                              prev.map((m) => (m.id === item.id ? { ...m, caption: val } : m))
                            );
                          }}
                          className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-900"
                        />
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => moveMediaItem(idx, -1)}
                          disabled={idx === 0}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 disabled:opacity-40 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveMediaItem(idx, 1)}
                          disabled={idx === mediaItems.length - 1}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 disabled:opacity-40 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setMediaItems((prev) => prev.filter((m) => m.id !== item.id))}
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Publish toggle & Save */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-slate-100">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-slate-900"
                />
                <span className="text-xs font-bold text-slate-800">
                  Publish immediately on public website (/blog)
                </span>
              </label>

              <button
                type="submit"
                disabled={isPending}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#D4AF37] via-[#C5A059] to-[#B08B43] hover:brightness-105 text-white font-black text-xs uppercase tracking-wider shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                <span>{editingId ? 'Save Changes' : 'Publish Blog Post'}</span>
              </button>
            </div>
          </form>

          {/* Existing Posts List */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
            <h2 className="text-base font-black text-slate-900">Published &amp; Draft Articles ({posts.length})</h2>
            {posts.length === 0 ? (
              <div className="text-center py-10 border-2 border-dashed border-slate-200 rounded-2xl text-xs font-semibold text-slate-500">
                No blog posts yet. Write your first France or Disneyland Paris post above.
              </div>
            ) : (
              <div className="space-y-3">
                {posts.map((post) => (
                  <div
                    key={post.id}
                    className="p-4 rounded-2xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-gold-300 transition-colors"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      {post.coverImageUrl ? (
                        <img
                          src={post.coverImageUrl}
                          alt={post.title}
                          className="w-20 h-14 object-cover rounded-xl bg-slate-100 shrink-0"
                        />
                      ) : (
                        <div className="w-20 h-14 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 shrink-0">
                          <BookOpen className="w-5 h-5" />
                        </div>
                      )}

                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded-full bg-gold-100 text-gold-900 text-[10px] font-black">
                            {post.category}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                              post.isPublished
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {post.isPublished ? 'Published' : 'Draft'}
                          </span>
                          {post.mediaItems.length > 0 && (
                            <span className="text-[10px] font-bold text-slate-500">
                              {post.mediaItems.length} media item{post.mediaItems.length > 1 ? 's' : ''}
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-black text-slate-900 truncate">{post.title}</h3>
                        <p className="text-[11px] text-slate-500 font-semibold">
                          /blog/{post.slug} • {post.totalComments} comments
                          {post.pendingComments > 0 ? ` (${post.pendingComments} pending)` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {post.isPublished && (
                        <Link
                          href={`/blog/${post.slug}`}
                          target="_blank"
                          className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>View</span>
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => handleLoadPostForEdit(post)}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleTogglePublish(post)}
                        className="px-3 py-1.5 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        {post.isPublished ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        <span>{post.isPublished ? 'Unpublish' : 'Publish'}</span>
                      </button>

                      {confirmDeletePostId === post.id ? (
                        <>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleDeletePost(post.id)}
                            className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePostId(null)}
                            className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePostId(post.id)}
                          className="px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: COMMENT MODERATION & BLOCKED TERMS */}
      {/* ===================================================================== */}
      {activeTab === 'COMMENTS' && (
        <div className="space-y-8">
          {/* Moderation Terms Form */}
          <form
            onSubmit={handleSaveModerationSettings}
            className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <ShieldAlert className="w-5 h-5 text-gold-600" />
              <div>
                <h2 className="text-base font-black text-slate-900">
                  Moderated Terms &amp; Comment Approval Rules
                </h2>
                <p className="text-xs text-slate-500">
                  Comments containing any blocked/moderated terms below are automatically held in Pending for your approval.
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 block">
                Moderated / Blocked Terms (comma or line separated)
              </label>
              <textarea
                rows={3}
                placeholder="e.g. casino, crypto, http://, https://, badword1, badword2"
                value={moderatedTerms}
                onChange={(e) => setModeratedTerms(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-medium text-slate-900 focus:outline-none focus:border-slate-900"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requireApproval}
                  onChange={(e) => setRequireApproval(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-slate-900"
                />
                <span className="text-xs font-bold text-slate-800">
                  Hold ALL new customer comments for manual admin approval before publishing
                </span>
              </label>

              <button
                type="submit"
                disabled={isPending}
                className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50 self-start sm:self-auto"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Moderation Rules</span>
              </button>
            </div>
          </form>

          {/* Comments List */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setCommentStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                      commentStatusFilter === st
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search comments..."
                  value={commentSearch}
                  onChange={(e) => setCommentSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900"
                />
              </div>
            </div>

            {filteredComments.length === 0 ? (
              <div className="text-center py-10 border-2 border-dashed border-slate-200 rounded-2xl text-xs font-semibold text-slate-500">
                No comments match this filter.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredComments.map((c) => {
                  const isEditingThis = editingCommentId === c.id;
                  return (
                    <div
                      key={c.id}
                      className="p-4 rounded-2xl border border-slate-200 space-y-3 bg-slate-50/50"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-black text-slate-900">{c.authorName}</span>
                          <span className="text-slate-500">({c.authorEmail})</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                              c.status === 'APPROVED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : c.status === 'PENDING'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {c.status}
                          </span>
                          {c.isEdited && (
                            <span className="text-[10px] font-bold text-slate-500">(Edited by Admin)</span>
                          )}
                        </div>
                        <span className="text-[11px] font-semibold text-slate-500">
                          On: <strong className="text-slate-700">{c.postTitle}</strong> •{' '}
                          {new Date(c.createdAt).toLocaleDateString()}
                        </span>
                      </div>

                      {isEditingThis ? (
                        <div className="space-y-2">
                          <textarea
                            rows={3}
                            value={editingCommentText}
                            onChange={(e) => setEditingCommentText(e.target.value)}
                            className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-xs font-medium text-slate-900"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() =>
                                handleModerateComment(c.id, { content: editingCommentText })
                              }
                              className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold cursor-pointer"
                            >
                              Save Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCommentId(null);
                                setEditingCommentText('');
                              }}
                              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-wrap bg-white p-3 rounded-xl border border-slate-200/80">
                          {c.content}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        {c.status !== 'APPROVED' && (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleModerateComment(c.id, { status: 'APPROVED' })}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                        )}
                        {c.status !== 'REJECTED' && (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleModerateComment(c.id, { status: 'REJECTED' })}
                            className="px-3 py-1.5 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Hide / Reject</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCommentId(c.id);
                            setEditingCommentText(c.content);
                          }}
                          className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit Text</span>
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleDeleteComment(c.id)}
                          className="px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
