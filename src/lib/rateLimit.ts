interface WindowEntry {
  timestamps: number[];
}

export interface HeaderLookup {
  get(name: string): string | null;
}

const limitBuckets = new Map<string, WindowEntry>();

/**
 * Extracts the real visitor IP safely behind Cloudflare and Nginx reverse proxies.
 */
export function getClientIpFromHeaders(headersLike: HeaderLookup): string {
  const cfIp = headersLike.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;

  const forwarded = headersLike.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (forwarded) return forwarded;

  const realIp = headersLike.get('x-real-ip')?.trim();
  if (realIp) return realIp;

  return '127.0.0.1';
}

function pruneOldBuckets(now: number, windowMs: number): void {
  if (limitBuckets.size <= 5000) return;
  for (const [bucketKey, entry] of limitBuckets.entries()) {
    if (entry.timestamps.every((t) => now - t >= windowMs)) {
      limitBuckets.delete(bucketKey);
    }
  }
}

/**
 * Read-only check: returns true if the key has already reached maxRequests within windowMs.
 */
export function isRateLimitExceeded(
  key: string,
  maxRequests: number,
  windowMs: number
): boolean {
  const now = Date.now();
  const existing = limitBuckets.get(key);
  if (!existing) return false;

  const recent = existing.timestamps.filter((t) => now - t < windowMs);
  if (recent.length > 0) {
    limitBuckets.set(key, { timestamps: recent });
  } else {
    limitBuckets.delete(key);
  }
  return recent.length >= maxRequests;
}

/**
 * Records a successful event against the sliding-window bucket for key.
 */
export function recordRateLimitHit(key: string, windowMs: number): void {
  const now = Date.now();
  const existing = limitBuckets.get(key);
  const recent = existing
    ? existing.timestamps.filter((t) => now - t < windowMs)
    : [];
  recent.push(now);
  limitBuckets.set(key, { timestamps: recent });
  pruneOldBuckets(now, windowMs);
}

/**
 * Checks and increments an in-memory sliding-window rate limit for a composite key.
 * Returns true if the request is permitted, false when exceeded.
 */
export function consumeRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): boolean {
  if (isRateLimitExceeded(key, maxRequests, windowMs)) {
    return false;
  }
  recordRateLimitHit(key, windowMs);
  return true;
}
