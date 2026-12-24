export const BLOG_CATEGORIES = [
  'Disneyland Paris',
  'Paris Travel Tips',
  'Airport Guides',
  'Day Trips',
] as const;

export type BlogMediaType = 'image' | 'video';

export interface BlogMediaItem {
  id: string;
  type: BlogMediaType;
  url: string;
  caption?: string;
}

export interface BlogModerationConfig {
  moderatedTerms: string;
  requireApproval: boolean;
}

export function isSafeMediaUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/images/')) {
    return !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getEmbedVideoUrl(rawUrl: string): string | null {
  if (!isSafeMediaUrl(rawUrl)) return null;
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();

    // YouTube standard, short, and shorts links
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const v = parsed.searchParams.get('v');
      if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) {
        return `https://www.youtube-nocookie.com/embed/${v}`;
      }
      const shortsMatch = parsed.pathname.match(/^\/shorts\/([A-Za-z0-9_-]{11})/);
      if (shortsMatch?.[1]) {
        return `https://www.youtube-nocookie.com/embed/${shortsMatch[1]}`;
      }
    }
    if (host === 'youtu.be') {
      const id = parsed.pathname.replace(/^\//, '').split('/')[0];
      if (id && /^[A-Za-z0-9_-]{11}$/.test(id)) {
        return `https://www.youtube-nocookie.com/embed/${id}`;
      }
    }
    if (host === 'vimeo.com') {
      const id = parsed.pathname.replace(/^\//, '').split('/')[0];
      if (id && /^\d{4,15}$/.test(id)) {
        return `https://player.vimeo.com/video/${id}`;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function parseBlogMediaItems(raw: string | null | undefined): BlogMediaItem[] {
  if (!raw || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.url === 'string' && isSafeMediaUrl(item.url))
      .map((item, idx) => ({
        id: String(item.id || `media_${idx}_${Date.now()}`),
        type: item.type === 'video' ? ('video' as const) : ('image' as const),
        url: item.url.trim(),
        caption: typeof item.caption === 'string' ? item.caption.trim().slice(0, 200) : '',
      }));
  } catch {
    return [];
  }
}

export function slugifyBlogTitle(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

export function parseModeratedTermsList(raw: string): string[] {
  return String(raw || '')
    .split(/[,\n]+/)
    .map((t) => t.trim().toLowerCase())
    .filter((t) => t.length >= 2);
}

export function findBlockedTerm(text: string, rawModeratedTerms: string): string | null {
  const haystack = String(text || '').toLowerCase();
  if (!haystack) return null;
  const terms = parseModeratedTermsList(rawModeratedTerms);
  for (const term of terms) {
    if (haystack.includes(term)) {
      return term;
    }
  }
  return null;
}

export function estimateReadMinutes(content: string): number {
  const plainText = String(content || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .trim();
  const words = plainText.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 180));
}
