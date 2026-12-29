import { getStoreSettings } from '@/lib/getStoreSettings';

export const dynamic = 'force-dynamic';

export default async function manifest() {
  const settings = await getStoreSettings();
  const shortName = (settings.storeName || 'ZIVACART').slice(0, 16);

  return {
    name: `${settings.storeName} — ${settings.tagline}`,
    short_name: shortName,
    description: settings.description,
    start_url: '/admin',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#F1F3F6',
    theme_color: settings.primaryColor || '#880E4F',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any maskable',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any maskable',
      },
    ],
  };
}
