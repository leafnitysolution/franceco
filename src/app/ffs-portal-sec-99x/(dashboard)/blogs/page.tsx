import {
  getAdminBlogComments,
  getAdminBlogPosts,
  getBlogModerationConfig,
} from '@/lib/blogs';
import { AdminBlogsClient } from '@/components/admin/AdminBlogsClient';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata = {
  title: 'Blog Posts & Comments',
};

export default async function AdminBlogsPage() {
  const [posts, comments, moderationConfig] = await Promise.all([
    getAdminBlogPosts(),
    getAdminBlogComments(),
    getBlogModerationConfig(),
  ]);

  return (
    <div className="space-y-8">
      <AdminBlogsClient
        initialPosts={posts}
        initialComments={comments}
        initialModerationConfig={moderationConfig}
      />
    </div>
  );
}
