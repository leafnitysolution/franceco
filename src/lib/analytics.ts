export interface FrontendAnalyticsConfig {
  gtmId: string;
  gaId: string;
  clarityId: string;
  googleAdsId: string;
  googleSearchConsoleToken: string;
}

const GTM_REGEX = /\b(GTM-[A-Z0-9]{4,12})\b/i;
const GA_REGEX = /\b((?:G|AW|DC|GT)-[A-Z0-9]{4,14}|UA-\d{4,10}-\d{1,4})\b/i;
const GOOGLE_ADS_REGEX = /\b(AW-[A-Z0-9]{4,14})\b/i;
const GSC_META_CONTENT_REGEX = /content\s*=\s*["']([A-Za-z0-9_-]{8,128})["']/i;
const GSC_PREFIX_REGEX = /^google-site-verification\s*=\s*([A-Za-z0-9_-]{8,128})$/i;
const GSC_TOKEN_ONLY_REGEX = /^[A-Za-z0-9_-]{8,128}$/;
const CLARITY_URL_REGEX = /clarity\.ms\/tag\/([a-zA-Z0-9_-]{5,24})/i;
const CLARITY_SCRIPT_CALL_REGEX = /["']clarity["']\s*,\s*["']script["']\s*,\s*["']([a-zA-Z0-9_-]{5,24})["']/i;
const CLARITY_ID_ONLY_REGEX = /^[a-zA-Z0-9_-]{5,24}$/;

/**
 * Safely extracts and validates a Google Tag Manager container ID
 * from either a raw ID (e.g. "GTM-ABC1234") or a pasted GTM <script> snippet.
 */
export function extractGtmId(input?: string | null): string {
  if (!input) return '';
  const trimmed = input.trim();
  if (!trimmed) return '';

  const match = trimmed.match(GTM_REGEX);
  return match ? match[1].toUpperCase() : '';
}

/**
 * Safely extracts and validates a Google Analytics / Google Tag Measurement ID
 * from either a raw ID (e.g. "G-XXXXXXXXXX") or a pasted gtag.js <script> snippet.
 */
export function extractGaMeasurementId(input?: string | null): string {
  if (!input) return '';
  const trimmed = input.trim();
  if (!trimmed) return '';

  const match = trimmed.match(GA_REGEX);
  return match ? match[1].toUpperCase() : '';
}

/**
 * Safely extracts and validates a Google Ads Tag / Conversion ID
 * from either a raw ID (e.g. "AW-1234567890") or a pasted Google Ads gtag snippet.
 */
export function extractGoogleAdsId(input?: string | null): string {
  if (!input) return '';
  const trimmed = input.trim();
  if (!trimmed) return '';

  const match = trimmed.match(GOOGLE_ADS_REGEX);
  return match ? match[1].toUpperCase() : '';
}

/**
 * Safely extracts and validates a Google Search Console verification token
 * from either a raw token or a pasted <meta name="google-site-verification" content="..." /> tag.
 */
export function extractGoogleSearchConsoleToken(input?: string | null): string {
  if (!input) return '';
  const trimmed = input.trim();
  if (!trimmed) return '';

  const metaMatch = trimmed.match(GSC_META_CONTENT_REGEX);
  if (metaMatch) return metaMatch[1];

  const prefixMatch = trimmed.match(GSC_PREFIX_REGEX);
  if (prefixMatch) return prefixMatch[1];

  if (GSC_TOKEN_ONLY_REGEX.test(trimmed)) {
    return trimmed;
  }

  return '';
}

/**
 * Safely extracts and validates a Microsoft Clarity Project ID
 * from either a raw ID (e.g. "p1abc2def3") or a pasted Clarity <script> snippet.
 */
export function extractClarityProjectId(input?: string | null): string {
  if (!input) return '';
  const trimmed = input.trim();
  if (!trimmed) return '';

  const urlMatch = trimmed.match(CLARITY_URL_REGEX);
  if (urlMatch) return urlMatch[1];

  const callMatch = trimmed.match(CLARITY_SCRIPT_CALL_REGEX);
  if (callMatch) return callMatch[1];

  if (CLARITY_ID_ONLY_REGEX.test(trimmed)) {
    return trimmed;
  }

  return '';
}

/**
 * Normalizes and sanitizes all frontend SEO and tracking identifiers.
 */
export function sanitizeAnalyticsSettings(raw: {
  GTM_CONTAINER_ID?: string;
  GA_MEASUREMENT_ID?: string;
  CLARITY_PROJECT_ID?: string;
  GOOGLE_ADS_ID?: string;
  GOOGLE_SEARCH_CONSOLE_TOKEN?: string;
}): FrontendAnalyticsConfig {
  return {
    gtmId: extractGtmId(raw.GTM_CONTAINER_ID),
    gaId: extractGaMeasurementId(raw.GA_MEASUREMENT_ID),
    clarityId: extractClarityProjectId(raw.CLARITY_PROJECT_ID),
    googleAdsId: extractGoogleAdsId(raw.GOOGLE_ADS_ID),
    googleSearchConsoleToken: extractGoogleSearchConsoleToken(raw.GOOGLE_SEARCH_CONSOLE_TOKEN),
  };
}
