'use client';

import Script from 'next/script';
import { usePathname } from 'next/navigation';
import {
  extractGtmId,
  extractGaMeasurementId,
  extractClarityProjectId,
} from '@/lib/analytics';

interface FrontendAnalyticsProps {
  gtmId?: string;
  gaId?: string;
  clarityId?: string;
}

/**
 * Loads Google Tag Manager, Google Analytics (GA4), and Microsoft Clarity
 * exclusively on public-facing customer routes. Admin/back-office routes are
 * strictly excluded so internal dispatch operations and customer PII are never recorded.
 */
export function FrontendAnalytics({ gtmId, gaId, clarityId }: FrontendAnalyticsProps) {
  const pathname = usePathname();

  // Strictly block tracking on all admin, back-office, and API routes
  if (
    !pathname ||
    pathname.startsWith('/ffs-portal-sec-99x') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/api')
  ) {
    return null;
  }

  const cleanGtm = extractGtmId(gtmId);
  const cleanGa = extractGaMeasurementId(gaId);
  const cleanClarity = extractClarityProjectId(clarityId);

  if (!cleanGtm && !cleanGa && !cleanClarity) {
    return null;
  }

  return (
    <>
      {cleanGtm && (
        <>
          <Script
            id="francego-gtm-script"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer',${JSON.stringify(cleanGtm)});`,
            }}
          />
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${encodeURIComponent(cleanGtm)}`}
              height="0"
              width="0"
              style={{ display: 'none', visibility: 'hidden' }}
              title="Google Tag Manager"
            />
          </noscript>
        </>
      )}

      {cleanGa && (
        <>
          <Script
            id="francego-ga-loader"
            strategy="afterInteractive"
            src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(cleanGa)}`}
          />
          <Script
            id="francego-ga-config"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: `window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', ${JSON.stringify(cleanGa)});`,
            }}
          />
        </>
      )}

      {cleanClarity && (
        <Script
          id="francego-clarity-script"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window, document, "clarity", "script", ${JSON.stringify(cleanClarity)});`,
          }}
        />
      )}
    </>
  );
}
