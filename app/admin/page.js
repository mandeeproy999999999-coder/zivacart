import { getAdminSession } from '@/lib/auth';
import { getStoreSettings } from '@/lib/getStoreSettings';
import AdminDashboard from '@/components/AdminDashboard';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Admin Panel',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminPage() {
  const [session, initialSettings] = await Promise.all([
    getAdminSession(),
    getStoreSettings(),
  ]);

  return (
    <AdminDashboard
      initialAuthenticated={Boolean(session)}
      initialSettings={initialSettings}
    />
  );
}
