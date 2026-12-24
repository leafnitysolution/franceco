import { NextRequest, NextResponse } from 'next/server';
import { getSetting } from '@/lib/settings';
import { logWarn } from '@/lib/logger';
import { getClientIpFromHeaders } from '@/lib/rateLimit';

interface AutocompletePrediction {
  placeId: string;
  title: string;
  subtitle: string;
  fullText: string;
}

interface CacheEntry {
  predictions: AutocompletePrediction[];
  cachedAt: number;
}

// In-Memory Search Cache (Key: normalized input string)
// Reduces Google Places API billable requests by up to 90%.
const searchCache = new Map<string, CacheEntry>();

// Rate Limiting Map (IP -> { count, resetAt })
const ipRateLimit = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = ipRateLimit.get(ip);
  if (!entry || now > entry.resetAt) {
    ipRateLimit.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 60) {
    return false;
  }
  entry.count += 1;
  return true;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const input = (searchParams.get('input') || '').trim();
    const sessionToken = searchParams.get('sessionToken') || '';

    if (!input || input.length < 2) {
      return NextResponse.json({ predictions: [] });
    }

    const cacheKey = input.toLowerCase();

    // 1. Serve cached predictions immediately (€0 cost) before counting IP rate limits
    const cached = searchCache.get(cacheKey);
    const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
    if (cached && Date.now() - cached.cachedAt < TWENTY_FOUR_HOURS_MS) {
      return NextResponse.json({
        predictions: cached.predictions,
        cached: true,
      });
    }

    // 2. Enforce per-IP rate limit only when we need a live Google Places request
    const ip = getClientIpFromHeaders(req.headers);

    if (!checkRateLimit(ip)) {
      return NextResponse.json(
        { error: 'Too many requests. Please wait a moment.' },
        { status: 429 }
      );
    }

    // Dynamic API key resolution: Admin Panel DB -> .env -> Verified Default
    const apiKey =
      (await getSetting('GOOGLE_MAPS_API_KEY')) ||
      process.env.GOOGLE_MAPS_API_KEY ||
      process.env.GOOGLE_PLACES_API_KEY ||
      process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
      (process.env.GOOGLE_MAPS_API_KEY || '');
    if (!apiKey) return NextResponse.json({ predictions: [] });

    const payload: Record<string, any> = {
      input,
      includedRegionCodes: ['FR'], // Strictly France to save costs and avoid irrelevant international results
      languageCode: 'en',
    };

    if (sessionToken) {
      payload.sessionToken = sessionToken;
    }

    const gRes = await fetch(
      'https://places.googleapis.com/v1/places:autocomplete',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000),
      }
    );

    if (!gRes.ok) {
      const errText = await gRes.text();
      logWarn('maps-autocomplete', 'Google Places Autocomplete returned non-OK', {
        status: gRes.status,
      });
      return NextResponse.json({
        predictions: [],
        error: 'Autocomplete unavailable',
        status: gRes.status,
        details: errText,
        keyConfigured: Boolean(apiKey),
      });
    }

    const gData = await gRes.json();
    const rawSuggestions = gData.suggestions || [];

    const predictions: AutocompletePrediction[] = rawSuggestions
      .map((s: any) => {
        const placePrediction = s.placePrediction;
        if (!placePrediction) return null;
        return {
          placeId: placePrediction.placeId || '',
          title: placePrediction.structuredFormat?.mainText?.text || placePrediction.text?.text || '',
          subtitle: placePrediction.structuredFormat?.secondaryText?.text || '',
          fullText: placePrediction.text?.text || '',
        };
      })
      .filter(Boolean);

    // Cache the predictions
    searchCache.set(cacheKey, { predictions, cachedAt: Date.now() });

    return NextResponse.json({
      predictions,
      cached: false,
    });
  } catch (err: any) {
    console.error('Autocomplete API error:', err);
    return NextResponse.json(
      { error: err.message || 'Internal server error', predictions: [] },
      { status: 500 }
    );
  }
}
