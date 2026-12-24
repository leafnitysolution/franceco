import { db } from './db';
import { invalidateSettingsCache } from './settings';
import { CouponItem, parseCouponsJson } from './couponsShared';

export const COUPONS_SETTING_KEY = 'BOOKING_COUPONS';

/**
 * Reads all configured coupons from existing SystemSetting storage.
 * Does not execute any automatic schema/table DDL so manual database workflows stay untouched.
 */
export async function getCoupons(): Promise<CouponItem[]> {
  try {
    const record = await db.systemSetting.findUnique({
      where: { key: COUPONS_SETTING_KEY },
      select: { value: true },
    });
    return parseCouponsJson(record?.value);
  } catch (err) {
    console.warn('[COUPONS] Failed to read BOOKING_COUPONS from SystemSetting:', err);
    return [];
  }
}

/**
 * Saves coupon list into existing SystemSetting storage.
 */
export async function saveCoupons(coupons: CouponItem[]): Promise<void> {
  const serialized = JSON.stringify(coupons);
  await db.systemSetting.upsert({
    where: { key: COUPONS_SETTING_KEY },
    update: {
      value: serialized,
    },
    create: {
      id: `setting_${COUPONS_SETTING_KEY.toLowerCase()}`,
      key: COUPONS_SETTING_KEY,
      value: serialized,
      group: 'PRICING',
      label: 'Booking Promo Coupons',
      isSecret: false,
    },
  });
  invalidateSettingsCache(COUPONS_SETTING_KEY);
}
