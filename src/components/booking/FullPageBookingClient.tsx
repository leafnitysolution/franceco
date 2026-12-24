'use client';

import { useState, useEffect, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useBookingStore } from '@/lib/store';
import { LocationItem, CategoryItem, VehicleTier } from '@/types';
import { createBookingAction } from '@/lib/actions/bookings';
import { CountryCodePhoneInput } from '@/components/UI/CountryCodePhoneInput';
import { LocationDropdown } from './LocationDropdown';
import { CouponCodeBox } from './CouponCodeBox';
import { AddressDetailInput, needsSpecificAddressInput } from './AddressDetailInput';
import { findZoneRoute } from '@/lib/zoneResolver';
import {
  VEHICLE_CAPACITIES,
  MAX_TOTAL_CHILD_SEATS,
  getCapacityIssue,
  resolveVehicleForRequirements,
} from '@/lib/vehicleCapacity';
import {
  CheckCircle2,
  Check,
  ChevronLeft,
  ChevronRight,
  Plane,
  MapPin,
  Clock,
  Calendar,
  Users,
  Briefcase,
  Car,
  ShieldCheck,
  CreditCard,
  Plus,
  Minus,
  AlertCircle,
  Loader2,
  MessageSquare,
  HelpCircle,
  PhoneCall,
  Sparkles,
  ArrowRightLeft,
  Edit2,
  Tag,
  Mail,
  Info,
  Navigation,
  Compass,
  Tv,
  PawPrint,
  Wine,
  Wifi,
} from 'lucide-react';
import { BookingAddon, DEFAULT_BOOKING_ADDONS, calculateAddonsTotal } from '@/lib/addonsShared';

interface FullPageBookingClientProps {
  locations: LocationItem[];
  categories?: CategoryItem[];
  routes?: any[];
  addons?: BookingAddon[];
}

export function FullPageBookingClient({ locations, categories, routes, addons }: FullPageBookingClientProps) {
  const router = useRouter();
  const store = useBookingStore();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [capacityNotice, setCapacityNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdBookingRef, setCreatedBookingRef] = useState<string | null>(null);

  // Separate First & Last Name for Step 3
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [showChildSeats, setShowChildSeats] = useState(false);
  const [pickupSignText, setPickupSignText] = useState('');
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    firstName?: boolean;
    lastName?: boolean;
    customerEmail?: boolean;
    customerPhone?: boolean;
    agreedTerms?: boolean;
  }>({});

  // Location selector modal/dropdown triggers
  const [activeDropdown, setActiveDropdown] = useState<'ORIGIN' | 'DESTINATION' | null>(null);
  const [isEditJourneyModalOpen, setIsEditJourneyModalOpen] = useState(false);

  // Dynamically sync route pricing: Predefined DB routes take precedence;
  // custom locations/addresses trigger automated Google road distance & per-km rate calculation.
  useEffect(() => {
    let isCancelled = false;

    if (!store.origin || !store.destination || store.origin.id === store.destination.id) {
      return;
    }

    // 1. Zone-Based Fixed Route Check:
    // If either side is a custom address matching a configured zone (e.g. Eiffel Tower ➔ CDG Airport),
    // lock in the fixed database route rate instead of variable per-km pricing.
    const zoneMatch = routes ? findZoneRoute(store.origin, store.destination, routes) : null;

    if (zoneMatch) {
      store.setRoutePricing(zoneMatch.pricing);
      store.setIsFixedZoneRate(true, zoneMatch.zoneLabel);
      store.setDistanceRouteCalculated(false);

      // Background distance fetch to show exact travel time & km
      store.setIsCalculatingDistance(true);
      fetch('/api/maps/distance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          origin: store.origin.name,
          destination: store.destination.name,
        }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (!isCancelled && data.success) {
            store.setEstimatedKm(data.distanceKm || zoneMatch.distanceKm);
            store.setEstimatedDurationMinutes(data.durationMinutes || zoneMatch.estDurationMinutes);
          }
        })
        .catch(() => {
          if (!isCancelled) {
            store.setEstimatedKm(zoneMatch.distanceKm);
            store.setEstimatedDurationMinutes(zoneMatch.estDurationMinutes);
          }
        })
        .finally(() => {
          if (!isCancelled) store.setIsCalculatingDistance(false);
        });
      return;
    }

    // 2. Dynamic distance calculation via Routes API (for unconfigured routes outside fixed zones)
    store.setIsFixedZoneRate(false, null);
    store.setIsCalculatingDistance(true);
    fetch('/api/maps/distance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        origin: store.origin.name,
        destination: store.destination.name,
      }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (!isCancelled && data.success && data.pricing) {
          store.setRoutePricing(data.pricing);
          store.setEstimatedKm(data.distanceKm);
          store.setEstimatedDurationMinutes(data.durationMinutes);
          store.setDistanceRouteCalculated(!data.isFixedZoneRate);
          if (data.isFixedZoneRate) {
            store.setIsFixedZoneRate(true, data.matchedZoneLabel);
          }
        }
      })
      .catch((err) => {
        console.warn('Failed to calculate dynamic distance:', err);
      })
      .finally(() => {
        if (!isCancelled) {
          store.setIsCalculatingDistance(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [store.origin?.id, store.origin?.name, store.destination?.id, store.destination?.name, routes]);

  // Group locations for native select dropdowns
  const groupedLocations = useMemo(() => {
    const map: Record<string, LocationItem[]> = {
      AIRPORT: [],
      AMUSEMENT_PARK: [],
      CITY_CENTER: [],
      TRAIN_STATION: [],
      PALACE: [],
      OTHER: [],
    };

    locations.forEach((loc) => {
      const cat = loc.category && map[loc.category] ? loc.category : 'OTHER';
      map[cat].push(loc);
    });

    return map;
  }, [locations]);

  // Vehicle prices calculation
  const getVehiclePrice = (tier: VehicleTier): number => {
    if (store.serviceMode === 'HOURLY_TOUR') {
      const hourlyRate =
        tier === 'SEDAN'
          ? 65
          : tier === 'ECONOMY_VAN' || tier === 'BUSINESS_SEDAN'
          ? 80
          : tier === 'BUSINESS_VAN'
          ? 110
          : 150;
      return store.rentalHours * hourlyRate;
    }
    if (store.serviceMode === 'DISTANCE') {
      if (tier === 'BUSINESS_SEDAN') {
        return Math.max(90, Math.round(store.estimatedKm * 2.9));
      }
      const kmRate =
        tier === 'SEDAN' ? 2.0 : tier === 'ECONOMY_VAN' ? 2.7 : tier === 'BUSINESS_VAN' ? 3.5 : 4.5;
      return Math.max(40, Math.round(store.estimatedKm * kmRate));
    }
    return tier === 'SEDAN'
      ? store.sedanPriceEur
      : tier === 'BUSINESS_SEDAN'
      ? store.businessSedanPriceEur
      : tier === 'BUSINESS_VAN'
      ? store.businessVanPriceEur
      : tier === 'MINIBUS'
      ? store.minibusPriceEur
      : store.economyVanPriceEur;
  };

  const currentPrice = getVehiclePrice(store.vehicleTier);

  const availableAddons = useMemo(() => {
    const list = addons && addons.length > 0 ? addons : DEFAULT_BOOKING_ADDONS;
    return list.filter((a) => a.isActive !== false);
  }, [addons]);

  const selectedAddonObjects = useMemo(() => {
    const selected = store.selectedAddonIds || [];
    return availableAddons.filter((a) => selected.includes(a.id));
  }, [availableAddons, store.selectedAddonIds]);

  const addonsOneWayTotal = useMemo(() => {
    return calculateAddonsTotal(store.selectedAddonIds || [], availableAddons);
  }, [store.selectedAddonIds, availableAddons]);

  const addonsTotal = store.isReturn ? addonsOneWayTotal * 2 : addonsOneWayTotal;
  const vehicleFare = store.isReturn && store.serviceMode !== 'HOURLY_TOUR' ? currentPrice * 2 : currentPrice;
  const subtotalFare = vehicleFare + addonsTotal;
  const couponDiscount = Math.min(subtotalFare, store.couponDiscountEur || 0);
  const totalFare = Math.max(0, Math.round((subtotalFare - couponDiscount) * 100) / 100);

  const applyCapacityUpdate = (next: {
    vehicleTier?: VehicleTier;
    passengers?: number;
    luggageCount?: number;
    babySeats?: number;
    boosterSeats?: number;
  }) => {
    const passengers = next.passengers ?? store.passengers;
    const luggageCount = next.luggageCount ?? store.luggageCount;
    let babySeats = Math.max(0, Math.min(MAX_TOTAL_CHILD_SEATS, next.babySeats ?? store.babySeats));
    let boosterSeats = Math.max(0, Math.min(MAX_TOTAL_CHILD_SEATS, next.boosterSeats ?? store.boosterSeats));

    if (next.babySeats !== undefined && babySeats + boosterSeats > MAX_TOTAL_CHILD_SEATS) {
      babySeats = Math.max(0, MAX_TOTAL_CHILD_SEATS - boosterSeats);
    } else if (next.boosterSeats !== undefined && babySeats + boosterSeats > MAX_TOTAL_CHILD_SEATS) {
      boosterSeats = Math.max(0, MAX_TOTAL_CHILD_SEATS - babySeats);
    }

    const activeTier = next.vehicleTier ?? store.vehicleTier;

    if (next.passengers !== undefined) store.setPassengers(passengers);
    if (next.luggageCount !== undefined) store.setLuggageCount(luggageCount);
    if (next.babySeats !== undefined) store.setBabySeats(babySeats);
    if (next.boosterSeats !== undefined) store.setBoosterSeats(boosterSeats);

    const resolution = resolveVehicleForRequirements(activeTier, {
      passengers,
      luggageCount,
      babySeats,
      boosterSeats,
    });

    if (resolution.switched) {
      store.setVehicleTier(resolution.recommendedTier);
      setCapacityNotice(resolution.notice);
    } else {
      if (next.vehicleTier !== undefined) store.setVehicleTier(next.vehicleTier);
      setCapacityNotice(resolution.fits ? null : resolution.notice);
    }
    setErrorMsg(null);
  };

  const handleSelectVehicle = (tier: VehicleTier) => {
    const issue = getCapacityIssue(tier, {
      passengers: store.passengers,
      luggageCount: store.luggageCount,
      babySeats: store.babySeats,
      boosterSeats: store.boosterSeats,
    });
    if (issue) {
      const resolution = resolveVehicleForRequirements(tier, {
        passengers: store.passengers,
        luggageCount: store.luggageCount,
        babySeats: store.babySeats,
        boosterSeats: store.boosterSeats,
      });
      if (resolution.switched) {
        store.setVehicleTier(resolution.recommendedTier);
        setCapacityNotice(
          `${issue} Switched to ${VEHICLE_CAPACITIES[resolution.recommendedTier].label} to match your group.`
        );
        return;
      }
      setErrorMsg(issue);
      return;
    }
    store.setVehicleTier(tier);
    setCapacityNotice(null);
    setErrorMsg(null);
  };

  // Navigation handlers
  const handleNextToStep2 = () => {
    setErrorMsg(null);
    if (!store.origin || !store.destination) {
      setErrorMsg('Please select both pickup and drop-off locations.');
      setIsEditJourneyModalOpen(true);
      return;
    }
    if (!store.pickupDate || !store.pickupTime) {
      setErrorMsg('Please select your pickup date and pickup time.');
      setIsEditJourneyModalOpen(true);
      return;
    }
    if (store.isReturn && (!store.returnDate || !store.returnTime)) {
      setErrorMsg('Please select both return date and return time.');
      setIsEditJourneyModalOpen(true);
      return;
    }
    if (!store.vehicleTier) {
      setErrorMsg('Please select a vehicle to continue.');
      return;
    }
    const resolution = resolveVehicleForRequirements(store.vehicleTier, {
      passengers: store.passengers,
      luggageCount: store.luggageCount,
      babySeats: store.babySeats,
      boosterSeats: store.boosterSeats,
    });
    if (resolution.switched) {
      store.setVehicleTier(resolution.recommendedTier);
      setCapacityNotice(resolution.notice);
    } else if (!resolution.fits) {
      setErrorMsg(resolution.notice);
      return;
    }
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNextToStep3 = () => {
    setErrorMsg(null);
    const resolution = resolveVehicleForRequirements(store.vehicleTier, {
      passengers: store.passengers,
      luggageCount: store.luggageCount,
      babySeats: store.babySeats,
      boosterSeats: store.boosterSeats,
    });
    if (resolution.switched) {
      store.setVehicleTier(resolution.recommendedTier);
      setCapacityNotice(resolution.notice);
    } else if (!resolution.fits) {
      setErrorMsg(resolution.notice);
      return;
    }
    setStep(3);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFinalSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg(null);

    const errors: typeof fieldErrors = {};
    if (!firstName.trim()) errors.firstName = true;
    if (!lastName.trim()) errors.lastName = true;
    if (!store.customerEmail.trim() || !store.customerEmail.includes('@')) errors.customerEmail = true;
    if (!store.customerPhone.trim()) errors.customerPhone = true;
    if (!agreedTerms) errors.agreedTerms = true;

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setErrorMsg('Please fill in all highlighted required fields in red and accept the Terms & Conditions.');
      window.scrollTo({ top: 250, behavior: 'smooth' });
      return;
    }
    const capacityIssue = getCapacityIssue(store.vehicleTier, {
      passengers: store.passengers,
      luggageCount: store.luggageCount,
      babySeats: store.babySeats,
      boosterSeats: store.boosterSeats,
    });
    if (capacityIssue) {
      setErrorMsg(capacityIssue);
      window.scrollTo({ top: 250, behavior: 'smooth' });
      return;
    }
    setFieldErrors({});

    const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();

    setIsSubmitting(true);

    try {
      // Sync customer name in store
      store.setCustomerDetails({
        name: fullName,
        email: store.customerEmail,
        phone: store.customerPhone,
        notes: store.notes,
      });

      const res = await createBookingAction({
        originId: store.origin?.id,
        destinationId: store.destination?.id,
        pickupAddress: store.pickupAddress || store.origin?.name || 'Airport / Hub',
        dropoffAddress: store.dropoffAddress || store.destination?.name || 'Hotel / Destination',
        pickupDate: store.pickupDate,
        pickupTime: store.pickupTime,
        isReturn: store.isReturn,
        returnDate: store.isReturn ? store.returnDate : undefined,
        returnTime: store.isReturn ? store.returnTime : undefined,
        flightOrTrainNumber: store.flightOrTrainNumber || undefined,
        returnFlightNumber: store.returnFlightNumber || undefined,
        vehicleTier: store.vehicleTier,
        passengers: store.passengers,
        luggageCount: store.luggageCount,
        babySeats: store.babySeats,
        boosterSeats: store.boosterSeats,
        selectedAddonIds: store.selectedAddonIds,
        couponCode: store.couponCode || undefined,
        customerName: fullName,
        customerEmail: store.customerEmail,
        customerPhone: store.customerPhone,
        notes: pickupSignText ? `Pickup Sign Name: ${pickupSignText}. ${store.notes}` : store.notes,
        totalFareEur: vehicleFare,
      });

      if (res.success && res.booking) {
        setCreatedBookingRef(res.booking.bookingRef);
        setStep(4);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        setErrorMsg(res.error || 'Unable to confirm booking. Please try again.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'An unexpected error occurred during submission.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f5f8] text-slate-900 pb-28">
      {/* ========================================================================= */}
      {/* 1. TOP STEPPER HEADER BAR */}
      {/* ========================================================================= */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <span className="font-serif font-black text-xl tracking-tight text-slate-900">
              FRANCE<span className="text-gold-600">GO</span>
            </span>
          </Link>

          <h1 className="text-base sm:text-lg font-bold text-slate-900 hidden md:block">
            Book your Ride
          </h1>


        </div>

        {/* 4-Step Progress Stepper Bar */}
        <div className="max-w-2xl mx-auto px-4 pb-4">
          <div className="relative flex items-center justify-between">
            {/* Connecting Progress Line */}
            <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-slate-200 -translate-y-1/2 z-0" />
            <div
              className="absolute top-1/2 left-0 h-0.5 bg-emerald-500 -translate-y-1/2 z-0 transition-all duration-300"
              style={{
                width:
                  step === 1
                    ? '0%'
                    : step === 2
                    ? '33%'
                    : step === 3
                    ? '66%'
                    : '100%',
              }}
            />

            {/* Step 1 Circle */}
            <div className="relative z-10 flex flex-col items-center">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black transition-all ${
                  step > 1
                    ? 'bg-emerald-500 text-white'
                    : step === 1
                    ? 'bg-slate-900 text-white ring-4 ring-slate-100'
                    : 'bg-white text-slate-400 border border-slate-300'
                }`}
              >
                {step > 1 ? <Check className="w-4 h-4 stroke-[3]" /> : '1'}
              </div>
              <span className="text-[10px] font-extrabold text-slate-600 mt-1 uppercase tracking-wider">
                Vehicle
              </span>
            </div>

            {/* Step 2 Circle */}
            <div className="relative z-10 flex flex-col items-center">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black transition-all ${
                  step > 2
                    ? 'bg-emerald-500 text-white'
                    : step === 2
                    ? 'bg-slate-900 text-white ring-4 ring-slate-100'
                    : 'bg-white text-slate-400 border border-slate-300'
                }`}
              >
                {step > 2 ? <Check className="w-4 h-4 stroke-[3]" /> : '2'}
              </div>
              <span className="text-[10px] font-extrabold text-slate-600 mt-1 uppercase tracking-wider">
                Extras
              </span>
            </div>

            {/* Step 3 Circle */}
            <div className="relative z-10 flex flex-col items-center">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black transition-all ${
                  step > 3
                    ? 'bg-emerald-500 text-white'
                    : step === 3
                    ? 'bg-slate-900 text-white ring-4 ring-slate-100'
                    : 'bg-white text-slate-400 border border-slate-300'
                }`}
              >
                {step > 3 ? <Check className="w-4 h-4 stroke-[3]" /> : '3'}
              </div>
              <span className="text-[10px] font-extrabold text-slate-600 mt-1 uppercase tracking-wider">
                Passenger
              </span>
            </div>

            {/* Step 4 Circle */}
            <div className="relative z-10 flex flex-col items-center">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black transition-all ${
                  step === 4
                    ? 'bg-emerald-500 text-white ring-4 ring-emerald-100'
                    : 'bg-white text-slate-400 border border-slate-300'
                }`}
              >
                {step === 4 ? <Check className="w-4 h-4 stroke-[3]" /> : '4'}
              </div>
              <span className="text-[10px] font-extrabold text-slate-600 mt-1 uppercase tracking-wider">
                Confirmation
              </span>
            </div>
          </div>
        </div>
      </div>



      {/* ========================================================================= */}
      {/* 2. MAIN 2-COLUMN SPLIT CONTAINER */}
      {/* ========================================================================= */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN: STEP CONTENT */}
          <div className="lg:col-span-8 space-y-6">
            {/* STEP 1: CHOOSE YOUR TRANSFER & VEHICLES */}
            {step === 1 && (
              <div className="space-y-6 animate-in fade-in duration-200">
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6">
                  <div className="border-b border-slate-100 pb-3">
                    <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                      Choose your transfer
                    </h2>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">
                      All prices include VAT, taxes & tolls
                    </p>
                  </div>

                  {/* SERVICE MODE TABS: POINT-TO-POINT TRANSFER vs HOURLY CHAUFFEUR TOUR */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 p-1.5 bg-slate-100/90 rounded-2xl border border-slate-200 text-xs font-bold gap-1">
                    <button
                      type="button"
                      onClick={() => store.setServiceMode('TRANSFER')}
                      className={`py-2.5 px-3 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 ${
                        store.serviceMode === 'TRANSFER'
                          ? 'bg-white text-navy-900 font-black shadow-sm border border-slate-200/80'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <Car className="w-4 h-4 text-gold-600 shrink-0" />
                      <span>Point-to-Point Direct Transfer</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => store.setServiceMode('HOURLY_TOUR')}
                      className={`py-2.5 px-3 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 ${
                        store.serviceMode === 'HOURLY_TOUR'
                          ? 'bg-white text-navy-900 font-black shadow-sm ring-1 ring-gold-400 border border-gold-200'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <Compass className="w-4 h-4 text-gold-600 shrink-0" />
                      <span>Hourly Tour (Driver Guide Included)</span>
                    </button>
                  </div>

                  {store.serviceMode === 'HOURLY_TOUR' && (
                    <div className="bg-gradient-to-r from-gold-50 via-white to-gold-50 border border-gold-300 rounded-2xl p-4 space-y-3 animate-in fade-in">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-0.5">
                          <div className="text-xs font-black text-navy-900 uppercase tracking-wider flex items-center gap-1.5">
                            <Compass className="w-4 h-4 text-gold-600" />
                            <span>Tour Service Duration (Driver Guide Included)</span>
                          </div>
                          <p className="text-[11px] text-slate-500 font-medium">
                            Rates: <strong>65€/h Car (1-3p)</strong> • <strong>80€/h Van (1-6p)</strong>. All tolls & guide service included.
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-700">Hours:</span>
                          <div className="flex items-center gap-1.5 bg-white border border-slate-300 rounded-xl px-2 py-1 shadow-xs">
                            <button
                              type="button"
                              onClick={() => store.setRentalHours(Math.max(2, store.rentalHours - 1))}
                              className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold flex items-center justify-center text-xs cursor-pointer"
                            >
                              -
                            </button>
                            <span translate="no" className="text-sm font-black text-navy-900 px-2 min-w-[24px] text-center notranslate">
                              {store.rentalHours}h
                            </span>
                            <button
                              type="button"
                              onClick={() => store.setRentalHours(Math.min(16, store.rentalHours + 1))}
                              className="w-6 h-6 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold flex items-center justify-center text-xs cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Top Counter Bar: Passengers / Checked Luggage / Hand Luggage */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {/* Passengers */}
                    <div className="bg-slate-100/80 rounded-xl p-3 border border-slate-200/70">
                      <label className="text-[10px] font-extrabold text-slate-500 block uppercase tracking-wider mb-1">
                        Passengers
                      </label>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-slate-900 font-bold text-sm">
                          <Users className="w-4 h-4 text-slate-500 shrink-0" />
                          <span translate="no" className="notranslate">{store.passengers}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => applyCapacityUpdate({ passengers: Math.max(1, store.passengers - 1) })}
                            className="w-6 h-6 rounded bg-slate-900 text-white font-bold flex items-center justify-center text-xs"
                          >
                            -
                          </button>
                          <button
                            type="button"
                            onClick={() => applyCapacityUpdate({ passengers: Math.min(16, store.passengers + 1) })}
                            className="w-6 h-6 rounded bg-slate-900 text-white font-bold flex items-center justify-center text-xs"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Checked Luggage */}
                    <div className="bg-slate-100/80 rounded-xl p-3 border border-slate-200/70">
                      <label className="text-[10px] font-extrabold text-slate-500 block uppercase tracking-wider mb-1">
                        Checked Luggage
                      </label>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-slate-900 font-bold text-sm">
                          <Briefcase className="w-4 h-4 text-slate-500 shrink-0" />
                          <span translate="no" className="notranslate">{store.luggageCount}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => applyCapacityUpdate({ luggageCount: Math.max(0, store.luggageCount - 1) })}
                            className="w-6 h-6 rounded bg-slate-900 text-white font-bold flex items-center justify-center text-xs"
                          >
                            -
                          </button>
                          <button
                            type="button"
                            onClick={() => applyCapacityUpdate({ luggageCount: Math.min(16, store.luggageCount + 1) })}
                            className="w-6 h-6 rounded bg-slate-900 text-white font-bold flex items-center justify-center text-xs"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Hand Luggage */}
                    <div className="bg-slate-100/80 rounded-xl p-3 border border-slate-200/70">
                      <label className="text-[10px] font-extrabold text-slate-500 block uppercase tracking-wider mb-1">
                        Hand Luggage
                      </label>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-slate-900 font-bold text-sm">
                          <Briefcase className="w-4 h-4 text-slate-500 shrink-0" />
                          <span translate="no" className="notranslate">{store.handLuggageCount}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => store.setHandLuggageCount(Math.max(0, store.handLuggageCount - 1))}
                            className="w-6 h-6 rounded bg-slate-900 text-white font-bold flex items-center justify-center text-xs hover:bg-slate-800 transition-colors"
                          >
                            -
                          </button>
                          <button
                            type="button"
                            onClick={() => store.setHandLuggageCount(Math.min(16, store.handLuggageCount + 1))}
                            className="w-6 h-6 rounded bg-slate-900 text-white font-bold flex items-center justify-center text-xs hover:bg-slate-800 transition-colors"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {errorMsg && (
                    <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  {capacityNotice && (
                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>{capacityNotice}</span>
                    </div>
                  )}

                  {/* Vehicle Options List */}
                  <div className="space-y-3 pt-2">
                    {[
                      {
                        tier: 'SEDAN' as VehicleTier,
                        title: 'Economy Class Car',
                        desc: 'Up to 3 passengers. Max Luggage: 2 checked, 2 hand.',
                        paxMax: 3,
                        checkedMax: 2,
                        handMax: 2,
                        price: getVehiclePrice('SEDAN'),
                        image: '/images/fleet_sedan.jpg',
                      },
                      {
                        tier: 'BUSINESS_SEDAN' as VehicleTier,
                        title: 'Business Sedan (Mercedes E-Class)',
                        desc: 'Up to 3 passengers. Max Luggage: 2 checked, 2 hand. No extra wait or airport fees.',
                        paxMax: 3,
                        checkedMax: 2,
                        handMax: 2,
                        price: getVehiclePrice('BUSINESS_SEDAN'),
                        image: '/images/fleet_sedan.jpg',
                      },
                      {
                        tier: 'ECONOMY_VAN' as VehicleTier,
                        title: 'Economy Class Minivan',
                        desc: 'Up to 8 passengers. Max Luggage: 6 checked, 5 hand.',
                        paxMax: 8,
                        checkedMax: 6,
                        handMax: 5,
                        price: getVehiclePrice('ECONOMY_VAN'),
                        image: '/images/fleet_economy_van.jpg',
                      },
                      {
                        tier: 'BUSINESS_VAN' as VehicleTier,
                        title: 'Business Class Minivan',
                        desc: 'Up to 8 passengers. Max Luggage: 6 checked, 5 hand. Premium service.',
                        paxMax: 8,
                        checkedMax: 6,
                        handMax: 5,
                        price: getVehiclePrice('BUSINESS_VAN'),
                        image: '/images/fleet_business_van.jpg',
                      },
                      {
                        tier: 'MINIBUS' as VehicleTier,
                        title: 'Group Minibus Shuttle (16 Pax)',
                        desc: 'Up to 16 passengers. Large luggage space.',
                        paxMax: 16,
                        checkedMax: 12,
                        handMax: 10,
                        price: getVehiclePrice('MINIBUS'),
                        image: '/images/service_minibus.jpg',
                      },
                    ].map((item) => {
                      const isSelected = store.vehicleTier === item.tier;
                      const itemCapacityIssue = getCapacityIssue(item.tier, {
                        passengers: store.passengers,
                        luggageCount: store.luggageCount,
                        babySeats: store.babySeats,
                        boosterSeats: store.boosterSeats,
                      });

                      return (
                        <div
                          key={item.tier}
                          onClick={() => handleSelectVehicle(item.tier)}
                          className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
                            isSelected
                              ? 'bg-white border-slate-900 ring-1 ring-slate-900 shadow-sm'
                              : itemCapacityIssue
                              ? 'bg-slate-50/70 border-slate-200 opacity-75 hover:opacity-95'
                              : 'bg-white border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-4 min-w-0">
                            <div className="relative w-24 h-16 rounded-xl overflow-hidden bg-slate-100 shrink-0">
                              <Image
                                src={item.image}
                                sizes="96px"
                                alt={item.title}
                                fill
                                className="object-cover"
                              />
                            </div>

                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                                  {item.title}
                                </h3>
                                {itemCapacityIssue && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                                    Exceeds capacity — upgrades to Van
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-500 font-medium leading-tight">
                                {item.desc}
                              </p>
                              <div className="flex items-center gap-3 text-[11px] font-bold text-slate-600 pt-0.5">
                                <span>Up to {item.paxMax} passengers</span>
                                <span>Checked {item.checkedMax}</span>
                                <span>Hand {item.handMax}</span>
                              </div>
                            </div>
                          </div>

                          <div className="text-right shrink-0 self-end sm:self-center">
                            <span className="text-[10px] font-bold text-slate-400 block uppercase">
                              Total price
                            </span>
                            <span className="text-xl sm:text-2xl font-black text-slate-900">
                              €{item.price.toFixed(2)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Free Cancellation Banner */}
                  <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-2xl text-center space-y-0.5 text-emerald-800">
                    <span className="text-xs font-black uppercase flex items-center justify-center gap-1">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      FREE 24H Cancellation
                    </span>
                    <p className="text-[11px] font-medium text-emerald-700">
                      Book today, lock the price. You can cancel for free up to 24 hours before the transfer time.
                    </p>
                  </div>

                  {/* Inline Continue Button */}
                  <div className="pt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={handleNextToStep2}
                      className="w-full sm:w-auto px-8 py-3.5 bg-black hover:bg-slate-900 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2"
                    >
                      <span>Continue</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: EXTRAS & NOTES */}
            {step === 2 && (
              <div className="space-y-6 animate-in fade-in duration-200">
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6">
                  <div className="border-b border-slate-100 pb-3">
                    <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                      Extras & notes
                    </h2>
                  </div>

                  {/* Exact Pickup & Drop-off Addresses */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <AddressDetailInput
                      type="PICKUP"
                      location={store.origin}
                      label="Exact Pickup Address (Hotel, Street, Station or Terminal)"
                      placeholder={
                        store.origin?.category === 'AIRPORT'
                          ? 'Optional: Terminal (e.g. Terminal 2E)'
                          : undefined
                      }
                      value={store.pickupAddress}
                      onChange={store.setPickupAddress}
                    />
                    <AddressDetailInput
                      type="DROPOFF"
                      location={store.destination}
                      label="Exact Drop-off Address (Hotel, Street, Station or Terminal)"
                      placeholder={
                        store.destination?.category === 'AIRPORT'
                          ? 'Optional: Terminal (e.g. Terminal 2F)'
                          : undefined
                      }
                      value={store.dropoffAddress}
                      onChange={store.setDropoffAddress}
                    />
                  </div>

                  {/* Flight / Train Number */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 block">
                      Arrival flight number / Train number <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <Plane className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        placeholder="e.g. LH1868 or TGV 6911"
                        value={store.flightOrTrainNumber}
                        onChange={(e) => store.setFlightOrTrainNumber(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none focus:border-slate-900"
                      />
                    </div>
                    <p className="text-[11px] text-slate-500 font-medium">
                      Please provide your arrival flight or train number so the driver can track your arrival in real-time.
                    </p>
                  </div>

                  {/* Journey Add-ons & Extras */}
                  {availableAddons.length > 0 && (
                    <div className="space-y-3.5 border-t border-slate-100 pt-5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-[#C5A059]" />
                            <span>Add-ons &amp; Special Features</span>
                          </h3>
                          <p className="text-[11px] text-slate-500 font-medium">
                            Choose extra amenities to customize your ride with TV entertainment, pets, or refreshments.
                          </p>
                        </div>
                        {(store.selectedAddonIds || []).length > 0 && (
                          <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200 self-start sm:self-auto">
                            {(store.selectedAddonIds || []).length} {(store.selectedAddonIds || []).length === 1 ? 'addon' : 'addons'} selected (+€{addonsTotal.toFixed(2)})
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        {availableAddons.map((addon) => {
                          const isSelected = (store.selectedAddonIds || []).includes(addon.id);
                          return (
                            <div
                              key={addon.id}
                              onClick={() => store.toggleAddon(addon.id)}
                              className={`group relative p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                                isSelected
                                  ? 'border-[#C5A059] bg-[#C5A059]/5 ring-2 ring-[#C5A059]/20 shadow-xs'
                                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                              }`}
                            >
                              <div className="flex items-start gap-3">
                                <div
                                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                                    isSelected
                                      ? 'bg-[#0B192C] text-[#D4AF37]'
                                      : 'bg-slate-100 text-slate-600 group-hover:bg-slate-200'
                                  }`}
                                >
                                  {addon.icon === 'tv' && <Tv className="w-5 h-5" />}
                                  {addon.icon === 'paw' && <PawPrint className="w-5 h-5" />}
                                  {addon.icon === 'wine' && <Wine className="w-5 h-5" />}
                                  {addon.icon === 'clock' && <Clock className="w-5 h-5" />}
                                  {addon.icon === 'wifi' && <Wifi className="w-5 h-5" />}
                                  {(!addon.icon || addon.icon === 'sparkles') && <Sparkles className="w-5 h-5 text-[#C5A059]" />}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between gap-2">
                                    <h4 className="text-xs font-bold text-slate-900 truncate">
                                      {addon.title}
                                    </h4>
                                    <span className="text-xs font-black text-slate-900 shrink-0">
                                      +€{addon.priceEur.toFixed(2)}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-slate-500 font-medium leading-relaxed mt-1">
                                    {addon.description}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 mt-1">
                                <span className="text-[10px] text-slate-400 font-semibold">
                                  {store.isReturn ? 'Per journey leg' : 'One-way transfer'}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    store.toggleAddon(addon.id);
                                  }}
                                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                                    isSelected
                                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                                  }`}
                                >
                                  {isSelected ? (
                                    <>
                                      <Check className="w-3.5 h-3.5" />
                                      <span>Added</span>
                                    </>
                                  ) : (
                                    <>
                                      <Plus className="w-3.5 h-3.5" />
                                      <span>Add Option</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Child & Booster Seat Toggle */}
                  <div className="space-y-3 border-t border-slate-100 pt-4">
                    {errorMsg && (
                      <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                        <span>{errorMsg}</span>
                      </div>
                    )}
                    {capacityNotice && (
                      <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>{capacityNotice}</span>
                      </div>
                    )}
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showChildSeats}
                        onChange={(e) => setShowChildSeats(e.target.checked)}
                        className="w-4 h-4 text-slate-900 rounded border-slate-300 focus:ring-slate-900"
                      />
                      <span className="text-xs sm:text-sm font-bold text-slate-900">
                        Need a child or booster seat? (100% Free of Charge)
                      </span>
                    </label>

                    {showChildSeats && (
                      <div className="space-y-3 p-4 bg-slate-50 rounded-2xl border border-slate-200 animate-in fade-in">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="space-y-1">
                            <label className="text-xs font-bold text-slate-700">Baby Seat (0-2 Yrs)</label>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => applyCapacityUpdate({ babySeats: Math.max(0, store.babySeats - 1) })}
                                className="w-7 h-7 rounded bg-slate-900 text-white font-bold flex items-center justify-center text-xs"
                              >
                                -
                              </button>
                              <span translate="no" className="text-sm font-black w-6 text-center notranslate">{store.babySeats}</span>
                              <button
                                type="button"
                                disabled={store.babySeats + store.boosterSeats >= MAX_TOTAL_CHILD_SEATS}
                                onClick={() => applyCapacityUpdate({ babySeats: store.babySeats + 1 })}
                                className="w-7 h-7 rounded bg-slate-900 text-white font-bold flex items-center justify-center text-xs disabled:opacity-40 disabled:cursor-not-allowed"
                              >
                                +
                              </button>
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label className="text-xs font-bold text-slate-700">Child Booster Seat (3-10 Yrs)</label>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => applyCapacityUpdate({ boosterSeats: Math.max(0, store.boosterSeats - 1) })}
                                className="w-7 h-7 rounded bg-slate-900 text-white font-bold flex items-center justify-center text-xs"
                              >
                                -
                              </button>
                              <span translate="no" className="text-sm font-black w-6 text-center notranslate">{store.boosterSeats}</span>
                              <button
                                type="button"
                                disabled={store.babySeats + store.boosterSeats >= MAX_TOTAL_CHILD_SEATS}
                                onClick={() => applyCapacityUpdate({ boosterSeats: store.boosterSeats + 1 })}
                                className="w-7 h-7 rounded bg-slate-900 text-white font-bold flex items-center justify-center text-xs disabled:opacity-40 disabled:cursor-not-allowed"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        </div>
                        <p className="text-[11px] font-semibold text-slate-500">
                          Cars fit up to 2 child/booster seats; selecting 3–6 seats automatically upgrades your vehicle to a Van (max 6 child seats total).
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Promo / Coupon Code */}
                  <div className="border-t border-slate-100 pt-4">
                    <CouponCodeBox subtotalEur={subtotalFare} />
                  </div>

                  {/* Driver Notes Textarea */}
                  <div className="space-y-1.5 border-t border-slate-100 pt-4">
                    <label className="text-xs font-bold text-slate-700 block">
                      Driver notes (Outward)
                    </label>
                    <textarea
                      rows={4}
                      placeholder="e.g., Specific pickup point, luggage details, child's age/weight for seats."
                      value={store.notes}
                      onChange={(e) => store.setCustomerDetails({ ...store, name: store.customerName, email: store.customerEmail, phone: store.customerPhone, notes: e.target.value })}
                      className="w-full p-3 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm font-medium text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </div>

                  {/* Inline Action Buttons for Step 2 */}
                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>Back</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleNextToStep3}
                      className="px-8 py-3.5 bg-black hover:bg-slate-900 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-md hover:shadow-lg transition-all flex items-center gap-2"
                    >
                      <span>Continue to Passenger Details</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 3: PASSENGER DETAILS */}
            {step === 3 && (
              <form onSubmit={handleFinalSubmit} className="space-y-6 animate-in fade-in duration-200">
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6">
                  <div className="border-b border-slate-100 pb-3">
                    <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                      Passenger Details
                    </h2>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">
                      Enter details for the lead passenger. This person must be 18 years or older.
                    </p>
                  </div>

                  {errorMsg && (
                    <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  {/* First Name & Last Name */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                        <span>First name(s) *</span>
                        {fieldErrors.firstName && <span className="text-red-600 text-[10px] font-bold">Required</span>}
                      </label>
                      <input
                        type="text"
                        placeholder="Enter first name(s)"
                        value={firstName}
                        onChange={(e) => {
                          setFirstName(e.target.value);
                          if (fieldErrors.firstName) setFieldErrors({ ...fieldErrors, firstName: false });
                        }}
                        className={`w-full px-3.5 py-2.5 bg-white border rounded-xl text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none transition-all ${
                          fieldErrors.firstName
                            ? 'border-red-500 ring-2 ring-red-100 bg-red-50/30'
                            : 'border-slate-300 focus:border-slate-900'
                        }`}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                        <span>Last name *</span>
                        {fieldErrors.lastName && <span className="text-red-600 text-[10px] font-bold">Required</span>}
                      </label>
                      <input
                        type="text"
                        placeholder="Enter last name"
                        value={lastName}
                        onChange={(e) => {
                          setLastName(e.target.value);
                          if (fieldErrors.lastName) setFieldErrors({ ...fieldErrors, lastName: false });
                        }}
                        className={`w-full px-3.5 py-2.5 bg-white border rounded-xl text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none transition-all ${
                          fieldErrors.lastName
                            ? 'border-red-500 ring-2 ring-red-100 bg-red-50/30'
                            : 'border-slate-300 focus:border-slate-900'
                        }`}
                      />
                    </div>
                  </div>

                  {/* Email Address */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                      <span>Email address *</span>
                      {fieldErrors.customerEmail && <span className="text-red-600 text-[10px] font-bold">Valid Email Required</span>}
                    </label>
                    <input
                      type="email"
                      placeholder="Enter email address"
                      value={store.customerEmail}
                      onChange={(e) => {
                        store.setCustomerDetails({ name: `${firstName} ${lastName}`.trim(), email: e.target.value, phone: store.customerPhone, notes: store.notes });
                        if (fieldErrors.customerEmail) setFieldErrors({ ...fieldErrors, customerEmail: false });
                      }}
                      className={`w-full px-3.5 py-2.5 bg-white border rounded-xl text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none transition-all ${
                        fieldErrors.customerEmail
                          ? 'border-red-500 ring-2 ring-red-100 bg-red-50/30'
                          : 'border-slate-300 focus:border-slate-900'
                      }`}
                    />
                    <p className="text-[11px] text-slate-500 font-medium">
                      We&apos;ll send your instant booking confirmation voucher here.
                    </p>
                  </div>

                  {/* Mobile Phone Number */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                      <span>Mobile number *</span>
                      {fieldErrors.customerPhone && <span className="text-red-600 text-[10px] font-bold">Phone Number Required</span>}
                    </label>
                    <CountryCodePhoneInput
                      value={store.customerPhone}
                      hasError={fieldErrors.customerPhone}
                      onChange={(phone) => {
                        store.setCustomerDetails({ name: `${firstName} ${lastName}`.trim(), email: store.customerEmail, phone, notes: store.notes });
                        if (fieldErrors.customerPhone) setFieldErrors({ ...fieldErrors, customerPhone: false });
                      }}
                    />
                    <p className="text-[11px] text-slate-500 font-medium">
                      Please provide a contact number so our driver can reach the passenger if needed.
                    </p>
                  </div>

                  {/* Pickup Sign Text */}
                  <div className="space-y-1.5 border-t border-slate-100 pt-4">
                    <label className="text-xs font-bold text-slate-700">Pickup sign text (optional)</label>
                    <input
                      type="text"
                      placeholder="Enter text for pickup sign (e.g., family name)"
                      value={pickupSignText}
                      onChange={(e) => setPickupSignText(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm font-medium text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                    <p className="text-[11px] text-slate-500 font-medium">
                      Optional: Text to display on the driver&apos;s pickup sign at the airport arrivals terminal.
                    </p>
                  </div>

                  {/* Terms & Privacy Acceptance Box */}
                  <div className={`p-4 border rounded-2xl space-y-2 transition-all ${
                    fieldErrors.agreedTerms ? 'bg-red-50/50 border-red-500 ring-2 ring-red-100' : 'bg-slate-50 border-slate-200'
                  }`}>
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={agreedTerms}
                        onChange={(e) => {
                          setAgreedTerms(e.target.checked);
                          if (fieldErrors.agreedTerms) setFieldErrors({ ...fieldErrors, agreedTerms: false });
                        }}
                        className="w-4 h-4 text-slate-900 rounded border-slate-300 focus:ring-slate-900 mt-0.5 shrink-0"
                      />
                      <span className="text-xs text-slate-700 font-medium leading-relaxed">
                        By confirming this booking you agree to our{' '}
                        <Link href="/terms-and-conditions" target="_blank" className="font-bold text-slate-900 underline hover:text-amber-600 transition-colors">
                          Terms and Conditions
                        </Link>
                        ,{' '}
                        <Link href="/privacy-policy" target="_blank" className="font-bold text-slate-900 underline hover:text-amber-600 transition-colors">
                          Privacy Policy
                        </Link>
                        , and{' '}
                        <Link href="/cancellation-policy" target="_blank" className="font-bold text-slate-900 underline hover:text-amber-600 transition-colors">
                          Cancellation Policy
                        </Link>
                        . Pay driver on arrival.
                      </span>
                    </label>
                    {fieldErrors.agreedTerms && (
                      <p className="text-xs text-red-600 font-bold pt-1">
                        ⚠️ Please check the box to agree to our terms and cancellation policy before proceeding.
                      </p>
                    )}
                  </div>

                  {/* Inline Action Buttons for Step 3 */}
                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>Back</span>
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="px-8 py-3.5 bg-black hover:bg-slate-900 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-md hover:shadow-lg transition-all flex items-center gap-2 disabled:opacity-50"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Submitting...</span>
                        </>
                      ) : (
                        <>
                          <span>Confirm and Book</span>
                          <Check className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* STEP 4: CONFIRMATION / BOOKING RECEIVED */}
            {step === 4 && (
              <div className="space-y-6 animate-in fade-in duration-200">
                <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-md">
                  {/* Green Banner Header */}
                  <div className="bg-emerald-600 text-white p-8 text-center space-y-2">
                    <div className="w-12 h-12 rounded-full bg-white text-emerald-600 flex items-center justify-center mx-auto shadow-md">
                      <Check className="w-7 h-7 stroke-[3]" />
                    </div>
                    <h2 className="text-2xl font-black tracking-tight">
                      Booking Received!
                    </h2>
                    <p className="text-xs font-semibold text-emerald-100">
                      Thank you! Your reservation <strong className="text-white">#{createdBookingRef}</strong> has been received.
                    </p>
                  </div>

                  {/* Booking Details Breakdown */}
                  <div className="p-6 sm:p-8 space-y-6">
                    {/* Email Confirmation Notice Alert */}
                    <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl space-y-2 text-emerald-900">
                      <div className="flex items-center gap-2 font-bold text-sm text-emerald-800">
                        <Mail className="w-4.5 h-4.5 text-emerald-600 shrink-0" />
                        <span>Instant Confirmation Voucher Sent!</span>
                      </div>
                      <p className="text-xs text-emerald-700 leading-relaxed font-medium">
                        A complete booking summary has been sent to <strong className="text-slate-900 underline">{store.customerEmail}</strong>.
                      </p>
                      <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-[11px] font-bold text-amber-800 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>💡 <u>Spam/Junk Folder Notice</u>: If you don&apos;t see our email in your main inbox shortly, please check your Spam or Junk folder.</span>
                      </div>
                    </div>

                    {/* Driver Meetup Instructions Banner */}
                    <div className="p-4 bg-blue-50 border border-blue-200 rounded-2xl space-y-1 text-blue-900">
                      <div className="flex items-center gap-2 font-black text-xs uppercase tracking-wider text-blue-900">
                        <Info className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>Driver Pickup Meeting Point</span>
                      </div>
                      <p className="text-xs font-bold text-blue-900 leading-relaxed">
                        For trains/airport pick up please meet your driver on the platform/exit gate with a sign and your name on it
                      </p>
                    </div>

                    {/* Trip Summary */}
                    <div className="space-y-3">
                      <h3 className="text-xs font-black uppercase text-slate-400 tracking-wider">
                        Trip Summary
                      </h3>
                      <div className="bg-slate-50 p-4 rounded-2xl space-y-2 border border-slate-200/70">
                        <div className="flex items-start gap-2 text-xs font-bold text-slate-900">
                          <MapPin className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                          <div>
                            <span className="text-slate-500 text-[10px] uppercase block">From</span>
                            <span>{store.origin?.name}</span>
                          </div>
                        </div>

                        <div className="flex items-start gap-2 text-xs font-bold text-slate-900 border-t border-slate-200/60 pt-2">
                          <MapPin className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                          <div>
                            <span className="text-slate-500 text-[10px] uppercase block">To</span>
                            <span>{store.destination?.name}</span>
                          </div>
                        </div>

                        {store.origin && store.destination && store.origin.id !== store.destination.id && (
                          <div className="flex items-center justify-between border-t border-slate-200/60 pt-2 text-xs font-bold text-slate-700">
                            <div className="flex items-center gap-1.5">
                              {store.isCalculatingDistance ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin text-gold-600" />
                                  <span className="text-slate-400">Calculating...</span>
                                </>
                              ) : (
                                <>
                                  <Navigation className="w-3.5 h-3.5 text-emerald-600" />
                                  <span>{store.estimatedKm} km • ~{store.estimatedDurationMinutes} mins</span>
                                </>
                              )}
                            </div>
                            <span className="text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded font-extrabold border border-emerald-200">
                              {store.distanceRouteCalculated ? 'Distance Rate' : 'Fixed Route'}
                            </span>
                          </div>
                        )}

                        <div className="flex items-center justify-between border-t border-slate-200/60 pt-2 text-xs font-bold text-slate-700">
                          <div className="flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-slate-500" />
                            <span>{store.pickupDate}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-slate-500" />
                            <span>{store.pickupTime}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Passenger & Vehicle */}
                    <div className="space-y-3">
                      <h3 className="text-xs font-black uppercase text-slate-400 tracking-wider">
                        Passenger & Vehicle Specifications
                      </h3>
                      <div className="grid grid-cols-2 gap-3 text-xs font-semibold text-slate-800">
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/60">
                          <span className="text-[10px] text-slate-500 uppercase block">Lead Passenger</span>
                          <span className="font-bold">{store.customerName}</span>
                        </div>

                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/60">
                          <span className="text-[10px] text-slate-500 uppercase block">Total Passengers</span>
                          <span className="font-bold">{store.passengers} Pax</span>
                        </div>

                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/60">
                          <span className="text-[10px] text-slate-500 uppercase block">Luggage</span>
                          <span className="font-bold">{store.luggageCount} Checked Bags</span>
                        </div>

                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/60">
                          <span className="text-[10px] text-slate-500 uppercase block">Vehicle</span>
                          <span className="font-bold">{store.vehicleTier.replace('_', ' ')}</span>
                        </div>

                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/60 col-span-2">
                          <span className="text-[10px] text-slate-500 uppercase block">Payment Method</span>
                          <span className="font-bold text-emerald-700">Pay Chauffeur on Arrival (Zero Upfront Deposit)</span>
                        </div>
                      </div>
                    </div>

                    {/* User Provided Data Section: Flight #, Notes, Sign, Terms */}
                    <div className="space-y-3 border-t border-slate-200/80 pt-4">
                      <h3 className="text-xs font-black uppercase text-slate-400 tracking-wider">
                        User Provided Flight / Train & Special Instructions
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-semibold text-slate-800">
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/60">
                          <span className="text-[10px] text-slate-500 uppercase block">Flight / Train Number</span>
                          <span className="font-bold text-slate-900">{store.flightOrTrainNumber || 'None specified'}</span>
                        </div>

                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/60">
                          <span className="text-[10px] text-slate-500 uppercase block">Driver Pickup Sign Text</span>
                          <span className="font-bold text-slate-900">{pickupSignText || 'Standard Name Sign'}</span>
                        </div>

                        <div className="sm:col-span-2 bg-slate-50 p-3 rounded-xl border border-slate-200/60 space-y-1">
                          <span className="text-[10px] text-slate-500 uppercase block">Special Driver Notes</span>
                          <p className="font-medium text-slate-700 text-xs">{store.notes || 'No special notes provided'}</p>
                        </div>

                        <div className="sm:col-span-2 bg-emerald-50/70 p-3.5 rounded-xl border border-emerald-200 text-emerald-900 space-y-1">
                          <span className="text-[10px] text-emerald-700 uppercase font-black block">Terms & Policy Acceptance</span>
                          <p className="font-bold text-xs">✓ Terms & Conditions Accepted • Privacy Policy Accepted • 24H Free Cancellation Policy Confirmed</p>
                        </div>
                      </div>
                    </div>

                    {/* Selected Add-ons Confirmation Summary */}
                    {selectedAddonObjects.length > 0 && (
                      <div className="space-y-2 border-t border-slate-200/80 pt-4">
                        <h3 className="text-xs font-black uppercase text-slate-400 tracking-wider">
                          Selected Journey Add-ons &amp; Extras
                        </h3>
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/60 divide-y divide-slate-200/60 text-xs">
                          {selectedAddonObjects.map((addon) => (
                            <div key={addon.id} className="py-1.5 flex items-center justify-between">
                              <span className="font-bold text-slate-800">
                                • {addon.title} {store.isReturn ? '(Round-trip)' : ''}
                              </span>
                              <span className="font-extrabold text-slate-900">
                                +€{(addon.priceEur * (store.isReturn ? 2 : 1)).toFixed(2)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Price Summary */}
                    <div className="border-t border-slate-200 pt-4 flex justify-between items-center text-slate-900 font-extrabold text-lg">
                      <span>Total Guaranteed Fare:</span>
                      <span className="text-2xl font-black text-slate-900">€{totalFare.toFixed(2)}</span>
                    </div>

                    <div className="pt-2 text-center">
                      <button
                        type="button"
                        onClick={() => {
                          store.resetForm();
                          setStep(1);
                        }}
                        className="px-8 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs uppercase tracking-wider shadow-md transition-all"
                      >
                        Book Another Transfer
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT SIDEBAR: "YOUR BOOKING" SUMMARY CARD */}
          <div className="lg:col-span-4 space-y-4 sticky top-24">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-5">
              <h3 className="text-base font-bold text-slate-900 tracking-tight">
                Your Booking
              </h3>

              {/* OUTWARD JOURNEY CARD */}
              <div className="bg-slate-50/80 rounded-xl p-4 border border-slate-200/80 space-y-3 relative">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">
                    OUTWARD JOURNEY
                  </span>
                  {step < 4 && (
                    <button
                      type="button"
                      onClick={() => setIsEditJourneyModalOpen(true)}
                      title="Edit pickup, dropoff, date or time"
                      className="text-slate-400 hover:text-amber-600 transition-colors flex items-center gap-1 text-[10px] font-extrabold uppercase bg-slate-200/60 hover:bg-amber-100 px-2 py-1 rounded-lg"
                    >
                      <Edit2 className="w-3 h-3 text-slate-600" />
                      <span>Edit</span>
                    </button>
                  )}
                </div>

                <div className="space-y-2 text-xs font-bold text-slate-900">
                  <div className="flex items-start gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-900 shrink-0 mt-1" />
                    <span className={store.origin ? 'text-slate-900' : 'text-slate-400 font-semibold'}>
                      {store.origin?.name || 'Please select pickup location'}
                      {store.pickupAddress && store.pickupAddress !== store.origin?.name && (
                        <span className="block text-[11px] font-medium text-slate-500 mt-0.5">
                          {store.pickupAddress}
                        </span>
                      )}
                    </span>
                  </div>

                  <div className="flex items-start gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0 mt-1" />
                    <span className={store.destination ? 'text-slate-900' : 'text-slate-400 font-semibold'}>
                      {store.destination?.name || 'Please select drop-off destination'}
                      {store.dropoffAddress && store.dropoffAddress !== store.destination?.name && (
                        <span className="block text-[11px] font-medium text-slate-500 mt-0.5">
                          {store.dropoffAddress}
                        </span>
                      )}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 border-t border-slate-200/60 pt-2">
                  <span>{store.pickupDate || 'Select date'} • {store.pickupTime || 'Select time'}</span>
                  <span>{store.passengers} {store.passengers === 1 ? 'Passenger' : 'Passengers'}</span>
                </div>

                <div className="pt-1">
                  <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    ✓ FREE CANCELLATION
                  </span>
                </div>
              </div>

              {/* Selected Vehicle & Price Breakdown Tag */}
              <div className="bg-slate-50 border border-slate-200/80 p-3.5 rounded-xl text-xs space-y-2 text-slate-900">
                <div className="flex items-center justify-between font-bold">
                  <span>
                    {store.vehicleTier.replace('_', ' ')}
                    {store.isReturn && store.serviceMode !== 'HOURLY_TOUR' ? ' (x2 Return)' : ''}
                  </span>
                  <span className="font-extrabold">€{vehicleFare.toFixed(2)}</span>
                </div>

                {selectedAddonObjects.length > 0 && (
                  <div className="border-t border-slate-200/70 pt-2 space-y-1">
                    <span className="text-[10px] font-black uppercase text-slate-400 block tracking-wider">
                      Selected Add-ons &amp; Extras
                    </span>
                    {selectedAddonObjects.map((addon) => (
                      <div
                        key={addon.id}
                        className="flex items-center justify-between text-[11px] text-slate-700 font-semibold"
                      >
                        <span className="truncate pr-2">
                          • {addon.title} {store.isReturn ? '(x2)' : ''}
                        </span>
                        <span className="shrink-0 font-bold text-slate-900">
                          +€{(addon.priceEur * (store.isReturn ? 2 : 1)).toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {(store.babySeats > 0 || store.boosterSeats > 0) && (
                  <div className="flex items-center justify-between text-[11px] text-emerald-700 font-bold border-t border-slate-200/70 pt-1.5">
                    <span>
                      Child Seats ({store.babySeats > 0 ? `${store.babySeats} Baby` : ''}
                      {store.babySeats > 0 && store.boosterSeats > 0 ? ', ' : ''}
                      {store.boosterSeats > 0 ? `${store.boosterSeats} Booster` : ''})
                    </span>
                    <span className="bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded text-[10px]">
                      FREE
                    </span>
                  </div>
                )}

                {couponDiscount > 0 && store.couponCode && (
                  <div className="flex items-center justify-between text-[11px] text-emerald-700 font-bold border-t border-slate-200/70 pt-1.5">
                    <span>Promo ({store.couponCode})</span>
                    <span>-€{couponDiscount.toFixed(2)}</span>
                  </div>
                )}

                <div className="border-t border-slate-200 pt-2 flex items-center justify-between font-black text-slate-900 text-sm">
                  <span>Total Fare:</span>
                  <span className="text-base text-slate-900">€{totalFare.toFixed(2)}</span>
                </div>
              </div>

              {/* Add Return Button */}
              {step < 4 && (
                <button
                  type="button"
                  onClick={() => store.setIsReturn(!store.isReturn)}
                  className={`w-full py-2 px-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 ${
                    store.isReturn
                      ? 'bg-rose-50 border-rose-200 text-rose-700'
                      : 'bg-white border-amber-300 text-amber-900 hover:bg-amber-50/50'
                  }`}
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                  <span>{store.isReturn ? 'Remove return trip' : 'Add return trip'}</span>
                </button>
              )}

              {/* What's Included List */}
              <div className="border-t border-slate-100 pt-4 space-y-2">
                <h4 className="text-xs font-bold text-slate-900">What&apos;s included</h4>
                <ul className="space-y-1.5 text-xs text-slate-600 font-medium">
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Free waiting time</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Door-to-door Service</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Free Baby & Booster Seats</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Private Transfer</span>
                  </li>
                </ul>
              </div>

              {/* Accepted Payment Methods Logos */}
              <div className="border-t border-slate-100 pt-3 space-y-1.5">
                <span className="text-[10px] font-bold text-slate-400 block uppercase">
                  Accepted Payment Methods
                </span>
                <div className="flex items-center gap-1.5 flex-wrap text-[10px] font-black text-slate-600">
                  <span className="px-2 py-0.5 bg-slate-100 rounded border border-slate-200">VISA</span>
                  <span className="px-2 py-0.5 bg-slate-100 rounded border border-slate-200">Mastercard</span>
                  <span className="px-2 py-0.5 bg-slate-100 rounded border border-slate-200">AMEX</span>
                  <span className="px-2 py-0.5 bg-slate-100 rounded border border-slate-200">PayPal</span>
                  <span className="px-2 py-0.5 bg-slate-100 rounded border border-slate-200">Apple Pay</span>
                  <span className="px-2 py-0.5 bg-slate-100 rounded border border-slate-200">Google Pay</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. BOTTOM STICKY ACTION BAR */}
      {/* ========================================================================= */}
      {step < 4 && (
        <div className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 shadow-xl">
          {/* Error message in footer */}
          {errorMsg && (
            <div className="px-4 py-2 bg-red-50 border-b border-red-200 text-red-700 text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 py-3.5 px-4 pr-20 md:pr-24">
            <div className="flex items-center gap-3">
              {step > 1 && (
                <button
                  type="button"
                  onClick={() => setStep((step - 1) as 1 | 2 | 3)}
                  className="w-9 h-9 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 flex items-center justify-center transition-colors"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}
              <div className="text-xs font-bold text-slate-800">
                <span className="text-slate-400 block text-[10px] uppercase">Your choice</span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span>{store.vehicleTier.replace('_', ' ')} (€{totalFare.toFixed(2)})</span>
                  {selectedAddonObjects.length > 0 && (
                    <span className="text-[10px] font-extrabold text-amber-900 bg-amber-100 px-1.5 py-0.5 rounded">
                      +{selectedAddonObjects.length} {selectedAddonObjects.length === 1 ? 'addon' : 'addons'}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div>
              {step === 1 && (
                <button
                  type="button"
                  onClick={handleNextToStep2}
                  className="px-8 py-3 rounded-xl bg-black hover:bg-slate-900 text-white font-bold text-xs uppercase tracking-wider shadow-md transition-all"
                >
                  Continue
                </button>
              )}

              {step === 2 && (
                <button
                  type="button"
                  onClick={handleNextToStep3}
                  className="px-8 py-3 rounded-xl bg-black hover:bg-slate-900 text-white font-bold text-xs uppercase tracking-wider shadow-md transition-all"
                >
                  Continue
                </button>
              )}

              {step === 3 && (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleFinalSubmit}
                  className="px-8 py-3 rounded-xl bg-black hover:bg-slate-900 text-white font-bold text-xs uppercase tracking-wider shadow-md transition-all flex items-center gap-2 disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <span>Confirm and Book</span>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {/* ========================================================================= */}
      {/* EDIT JOURNEY MODAL */}
      {/* ========================================================================= */}
      {isEditJourneyModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-lg w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-black uppercase text-amber-600 tracking-wider">
                  Edit Journey Specifications
                </span>
                <h3 className="text-lg font-black text-slate-900">
                  Pickup, Drop-off & Schedule
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsEditJourneyModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Origin & Destination Dropdowns */}
            <div className="space-y-3">
              {/* Pickup Location */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 block">Pickup Location (From)</label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={store.origin?.id || ''}
                    onChange={(e) => {
                      const loc = locations.find((l) => l.id === e.target.value);
                      if (loc) store.setOrigin(loc);
                    }}
                    className="w-full pl-9 pr-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-bold text-slate-900 focus:outline-none focus:border-slate-900 cursor-pointer"
                  >
                    <option value="" disabled>Select Pickup Location...</option>
                    {Object.entries(groupedLocations).map(([catKey, locs]) => {
                      if (locs.length === 0) return null;
                      const catLabel =
                        catKey === 'AIRPORT'
                          ? '✈️ Paris Airports'
                          : catKey === 'AMUSEMENT_PARK'
                          ? '🏰 Euro Disney Paris'
                          : catKey === 'CITY_CENTER'
                          ? '📍 Paris City & Hotels'
                          : catKey === 'TRAIN_STATION'
                          ? '🚆 Paris Train Stations'
                          : '🏛️ Excursions & Other';
                      return (
                        <optgroup key={catKey} label={catLabel} className="font-bold text-slate-800">
                          {locs.map((loc) => (
                            <option key={loc.id} value={loc.id} className="font-medium text-slate-900">
                              {loc.name} ({loc.shortCode})
                            </option>
                          ))}
                        </optgroup>
                      );
                    })}
                  </select>
                </div>
              </div>

              {needsSpecificAddressInput(store.origin) && (
                <div className="pt-1">
                  <AddressDetailInput
                    type="PICKUP"
                    location={store.origin}
                    value={store.pickupAddress}
                    onChange={store.setPickupAddress}
                  />
                </div>
              )}

              {/* Swap Button */}
              <div className="flex justify-center -my-1">
                <button
                  type="button"
                  onClick={() => store.swapLocations()}
                  className="p-2 rounded-full bg-slate-900 text-white hover:bg-amber-600 transition-colors shadow-sm flex items-center gap-1.5 px-3 py-1 text-[11px] font-bold"
                  title="Swap Pickup & Dropoff Locations"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                  <span>Swap Locations</span>
                </button>
              </div>

              {/* Drop-off Location */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 block">Drop-off Location (To)</label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-amber-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={store.destination?.id || ''}
                    onChange={(e) => {
                      const loc = locations.find((l) => l.id === e.target.value);
                      if (loc) store.setDestination(loc);
                    }}
                    className="w-full pl-9 pr-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-bold text-slate-900 focus:outline-none focus:border-slate-900 cursor-pointer"
                  >
                    <option value="" disabled>Select Drop-off Location...</option>
                    {Object.entries(groupedLocations).map(([catKey, locs]) => {
                      if (locs.length === 0) return null;
                      const catLabel =
                        catKey === 'AIRPORT'
                          ? '✈️ Paris Airports'
                          : catKey === 'AMUSEMENT_PARK'
                          ? '🏰 Euro Disney Paris'
                          : catKey === 'CITY_CENTER'
                          ? '📍 Paris City & Hotels'
                          : catKey === 'TRAIN_STATION'
                          ? '🚆 Paris Train Stations'
                          : '🏛️ Excursions & Other';
                      return (
                        <optgroup key={catKey} label={catLabel} className="font-bold text-slate-800">
                          {locs.map((loc) => (
                            <option key={loc.id} value={loc.id} className="font-medium text-slate-900">
                              {loc.name} ({loc.shortCode})
                            </option>
                          ))}
                        </optgroup>
                      );
                    })}
                  </select>
                </div>
              </div>
            </div>

            {needsSpecificAddressInput(store.destination) && (
              <div className="-mt-2">
                <AddressDetailInput
                  type="DROPOFF"
                  location={store.destination}
                  value={store.dropoffAddress}
                  onChange={store.setDropoffAddress}
                />
              </div>
            )}

            {/* Date & Time Selectors */}
            <div className="grid grid-cols-2 gap-3 pt-1 border-t border-slate-100">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 block">Pickup Date</label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  {!store.pickupDate && (
                    <span className="pointer-events-none absolute left-9 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 select-none">
                      Select date
                    </span>
                  )}
                  <input
                    type="date"
                    value={store.pickupDate}
                    onClick={(e) => (e.currentTarget as any).showPicker?.()}
                    onChange={(e) => store.setPickupDate(e.target.value)}
                    className={`w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:outline-none focus:border-slate-900 cursor-pointer ${
                      store.pickupDate
                        ? 'font-bold text-slate-900'
                        : 'text-transparent [&::-webkit-datetime-edit]:opacity-0'
                    }`}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 block">Pickup Time</label>
                <div className="relative">
                  <Clock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  {!store.pickupTime && (
                    <span className="pointer-events-none absolute left-9 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 select-none">
                      Select time
                    </span>
                  )}
                  <input
                    type="time"
                    value={store.pickupTime}
                    onClick={(e) => (e.currentTarget as any).showPicker?.()}
                    onChange={(e) => store.setPickupTime(e.target.value)}
                    className={`w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:outline-none focus:border-slate-900 cursor-pointer ${
                      store.pickupTime
                        ? 'font-bold text-slate-900'
                        : 'text-transparent [&::-webkit-datetime-edit]:opacity-0'
                    }`}
                  />
                </div>
              </div>
            </div>

            {/* Return Trip Toggle */}
            <div className="p-3 bg-amber-50/60 border border-amber-200/80 rounded-2xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-amber-900">Add Return Journey (Round Trip)</span>
                <button
                  type="button"
                  onClick={() => store.setIsReturn(!store.isReturn)}
                  className={`w-11 h-6 rounded-full transition-colors relative ${
                    store.isReturn ? 'bg-amber-600' : 'bg-slate-300'
                  }`}
                >
                  <span className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                    store.isReturn ? 'left-6' : 'left-1'
                  }`} />
                </button>
              </div>

              {store.isReturn && (
                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-amber-200/60">
                  <div>
                    <label className="text-[10px] font-bold text-amber-800 uppercase block mb-1">Return Date</label>
                    <div className="relative">
                      {!store.returnDate && (
                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 select-none">
                          Select date
                        </span>
                      )}
                      <input
                        type="date"
                        value={store.returnDate}
                        onClick={(e) => (e.currentTarget as any).showPicker?.()}
                        onChange={(e) => store.setReturnDate(e.target.value)}
                        className={`w-full px-3 py-2 bg-white border border-amber-300 rounded-lg text-xs cursor-pointer ${
                          store.returnDate
                            ? 'font-bold text-slate-900'
                            : 'text-transparent [&::-webkit-datetime-edit]:opacity-0'
                        }`}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-amber-800 uppercase block mb-1">Return Time</label>
                    <div className="relative">
                      {!store.returnTime && (
                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 select-none">
                          Select time
                        </span>
                      )}
                      <input
                        type="time"
                        value={store.returnTime}
                        onClick={(e) => (e.currentTarget as any).showPicker?.()}
                        onChange={(e) => store.setReturnTime(e.target.value)}
                        className={`w-full px-3 py-2 bg-white border border-amber-300 rounded-lg text-xs cursor-pointer ${
                          store.returnTime
                            ? 'font-bold text-slate-900'
                            : 'text-transparent [&::-webkit-datetime-edit]:opacity-0'
                        }`}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {(store.origin?.id && store.destination?.id && store.origin.id === store.destination.id) && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                <span>Pickup and drop-off locations cannot be the same.</span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsEditJourneyModalOpen(false)}
                className="px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-md transition-all w-full"
              >
                Save & Update Journey
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Location Selector Dropdown Modal */}
      {activeDropdown && (
        <LocationDropdown
          isOpen={!!activeDropdown}
          onClose={() => setActiveDropdown(null)}
          title={activeDropdown === 'ORIGIN' ? 'Select Pickup Location...' : 'Select Drop-off Location...'}
          locations={locations}
          categories={categories}
          selectedLocationId={activeDropdown === 'ORIGIN' ? store.origin?.id : store.destination?.id}
          onSelectLocation={(loc) => {
            if (activeDropdown === 'ORIGIN') {
              store.setOrigin(loc);
            } else {
              store.setDestination(loc);
            }
            setActiveDropdown(null);
          }}
        />
      )}
    </div>
  );
}
