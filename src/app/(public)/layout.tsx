import { Header } from '@/components/UI/Header';
import { Footer } from '@/components/UI/Footer';
import { CheckoutModal } from '@/components/booking/CheckoutModal';
import { FrontendAnalytics } from '@/components/UI/FrontendAnalytics';
import { getPublicRoutes } from '@/lib/publicData';
import { getAnalyticsSettings } from '@/lib/settings';

export const revalidate = 60; // Cache public layout for 60s (invalidated immediately on admin save)

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [activeRoutes, analytics] = await Promise.all([
    getPublicRoutes(),
    getAnalyticsSettings().catch(() => ({ gtmId: '', gaId: '', clarityId: '' })),
  ]);

  return (
    <>
      <FrontendAnalytics
        gtmId={analytics.gtmId}
        gaId={analytics.gaId}
        clarityId={analytics.clarityId}
      />
      <Header routes={activeRoutes as any} />
      <main className="flex-1 min-w-0 w-full overflow-x-clip">{children}</main>
      <Footer routes={activeRoutes as any} />
      <CheckoutModal />
    </>
  );
}
