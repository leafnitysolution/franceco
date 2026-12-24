'use server';

import { z } from 'zod';
import { getAdminSession } from '@/lib/auth';
import { getCoupons, saveCoupons } from '@/lib/coupons';
import {
  CouponItem,
  evaluateCoupon,
  formatCouponDiscountLabel,
  normalizeCouponCode,
} from '@/lib/couponsShared';
import { revalidatePath } from 'next/cache';

const createCouponSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(3, 'Coupon code must be at least 3 characters.')
      .max(24, 'Coupon code must be 24 characters or fewer.')
      .regex(/^[A-Za-z0-9_-]+$/, 'Use only letters, numbers, hyphens (-), or underscores (_).'),
    description: z.string().trim().max(160).optional().default(''),
    discountType: z.enum(['PERCENTAGE', 'FIXED']),
    discountValue: z.coerce.number().positive('Discount value must be greater than 0.'),
    minOrderEur: z.coerce.number().min(0, 'Minimum fare cannot be negative.').max(10000).default(0),
    maxUses: z
      .union([z.coerce.number().int().min(1).max(100000), z.literal(''), z.null(), z.undefined()])
      .transform((val) => (typeof val === 'number' && !isNaN(val) ? val : null)),
    expiresAt: z
      .string()
      .trim()
      .optional()
      .nullable()
      .transform((val) => (val && /^\d{4}-\d{2}-\d{2}$/.test(val) ? val : null)),
  })
  .refine(
    (data) => {
      if (data.discountType === 'PERCENTAGE') {
        return data.discountValue <= 100;
      }
      return data.discountValue <= 5000;
    },
    {
      message: 'Percentage discount cannot exceed 100% (or €5000 for fixed discount).',
      path: ['discountValue'],
    }
  );

export type CreateCouponInput = z.input<typeof createCouponSchema>;

/**
 * Public action used by booking UI to validate a promo code live without exposing other coupons.
 */
export async function validateCouponAction(rawCode: string, subtotalEur: number) {
  try {
    const cleanCode = normalizeCouponCode(rawCode);
    if (!cleanCode) {
      return { success: false, valid: false, error: 'Please enter a coupon code.' };
    }

    const coupons = await getCoupons();
    const matched = coupons.find((c) => c.code === cleanCode);
    const evaluation = evaluateCoupon(matched, subtotalEur);

    if (!evaluation.valid || !evaluation.coupon) {
      return {
        success: false,
        valid: false,
        error: evaluation.error || 'Invalid coupon code.',
      };
    }

    return {
      success: true,
      valid: true,
      coupon: {
        code: evaluation.coupon.code,
        description: evaluation.coupon.description,
        discountType: evaluation.coupon.discountType,
        discountValue: evaluation.coupon.discountValue,
        minOrderEur: evaluation.coupon.minOrderEur,
        discountAmountEur: evaluation.discountAmountEur,
        finalTotalEur: evaluation.finalTotalEur,
        label: formatCouponDiscountLabel(evaluation.coupon),
      },
    };
  } catch (err) {
    console.error('validateCouponAction error:', err);
    return {
      success: false,
      valid: false,
      error: 'Unable to validate coupon right now. Please try again.',
    };
  }
}

export async function adminCreateCouponAction(input: CreateCouponInput) {
  const auth = await getAdminSession();
  if (!auth) {
    return { success: false, error: 'Unauthorized: Admin session required.' };
  }

  const parsed = createCouponSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'Please check your coupon inputs.',
    };
  }

  const data = parsed.data;
  const code = normalizeCouponCode(data.code);

  try {
    const existing = await getCoupons();
    if (existing.some((c) => c.code === code)) {
      return {
        success: false,
        error: `A coupon with code "${code}" already exists.`,
      };
    }

    const newCoupon: CouponItem = {
      id: `cpn_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      code,
      description: data.description || '',
      discountType: data.discountType,
      discountValue: Math.round(data.discountValue * 100) / 100,
      minOrderEur: Math.round((data.minOrderEur || 0) * 100) / 100,
      maxUses: data.maxUses ?? null,
      usedCount: 0,
      expiresAt: data.expiresAt ?? null,
      isActive: true,
      createdAt: new Date().toISOString(),
    };

    const updated = [newCoupon, ...existing];
    await saveCoupons(updated);

    revalidatePath('/ffs-portal-sec-99x/coupons');
    return { success: true, coupon: newCoupon, coupons: updated };
  } catch (err: any) {
    console.error('adminCreateCouponAction error:', err);
    return { success: false, error: err?.message || 'Failed to create coupon.' };
  }
}

export async function adminToggleCouponPauseAction(couponId: string) {
  const auth = await getAdminSession();
  if (!auth) {
    return { success: false, error: 'Unauthorized: Admin session required.' };
  }

  try {
    const existing = await getCoupons();
    const target = existing.find((c) => c.id === couponId);
    if (!target) {
      return { success: false, error: 'Coupon not found.' };
    }

    const updated = existing.map((c) =>
      c.id === couponId ? { ...c, isActive: !c.isActive } : c
    );
    await saveCoupons(updated);

    revalidatePath('/ffs-portal-sec-99x/coupons');
    return { success: true, coupons: updated };
  } catch (err: any) {
    console.error('adminToggleCouponPauseAction error:', err);
    return { success: false, error: err?.message || 'Failed to update coupon status.' };
  }
}

export async function adminDeleteCouponAction(couponId: string) {
  const auth = await getAdminSession();
  if (!auth) {
    return { success: false, error: 'Unauthorized: Admin session required.' };
  }

  try {
    const existing = await getCoupons();
    const updated = existing.filter((c) => c.id !== couponId);
    await saveCoupons(updated);

    revalidatePath('/ffs-portal-sec-99x/coupons');
    return { success: true, coupons: updated };
  } catch (err: any) {
    console.error('adminDeleteCouponAction error:', err);
    return { success: false, error: err?.message || 'Failed to delete coupon.' };
  }
}
