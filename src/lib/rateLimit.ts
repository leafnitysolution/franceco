interface WindowEntry {
  timestamps: number[];
}

const limitBuckets = new Map<string, WindowEntry>();

/**
 * Checks and increments an in-memory sliding-window rate limit for a composite key.
 * Returns true if the request is permitted, false when exceeded.
 */
export function consumeRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): boolean {
  const now = Date.now();
  const existing = limitBuckets.get(key);
  const recent = existing
    ? existing.timestamps.filter((t) => now - t < windowMs)
    : [];

  if (recent.length >= maxRequests) {
    limitBuckets.set(key, { timestamps: recent });
    return false;
  }

  recent.push(now);
  limitBuckets.set(key, { timestamps: recent });

  // Prevent unbounded memory growth from stale one-off keys
  if (limitBuckets.size > 5000) {
    for (const [bucketKey, entry] of limitBuckets.entries()) {
      if (entry.timestamps.every((t) => now - t >= windowMs)) {
        limitBuckets.delete(bucketKey);
      }
    }
  }

  return true;
}
