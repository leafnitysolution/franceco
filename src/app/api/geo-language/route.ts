import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

type SupportedLang = 'en' | 'es' | 'fr' | 'it' | 'de' | 'pt';

const COUNTRY_TO_LANGUAGE: Record<string, SupportedLang> = {
  // French
  FR: 'fr',
  MC: 'fr',
  LU: 'fr',
  RE: 'fr',
  GP: 'fr',
  MQ: 'fr',
  GF: 'fr',
  YT: 'fr',
  // Spanish
  ES: 'es',
  MX: 'es',
  AR: 'es',
  CO: 'es',
  CL: 'es',
  PE: 'es',
  EC: 'es',
  VE: 'es',
  UY: 'es',
  PY: 'es',
  BO: 'es',
  CR: 'es',
  PA: 'es',
  DO: 'es',
  GT: 'es',
  HN: 'es',
  NI: 'es',
  SV: 'es',
  CU: 'es',
  PR: 'es',
  // Italian
  IT: 'it',
  SM: 'it',
  VA: 'it',
  // German
  DE: 'de',
  AT: 'de',
  LI: 'de',
  // Portuguese
  PT: 'pt',
  BR: 'pt',
  AO: 'pt',
  MZ: 'pt',
  CV: 'pt',
};

const SUPPORTED_SET = new Set<SupportedLang>(['en', 'es', 'fr', 'it', 'de', 'pt']);

// Cache IP -> country code for 24h to keep lookups fast and avoid rate limits
const geoCache = new Map<string, { country: string; expiresAt: number }>();
const GEO_TTL_MS = 24 * 60 * 60 * 1000;

function isPrivateOrLocalIp(ip: string): boolean {
  if (!ip) return true;
  const clean = ip.replace(/^::ffff:/, '').trim();
  return (
    clean === '127.0.0.1' ||
    clean === '::1' ||
    clean.startsWith('10.') ||
    clean.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(clean)
  );
}

function parseAcceptLanguage(headerVal: string | null): SupportedLang {
  if (!headerVal) return 'en';
  const parts = headerVal.split(',');
  for (const part of parts) {
    const code = part.split(';')[0]?.trim().slice(0, 2).toLowerCase() as SupportedLang;
    if (SUPPORTED_SET.has(code)) {
      return code;
    }
  }
  return 'en';
}

export async function GET(req: NextRequest) {
  let countryCode =
    req.headers.get('cf-ipcountry') ||
    req.headers.get('x-vercel-ip-country') ||
    req.headers.get('x-country-code') ||
    req.headers.get('x-geo-country') ||
    '';

  countryCode = countryCode.trim().toUpperCase();
  if (countryCode === 'XX' || countryCode === 'T1') {
    countryCode = '';
  }

  if (!countryCode) {
    const rawIp =
      req.headers.get('cf-connecting-ip') ||
      req.headers.get('x-forwarded-for')?.split(',')[0] ||
      req.headers.get('x-real-ip') ||
      '';
    const ip = rawIp.trim();

    if (ip && !isPrivateOrLocalIp(ip)) {
      const cached = geoCache.get(ip);
      if (cached && Date.now() < cached.expiresAt) {
        countryCode = cached.country;
      } else {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 1200);
          const geoRes = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}?fields=success,country_code`, {
            signal: controller.signal,
            cache: 'no-store',
          });
          clearTimeout(timer);
          if (geoRes.ok) {
            const geoData = await geoRes.json();
            if (geoData?.success && typeof geoData.country_code === 'string') {
              countryCode = geoData.country_code.trim().toUpperCase();
              geoCache.set(ip, { country: countryCode, expiresAt: Date.now() + GEO_TTL_MS });
            }
          }
        } catch {
          // Safe fallback to Accept-Language / English
        }
      }
    }
  }

  const mappedByCountry = countryCode ? COUNTRY_TO_LANGUAGE[countryCode] : undefined;
  const language: SupportedLang = mappedByCountry || parseAcceptLanguage(req.headers.get('accept-language'));

  return NextResponse.json(
    {
      countryCode: countryCode || null,
      language,
      source: mappedByCountry ? 'geo' : 'accept-language',
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    }
  );
}
