import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const repoRoot = path.resolve(import.meta.dirname, '..');
const tmpOutDir = fs.mkdtempSync(path.join(os.tmpdir(), 'francego-tests-'));

const tscBin = path.join(repoRoot, 'node_modules', 'typescript', 'bin', 'tsc');

const testTsconfigPath = path.join(tmpOutDir, 'tsconfig.tests.json');
fs.writeFileSync(
  testTsconfigPath,
  JSON.stringify({
    compilerOptions: {
      outDir: tmpOutDir,
      rootDir: path.join(repoRoot, 'src'),
      baseUrl: repoRoot,
      paths: {
        '@/*': ['src/*'],
      },
      module: 'commonjs',
      moduleResolution: 'node',
      target: 'ES2022',
      esModuleInterop: true,
      skipLibCheck: true,
      strict: true,
    },
    files: [
      path.join(repoRoot, 'src', 'types', 'index.ts'),
      path.join(repoRoot, 'src', 'lib', 'vehicleCapacity.ts'),
      path.join(repoRoot, 'src', 'lib', 'couponsShared.ts'),
      path.join(repoRoot, 'src', 'lib', 'blogsShared.ts'),
      path.join(repoRoot, 'src', 'lib', 'blogSanitizer.ts'),
      path.join(repoRoot, 'src', 'lib', 'analytics.ts'),
      path.join(repoRoot, 'src', 'lib', 'rateLimit.ts'),
      path.join(repoRoot, 'src', 'lib', 'logger.ts'),
    ],
  })
);

try {
  execFileSync(process.execPath, [tscBin, '-p', testTsconfigPath], {
    cwd: repoRoot,
    stdio: 'pipe',
  });
} catch (err) {
  console.error('Failed to compile TypeScript test targets:', err?.stdout?.toString(), err?.stderr?.toString());
  fs.rmSync(tmpOutDir, { recursive: true, force: true });
  process.exit(1);
}

process.on('exit', () => {
  try {
    fs.rmSync(tmpOutDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup failures
  }
});

const require = createRequire(import.meta.url);
const vehicleCapacity = require(path.join(tmpOutDir, 'lib', 'vehicleCapacity.js'));
const couponsShared = require(path.join(tmpOutDir, 'lib', 'couponsShared.js'));
const blogsShared = require(path.join(tmpOutDir, 'lib', 'blogsShared.js'));
const blogSanitizer = require(path.join(tmpOutDir, 'lib', 'blogSanitizer.js'));
const analytics = require(path.join(tmpOutDir, 'lib', 'analytics.js'));
const rateLimit = require(path.join(tmpOutDir, 'lib', 'rateLimit.js'));
const logger = require(path.join(tmpOutDir, 'lib', 'logger.js'));

test('Vehicle capacity auto-upgrades Sedan to Economy Van and Minibus safely', () => {
  const fitSedan = vehicleCapacity.resolveVehicleForRequirements('SEDAN', {
    passengers: 2,
    luggageCount: 2,
    babySeats: 1,
    boosterSeats: 1,
  });
  assert.equal(fitSedan.fits, true);
  assert.equal(fitSedan.switched, false);
  assert.equal(fitSedan.recommendedTier, 'SEDAN');

  const upgradeToVan = vehicleCapacity.resolveVehicleForRequirements('SEDAN', {
    passengers: 3,
    luggageCount: 3,
    babySeats: 2,
    boosterSeats: 1,
  });
  assert.equal(upgradeToVan.fits, true);
  assert.equal(upgradeToVan.switched, true);
  assert.equal(upgradeToVan.recommendedTier, 'ECONOMY_VAN');

  const upgradeToMinibus = vehicleCapacity.resolveVehicleForRequirements('ECONOMY_VAN', {
    passengers: 12,
    luggageCount: 10,
    babySeats: 1,
    boosterSeats: 0,
  });
  assert.equal(upgradeToMinibus.fits, true);
  assert.equal(upgradeToMinibus.switched, true);
  assert.equal(upgradeToMinibus.recommendedTier, 'MINIBUS');
});

test('Coupon normalization and evaluation enforce active, expiry, limits, and math', () => {
  assert.equal(couponsShared.normalizeCouponCode('  summer 2026 '), 'SUMMER2026');

  const pctCoupon = {
    id: 'c1',
    code: 'DISNEY15',
    description: '15% off',
    discountType: 'PERCENTAGE',
    discountValue: 15,
    minOrderEur: 70,
    maxUses: 50,
    usedCount: 5,
    expiresAt: '2099-12-31',
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  };

  const okResult = couponsShared.evaluateCoupon(pctCoupon, 100, new Date('2026-06-01T10:00:00Z'));
  assert.equal(okResult.valid, true);
  assert.equal(okResult.discountAmountEur, 15);
  assert.equal(okResult.finalTotalEur, 85);

  const pausedResult = couponsShared.evaluateCoupon(
    { ...pctCoupon, isActive: false },
    100,
    new Date('2026-06-01T10:00:00Z')
  );
  assert.equal(pausedResult.valid, false);

  const expiredResult = couponsShared.evaluateCoupon(
    { ...pctCoupon, expiresAt: '2025-01-01' },
    100,
    new Date('2026-06-01T10:00:00Z')
  );
  assert.equal(expiredResult.valid, false);

  const belowMinResult = couponsShared.evaluateCoupon(pctCoupon, 50, new Date('2026-06-01T10:00:00Z'));
  assert.equal(belowMinResult.valid, false);
});

test('Blog helpers handle slugs, blocked comment terms, and YouTube embeds', () => {
  assert.equal(
    blogsShared.slugifyBlogTitle('Disneyland Paris — VIP Arrival Guide!'),
    'disneyland-paris-vip-arrival-guide'
  );
  assert.equal(blogsShared.findBlockedTerm('Best spammy taxi', 'uber, spammy'), 'spammy');
  assert.equal(blogsShared.findBlockedTerm('Great family trip!', 'uber, spammy'), null);
  assert.equal(
    blogsShared.getEmbedVideoUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ'),
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'
  );
  assert.equal(blogsShared.isSafeMediaUrl('javascript:alert(1)'), false);
  assert.equal(blogsShared.isSafeMediaUrl('/uploads/blogs/photo.jpg'), true);
});

test('Blog HTML sanitizer preserves rich formatting/images and strips XSS payloads', () => {
  const dirtyHtml =
    '<h1>Paris Guide</h1><p>Visit <strong>Eiffel</strong> <em>Tower</em> <u>today</u>!</p>' +
    '<img src="/uploads/blogs/hero.jpg" alt="Paris" onerror="alert(1)" />' +
    '<script>alert("xss")</script>' +
    '<a href="javascript:alert(2)" onclick="steal()">Click</a>';

  const cleanHtml = blogSanitizer.sanitizeBlogHtml(dirtyHtml);
  assert.match(cleanHtml, /<h1>Paris Guide<\/h1>/);
  assert.match(cleanHtml, /<strong>Eiffel<\/strong>/);
  assert.match(cleanHtml, /<em>Tower<\/em>/);
  assert.match(cleanHtml, /<u>today<\/u>/);
  assert.match(cleanHtml, /src="\/uploads\/blogs\/hero\.jpg"/);
  assert.doesNotMatch(cleanHtml, /<script/i);
  assert.doesNotMatch(cleanHtml, /onerror/i);
  assert.doesNotMatch(cleanHtml, /onclick/i);
  assert.doesNotMatch(cleanHtml, /javascript:/i);
});

test('Analytics tag extractors accept raw IDs and full HTML snippets safely', () => {
  const cfg = analytics.sanitizeAnalyticsSettings({
    GTM_CONTAINER_ID: '<script>GTM-5VSG437G</script>',
    GA_MEASUREMENT_ID: 'G-B6XKDCV1YR',
    CLARITY_PROJECT_ID: 'https://www.clarity.ms/tag/zq1ly1191j',
    GOOGLE_ADS_ID: 'gtag("config", "AW-1234567890")',
    GOOGLE_SEARCH_CONSOLE_TOKEN:
      '<meta name="google-site-verification" content="abcDEF_12345-xyz" />',
  });

  assert.equal(cfg.gtmId, 'GTM-5VSG437G');
  assert.equal(cfg.gaId, 'G-B6XKDCV1YR');
  assert.equal(cfg.clarityId, 'zq1ly1191j');
  assert.equal(cfg.googleAdsId, 'AW-1234567890');
  assert.equal(cfg.googleSearchConsoleToken, 'abcDEF_12345-xyz');
});

test('Rate limiter blocks after max requests, prioritizes cf-connecting-ip, and supports shared office Wi-Fi', () => {
  const keyA = `test-ip-a-${Date.now()}`;
  const keyB = `test-ip-b-${Date.now()}`;

  assert.equal(rateLimit.consumeRateLimit(keyA, 2, 60_000), true);
  assert.equal(rateLimit.consumeRateLimit(keyA, 2, 60_000), true);
  assert.equal(rateLimit.consumeRateLimit(keyA, 2, 60_000), false);
  assert.equal(rateLimit.consumeRateLimit(keyB, 2, 60_000), true);

  // cf-connecting-ip takes priority over x-forwarded-for and x-real-ip
  const mockHeaders = new Map([
    ['cf-connecting-ip', '203.0.113.45'],
    ['x-forwarded-for', '172.68.12.150, 10.0.0.1'],
    ['x-real-ip', '172.68.12.150'],
  ]);
  assert.equal(rateLimit.getClientIpFromHeaders(mockHeaders), '203.0.113.45');

  // Shared office scenario: 20 colleagues on 1 IP with distinct emails pass,
  // while 6th booking from the same (IP + email) is blocked
  const officeIp = `203.0.113.${Date.now() % 200}`;
  const ipKey = `test-office-ip:${officeIp}`;
  for (let i = 1; i <= 20; i++) {
    const idKey = `test-office-id:${officeIp}:member${i}@company.com`;
    assert.equal(rateLimit.isRateLimitExceeded(ipKey, 50, 3_600_000), false);
    assert.equal(rateLimit.isRateLimitExceeded(idKey, 5, 3_600_000), false);
    rateLimit.recordRateLimitHit(ipKey, 3_600_000);
    rateLimit.recordRateLimitHit(idKey, 3_600_000);
  }
  const repeatKey = `test-office-id:${officeIp}:member1@company.com`;
  for (let i = 0; i < 4; i++) {
    rateLimit.recordRateLimitHit(repeatKey, 3_600_000);
  }
  assert.equal(rateLimit.isRateLimitExceeded(repeatKey, 5, 3_600_000), true);
});

test('Structured logger writes valid single-line JSON', () => {
  const captured = [];
  const origError = console.error;
  console.error = (line) => captured.push(line);
  try {
    logger.logError('test-scope', 'Sample error', new Error('Boom'), { bookingRef: 'FGO-123' });
  } finally {
    console.error = origError;
  }

  assert.equal(captured.length, 1);
  const parsed = JSON.parse(captured[0]);
  assert.equal(parsed.level, 'error');
  assert.equal(parsed.scope, 'test-scope');
  assert.equal(parsed.message, 'Sample error');
  assert.equal(parsed.errorMessage, 'Boom');
  assert.equal(parsed.bookingRef, 'FGO-123');
  assert.ok(parsed.ts);
});

test('Manual migration SQL is strictly additive and external routes include fetch timeouts', () => {
  const migrationSql = fs.readFileSync(
    path.join(repoRoot, 'prisma', 'manual_migrations', '001_coupons_and_blogs.sql'),
    'utf8'
  );
  assert.doesNotMatch(migrationSql, /\bDROP\s+TABLE\b/i);
  assert.doesNotMatch(migrationSql, /\bTRUNCATE\b/i);
  assert.match(migrationSql, /CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS/i);

  const timeoutFiles = [
    path.join(repoRoot, 'src', 'app', 'api', 'maps', 'autocomplete', 'route.ts'),
    path.join(repoRoot, 'src', 'app', 'api', 'maps', 'distance', 'route.ts'),
    path.join(repoRoot, 'src', 'app', 'api', 'reviews', 'external', 'route.ts'),
  ];
  for (const filePath of timeoutFiles) {
    const content = fs.readFileSync(filePath, 'utf8');
    assert.match(content, /AbortSignal\.timeout\(/, `Expected AbortSignal.timeout in ${filePath}`);
  }
});
