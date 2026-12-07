import { db } from './db';
import { FrontendAnalyticsConfig, sanitizeAnalyticsSettings } from './analytics';

// Lightweight memory cache with 30s TTL to prevent redundant database hits on high-frequency calls
const settingsCache = new Map<string, { value: string; timestamp: number }>();
const CACHE_TTL_MS = 30_000;

let isTableInitialized = false;

/**
 * Ensures the SystemSetting table exists in PostgreSQL.
 * Uses CREATE TABLE IF NOT EXISTS so it never throws on first run or migration delay.
 */
export async function ensureSettingsTable(): Promise<void> {
  if (isTableInitialized) return;
  try {
    await db.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "SystemSetting" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "key" TEXT NOT NULL UNIQUE,
        "value" TEXT NOT NULL,
        "group" TEXT NOT NULL DEFAULT 'GENERAL',
        "label" TEXT,
        "isSecret" BOOLEAN NOT NULL DEFAULT false,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await db.$executeRawUnsafe(`
      CREATE UNIQUE INDEX IF NOT EXISTS "SystemSetting_key_key" ON "SystemSetting"("key")
    `);
    // Ensure Route and Review tables have all required columns
    const migrationStatements = [
      'ALTER TABLE "Route" ADD COLUMN IF NOT EXISTS "imageUrl" TEXT',
      'ALTER TABLE "Review" ADD COLUMN IF NOT EXISTS "title" TEXT',
      'ALTER TABLE "Review" ADD COLUMN IF NOT EXISTS "imageUrl" TEXT',
      'ALTER TABLE "Review" ADD COLUMN IF NOT EXISTS "authorAvatar" TEXT',
      `ALTER TABLE "Review" ADD COLUMN IF NOT EXISTS "source" TEXT DEFAULT 'TripAdvisor'`,
    ];
    for (const sql of migrationStatements) {
      try {
        await db.$executeRawUnsafe(sql);
      } catch {
        // Safe skip if already migrated
      }
    }

    // Auto-heal verified reviews: backfill canonical photo assets and titles for existing rows
    const autoHealStatements = [
      `UPDATE "Review" SET 
        "imageUrl" = '/images/reviews/review_family_travel.jpg', 
        "authorAvatar" = '/images/reviews/avatar_sarah.jpg',
        "title" = COALESCE(NULLIF("title", ''), 'Outstanding chauffeur, kids loved the trip!')
       WHERE "id" = 'rev_1' OR "authorName" = 'Sarah & Family'`,
      `UPDATE "Review" SET 
        "imageUrl" = '/images/reviews/review_luxury_van.jpg', 
        "authorAvatar" = '/images/reviews/avatar_michael.jpg',
        "title" = COALESCE(NULLIF("title", ''), 'Punctual, luxurious van & fixed transparent fare')
       WHERE "id" = 'rev_2' OR "authorName" LIKE 'Michael%'`,
      `UPDATE "Review" SET 
        "imageUrl" = '/images/reviews/review_family_disney.jpg', 
        "authorAvatar" = '/images/reviews/avatar_elena.jpg',
        "title" = COALESCE(NULLIF("title", ''), 'Direct hassle-free transfer from Beauvais to Disney')
       WHERE "id" = 'rev_3' OR "authorName" LIKE 'Elena%'`,
      `UPDATE "Review" SET 
        "imageUrl" = '/images/reviews/review_couple_paris.jpg', 
        "authorAvatar" = '/images/reviews/avatar_jean.jpg',
        "title" = COALESCE(NULLIF("title", ''), 'Arrived early, very polite and impeccable Mercedes')
       WHERE "id" = 'rev_4' OR "authorName" LIKE 'Jean-Pierre%'`,
      `UPDATE "Review" SET 
        "imageUrl" = '/images/reviews/review_airport_meet.jpg', 
        "authorAvatar" = '/images/reviews/avatar_emma.jpg',
        "title" = COALESCE(NULLIF("title", ''), 'Chauffeur was waiting right at terminal arrivals')
       WHERE "id" = 'rev_5' OR "authorName" LIKE 'Arthur%'`,
      `UPDATE "Review" SET 
        "imageUrl" = '/images/reviews/review_business_client.jpg', 
        "authorAvatar" = '/images/reviews/avatar_david.jpg',
        "title" = COALESCE(NULLIF("title", ''), 'Executive business class service at its best')
       WHERE "id" = 'rev_6' OR "authorName" LIKE 'Robert%'`,
      `UPDATE "Review" SET "imageUrl" = '/images/reviews/review_family_travel.jpg' WHERE "imageUrl" IS NULL OR "imageUrl" = '' OR "imageUrl" = 'null' OR "imageUrl" = 'undefined'`,
      `UPDATE "Review" SET "authorAvatar" = '/images/reviews/avatar_sarah.jpg' WHERE "authorAvatar" IS NULL OR "authorAvatar" = '' OR "authorAvatar" = 'null' OR "authorAvatar" = 'undefined'`,
      `UPDATE "Review" SET "title" = 'Outstanding Private Chauffeur Service' WHERE "title" IS NULL OR "title" = '' OR "title" = 'Outstanding Experience'`,
    ];
    for (const sql of autoHealStatements) {
      try {
        await db.$executeRawUnsafe(sql);
      } catch {
        // Safe skip
      }
    }
    isTableInitialized = true;
  } catch (err) {
    console.warn('[SETTINGS NOTICE] SystemSetting table auto-ensure warning:', err);
  }
}

/**
 * Default fallback values for essential platform services.
 */
export const DEFAULT_SETTINGS: Record<string, string> = {
  // Google Maps Platform
  GOOGLE_MAPS_API_KEY: process.env.GOOGLE_MAPS_API_KEY || '',
  GOOGLE_PLACE_ID: 'ChIJK_W2Fipt5kcRCOpTeqfLY6g',
  GOOGLE_REVIEWS_URL: 'https://maps.app.goo.gl/DwYGzJ9yDqszXAPW7',

  // TripAdvisor Content API
  TRIPADVISOR_API_KEY: '',
  TRIPADVISOR_LOCATION_ID: '',
  TRIPADVISOR_URL: 'https://www.tripadvisor.com',

  // B2B Partner API
  PARTNER_API_KEY: 'your_b2b_secret_partner_key_2026',

  // Configurable Booking Add-ons / Extras
  BOOKING_ADDONS: '',

  // Homepage Dynamic Hero Slideshow & Interval
  HOMEPAGE_HERO_SLIDES: '',
  HOMEPAGE_HERO_INTERVAL: '5.5',

  // Dynamic Auto-Rate & Minimum Pricing Engine
  MIN_FARE_SEDAN: '60',
  MIN_FARE_ECONOMY_VAN: '80',
  MIN_FARE_BUSINESS_VAN: '110',
  MIN_FARE_MINIBUS: '160',
  RATE_PER_KM_SEDAN: '2.2',
  RATE_PER_KM_ECONOMY_VAN: '2.9',
  RATE_PER_KM_BUSINESS_VAN: '3.8',
  RATE_PER_KM_MINIBUS: '5.0',
  BASE_BOOKING_FEE: '0',
  PARIS_INTRAMUROS_MIN_FARE: '65',

  // Transactional Email / SMTP
  SMTP_HOST: 'smtp-mail.outlook.com',
  SMTP_PORT: '587',
  SMTP_SECURE: 'false',
  SMTP_USER: 'projet15df@outlook.fr',
  SMTP_PASS: '',
  ADMIN_DISPATCH_EMAIL: 'projet15df@outlook.fr',

  // Frontend SEO & Analytics Tracking Tags (Public Site Only)
  GTM_CONTAINER_ID: '',
  GA_MEASUREMENT_ID: '',
  CLARITY_PROJECT_ID: '',
};

/**
 * Retrieves a single setting by key.
 * Hierarchy:
 * 1. In-memory cache (< 30s)
 * 2. Database `SystemSetting` table
 * 3. Environment variable `process.env[key]`
 * 4. Built-in default value
 */
export async function getSetting(key: string, fallback?: string): Promise<string> {
  // 1. Check in-memory cache
  const cached = settingsCache.get(key);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.value;
  }

  // 2. Query Database
  await ensureSettingsTable();

  try {
    const rows = await db.$queryRawUnsafe<Array<{ key: string; value: string }>>(
      `SELECT "key", "value" FROM "SystemSetting" WHERE "key" = $1 LIMIT 1`,
      key
    );

    if (rows && rows.length > 0 && rows[0]?.value !== undefined && rows[0]?.value !== null) {
      const dbVal = String(rows[0].value).trim();
      if (dbVal.length > 0) {
        settingsCache.set(key, { value: dbVal, timestamp: Date.now() });
        return dbVal;
      }
    }
  } catch (err) {
    // Silently fall back to process.env
  }

  // 3. Fallback to process.env
  const envVal = process.env[key];
  if (envVal && envVal.trim().length > 0) {
    const val = envVal.trim();
    settingsCache.set(key, { value: val, timestamp: Date.now() });
    return val;
  }

  // 4. Return provided fallback or DEFAULT_SETTINGS
  return fallback !== undefined ? fallback : (DEFAULT_SETTINGS[key] || '');
}

/**
 * Returns all system settings as a key-value dictionary.
 */
export async function getAllSettings(): Promise<Record<string, string>> {
  await ensureSettingsTable();
  const all: Record<string, string> = {};

  // Populate defaults and env variables first
  for (const [k, defaultVal] of Object.entries(DEFAULT_SETTINGS)) {
    all[k] = (process.env[k] || defaultVal || '').trim();
  }

  // Override with Database records
  try {
    const rows = await db.$queryRawUnsafe<Array<{ key: string; value: string }>>(
      `SELECT "key", "value" FROM "SystemSetting"`
    );
    for (const r of rows) {
      if (r.key && r.value !== undefined && r.value !== null) {
        all[r.key] = r.value;
      }
    }
  } catch (err) {
    console.warn('[SETTINGS NOTICE] getAllSettings DB query warning:', err);
  }

  return all;
}

/**
 * Persists an array or dictionary of settings to PostgreSQL and invalidates the cache.
 */
export async function saveSettings(updates: Record<string, string>): Promise<void> {
  await ensureSettingsTable();

  for (const [key, value] of Object.entries(updates)) {
    const cleanVal = (value || '').trim();
    settingsCache.delete(key);

    await db.$executeRawUnsafe(
      `INSERT INTO "SystemSetting" ("id", "key", "value", "updatedAt")
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT ("key") DO UPDATE 
       SET "value" = EXCLUDED."value", "updatedAt" = NOW()`,
      `setting_${key.toLowerCase()}`,
      key,
      cleanVal
    );
  }
}

/**
 * Explicitly clears the settings cache (useful after admin updates).
 */
export function invalidateSettingsCache(key?: string): void {
  if (key) {
    settingsCache.delete(key);
  } else {
    settingsCache.clear();
  }
}

export interface PricingEngineSettings {
  minFareSedan: number;
  minFareEconomyVan: number;
  minFareBusinessVan: number;
  minFareMinibus: number;
  ratePerKmSedan: number;
  ratePerKmEconomyVan: number;
  ratePerKmBusinessVan: number;
  ratePerKmMinibus: number;
  baseBookingFee: number;
  parisIntramurosMinFare: number;
}

/**
 * Returns dynamic pricing configuration with floor minimums and per-km rates.
 */
export async function getPricingSettings(): Promise<PricingEngineSettings> {
  const [
    minSedan,
    minEcoVan,
    minBizVan,
    minMinibus,
    rateSedan,
    rateEcoVan,
    rateBizVan,
    rateMinibus,
    baseFee,
    parisMin,
  ] = await Promise.all([
    getSetting('MIN_FARE_SEDAN', '60'),
    getSetting('MIN_FARE_ECONOMY_VAN', '80'),
    getSetting('MIN_FARE_BUSINESS_VAN', '110'),
    getSetting('MIN_FARE_MINIBUS', '160'),
    getSetting('RATE_PER_KM_SEDAN', '2.2'),
    getSetting('RATE_PER_KM_ECONOMY_VAN', '2.9'),
    getSetting('RATE_PER_KM_BUSINESS_VAN', '3.8'),
    getSetting('RATE_PER_KM_MINIBUS', '5.0'),
    getSetting('BASE_BOOKING_FEE', '0'),
    getSetting('PARIS_INTRAMUROS_MIN_FARE', '65'),
  ]);

  return {
    minFareSedan: Math.max(20, parseFloat(minSedan) || 60),
    minFareEconomyVan: Math.max(30, parseFloat(minEcoVan) || 80),
    minFareBusinessVan: Math.max(40, parseFloat(minBizVan) || 110),
    minFareMinibus: Math.max(60, parseFloat(minMinibus) || 160),
    ratePerKmSedan: Math.max(1.0, parseFloat(rateSedan) || 2.2),
    ratePerKmEconomyVan: Math.max(1.2, parseFloat(rateEcoVan) || 2.9),
    ratePerKmBusinessVan: Math.max(1.5, parseFloat(rateBizVan) || 3.8),
    ratePerKmMinibus: Math.max(2.0, parseFloat(rateMinibus) || 5.0),
    baseBookingFee: Math.max(0, parseFloat(baseFee) || 0),
    parisIntramurosMinFare: Math.max(30, parseFloat(parisMin) || 65),
  };
}

/**
 * Returns sanitized Google Tag Manager, Google Analytics, and Microsoft Clarity IDs
 * for public-facing frontend pages only.
 */
export async function getAnalyticsSettings(): Promise<FrontendAnalyticsConfig> {
  const [gtmRaw, gaRaw, clarityRaw] = await Promise.all([
    getSetting('GTM_CONTAINER_ID', ''),
    getSetting('GA_MEASUREMENT_ID', ''),
    getSetting('CLARITY_PROJECT_ID', ''),
  ]);

  return sanitizeAnalyticsSettings({
    GTM_CONTAINER_ID: gtmRaw,
    GA_MEASUREMENT_ID: gaRaw,
    CLARITY_PROJECT_ID: clarityRaw,
  });
}
