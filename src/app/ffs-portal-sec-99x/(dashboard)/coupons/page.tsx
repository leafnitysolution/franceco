import { getCoupons } from '@/lib/coupons';
import { AdminCouponsClient } from '@/components/admin/AdminCouponsClient';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata = {
  title: 'Promo Coupons',
};

export default async function AdminCouponsPage() {
  const coupons = await getCoupons();

  return (
    <div className="space-y-8">
      <AdminCouponsClient initialCoupons={coupons} />
    </div>
  );
}
