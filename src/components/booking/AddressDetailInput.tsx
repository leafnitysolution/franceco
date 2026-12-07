'use client';

import { useEffect, useRef, useState } from 'react';
import { MapPin, Loader2, X } from 'lucide-react';
import { LocationItem } from '@/types';

interface AddressPrediction {
  placeId: string;
  title: string;
  subtitle: string;
  fullText: string;
}

/**
 * Returns true when a selected hub represents a city, train station, hotel zone,
 * or attraction where the passenger should specify an exact street, hotel, or station name.
 * Airports and already-resolved Google Maps custom addresses do not require an extra sub-box.
 */
export function needsSpecificAddressInput(location?: LocationItem | null): boolean {
  if (!location) return false;
  return location.category !== 'AIRPORT' && location.category !== 'CUSTOM_ADDRESS';
}

export function getAddressPlaceholder(
  type: 'PICKUP' | 'DROPOFF',
  location?: LocationItem | null
): string {
  const baseLabel = type === 'PICKUP' ? 'Enter Pickup Address' : 'Enter Drop Off Address';

  if (!location) return baseLabel;

  switch (location.category) {
    case 'TRAIN_STATION':
      return type === 'PICKUP'
        ? 'Enter Pickup Train Station (e.g. Gare du Nord, Gare de Lyon)'
        : 'Enter Drop Off Train Station (e.g. Gare du Nord, Gare de Lyon)';
    case 'CITY_CENTER':
      return type === 'PICKUP'
        ? 'Enter Pickup Address (Hotel, Street, Apt...)'
        : 'Enter Drop Off Address (Hotel, Street, Apt...)';
    case 'AMUSEMENT_PARK':
      return type === 'PICKUP'
        ? 'Enter Pickup Hotel or Park Gate'
        : 'Enter Drop Off Hotel or Park Gate';
    default:
      return baseLabel;
  }
}

interface AddressDetailInputProps {
  type: 'PICKUP' | 'DROPOFF';
  location?: LocationItem | null;
  value: string;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  className?: string;
}

export function AddressDetailInput({
  type,
  location,
  value,
  onChange,
  label,
  placeholder,
  className = '',
}: AddressDetailInputProps) {
  const [isFocused, setIsFocused] = useState(false);
  const [predictions, setPredictions] = useState<AddressPrediction[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const sessionTokenRef = useRef<string>('');
  const skipNextFetchRef = useRef(false);

  const resolvedPlaceholder = placeholder || getAddressPlaceholder(type, location);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsFocused(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isFocused) return;
    const q = value.trim();

    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false;
      return;
    }

    if (q.length < 3) {
      setPredictions([]);
      setIsLoading(false);
      return;
    }

    if (!sessionTokenRef.current) {
      sessionTokenRef.current =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `addr-${Date.now()}`;
    }

    const timer = setTimeout(async () => {
      setIsLoading(true);
      try {
        const res = await fetch(
          `/api/maps/autocomplete?input=${encodeURIComponent(q)}&sessionToken=${encodeURIComponent(
            sessionTokenRef.current
          )}`
        );
        if (res.ok) {
          const data = await res.json();
          setPredictions(data.predictions || []);
        }
      } catch {
        // Manual typing still works silently even if Places API is unavailable
      } finally {
        setIsLoading(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [value, isFocused]);

  return (
    <div ref={wrapperRef} className={`relative ${className}`}>
      {label && (
        <label className="text-[11px] font-bold text-slate-700 block mb-1">
          {label}
        </label>
      )}

      <div className="relative flex items-center">
        <MapPin className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none shrink-0" />
        <input
          type="text"
          value={value}
          onFocus={() => setIsFocused(true)}
          onChange={(e) => onChange(e.target.value)}
          placeholder={resolvedPlaceholder}
          aria-label={label || resolvedPlaceholder}
          className="w-full bg-white border border-slate-300 hover:border-slate-400 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 rounded-xl pl-9 pr-8 py-2.5 text-xs sm:text-sm font-semibold text-slate-900 placeholder:text-slate-400 placeholder:font-medium shadow-2xs transition-all focus:outline-none"
        />

        {isLoading ? (
          <Loader2 className="w-3.5 h-3.5 text-gold-600 animate-spin absolute right-3 pointer-events-none" />
        ) : (
          value.length > 0 && (
            <button
              type="button"
              aria-label="Clear address"
              onClick={() => {
                onChange('');
                setPredictions([]);
              }}
              className="absolute right-2.5 text-slate-400 hover:text-slate-700 p-0.5 rounded transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )
        )}
      </div>

      {/* Optional Google Places Autocomplete Suggestions (Never blocks manual input) */}
      {isFocused && predictions.length > 0 && (
        <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-50 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden max-h-52 overflow-y-auto divide-y divide-slate-100 animate-in fade-in duration-100">
          {predictions.map((pred) => {
            const fullAddr =
              pred.fullText || (pred.subtitle ? `${pred.title}, ${pred.subtitle}` : pred.title);
            return (
              <button
                key={pred.placeId || fullAddr}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  skipNextFetchRef.current = true;
                  onChange(fullAddr);
                  setPredictions([]);
                  setIsFocused(false);
                }}
                className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-start gap-2 transition-colors cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5 text-gold-600 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-900 truncate">{pred.title}</div>
                  {pred.subtitle && (
                    <div className="text-[11px] text-slate-500 truncate">{pred.subtitle}</div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
