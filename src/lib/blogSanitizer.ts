import { isSafeMediaUrl } from './blogsShared';

const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'strike',
  'ul',
  'ol',
  'li',
  'blockquote',
  'a',
  'figure',
  'figcaption',
  'img',
  'video',
  'source',
  'iframe',
  'div',
  'span',
]);

const VOID_TAGS = new Set(['br', 'img', 'source']);

const STRIP_WITH_CONTENT_REGEX =
  /<(script|style|svg|math|object|embed|applet|noscript|template|textarea|form|select|title|head|meta|link|base)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;

const STRIP_SELF_CLOSING_DANGEROUS =
  /<(script|style|svg|math|object|embed|applet|noscript|template|meta|link|base|input|button)\b[^>]*\/?>/gi;

function escapeHtmlAttr(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function decodeEntitiesForSchemeCheck(raw: string): string {
  return raw
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);?/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&colon;/gi, ':')
    .replace(/[\u0000-\u001f\u007f\s]+/g, '')
    .toLowerCase();
}

function isSafeHrefUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  const decoded = decodeEntitiesForSchemeCheck(trimmed);
  if (
    decoded.startsWith('javascript:') ||
    decoded.startsWith('vbscript:') ||
    decoded.startsWith('data:')
  ) {
    return false;
  }
  if (trimmed.startsWith('/') || trimmed.startsWith('#')) {
    return !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:';
  } catch {
    return false;
  }
}

function isSafeEmbedIframeSrc(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  const decoded = decodeEntitiesForSchemeCheck(trimmed);
  if (decoded.startsWith('javascript:') || decoded.startsWith('data:')) return false;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      (host === 'www.youtube.com' || host === 'www.youtube-nocookie.com') &&
      /^\/embed\/[A-Za-z0-9_-]{11}$/.test(parsed.pathname)
    ) {
      return true;
    }
    if (host === 'player.vimeo.com' && /^\/video\/\d{4,15}$/.test(parsed.pathname)) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

function extractSafeTextAlign(styleVal: string): string | null {
  const match = styleVal.match(/text-align\s*:\s*(left|center|right|justify)\b/i);
  return match ? `text-align: ${match[1].toLowerCase()}` : null;
}

function parseAttributes(attrString: string): Array<{ name: string; value: string }> {
  const attrs: Array<{ name: string; value: string }> = [];
  const regex = /([a-zA-Z0-9_-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(attrString)) !== null) {
    const name = match[1].toLowerCase();
    const value = match[2] ?? match[3] ?? match[4] ?? '';
    attrs.push({ name, value });
  }
  return attrs;
}

function looksLikeRichHtml(raw: string): boolean {
  return /<\/?(p|h[1-6]|div|ul|ol|li|blockquote|figure|img|video|iframe|strong|b|em|i|u|a|br)\b[^>]*>/i.test(
    raw
  );
}

/**
 * Strips HTML tags and decodes common entities to compute readable plain text length.
 */
export function stripBlogHtmlToText(html: string): string {
  return String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Strict allowlist sanitizer for rich-text blog posts (supports H1-H6, formatting, lists, links,
 * persistent photos/videos, and trusted YouTube/Vimeo embeds while stripping scripts & event handlers).
 */
export function sanitizeBlogHtml(rawContent: string): string {
  const raw = String(rawContent || '').trim();
  if (!raw) return '';

  // Backward compatibility: wrap plain-text posts into clean paragraphs
  if (!looksLikeRichHtml(raw)) {
    return raw
      .split(/\n{2,}/)
      .map((para) => `<p>${escapeHtmlText(para.trim()).replace(/\n/g, '<br />')}</p>`)
      .join('');
  }

  let cleaned = raw.replace(/<!--[\s\S]*?-->/g, '');

  // Iteratively strip dangerous blocks (including nested attempts)
  let prev = '';
  while (cleaned !== prev) {
    prev = cleaned;
    cleaned = cleaned
      .replace(STRIP_WITH_CONTENT_REGEX, '')
      .replace(STRIP_SELF_CLOSING_DANGEROUS, '');
  }

  // Filter & normalize every remaining HTML tag against strict allowlist
  cleaned = cleaned.replace(/<(\/?)([a-zA-Z0-9-]+)([^>]*)>/g, (_, slash: string, rawTag: string, rawAttrs: string) => {
    const tag = rawTag.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) {
      return '';
    }

    const isClosing = slash === '/';
    if (isClosing) {
      return VOID_TAGS.has(tag) ? '' : `</${tag}>`;
    }

    const parsedAttrs = parseAttributes(rawAttrs || '');
    const outAttrs: string[] = [];

    if (tag === 'br') {
      return '<br />';
    }

    if (tag === 'img') {
      const srcAttr = parsedAttrs.find((a) => a.name === 'src')?.value || '';
      const decodedSrc = decodeEntitiesForSchemeCheck(srcAttr);
      if (
        decodedSrc.startsWith('javascript:') ||
        decodedSrc.startsWith('data:') ||
        !isSafeMediaUrl(srcAttr)
      ) {
        return '';
      }
      outAttrs.push(`src="${escapeHtmlAttr(srcAttr.trim())}"`);
      const altAttr = parsedAttrs.find((a) => a.name === 'alt')?.value;
      if (altAttr !== undefined) {
        outAttrs.push(`alt="${escapeHtmlAttr(altAttr.slice(0, 200))}"`);
      }
      return `<img ${outAttrs.join(' ')} loading="lazy" />`;
    }

    if (tag === 'video') {
      const srcAttr = parsedAttrs.find((a) => a.name === 'src')?.value;
      if (srcAttr) {
        const decodedSrc = decodeEntitiesForSchemeCheck(srcAttr);
        if (
          decodedSrc.startsWith('javascript:') ||
          decodedSrc.startsWith('data:') ||
          !isSafeMediaUrl(srcAttr)
        ) {
          return '';
        }
        outAttrs.push(`src="${escapeHtmlAttr(srcAttr.trim())}"`);
      }
      outAttrs.push('controls', 'playsinline', 'preload="metadata"');
      return `<video ${outAttrs.join(' ')}>`;
    }

    if (tag === 'source') {
      const srcAttr = parsedAttrs.find((a) => a.name === 'src')?.value || '';
      if (!isSafeMediaUrl(srcAttr)) return '';
      outAttrs.push(`src="${escapeHtmlAttr(srcAttr.trim())}"`);
      const typeAttr = parsedAttrs.find((a) => a.name === 'type')?.value;
      if (typeAttr && ['video/mp4', 'video/webm', 'video/quicktime'].includes(typeAttr.toLowerCase())) {
        outAttrs.push(`type="${typeAttr.toLowerCase()}"`);
      }
      return `<source ${outAttrs.join(' ')} />`;
    }

    if (tag === 'iframe') {
      const srcAttr = parsedAttrs.find((a) => a.name === 'src')?.value || '';
      if (!isSafeEmbedIframeSrc(srcAttr)) {
        return '';
      }
      outAttrs.push(
        `src="${escapeHtmlAttr(srcAttr.trim())}"`,
        'allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"',
        'allowfullscreen',
        'loading="lazy"'
      );
      return `<iframe ${outAttrs.join(' ')}>`;
    }

    if (tag === 'a') {
      const hrefAttr = parsedAttrs.find((a) => a.name === 'href')?.value || '';
      if (!isSafeHrefUrl(hrefAttr)) {
        return '<a rel="noopener noreferrer">';
      }
      const cleanHref = hrefAttr.trim();
      outAttrs.push(`href="${escapeHtmlAttr(cleanHref)}"`);
      if (cleanHref.startsWith('http://') || cleanHref.startsWith('https://')) {
        outAttrs.push('target="_blank"', 'rel="noopener noreferrer"');
      }
      return `<a ${outAttrs.join(' ')}>`;
    }

    // Text-align style support for headings, paragraphs, div, figure
    const styleAttr = parsedAttrs.find((a) => a.name === 'style')?.value;
    if (styleAttr) {
      const safeAlign = extractSafeTextAlign(styleAttr);
      if (safeAlign) {
        outAttrs.push(`style="${safeAlign}"`);
      }
    }

    return outAttrs.length > 0 ? `<${tag} ${outAttrs.join(' ')}>` : `<${tag}>`;
  });

  // Neutralize orphaned invalid anchors replaced by <span> (matching tags cleanly handled by HTML parser)
  return cleaned;
}
