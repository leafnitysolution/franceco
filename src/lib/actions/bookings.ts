'use server';

import { db } from '@/lib/db';
import { bookingFormSchema, BookingFormValues } from '@/lib/validators';
import { generateBookingRef } from '@/lib/utils';
import { revalidatePath } from 'next/cache';
import { sendBookingConfirmationEmails } from '@/lib/email';
import { getAdminSession } from '@/lib/auth';
import { findZoneRoute } from '@/lib/zoneResolver';
import { headers } from 'next/headers';
import { getBookingAddons, calculateAddonsTotal } from '@/lib/addons';
import { getPricingSettings } from '@/lib/settings';
import { evaluateCoupon, normalizeCouponCode, CouponItem } from '@/lib/couponsShared';
import { logError } from '@/lib/logger';
import {
  getClientIpFromHeaders,
  isRateLimitExceeded,
  recordRateLimitHit,
} from '@/lib/rateLimit';

// Sliding-window booking protection (1 hour):
// - Up to 5 bookings/hour per (IP + email) so a single user/bot cannot spam
// - Up to 50 bookings/hour per IP so 20+ colleagues on shared office/hotel Wi-Fi can book cleanly
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const MAX_BOOKINGS_PER_IDENTITY = 5;
const MAX_BOOKINGS_PER_SHARED_IP = 50;

function normalizeEmailKey(rawEmail?: string): string {
  return String(rawEmail || '').trim().toLowerCase();
}

function isBookingRateLimited(ip: string, email?: string): boolean {
  if (isRateLimitExceeded(`booking:ip:${ip}`, MAX_BOOKINGS_PER_SHARED_IP, RATE_LIMIT_WINDOW_MS)) {
    return true;
  }
  const emailKey = normalizeEmailKey(email);
  if (
    emailKey &&
    isRateLimitExceeded(`booking:id:${ip}:${emailKey}`, MAX_BOOKINGS_PER_IDENTITY, RATE_LIMIT_WINDOW_MS)
  ) {
    return true;
  }
  return false;
}

function recordBookingAttempt(ip: string, email?: string): void {
  recordRateLimitHit(`booking:ip:${ip}`, RATE_LIMIT_WINDOW_MS);
  const emailKey = normalizeEmailKey(email);
  if (emailKey) {
    recordRateLimitHit(`booking:id:${ip}:${emailKey}`, RATE_LIMIT_WINDOW_MS);
  }
}

export async function createBookingAction(formData: BookingFormValues) {
  try {
    // 1. Bot Honeypot Check: if website_url is filled out by automated scripts, reject silently
    if (formData.website_url && formData.website_url.trim().length > 0) {
      console.warn('Bot submission blocked via honeypot field');
      return {
        success: true,
        booking: {
          id: 'dummy-id',
          bookingRef: 'PGT-BOT-BLOCK',
          customerEmail: formData.customerEmail,
        },
      };
    }

    // 2. IP + Email Rate Limiting Check
    const headersList = await headers();
    const clientIp = getClientIpFromHeaders(headersList);

    if (isBookingRateLimited(clientIp, formData.customerEmail)) {
      return {
        success: false,
        error: 'Too many booking attempts from your connection. Please wait an hour before submitting again.',
      };
    }

    // 3. Strict Input Schema Validation (return exact field error instead of generic crash)
    const parsed = bookingFormSchema.safeParse(formData);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return {
        success: false,
        error: firstIssue?.message || 'Unable to complete booking. Please verify your details and try again.',
      };
    }
    const validated = parsed.data;

    // 4. Pickup Date Time Bounds Check
    const pickupDateTime = new Date(`${validated.pickupDate}T${validated.pickupTime}:00`);
    const thirtyMinsAgo = new Date(Date.now() - 30 * 60 * 1000); // Flexible for current day bookings

    if (isNaN(pickupDateTime.getTime())) {
      return { success: false, error: 'Invalid pickup date or time format.' };
    }

    if (pickupDateTime < thirtyMinsAgo) {
      return {
        success: false,
        error: 'Pickup time cannot be scheduled in the past.',
      };
    }

    let returnDateTime: Date | null = null;
    if (validated.isReturn && validated.returnDate && validated.returnTime) {
      returnDateTime = new Date(`${validated.returnDate}T${validated.returnTime}:00`);
      if (isNaN(returnDateTime.getTime()) || returnDateTime <= pickupDateTime) {
        return {
          success: false,
          error: 'Return date & time must be after the initial pickup time.',
        };
      }
    }

    // 5. SERVER-SIDE PRICE RECALCULATION (Eliminate Client Price Tampering Risk)
    let calculatedOneWayFare = 70; // Fallback standard fare

    // Verify originId / destinationId exist in Location table (Google Place IDs or custom addresses use null FK)
    let validOriginId: string | null = null;
    let validDestinationId: string | null = null;
    const candidateLocationIds = [validated.originId, validated.destinationId].filter(
      (id): id is string => Boolean(id && id.trim().length > 0)
    );
    if (candidateLocationIds.length > 0) {
      const existingLocations = await db.location.findMany({
        where: { id: { in: candidateLocationIds } },
        select: { id: true },
      });
      const validLocationIds = new Set(existingLocations.map((l) => l.id));
      if (validated.originId && validLocationIds.has(validated.originId)) {
        validOriginId = validated.originId;
      }
      if (validated.destinationId && validLocationIds.has(validated.destinationId)) {
        validDestinationId = validated.destinationId;
      }
    }

    let dbRoute = null;
    if (validOriginId && validDestinationId) {
      dbRoute = await db.route.findFirst({
        where: {
          OR: [
            { originId: validOriginId, destinationId: validDestinationId },
            { originId: validDestinationId, destinationId: validOriginId },
          ],
          isActive: true,
        },
      });
    }

    let isFixedRouteMatched = false;
    if (dbRoute) {
      isFixedRouteMatched = true;
      if (validated.vehicleTier === 'SEDAN') calculatedOneWayFare = dbRoute.sedanPriceEur;
      else if (validated.vehicleTier === 'BUSINESS_SEDAN') calculatedOneWayFare = dbRoute.economyVanPriceEur;
      else if (validated.vehicleTier === 'ECONOMY_VAN') calculatedOneWayFare = dbRoute.economyVanPriceEur;
      else if (validated.vehicleTier === 'BUSINESS_VAN') calculatedOneWayFare = dbRoute.businessVanPriceEur;
      else if (validated.vehicleTier === 'MINIBUS') calculatedOneWayFare = dbRoute.minibusPriceEur;
    } else {
      // Zone Resolution Check for Custom Addresses (e.g. Eiffel Tower ➔ CDG Airport)
      try {
        const allRoutes = await db.route.findMany({
          where: { isActive: true },
          include: { origin: true, destination: true },
        });
        const zoneMatch = findZoneRoute(
          { id: validated.originId, name: validated.pickupAddress },
          { id: validated.destinationId, name: validated.dropoffAddress },
          allRoutes
        );
        if (zoneMatch) {
          isFixedRouteMatched = true;
          if (validated.vehicleTier === 'SEDAN') calculatedOneWayFare = zoneMatch.pricing.sedan;
          else if (validated.vehicleTier === 'BUSINESS_SEDAN') calculatedOneWayFare = zoneMatch.pricing.businessSedan ?? zoneMatch.pricing.economyVan;
          else if (validated.vehicleTier === 'ECONOMY_VAN') calculatedOneWayFare = zoneMatch.pricing.economyVan;
          else if (validated.vehicleTier === 'BUSINESS_VAN') calculatedOneWayFare = zoneMatch.pricing.businessVan;
          else if (validated.vehicleTier === 'MINIBUS') calculatedOneWayFare = zoneMatch.pricing.minibus;
        } else if (validated.totalFareEur && validated.totalFareEur > 0) {
          // Dynamic distance route submitted by customer
          calculatedOneWayFare = validated.isReturn
            ? Math.round(validated.totalFareEur / 2)
            : validated.totalFareEur;
        }
      } catch (err) {
        console.warn('Server-side zone matching check skipped:', err);
      }
    }

    // Enforce configured minimum floor fares (fixed routes for BUSINESS_SEDAN match the Economy Van grid directly)
    const pricingRules = await getPricingSettings();
    const tierMinFloor =
      validated.vehicleTier === 'SEDAN'
        ? pricingRules.minFareSedan
        : validated.vehicleTier === 'BUSINESS_SEDAN'
        ? (isFixedRouteMatched ? pricingRules.minFareEconomyVan : pricingRules.minFareBusinessSedan)
        : validated.vehicleTier === 'ECONOMY_VAN'
        ? pricingRules.minFareEconomyVan
        : validated.vehicleTier === 'BUSINESS_VAN'
        ? pricingRules.minFareBusinessVan
        : pricingRules.minFareMinibus;

    calculatedOneWayFare = Math.max(tierMinFloor, calculatedOneWayFare);

    // Compute configured add-ons server-side
    const availableAddons = await getBookingAddons();
    const selectedAddonObjects = availableAddons.filter((a) =>
      (validated.selectedAddonIds || []).includes(a.id)
    );
    const addonsOneWayTotal = calculateAddonsTotal(validated.selectedAddonIds || [], availableAddons);
    const addonsFinalTotal = validated.isReturn ? addonsOneWayTotal * 2 : addonsOneWayTotal;

    // Exact fare computation server-side: Base vehicle fare + selected add-ons
    const subtotalBeforeDiscountEur =
      (validated.isReturn ? calculatedOneWayFare * 2 : calculatedOneWayFare) + addonsFinalTotal;
    const requestedCouponCode = validated.couponCode ? normalizeCouponCode(validated.couponCode) : '';

    // Format special notes with selected add-ons for dispatch and emails
    let baseNotes = validated.notes?.trim() || '';
    if (selectedAddonObjects.length > 0) {
      const addonsSummary = selectedAddonObjects
        .map(
          (a) =>
            `• ${a.title} (+€${a.priceEur.toFixed(2)}${validated.isReturn ? ' x 2 round-trip' : ''})`
        )
        .join('\n');
      baseNotes = `[SELECTED ADD-ONS & EXTRAS]\n${addonsSummary}${
        baseNotes ? `\n\n[CUSTOMER NOTES]\n${baseNotes}` : ''
      }`;
    }

    // 6. Idempotent Database Transaction (atomically validates & applies promo coupon if supplied)
    const bookingRef = generateBookingRef();
    let appliedCouponInvalidError: string | null = null;

    const booking = await db.$transaction(async (tx) => {
      let finalTotalFareEur = subtotalBeforeDiscountEur;
      let consolidatedNotes = baseNotes;

      if (requestedCouponCode) {
        let lockedCoupon: CouponItem | null = null;
        const lockedRows = await tx.$queryRawUnsafe<
          Array<{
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
          }>
        >(
          `SELECT "id", "code", "description", "discountType", "discountValue", "minOrderEur", "maxUses", "usedCount", "expiresAt", "isActive", "createdAt" FROM "Coupon" WHERE "code" = $1 FOR UPDATE`,
          requestedCouponCode
        );

        const row = lockedRows[0];
        if (row) {
          lockedCoupon = {
            id: row.id,
            code: row.code,
            description: row.description || '',
            discountType: row.discountType === 'FIXED' ? 'FIXED' : 'PERCENTAGE',
            discountValue: row.discountValue,
            minOrderEur: row.minOrderEur,
            maxUses: row.maxUses ?? null,
            usedCount: row.usedCount,
            expiresAt: row.expiresAt ?? null,
            isActive: row.isActive,
            createdAt: new Date(row.createdAt).toISOString(),
          };
        }

        const couponEvaluation = evaluateCoupon(lockedCoupon, subtotalBeforeDiscountEur);

        if (!couponEvaluation.valid || !couponEvaluation.coupon) {
          appliedCouponInvalidError = couponEvaluation.error || 'Invalid coupon code.';
          return null;
        }

        finalTotalFareEur = couponEvaluation.finalTotalEur;

        await tx.coupon.update({
          where: { id: couponEvaluation.coupon.id },
          data: { usedCount: { increment: 1 } },
        });

        const couponSummary = `[COUPON APPLIED]\n• Code: ${couponEvaluation.coupon.code} (${couponEvaluation.label} | -€${couponEvaluation.discountAmountEur.toFixed(2)})`;
        consolidatedNotes = consolidatedNotes
          ? `${couponSummary}\n\n${consolidatedNotes}`
          : couponSummary;
      }

      return await tx.booking.create({
        data: {
          bookingRef,
          status: 'PENDING',
          originId: validOriginId,
          destinationId: validDestinationId,
          pickupAddress: validated.pickupAddress,
          dropoffAddress: validated.dropoffAddress,
          pickupDateTime,
          flightOrTrainNumber: validated.flightOrTrainNumber || null,
          returnDateTime,
          returnFlightNumber: validated.returnFlightNumber || null,
          vehicleTier: validated.vehicleTier,
          passengers: validated.passengers,
          luggageCount: validated.luggageCount,
          babySeats: validated.babySeats,
          boosterSeats: validated.boosterSeats,
          totalFareEur: finalTotalFareEur, // Use 100% server calculated fare!
          customerName: validated.customerName,
          customerEmail: validated.customerEmail,
          customerPhone: validated.customerPhone,
          notes: consolidatedNotes || null,
        },
        include: {
          origin: true,
          destination: true,
        },
      });
    });

    if (!booking) {
      return {
        success: false,
        error: appliedCouponInvalidError || 'Invalid or expired coupon code. Please review and try again.',
      };
    }

    // Record successful booking against IP & identity rate limiter (failed attempts are never penalized)
    recordBookingAttempt(clientIp, validated.customerEmail);

    // 7. Send Dual Email Notifications safely
    try {
      await sendBookingConfirmationEmails({
        bookingRef: booking.bookingRef,
        customerName: booking.customerName,
        customerEmail: booking.customerEmail,
        customerPhone: booking.customerPhone,
        originName: booking.origin?.name || booking.pickupAddress || 'Airport / Hub',
        destinationName: booking.destination?.name || booking.dropoffAddress || 'Hotel / Destination',
        pickupAddress: booking.pickupAddress,
        dropoffAddress: booking.dropoffAddress,
        pickupDate: validated.pickupDate,
        pickupTime: validated.pickupTime,
        isReturn: validated.isReturn,
        returnDate: validated.returnDate,
        returnTime: validated.returnTime,
        vehicleTier: booking.vehicleTier,
        passengers: booking.passengers,
        luggageCount: booking.luggageCount,
        babySeats: booking.babySeats,
        boosterSeats: booking.boosterSeats,
        totalFareEur: booking.totalFareEur,
        flightOrTrainNumber: booking.flightOrTrainNumber || undefined,
        notes: booking.notes || undefined,
      });
    } catch (emailErr) {
      logError('bookings', 'Non-critical email notification error', emailErr, {
        bookingRef: booking.bookingRef,
      });
    }

    revalidatePath('/ffs-portal-sec-99x/bookings');
    if (requestedCouponCode) {
      revalidatePath('/ffs-portal-sec-99x/coupons');
    }

    return {
      success: true,
      booking: {
        id: booking.id,
        bookingRef: booking.bookingRef,
        customerEmail: booking.customerEmail,
      },
    };
  } catch (error: any) {
    logError('bookings', 'Error creating booking', error);
    return {
      success: false,
      error: 'Unable to complete booking. Please verify your details and try again.',
    };
  }
}

export async function updateBookingStatusAction(
  bookingId: string,
  status: 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED'
) {
  try {
    // Defense-in-depth admin session validation
    const isAdmin = await getAdminSession();
    if (!isAdmin) {
      return { success: false, error: 'Unauthorized: Admin privileges required.' };
    }

    const updated = await db.booking.update({
      where: { id: bookingId },
      data: { status },
    });

    revalidatePath('/ffs-portal-sec-99x/bookings');
    return { success: true, booking: updated };
  } catch (error: any) {
    console.error('Error updating booking status:', error?.message || error);
    return { success: false, error: 'Failed to update booking status.' };
  }
}

export async function deleteBookingAction(bookingId: string) {
  try {
    // Defense-in-depth admin session validation
    const isAdmin = await getAdminSession();
    if (!isAdmin) {
      return { success: false, error: 'Unauthorized: Admin privileges required.' };
    }

    await db.booking.delete({
      where: { id: bookingId },
    });

    revalidatePath('/ffs-portal-sec-99x/bookings');
    return { success: true };
  } catch (error: any) {
    console.error('Error deleting booking:', error?.message || error);
    return { success: false, error: 'Failed to delete booking record.' };
  }
}
