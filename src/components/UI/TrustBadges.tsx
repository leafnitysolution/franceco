import React from 'react';
import Image from 'next/image';

/**
 * Official TripAdvisor Brand Lockup Logo (Owl + Registered Wordmark)
 */
export function TripAdvisorLockupLogo({ className = 'h-5 w-auto' }: { className?: string }) {
  return (
    <Image
      src="/images/tripadvisor_logo.svg"
      alt="Tripadvisor"
      width={120}
      height={26}
      className={`object-contain ${className}`}
    />
  );
}

/**
 * Official TripAdvisor Owl Vector Emblem
 */
export function TripAdvisorLogo({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 713.496 713.496"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="TripAdvisor"
    >
      <circle fill="#34E0A1" cx="356.749" cy="356.748" r="356.748" />
      <path
        fill="#000000"
        d="M577.095,287.152l43.049-46.836h-95.465c-47.792-32.646-105.51-51.659-167.931-51.659c-62.342,0-119.899,19.054-167.612,51.659H93.432l43.049,46.836c-26.387,24.075-42.929,58.754-42.929,97.259c0,72.665,58.914,131.578,131.579,131.578c34.519,0,65.968-13.313,89.446-35.077l42.172,45.919l42.172-45.879c23.478,21.764,54.887,35.037,89.406,35.037c72.665,0,131.658-58.913,131.658-131.578C620.024,345.866,603.483,311.188,577.095,287.152z M225.17,473.458c-49.188,0-89.047-39.859-89.047-89.047s39.86-89.048,89.047-89.048c49.187,0,89.047,39.86,89.047,89.048S274.357,473.458,225.17,473.458z M356.788,381.82c0-58.595-42.61-108.898-98.853-130.383c30.413-12.716,63.776-19.771,98.813-19.771s68.439,7.055,98.853,19.771C399.399,272.962,356.788,323.226,356.788,381.82z M488.367,473.458c-49.188,0-89.048-39.859-89.048-89.047s39.86-89.048,89.048-89.048s89.047,39.86,89.047,89.048S537.554,473.458,488.367,473.458z M488.367,337.694c-25.79,0-46.677,20.887-46.677,46.677c0,25.789,20.887,46.676,46.677,46.676c25.789,0,46.676-20.887,46.676-46.676C535.042,358.621,514.156,337.694,488.367,337.694z M271.846,384.411c0,25.789-20.887,46.676-46.676,46.676s-46.676-20.887-46.676-46.676c0-25.79,20.887-46.677,46.676-46.677C250.959,337.694,271.846,358.621,271.846,384.411z"
      />
    </svg>
  );
}

/**
 * Official French Republic / République Française Transport License Seal
 * With Marianne Silhouette & French Tricolor
 */
export function RepubliqueFrancaiseBadge({
  variant = 'compact',
  className = '',
}: {
  variant?: 'compact' | 'full';
  className?: string;
}) {
  if (variant === 'compact') {
    return (
      <div className={`inline-flex items-center gap-2.5 ${className}`}>
        {/* Official French Marianne & Tricolor Emblem */}
        <div className="relative h-7 w-12 sm:h-8 sm:w-14 shrink-0 flex items-center justify-center">
          <Image
            src="/images/republique_francaise.png"
            alt="République Française"
            fill
            sizes="56px"
            className="object-contain"
          />
        </div>

        <div className="text-left leading-tight">
          <div className="text-[10px] font-black text-slate-900 tracking-tight flex items-center gap-1">
            <span>RÉPUBLIQUE FRANÇAISE</span>
          </div>
          <div className="text-[8px] font-semibold text-slate-500 uppercase tracking-wider">
            Licensed VTC Operator
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`p-3 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center gap-3.5 ${className}`}
    >
      {/* Official French Marianne & Tricolor Emblem */}
      <div className="relative h-10 w-16 shrink-0 flex items-center justify-center">
        <Image
          src="/images/republique_francaise.png"
          alt="République Française"
          fill
          sizes="64px"
          className="object-contain"
        />
      </div>

      <div className="text-left leading-tight">
        <div className="text-[11px] font-black text-slate-900 tracking-tight">
          RÉPUBLIQUE FRANÇAISE
        </div>
        <div className="text-[9px] font-semibold text-slate-600">
          Entreprise de Transport Agréée • VTC Officiel
        </div>
        <div className="text-[8px] font-medium text-slate-400">
          Liberté • Égalité • Fraternité
        </div>
      </div>
    </div>
  );
}

/**
 * TripAdvisor Travellers' Choice 2026 Award Card
 * Matches official Travellers' Choice 2026 badge with TripAdvisor green logo
 */
export function TripAdvisorTravellersChoiceCard({
  className = '',
  theme = 'dark',
  compact = false,
}: {
  className?: string;
  theme?: 'dark' | 'light';
  compact?: boolean;
}) {
  const isDark = theme === 'dark';
  return (
    <div
      className={`rounded-2xl ${
        compact ? 'p-2.5 sm:p-3 gap-3' : 'p-4 sm:p-5 gap-4 sm:gap-5'
      } flex items-center border backdrop-blur-md transition-all ${
        isDark
          ? 'bg-slate-900/80 border-white/15 text-white shadow-xl'
          : 'bg-white/95 border-slate-200 text-slate-900 shadow-md'
      } ${className}`}
    >
      {/* TripAdvisor Official Logo Icon Badge */}
      <div
        className={`relative shrink-0 ${
          compact ? 'w-11 h-11 sm:w-12 sm:h-12 rounded-xl' : 'w-16 h-16 sm:w-20 sm:h-20 rounded-2xl'
        } overflow-hidden shadow-md border border-[#00AA6C]/30 bg-[#00AA6C] flex items-center justify-center`}
      >
        <Image
          src="/images/tripadvisor_icon.jpg"
          alt="TripAdvisor Official Award"
          fill
          sizes="(max-width: 640px) 48px, 80px"
          className="object-cover"
          priority={compact}
        />
      </div>

      {/* Text Info */}
      <div className="space-y-0.5 text-left min-w-0">
        <div
          className={`text-[9px] sm:text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 flex-wrap ${
            isDark ? 'text-slate-300' : 'text-slate-500'
          }`}
        >
          <span>TRIPADVISOR TRAVELLERS&apos; CHOICE</span>
          <span className="text-[9px] font-black bg-[#00AA6C] text-black px-1.5 py-0.5 rounded font-mono">2026</span>
        </div>
        <div className={`${compact ? 'text-xs sm:text-xs' : 'text-sm sm:text-base'} font-bold leading-snug`}>
          Awarded for consistent great reviews from global travellers.
        </div>
        <div
          className={`text-xs sm:text-[13px] leading-relaxed line-clamp-2 ${
            isDark ? 'text-slate-300' : 'text-slate-600'
          }`}
        >
          FranceGo is trusted by thousands of families, executives, and travel advisors every year.
        </div>
      </div>
    </div>
  );
}
