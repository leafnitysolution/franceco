export interface FrontendAnalyticsConfig {
  gtmId: string;
  gaId: string;
  clarityId: string;
}

const GTM_REGEX = /\b(GTM-[A-Z0-9]{4,12})\b/i;
const GA_REGEX = /\b((?:G|AW|DC|GT)-[A-Z0-9]{4,14}|UA-\d{4,10}-\d{1,4})\b/i;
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
 * Normalizes and sanitizes all three frontend tracking identifiers.
 */
export function sanitizeAnalyticsSettings(raw: {
  GTM_CONTAINER_ID?: string;
  GA_MEASUREMENT_ID?: string;
  CLARITY_PROJECT_ID?: string;
}): FrontendAnalyticsConfig {
  return {
    gtmId: extractGtmId(raw.GTM_CONTAINER_ID),
    gaId: extractGaMeasurementId(raw.GA_MEASUREMENT_ID),
    clarityId: extractClarityProjectId(raw.CLARITY_PROJECT_ID),
  };
}
