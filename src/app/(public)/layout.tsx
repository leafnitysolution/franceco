import type { Metadata } from 'next';
import { Header } from '@/components/UI/Header';
import { Footer } from '@/components/UI/Footer';
import { CheckoutModal } from '@/components/booking/CheckoutModal';
import { FrontendAnalytics } from '@/components/UI/FrontendAnalytics';
import { getPublicRoutes } from '@/lib/publicData';
import { getAnalyticsSettings } from '@/lib/settings';

export const revalidate = 60; // Cache public layout for 60s (invalidated immediately on admin save)

export async function generateMetadata(): Promise<Metadata> {
  try {
    const analytics = await getAnalyticsSettings();
    if (analytics.googleSearchConsoleToken) {
      return {
        verification: {
          google: analytics.googleSearchConsoleToken,
        },
      };
    }
  } catch {
    // Ignore metadata fallback errors
  }
  return {};
}

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [activeRoutes, analytics] = await Promise.all([
    getPublicRoutes(),
    getAnalyticsSettings().catch(() => ({
      gtmId: '',
      gaId: '',
      clarityId: '',
      googleAdsId: '',
      googleSearchConsoleToken: '',
    })),
  ]);

  return (
    <>
      <FrontendAnalytics
        gtmId={analytics.gtmId}
        gaId={analytics.gaId}
        clarityId={analytics.clarityId}
        googleAdsId={analytics.googleAdsId}
      />
      <Header routes={activeRoutes as any} />
      <main className="flex-1 min-w-0 w-full overflow-x-clip">{children}</main>
      <Footer routes={activeRoutes as any} />
      <CheckoutModal />
    </>
  );
}
