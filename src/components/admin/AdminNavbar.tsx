'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LogOut,
  LayoutDashboard,
  Route as RouteIcon,
  CalendarCheck,
  Home,
  Star,
  AlertTriangle,
  RefreshCw,
  MapPin,
  Mail,
  Sliders,
  Ticket,
  BookOpen,
  Menu,
  X,
  ChevronRight,
} from 'lucide-react';
import { adminLogoutAction } from '@/lib/actions/auth';

const IDLE_TIMEOUT_MS = 20 * 60 * 1000; // 20 minutes (1,200,000 ms)
const WARNING_THRESHOLD_MS = 19 * 60 * 1000; // 19 minutes (shows 60s remaining modal)

export function AdminNavbar() {
  const pathname = usePathname();
  const lastActivityRef = useRef<number>(Date.now());
  const [showWarning, setShowWarning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const resetTimer = useCallback(() => {
    lastActivityRef.current = Date.now();
    setShowWarning(false);
  }, []);

  // Close mobile drawer whenever route changes
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  // Listen for user activity (mouse, keyboard, click, scroll)
  useEffect(() => {
    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];

    const handleUserActivity = () => {
      resetTimer();
    };

    events.forEach((evt) => window.addEventListener(evt, handleUserActivity, { passive: true }));

    // Check inactivity every 1 second
    const checkInterval = setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;

      if (elapsed >= IDLE_TIMEOUT_MS) {
        clearInterval(checkInterval);
        adminLogoutAction();
      } else if (elapsed >= WARNING_THRESHOLD_MS) {
        setShowWarning(true);
        const remaining = Math.max(0, Math.ceil((IDLE_TIMEOUT_MS - elapsed) / 1000));
        setSecondsLeft(remaining);
      } else {
        setShowWarning(false);
      }
    }, 1000);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, handleUserActivity));
      clearInterval(checkInterval);
    };
  }, [resetTimer]);

  const navItems = [
    {
      label: 'Dashboard',
      href: '/ffs-portal-sec-99x',
      exact: true,
      icon: LayoutDashboard,
    },
    {
      label: 'Reservations',
      href: '/ffs-portal-sec-99x/bookings',
      exact: false,
      icon: CalendarCheck,
    },
    {
      label: 'Messages',
      href: '/ffs-portal-sec-99x/messages',
      exact: false,
      icon: Mail,
    },
    {
      label: 'Route Fares & SEO',
      href: '/ffs-portal-sec-99x/routes',
      exact: false,
      icon: RouteIcon,
    },
    {
      label: 'Location Hubs',
      href: '/ffs-portal-sec-99x/locations',
      exact: false,
      icon: MapPin,
    },
    {
      label: 'Reviews',
      href: '/ffs-portal-sec-99x/reviews',
      exact: false,
      icon: Star,
    },
    {
      label: 'Blogs & Comments',
      href: '/ffs-portal-sec-99x/blogs',
      exact: false,
      icon: BookOpen,
    },
    {
      label: 'Coupons',
      href: '/ffs-portal-sec-99x/coupons',
      exact: false,
      icon: Ticket,
    },
    {
      label: 'API & Settings',
      href: '/ffs-portal-sec-99x/settings',
      exact: false,
      icon: Sliders,
    },
  ];

  const isActive = (item: (typeof navItems)[0]) => {
    if (item.exact) {
      return pathname === item.href || pathname === `${item.href}/`;
    }
    return pathname.startsWith(item.href);
  };

  const activeItem = navItems.find(isActive) || navItems[0];

  return (
    <>
      {/* ===================================================================== */}
      {/* DESKTOP LEFT SIDEBAR NAVIGATION (lg+) */}
      {/* ===================================================================== */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-white border-r border-[#E5D7BC] shadow-xs z-40">
        {/* Brand Logo Header */}
        <div className="px-4 py-5 border-b border-[#E5D7BC] bg-[#FBF9F5]/60">
          <Link
            href="/ffs-portal-sec-99x"
            className="flex items-center gap-3 group select-none"
          >
            <div className="w-10 h-10 shrink-0 rounded-xl bg-gradient-to-br from-[#D4AF37] to-[#B08B43] flex items-center justify-center text-white font-black text-lg shadow-md group-hover:scale-105 transition-transform">
              F
            </div>
            <div className="min-w-0 leading-tight">
              <span className="text-sm font-bold text-navy-900 tracking-wider block font-serif truncate">
                FRANCEGO
              </span>
              <span className="text-[10px] text-slate-500 font-bold tracking-wider uppercase block">
                Back-Office Portal
              </span>
              <span className="flex text-[9px] text-emerald-700 font-bold items-center gap-1.5 mt-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                <span className="tracking-wide uppercase font-mono">Secure Active</span>
              </span>
            </div>
          </Link>
        </div>

        {/* Vertical Menu Links */}
        <nav aria-label="Admin sidebar navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5">
          <div className="px-3 pb-1 text-[10px] font-black uppercase tracking-widest text-slate-400">
            Management Menu
          </div>

          {navItems.map((item) => {
            const active = isActive(item);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`group px-3.5 py-2.5 rounded-xl border text-xs transition-all flex items-center justify-between gap-2.5 ${
                  active
                    ? 'bg-[#0B192C] text-white border-[#0B192C] shadow-md font-black ring-2 ring-[#D4AF37]/40'
                    : 'text-slate-700 border-transparent hover:text-navy-900 hover:bg-[#F7F2E7]/80 font-bold'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 transition-colors ${
                      active ? 'text-[#D4AF37]' : 'text-slate-400 group-hover:text-gold-600'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </div>
                {active && (
                  <ChevronRight className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Bottom Utility Actions (Always Visible) */}
        <div className="p-3 border-t border-[#E5D7BC] bg-[#FBF9F5]/80 space-y-2">
          <Link
            href="/"
            target="_blank"
            title="View Public FranceGo Website"
            className="w-full flex items-center justify-center gap-2 text-xs text-slate-700 hover:text-navy-900 font-bold px-3 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-[#C5A059] transition-colors shadow-2xs"
          >
            <Home className="w-3.5 h-3.5 text-gold-600 shrink-0" />
            <span>View Public Site</span>
          </Link>

          <form action={adminLogoutAction}>
            <button
              type="submit"
              className="w-full px-3 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-600 text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>Logout</span>
            </button>
          </form>
        </div>
      </aside>

      {/* ===================================================================== */}
      {/* MOBILE & TABLET TOP BAR + DRAWER (< lg) */}
      {/* ===================================================================== */}
      <header className="lg:hidden bg-white border-b border-[#E5D7BC] sticky top-0 z-40 shadow-xs">
        <div className="px-4 h-16 flex items-center justify-between gap-3">
          <Link
            href="/ffs-portal-sec-99x"
            className="flex items-center gap-2.5 group shrink-0 select-none"
          >
            <div className="w-9 h-9 shrink-0 rounded-xl bg-gradient-to-br from-[#D4AF37] to-[#B08B43] flex items-center justify-center text-white font-bold text-lg shadow-md">
              F
            </div>
            <div className="leading-tight">
              <span className="text-xs font-bold text-navy-900 tracking-wider block font-serif">
                FRANCEGO ADMIN
              </span>
              <span className="text-[10px] font-black text-gold-700 block">
                {activeItem.label}
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2 shrink-0">
            <form action={adminLogoutAction}>
              <button
                type="submit"
                className="px-2.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-600 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </form>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close admin navigation menu' : 'Open admin navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="p-2 rounded-xl border border-[#E5D7BC] bg-[#FBF9F5] hover:bg-[#F7F2E7] text-navy-900 transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Admin mobile navigation"
            className="border-t border-[#E5D7BC] bg-white px-4 py-3 space-y-1.5 shadow-lg animate-in fade-in duration-150"
          >
            {navItems.map((item) => {
              const active = isActive(item);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`px-3.5 py-2.5 rounded-xl border text-xs transition-all flex items-center justify-between gap-2.5 ${
                    active
                      ? 'bg-[#0B192C] text-white border-[#0B192C] shadow-xs font-black'
                      : 'text-slate-700 border-transparent hover:bg-slate-50 font-bold'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className={`w-4 h-4 ${active ? 'text-[#D4AF37]' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </div>
                  {active && <ChevronRight className="w-3.5 h-3.5 text-[#D4AF37]" />}
                </Link>
              );
            })}

            <div className="pt-2 mt-2 border-t border-slate-100">
              <Link
                href="/"
                target="_blank"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full flex items-center justify-center gap-1.5 text-xs text-slate-700 font-bold px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 transition-colors"
              >
                <Home className="w-3.5 h-3.5 text-gold-600" />
                <span>View Public Website</span>
              </Link>
            </div>
          </nav>
        )}
      </header>

      {/* 20-MINUTE INACTIVITY WARNING MODAL */}
      {showWarning && (
        <div className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white border border-[#E5D7BC] rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-5 text-center">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto border border-amber-300 shadow-md animate-bounce">
              <AlertTriangle className="w-6 h-6 text-amber-600" />
            </div>

            <div className="space-y-1.5">
              <h3 className="font-serif text-xl font-bold text-navy-900">
                Session Inactivity Warning
              </h3>
              <p className="text-xs text-slate-600 font-medium leading-relaxed">
                You have been idle for almost 20 minutes. For security, your admin session will automatically log out in:
              </p>
              <div className="text-3xl font-black text-gold-700 tracking-wider pt-2">
                {secondsLeft}s
              </div>
            </div>

            <div className="pt-2 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={resetTimer}
                className="px-6 py-2.5 rounded-xl bg-gold-600 hover:bg-gold-700 text-white text-xs font-bold uppercase tracking-wider shadow-md hover:shadow-lg transition-all flex items-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Stay Logged In</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
