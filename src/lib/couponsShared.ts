export type CouponDiscountType = 'PERCENTAGE' | 'FIXED';

export interface CouponItem {
  id: string;
  code: string;
  description: string;
  discountType: CouponDiscountType;
  discountValue: number;
  minOrderEur: number;
  maxUses: number | null;
  usedCount: number;
  expiresAt: string | null; // YYYY-MM-DD or null
  isActive: boolean; // false = paused
  createdAt: string;
}

export interface CouponEvaluationResult {
  valid: boolean;
  error?: string;
  coupon?: CouponItem;
  discountAmountEur: number;
  finalTotalEur: number;
  label?: string;
}

export function normalizeCouponCode(raw: string): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
}

export function parseCouponsJson(raw: string | null | undefined): CouponItem[] {
  if (!raw || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.code === 'string' && item.code.trim().length > 0)
      .map((item) => ({
        id: String(item.id || `cpn_${normalizeCouponCode(item.code)}`),
        code: normalizeCouponCode(item.code),
        description: String(item.description || ''),
        discountType: item.discountType === 'FIXED' ? 'FIXED' : 'PERCENTAGE',
        discountValue: Math.max(0, Number(item.discountValue) || 0),
        minOrderEur: Math.max(0, Number(item.minOrderEur) || 0),
        maxUses:
          item.maxUses === null || item.maxUses === undefined || item.maxUses === ''
            ? null
            : Math.max(1, Math.floor(Number(item.maxUses) || 0)),
        usedCount: Math.max(0, Math.floor(Number(item.usedCount) || 0)),
        expiresAt:
          typeof item.expiresAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.expiresAt.trim())
            ? item.expiresAt.trim()
            : null,
        isActive: item.isActive !== false,
        createdAt: String(item.createdAt || new Date().toISOString()),
      }));
  } catch {
    return [];
  }
}

export function isCouponExpired(coupon: CouponItem, now = new Date()): boolean {
  if (!coupon.expiresAt) return false;
  const expiryEnd = new Date(`${coupon.expiresAt}T23:59:59.999Z`);
  return !isNaN(expiryEnd.getTime()) && now.getTime() > expiryEnd.getTime();
}

export function formatCouponDiscountLabel(coupon: Pick<CouponItem, 'discountType' | 'discountValue'>): string {
  if (coupon.discountType === 'PERCENTAGE') {
    return `${coupon.discountValue}% OFF`;
  }
  return `€${coupon.discountValue.toFixed(2)} OFF`;
}

export function evaluateCoupon(
  coupon: CouponItem | undefined | null,
  subtotalEur: number,
  now = new Date()
): CouponEvaluationResult {
  const safeSubtotal = Math.max(0, Number(subtotalEur) || 0);

  if (!coupon) {
    return {
      valid: false,
      error: 'Invalid coupon code. Please check and try again.',
      discountAmountEur: 0,
      finalTotalEur: safeSubtotal,
    };
  }

  if (!coupon.isActive) {
    return {
      valid: false,
      error: 'This coupon code is currently paused.',
      discountAmountEur: 0,
      finalTotalEur: safeSubtotal,
    };
  }

  if (isCouponExpired(coupon, now)) {
    return {
      valid: false,
      error: 'This coupon code has expired.',
      discountAmountEur: 0,
      finalTotalEur: safeSubtotal,
    };
  }

  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
    return {
      valid: false,
      error: 'This coupon code has reached its maximum usage limit.',
      discountAmountEur: 0,
      finalTotalEur: safeSubtotal,
    };
  }

  if (safeSubtotal < coupon.minOrderEur) {
    return {
      valid: false,
      error: `Minimum booking fare of €${coupon.minOrderEur.toFixed(2)} is required for ${coupon.code}.`,
      discountAmountEur: 0,
      finalTotalEur: safeSubtotal,
    };
  }

  let discountAmountEur = 0;
  if (coupon.discountType === 'PERCENTAGE') {
    const pct = Math.min(100, Math.max(0, coupon.discountValue));
    discountAmountEur = Math.round(safeSubtotal * (pct / 100) * 100) / 100;
  } else {
    discountAmountEur = Math.min(safeSubtotal, Math.round(Math.max(0, coupon.discountValue) * 100) / 100);
  }

  const finalTotalEur = Math.max(0, Math.round((safeSubtotal - discountAmountEur) * 100) / 100);

  return {
    valid: true,
    coupon,
    discountAmountEur,
    finalTotalEur,
    label: formatCouponDiscountLabel(coupon),
  };
}
