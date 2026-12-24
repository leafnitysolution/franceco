import { db } from './db';
import {
  BlogMediaItem,
  BlogModerationConfig,
  parseBlogMediaItems,
} from './blogsShared';

export const BLOG_MODERATED_TERMS_KEY = 'BLOG_MODERATED_TERMS';
export const BLOG_REQUIRE_APPROVAL_KEY = 'BLOG_REQUIRE_APPROVAL';

export interface PublicBlogPostSummary {
  id: string;
  slug: string;
  title: string;
  category: string;
  excerpt: string;
  content: string;
  coverImageUrl: string | null;
  mediaItems: BlogMediaItem[];
  authorName: string;
  publishedAt: string;
  approvedCommentsCount: number;
}

export interface PublicBlogComment {
  id: string;
  authorName: string;
  content: string;
  isEdited: boolean;
  createdAt: string;
}

export interface AdminBlogPostRecord {
  id: string;
  slug: string;
  title: string;
  category: string;
  excerpt: string;
  content: string;
  coverImageUrl: string | null;
  mediaItems: BlogMediaItem[];
  authorName: string;
  isPublished: boolean;
  publishedAt: string;
  metaTitle: string | null;
  metaDescription: string | null;
  totalComments: number;
  pendingComments: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminBlogCommentRecord {
  id: string;
  postId: string;
  postTitle: string;
  postSlug: string;
  authorName: string;
  authorEmail: string;
  content: string;
  status: string;
  isEdited: boolean;
  createdAt: string;
}

export async function getBlogModerationConfig(): Promise<BlogModerationConfig> {
  try {
    const rows = await db.systemSetting.findMany({
      where: {
        key: { in: [BLOG_MODERATED_TERMS_KEY, BLOG_REQUIRE_APPROVAL_KEY] },
      },
      select: { key: true, value: true },
    });
    const map = new Map(rows.map((r) => [r.key, r.value]));
    return {
      moderatedTerms: map.get(BLOG_MODERATED_TERMS_KEY) || '',
      requireApproval: map.get(BLOG_REQUIRE_APPROVAL_KEY) === 'true',
    };
  } catch (err) {
    console.warn('[BLOG] Failed to read moderation settings:', err);
    return { moderatedTerms: '', requireApproval: false };
  }
}

export async function getPublicBlogPosts(category?: string): Promise<PublicBlogPostSummary[]> {
  try {
    const rows = await db.blogPost.findMany({
      where: {
        isPublished: true,
        ...(category && category !== 'ALL' ? { category } : {}),
      },
      orderBy: { publishedAt: 'desc' },
      include: {
        _count: {
          select: {
            comments: {
              where: { status: 'APPROVED' },
            },
          },
        },
      },
    });

    return rows.map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      category: p.category,
      excerpt: p.excerpt,
      content: p.content,
      coverImageUrl: p.coverImageUrl,
      mediaItems: parseBlogMediaItems(p.mediaItems),
      authorName: p.authorName,
      publishedAt: p.publishedAt.toISOString(),
      approvedCommentsCount: p._count.comments,
    }));
  } catch (err) {
    console.warn('[BLOG] Failed to fetch public posts:', err);
    return [];
  }
}

export async function getPublicBlogPostBySlug(slug: string): Promise<{
  post: PublicBlogPostSummary & { metaTitle: string | null; metaDescription: string | null };
  comments: PublicBlogComment[];
} | null> {
  try {
    const row = await db.blogPost.findFirst({
      where: { slug, isPublished: true },
      include: {
        comments: {
          where: { status: 'APPROVED' },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            authorName: true,
            content: true,
            isEdited: true,
            createdAt: true,
          },
        },
      },
    });

    if (!row) return null;

    return {
      post: {
        id: row.id,
        slug: row.slug,
        title: row.title,
        category: row.category,
        excerpt: row.excerpt,
        content: row.content,
        coverImageUrl: row.coverImageUrl,
        mediaItems: parseBlogMediaItems(row.mediaItems),
        authorName: row.authorName,
        publishedAt: row.publishedAt.toISOString(),
        approvedCommentsCount: row.comments.length,
        metaTitle: row.metaTitle,
        metaDescription: row.metaDescription,
      },
      comments: row.comments.map((c) => ({
        id: c.id,
        authorName: c.authorName,
        content: c.content,
        isEdited: c.isEdited,
        createdAt: c.createdAt.toISOString(),
      })),
    };
  } catch (err) {
    console.warn('[BLOG] Failed to fetch public post by slug:', err);
    return null;
  }
}

export async function getAdminBlogPosts(): Promise<AdminBlogPostRecord[]> {
  try {
    const rows = await db.blogPost.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        comments: {
          select: { status: true },
        },
      },
    });

    return rows.map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      category: p.category,
      excerpt: p.excerpt,
      content: p.content,
      coverImageUrl: p.coverImageUrl,
      mediaItems: parseBlogMediaItems(p.mediaItems),
      authorName: p.authorName,
      isPublished: p.isPublished,
      publishedAt: p.publishedAt.toISOString(),
      metaTitle: p.metaTitle,
      metaDescription: p.metaDescription,
      totalComments: p.comments.length,
      pendingComments: p.comments.filter((c) => c.status === 'PENDING').length,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
    }));
  } catch (err) {
    console.warn('[BLOG] Failed to fetch admin posts:', err);
    return [];
  }
}

export async function getAdminBlogComments(): Promise<AdminBlogCommentRecord[]> {
  try {
    const rows = await db.blogComment.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        post: {
          select: { title: true, slug: true },
        },
      },
    });

    return rows.map((c) => ({
      id: c.id,
      postId: c.postId,
      postTitle: c.post?.title || 'Deleted Post',
      postSlug: c.post?.slug || '',
      authorName: c.authorName,
      authorEmail: c.authorEmail,
      content: c.content,
      status: c.status,
      isEdited: c.isEdited,
      createdAt: c.createdAt.toISOString(),
    }));
  } catch (err) {
    console.warn('[BLOG] Failed to fetch admin comments:', err);
    return [];
  }
}
