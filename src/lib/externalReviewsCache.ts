export interface ExternalReviewsCacheEntry {
  data: any;
  timestamp: number;
}

export const EXTERNAL_REVIEWS_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

let cachedExternalReviewsPayload: ExternalReviewsCacheEntry | null = null;
let inFlightReviewsPromise: Promise<any> | null = null;

export function getCachedExternalReviewsPayload(): ExternalReviewsCacheEntry | null {
  return cachedExternalReviewsPayload;
}

export function setCachedExternalReviewsPayload(data: any): void {
  cachedExternalReviewsPayload = { data, timestamp: Date.now() };
}

export function getInFlightReviewsPromise(): Promise<any> | null {
  return inFlightReviewsPromise;
}

export function setInFlightReviewsPromise(promise: Promise<any> | null): void {
  inFlightReviewsPromise = promise;
}

export function invalidateExternalReviewsCache(): void {
  cachedExternalReviewsPayload = null;
  inFlightReviewsPromise = null;
}

export function buildExternalReviewOverrideKey(
  source: string | null | undefined,
  authorName: string | null | undefined
): string {
  const cleanSource = (source || 'external')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  const cleanAuthor = (authorName || 'guest')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
  return `${cleanSource}:${cleanAuthor}`;
}
