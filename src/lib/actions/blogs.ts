'use server';

import { z } from 'zod';
import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { getAdminSession } from '@/lib/auth';
import {
  BLOG_MODERATED_TERMS_KEY,
  BLOG_REQUIRE_APPROVAL_KEY,
  getAdminBlogComments,
  getAdminBlogPosts,
  getBlogModerationConfig,
} from '@/lib/blogs';
import {
  BlogMediaItem,
  findBlockedTerm,
  isSafeMediaUrl,
  slugifyBlogTitle,
} from '@/lib/blogsShared';
import { sanitizeBlogHtml, stripBlogHtmlToText } from '@/lib/blogSanitizer';

// Simple IP Rate Limiter for public blog comments (5 comments / 15 mins)
const commentRateMap = new Map<string, number[]>();
const COMMENT_WINDOW_MS = 15 * 60 * 1000;
const MAX_COMMENTS_PER_WINDOW = 5;

function isCommentRateLimited(ip: string): boolean {
  const now = Date.now();
  const valid = (commentRateMap.get(ip) || []).filter((t) => now - t < COMMENT_WINDOW_MS);
  if (valid.length > 0) {
    commentRateMap.set(ip, valid);
  } else {
    commentRateMap.delete(ip);
  }
  return valid.length >= MAX_COMMENTS_PER_WINDOW;
}

function recordCommentAttempt(ip: string): void {
  const now = Date.now();
  const valid = (commentRateMap.get(ip) || []).filter((t) => now - t < COMMENT_WINDOW_MS);
  valid.push(now);
  commentRateMap.set(ip, valid);
}

const blogPostSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(4, 'Title must be at least 4 characters.').max(180),
  slug: z
    .string()
    .trim()
    .min(3, 'Slug must be at least 3 characters.')
    .max(120)
    .regex(/^[a-z0-9-]+$/, 'Slug can only contain lowercase letters, numbers, and hyphens.'),
  category: z.string().trim().min(2).max(60).default('Disneyland Paris'),
  excerpt: z.string().trim().min(10, 'Short summary/excerpt is required (min 10 chars).').max(400),
  content: z.string().trim().min(20, 'Article content must be at least 20 characters.').max(40000),
  coverImageUrl: z.string().trim().optional().nullable(),
  mediaItems: z
    .array(
      z.object({
        id: z.string().min(1),
        type: z.enum(['image', 'video']),
        url: z.string().trim().min(1),
        caption: z.string().trim().max(200).optional(),
      })
    )
    .max(30)
    .default([]),
  authorName: z.string().trim().min(2).max(80).default('FranceGo Editorial'),
  isPublished: z.boolean().default(true),
  metaTitle: z.string().trim().max(160).optional().nullable(),
  metaDescription: z.string().trim().max(320).optional().nullable(),
});

const publicCommentSchema = z.object({
  postId: z.string().min(1),
  authorName: z.string().trim().min(2, 'Please enter your name (min 2 characters).').max(80),
  authorEmail: z.string().trim().email('Please enter a valid email address.').max(150),
  content: z.string().trim().min(3, 'Comment must be at least 3 characters.').max(1500),
  website_url: z.string().optional(),
});

export async function submitBlogCommentAction(input: z.input<typeof publicCommentSchema>) {
  try {
    if (input.website_url && input.website_url.trim().length > 0) {
      return {
        success: true,
        moderated: true,
        message: 'Thank you! Your comment has been submitted.',
      };
    }

    const headersList = await headers();
    const clientIp =
      headersList.get('cf-connecting-ip')?.trim() ||
      headersList.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      headersList.get('x-real-ip')?.trim() ||
      '127.0.0.1';

    if (isCommentRateLimited(clientIp)) {
      return {
        success: false,
        error: 'Too many comments submitted recently. Please wait a few minutes before commenting again.',
      };
    }

    const parsed = publicCommentSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || 'Please check your comment fields.',
      };
    }

    const data = parsed.data;
    const post = await db.blogPost.findFirst({
      where: { id: data.postId, isPublished: true },
      select: { id: true, slug: true },
    });

    if (!post) {
      return { success: false, error: 'Article not found.' };
    }

    const modConfig = await getBlogModerationConfig();
    const blockedMatch =
      findBlockedTerm(data.content, modConfig.moderatedTerms) ||
      findBlockedTerm(data.authorName, modConfig.moderatedTerms);

    const status = modConfig.requireApproval || blockedMatch ? 'PENDING' : 'APPROVED';

    const created = await db.blogComment.create({
      data: {
        postId: post.id,
        authorName: data.authorName,
        authorEmail: data.authorEmail,
        content: data.content,
        status,
      },
      select: {
        id: true,
        authorName: true,
        content: true,
        isEdited: true,
        createdAt: true,
        status: true,
      },
    });

    recordCommentAttempt(clientIp);
    revalidatePath(`/blog/${post.slug}`);
    revalidatePath('/blog');
    revalidatePath('/ffs-portal-sec-99x/blogs');

    return {
      success: true,
      moderated: status === 'PENDING',
      message:
        status === 'PENDING'
          ? 'Thank you! Your comment was submitted and is awaiting admin moderation.'
          : 'Your comment has been published!',
      comment:
        status === 'APPROVED'
          ? {
              id: created.id,
              authorName: created.authorName,
              content: created.content,
              isEdited: created.isEdited,
              createdAt: created.createdAt.toISOString(),
            }
          : null,
    };
  } catch (err) {
    console.error('submitBlogCommentAction error:', err);
    return {
      success: false,
      error: 'Unable to submit comment right now. Please try again.',
    };
  }
}

export async function adminSaveBlogPostAction(input: z.input<typeof blogPostSchema>) {
  const auth = await getAdminSession();
  if (!auth) {
    return { success: false, error: 'Unauthorized: Admin session required.' };
  }

  const normalizedSlug = slugifyBlogTitle(input.slug || input.title);
  const parsed = blogPostSchema.safeParse({
    ...input,
    slug: normalizedSlug,
  });

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'Please check the article fields.',
    };
  }

  const data = parsed.data;
  const sanitizedContent = sanitizeBlogHtml(data.content);
  if (stripBlogHtmlToText(sanitizedContent).length < 20) {
    return {
      success: false,
      error: 'Article content must contain at least 20 readable characters.',
    };
  }
  const safeCover =
    data.coverImageUrl && isSafeMediaUrl(data.coverImageUrl) ? data.coverImageUrl.trim() : null;
  const safeMedia: BlogMediaItem[] = data.mediaItems
    .filter((m) => isSafeMediaUrl(m.url))
    .map((m) => ({
      id: m.id,
      type: m.type,
      url: m.url.trim(),
      caption: m.caption || '',
    }));

  try {
    const slugOwner = await db.blogPost.findUnique({
      where: { slug: data.slug },
      select: { id: true },
    });

    if (slugOwner && slugOwner.id !== data.id) {
      return {
        success: false,
        error: `Another post already uses slug "${data.slug}". Please choose a unique URL slug.`,
      };
    }

    if (data.id) {
      await db.blogPost.update({
        where: { id: data.id },
        data: {
          title: data.title,
          slug: data.slug,
          category: data.category,
          excerpt: data.excerpt,
          content: sanitizedContent,
          coverImageUrl: safeCover,
          mediaItems: JSON.stringify(safeMedia),
          authorName: data.authorName,
          isPublished: data.isPublished,
          metaTitle: data.metaTitle || null,
          metaDescription: data.metaDescription || null,
        },
      });
    } else {
      await db.blogPost.create({
        data: {
          title: data.title,
          slug: data.slug,
          category: data.category,
          excerpt: data.excerpt,
          content: sanitizedContent,
          coverImageUrl: safeCover,
          mediaItems: JSON.stringify(safeMedia),
          authorName: data.authorName,
          isPublished: data.isPublished,
          metaTitle: data.metaTitle || null,
          metaDescription: data.metaDescription || null,
        },
      });
    }

    const posts = await getAdminBlogPosts();
    revalidatePath('/blog');
    revalidatePath(`/blog/${data.slug}`);
    revalidatePath('/sitemap.xml');
    revalidatePath('/ffs-portal-sec-99x/blogs');

    return { success: true, posts };
  } catch (err: any) {
    console.error('adminSaveBlogPostAction error:', err);
    return { success: false, error: err?.message || 'Failed to save blog post.' };
  }
}

export async function adminToggleBlogPublishAction(postId: string) {
  const auth = await getAdminSession();
  if (!auth) {
    return { success: false, error: 'Unauthorized: Admin session required.' };
  }

  try {
    const existing = await db.blogPost.findUnique({ where: { id: postId } });
    if (!existing) {
      return { success: false, error: 'Blog post not found.' };
    }

    await db.blogPost.update({
      where: { id: postId },
      data: { isPublished: !existing.isPublished },
    });

    const posts = await getAdminBlogPosts();
    revalidatePath('/blog');
    revalidatePath(`/blog/${existing.slug}`);
    revalidatePath('/sitemap.xml');
    revalidatePath('/ffs-portal-sec-99x/blogs');

    return { success: true, posts };
  } catch (err: any) {
    console.error('adminToggleBlogPublishAction error:', err);
    return { success: false, error: err?.message || 'Failed to update post status.' };
  }
}

export async function adminDeleteBlogPostAction(postId: string) {
  const auth = await getAdminSession();
  if (!auth) {
    return { success: false, error: 'Unauthorized: Admin session required.' };
  }

  try {
    const existing = await db.blogPost.findUnique({ where: { id: postId }, select: { slug: true } });
    await db.blogPost.delete({ where: { id: postId } });

    const [posts, comments] = await Promise.all([getAdminBlogPosts(), getAdminBlogComments()]);
    revalidatePath('/blog');
    if (existing?.slug) revalidatePath(`/blog/${existing.slug}`);
    revalidatePath('/sitemap.xml');
    revalidatePath('/ffs-portal-sec-99x/blogs');

    return { success: true, posts, comments };
  } catch (err: any) {
    console.error('adminDeleteBlogPostAction error:', err);
    return { success: false, error: err?.message || 'Failed to delete blog post.' };
  }
}

export async function adminModerateCommentAction(
  commentId: string,
  updates: { status?: 'APPROVED' | 'PENDING' | 'REJECTED'; content?: string }
) {
  const auth = await getAdminSession();
  if (!auth) {
    return { success: false, error: 'Unauthorized: Admin session required.' };
  }

  try {
    const existing = await db.blogComment.findUnique({
      where: { id: commentId },
      include: { post: { select: { slug: true } } },
    });
    if (!existing) {
      return { success: false, error: 'Comment not found.' };
    }

    const nextContent =
      typeof updates.content === 'string' && updates.content.trim().length >= 2
        ? updates.content.trim().slice(0, 1500)
        : undefined;

    await db.blogComment.update({
      where: { id: commentId },
      data: {
        ...(updates.status ? { status: updates.status } : {}),
        ...(nextContent !== undefined
          ? { content: nextContent, isEdited: nextContent !== existing.content ? true : existing.isEdited }
          : {}),
      },
    });

    const [comments, posts] = await Promise.all([getAdminBlogComments(), getAdminBlogPosts()]);
    if (existing.post?.slug) revalidatePath(`/blog/${existing.post.slug}`);
    revalidatePath('/blog');
    revalidatePath('/ffs-portal-sec-99x/blogs');

    return { success: true, comments, posts };
  } catch (err: any) {
    console.error('adminModerateCommentAction error:', err);
    return { success: false, error: err?.message || 'Failed to update comment.' };
  }
}

export async function adminDeleteCommentAction(commentId: string) {
  const auth = await getAdminSession();
  if (!auth) {
    return { success: false, error: 'Unauthorized: Admin session required.' };
  }

  try {
    const existing = await db.blogComment.findUnique({
      where: { id: commentId },
      include: { post: { select: { slug: true } } },
    });
    await db.blogComment.delete({ where: { id: commentId } });

    const [comments, posts] = await Promise.all([getAdminBlogComments(), getAdminBlogPosts()]);
    if (existing?.post?.slug) revalidatePath(`/blog/${existing.post.slug}`);
    revalidatePath('/blog');
    revalidatePath('/ffs-portal-sec-99x/blogs');

    return { success: true, comments, posts };
  } catch (err: any) {
    console.error('adminDeleteCommentAction error:', err);
    return { success: false, error: err?.message || 'Failed to delete comment.' };
  }
}

export async function adminSaveBlogModerationSettingsAction(input: {
  moderatedTerms: string;
  requireApproval: boolean;
}) {
  const auth = await getAdminSession();
  if (!auth) {
    return { success: false, error: 'Unauthorized: Admin session required.' };
  }

  try {
    const cleanTerms = String(input.moderatedTerms || '').trim().slice(0, 2000);
    const approvalVal = input.requireApproval ? 'true' : 'false';

    await db.systemSetting.upsert({
      where: { key: BLOG_MODERATED_TERMS_KEY },
      update: { value: cleanTerms },
      create: {
        id: 'setting_blog_moderated_terms',
        key: BLOG_MODERATED_TERMS_KEY,
        value: cleanTerms,
        group: 'BLOG',
        label: 'Blog Comment Moderated Terms',
        isSecret: false,
      },
    });

    await db.systemSetting.upsert({
      where: { key: BLOG_REQUIRE_APPROVAL_KEY },
      update: { value: approvalVal },
      create: {
        id: 'setting_blog_require_approval',
        key: BLOG_REQUIRE_APPROVAL_KEY,
        value: approvalVal,
        group: 'BLOG',
        label: 'Require Admin Approval for Blog Comments',
        isSecret: false,
      },
    });

    revalidatePath('/ffs-portal-sec-99x/blogs');
    return { success: true, config: { moderatedTerms: cleanTerms, requireApproval: input.requireApproval } };
  } catch (err: any) {
    console.error('adminSaveBlogModerationSettingsAction error:', err);
    return { success: false, error: err?.message || 'Failed to save moderation settings.' };
  }
}
