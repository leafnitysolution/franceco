import { db } from './db';
import { CouponItem, CouponDiscountType, normalizeCouponCode } from './couponsShared';

function mapDbCoupon(row: {
  id: string;
  code: string;
  description: string;
  discountType: string;
  discountValue: number;
  minOrderEur: number;
  maxUses: number | null;
  usedCount: number;
  expiresAt: string | null;
  isActive: boolean;
  createdAt: Date;
}): CouponItem {
  return {
    id: row.id,
    code: row.code,
    description: row.description || '',
    discountType: (row.discountType === 'FIXED' ? 'FIXED' : 'PERCENTAGE') as CouponDiscountType,
    discountValue: row.discountValue,
    minOrderEur: row.minOrderEur,
    maxUses: row.maxUses ?? null,
    usedCount: row.usedCount,
    expiresAt: row.expiresAt ?? null,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
  };
}

/**
 * Fetches all coupons from the dedicated Coupon table ordered newest-first.
 */
export async function getCoupons(): Promise<CouponItem[]> {
  try {
    const rows = await db.coupon.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(mapDbCoupon);
  } catch (err) {
    console.warn('[COUPONS] Failed to query Coupon table:', err);
    return [];
  }
}

/**
 * Looks up a single coupon by normalized code from the dedicated Coupon table.
 */
export async function getCouponByCode(rawCode: string): Promise<CouponItem | null> {
  const code = normalizeCouponCode(rawCode);
  if (!code) return null;
  try {
    const row = await db.coupon.findUnique({
      where: { code },
    });
    return row ? mapDbCoupon(row) : null;
  } catch (err) {
    console.warn('[COUPONS] Failed to look up coupon code:', err);
    return null;
  }
}
