'use client';

import { useState, useEffect } from 'react';
import { useBookingStore } from '@/lib/store';
import { validateCouponAction } from '@/lib/actions/coupons';
import { Tag, CheckCircle2, X, Loader2, AlertCircle } from 'lucide-react';

interface CouponCodeBoxProps {
  subtotalEur: number;
  compact?: boolean;
}

export function CouponCodeBox({ subtotalEur, compact = false }: CouponCodeBoxProps) {
  const store = useBookingStore();
  const [inputCode, setInputCode] = useState(store.couponCode || '');
  const [isApplying, setIsApplying] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);

  // Re-validate applied coupon if subtotal changes (e.g., vehicle upgrade or return trip toggle)
  useEffect(() => {
    if (!store.couponCode) return;
    let cancelled = false;

    validateCouponAction(store.couponCode, subtotalEur).then((res) => {
      if (cancelled) return;
      if (res.valid && res.coupon) {
        store.setAppliedCoupon({
          code: res.coupon.code,
          discountEur: res.coupon.discountAmountEur,
          label: res.coupon.label,
        });
        setCouponError(null);
      } else {
        store.clearCoupon();
        setCouponError(res.error || 'Applied coupon is no longer valid for this fare.');
      }
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotalEur, store.couponCode]);

  const handleApply = async () => {
    const trimmed = inputCode.trim().toUpperCase();
    if (!trimmed) {
      setCouponError('Please enter a promo code.');
      return;
    }

    setIsApplying(true);
    setCouponError(null);
    try {
      const res = await validateCouponAction(trimmed, subtotalEur);
      if (res.valid && res.coupon) {
        store.setAppliedCoupon({
          code: res.coupon.code,
          discountEur: res.coupon.discountAmountEur,
          label: res.coupon.label,
        });
        setInputCode(res.coupon.code);
      } else {
        store.clearCoupon();
        setCouponError(res.error || 'Invalid coupon code.');
      }
    } catch {
      setCouponError('Unable to validate coupon right now.');
    } finally {
      setIsApplying(false);
    }
  };

  const handleRemove = () => {
    store.clearCoupon();
    setInputCode('');
    setCouponError(null);
  };

  return (
    <div
      className={`rounded-2xl border border-slate-200 bg-slate-50/80 ${
        compact ? 'p-2.5 space-y-1.5' : 'p-4 space-y-2.5'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
          <Tag className="w-3.5 h-3.5 text-gold-600 shrink-0" />
          <span>Promo / Coupon Code</span>
        </label>
        {store.couponCode && (
          <span className="text-[10px] font-black text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
            {store.couponLabel || 'APPLIED'}
          </span>
        )}
      </div>

      {store.couponCode ? (
        <div className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <div className="text-xs truncate">
              <span className="font-mono font-black text-emerald-900">{store.couponCode}</span>
              <span className="text-emerald-700 font-semibold ml-1.5">
                (-€{store.couponDiscountEur.toFixed(2)})
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRemove}
            className="text-[11px] font-bold text-rose-600 hover:text-rose-700 flex items-center gap-0.5 shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Remove</span>
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <input
            type="text"
            placeholder="Enter coupon code (e.g. WELCOME10)"
            value={inputCode}
            onChange={(e) => {
              setInputCode(e.target.value.toUpperCase());
              if (couponError) setCouponError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleApply();
              }
            }}
            maxLength={24}
            className={`flex-1 min-w-0 bg-white border border-slate-300 rounded-xl font-bold uppercase tracking-wider text-slate-900 focus:outline-none focus:border-slate-900 ${
              compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-xs sm:text-sm'
            }`}
          />
          <button
            type="button"
            disabled={isApplying}
            onClick={handleApply}
            className={`rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50 ${
              compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-xs'
            }`}
          >
            {isApplying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
            <span>{isApplying ? 'Checking...' : 'Apply'}</span>
          </button>
        </div>
      )}

      {couponError && (
        <p className="text-[11px] font-bold text-rose-600 flex items-center gap-1">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{couponError}</span>
        </p>
      )}
    </div>
  );
}
