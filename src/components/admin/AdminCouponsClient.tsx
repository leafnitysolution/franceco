'use client';

import { useState, useTransition, useMemo } from 'react';
import {
  CouponItem,
  CouponDiscountType,
  formatCouponDiscountLabel,
  isCouponExpired,
  normalizeCouponCode,
} from '@/lib/couponsShared';
import {
  adminCreateCouponAction,
  adminToggleCouponPauseAction,
  adminDeleteCouponAction,
} from '@/lib/actions/coupons';
import {
  Ticket,
  Plus,
  Pause,
  Play,
  Trash2,
  Search,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Sparkles,
  Calendar,
  Percent,
  Euro,
  Loader2,
} from 'lucide-react';

interface AdminCouponsClientProps {
  initialCoupons: CouponItem[];
}

export function AdminCouponsClient({ initialCoupons }: AdminCouponsClientProps) {
  const [coupons, setCoupons] = useState<CouponItem[]>(initialCoupons);
  const [isPending, startTransition] = useTransition();

  // Create form state
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<CouponDiscountType>('PERCENTAGE');
  const [discountValue, setDiscountValue] = useState('10');
  const [minOrderEur, setMinOrderEur] = useState('0');
  const [maxUses, setMaxUses] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [description, setDescription] = useState('');

  // Feedback & Filters
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'PAUSED'>('ALL');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const active = coupons.filter((c) => c.isActive && !isCouponExpired(c)).length;
    const paused = coupons.filter((c) => !c.isActive).length;
    const redemptions = coupons.reduce((sum, c) => sum + (c.usedCount || 0), 0);
    return { total: coupons.length, active, paused, redemptions };
  }, [coupons]);

  const filteredCoupons = useMemo(() => {
    return coupons.filter((c) => {
      if (statusFilter === 'ACTIVE' && !c.isActive) return false;
      if (statusFilter === 'PAUSED' && c.isActive) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        return (
          c.code.toLowerCase().includes(q) ||
          (c.description || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [coupons, statusFilter, searchTerm]);

  const handleGenerateRandomCode = () => {
    const suffix = Math.random().toString(36).substring(2, 6).toUpperCase();
    setCode(`PARIS${suffix}`);
  };

  const handleCopyCode = async (coupon: CouponItem) => {
    try {
      await navigator.clipboard.writeText(coupon.code);
      setCopiedId(coupon.id);
      setTimeout(() => setCopiedId((prev) => (prev === coupon.id ? null : prev)), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    startTransition(async () => {
      const res = await adminCreateCouponAction({
        code: normalizeCouponCode(code),
        description,
        discountType,
        discountValue: Number(discountValue),
        minOrderEur: Number(minOrderEur || 0),
        maxUses: maxUses.trim() ? Number(maxUses) : null,
        expiresAt: expiresAt.trim() ? expiresAt.trim() : null,
      });

      if (!res.success) {
        setErrorMsg(res.error || 'Could not create coupon.');
        return;
      }

      if (res.coupons) setCoupons(res.coupons);
      setCode('');
      setDescription('');
      setDiscountValue('10');
      setMinOrderEur('0');
      setMaxUses('');
      setExpiresAt('');
      setSuccessMsg(`Coupon ${res.coupon?.code} created and live for bookings.`);
    });
  };

  const handleTogglePause = (coupon: CouponItem) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await adminToggleCouponPauseAction(coupon.id);
      if (!res.success) {
        setErrorMsg(res.error || 'Failed to update coupon status.');
        return;
      }
      if (res.coupons) setCoupons(res.coupons);
      setSuccessMsg(
        coupon.isActive
          ? `Coupon ${coupon.code} has been paused.`
          : `Coupon ${coupon.code} is active again.`
      );
    });
  };

  const handleDelete = (coupon: CouponItem) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await adminDeleteCouponAction(coupon.id);
      if (!res.success) {
        setErrorMsg(res.error || 'Failed to delete coupon.');
        return;
      }
      if (res.coupons) setCoupons(res.coupons);
      setConfirmDeleteId(null);
      setSuccessMsg(`Coupon ${coupon.code} deleted permanently.`);
    });
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <Ticket className="w-7 h-7 text-gold-600" />
            <span>Promo Coupons Management</span>
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Build promotional discount codes for customers, pause or resume active offers anytime, or delete expired codes.
          </p>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-1">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Coupons</span>
          <div className="text-2xl font-black text-slate-900">{stats.total}</div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-emerald-200 shadow-xs space-y-1">
          <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">Active Now</span>
          <div className="text-2xl font-black text-emerald-700">{stats.active}</div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-amber-200 shadow-xs space-y-1">
          <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider">Paused</span>
          <div className="text-2xl font-black text-amber-700">{stats.paused}</div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-1">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Uses</span>
          <div className="text-2xl font-black text-slate-900">{stats.redemptions}</div>
        </div>
      </div>

      {/* Alerts */}
      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Build New Coupon Form */}
      <form
        onSubmit={handleCreate}
        className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-5"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-gold-600" />
              <span>Build New Coupon</span>
            </h2>
            <p className="text-xs text-slate-500 font-medium">
              Customers can enter active codes directly in the booking flow to receive instant server-verified discounts.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Code */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
              <span>Coupon Code *</span>
              <button
                type="button"
                onClick={handleGenerateRandomCode}
                className="text-[10px] font-extrabold text-gold-700 hover:text-gold-800 underline cursor-pointer"
              >
                Auto-Generate
              </button>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. WELCOME10"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
              maxLength={24}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-black tracking-wider text-slate-900 uppercase focus:outline-none focus:border-slate-900"
            />
          </div>

          {/* Discount Type */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 block">Discount Type *</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDiscountType('PERCENTAGE')}
                className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                  discountType === 'PERCENTAGE'
                    ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                    : 'bg-slate-50 text-slate-600 border-slate-300 hover:bg-slate-100'
                }`}
              >
                <Percent className="w-3.5 h-3.5" />
                <span>Percentage (%)</span>
              </button>
              <button
                type="button"
                onClick={() => setDiscountType('FIXED')}
                className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                  discountType === 'FIXED'
                    ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                    : 'bg-slate-50 text-slate-600 border-slate-300 hover:bg-slate-100'
                }`}
              >
                <Euro className="w-3.5 h-3.5" />
                <span>Fixed Amount (€)</span>
              </button>
            </div>
          </div>

          {/* Discount Value */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 block">
              {discountType === 'PERCENTAGE' ? 'Discount Percentage (%) *' : 'Discount Amount (€) *'}
            </label>
            <input
              type="number"
              required
              min="1"
              max={discountType === 'PERCENTAGE' ? '100' : '5000'}
              step="0.01"
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold text-slate-900 focus:outline-none focus:border-slate-900"
            />
          </div>

          {/* Minimum Order */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 block">
              Minimum Booking Fare (€)
            </label>
            <input
              type="number"
              min="0"
              max="10000"
              step="1"
              placeholder="0 (No minimum)"
              value={minOrderEur}
              onChange={(e) => setMinOrderEur(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold text-slate-900 focus:outline-none focus:border-slate-900"
            />
          </div>

          {/* Max Uses */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 block">
              Max Redemptions (Optional)
            </label>
            <input
              type="number"
              min="1"
              max="100000"
              placeholder="Unlimited"
              value={maxUses}
              onChange={(e) => setMaxUses(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold text-slate-900 focus:outline-none focus:border-slate-900"
            />
          </div>

          {/* Expiry Date */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 block">
              Expiry Date (Optional)
            </label>
            <input
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold text-slate-900 focus:outline-none focus:border-slate-900"
            />
          </div>
        </div>

        {/* Description & Submit */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-4 pt-1">
          <div className="flex-1 space-y-1.5">
            <label className="text-xs font-bold text-slate-700 block">
              Description / Campaign Note (Optional)
            </label>
            <input
              type="text"
              maxLength={160}
              placeholder="e.g. Winter airport welcome discount for VIP guests"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-medium text-slate-900 focus:outline-none focus:border-slate-900"
            />
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#D4AF37] via-[#C5A059] to-[#B08B43] hover:brightness-105 text-white font-black text-xs uppercase tracking-wider shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shrink-0"
          >
            {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            <span>Create Coupon</span>
          </button>
        </div>
      </form>

      {/* Coupons List */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {(['ALL', 'ACTIVE', 'PAUSED'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  statusFilter === tab
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab === 'ALL' ? 'All' : tab === 'ACTIVE' ? 'Active' : 'Paused'}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search coupon code..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-slate-900"
            />
          </div>
        </div>

        {filteredCoupons.length === 0 ? (
          <div className="text-center py-12 border-2 border-dashed border-slate-200 rounded-2xl space-y-2">
            <Ticket className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-600">No coupons found</p>
            <p className="text-xs text-slate-400">Create your first promo code above to offer booking discounts.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredCoupons.map((coupon) => {
              const expired = isCouponExpired(coupon);
              const isConfirmingDelete = confirmDeleteId === coupon.id;

              return (
                <div
                  key={coupon.id}
                  className={`p-4 rounded-2xl border transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                    !coupon.isActive || expired
                      ? 'bg-slate-50/80 border-slate-200'
                      : 'bg-white border-slate-200 hover:border-gold-300 shadow-2xs'
                  }`}
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-3 py-1 rounded-lg bg-slate-900 text-white font-mono text-xs font-black tracking-widest">
                        {coupon.code}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyCode(coupon)}
                        title="Copy code"
                        className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors cursor-pointer"
                      >
                        {copiedId === coupon.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>

                      <span className="px-2.5 py-0.5 rounded-full bg-gold-100 text-gold-900 border border-gold-300 text-[11px] font-black">
                        {formatCouponDiscountLabel(coupon)}
                      </span>

                      {expired ? (
                        <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-black uppercase">
                          Expired
                        </span>
                      ) : coupon.isActive ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase">
                          Active
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-black uppercase">
                          Paused
                        </span>
                      )}
                    </div>

                    {coupon.description && (
                      <p className="text-xs text-slate-600 font-medium">{coupon.description}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold text-slate-500">
                      <span>
                        Min Fare: <strong className="text-slate-800">€{coupon.minOrderEur.toFixed(0)}</strong>
                      </span>
                      <span>
                        Uses:{' '}
                        <strong className="text-slate-800">
                          {coupon.usedCount} / {coupon.maxUses !== null ? coupon.maxUses : '∞'}
                        </strong>
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {coupon.expiresAt ? `Expires ${coupon.expiresAt}` : 'No expiry'}
                      </span>
                    </div>
                  </div>

                  {/* Actions: Pause/Resume & Delete */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleTogglePause(coupon)}
                      className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 ${
                        coupon.isActive
                          ? 'bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-800'
                          : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-800'
                      }`}
                    >
                      {coupon.isActive ? (
                        <>
                          <Pause className="w-3.5 h-3.5" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          <span>Resume</span>
                        </>
                      )}
                    </button>

                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleDelete(coupon)}
                          className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 text-xs font-bold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => setConfirmDeleteId(coupon.id)}
                        className="px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
