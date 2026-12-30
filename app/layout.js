import { Inter } from 'next/font/google';
import './globals.css';
import { CartProvider } from '@/context/CartContext';
import {
  getStoreSettings,
  getSiteUrl,
  getOgBannerUrl,
} from '@/lib/getStoreSettings';
import { getBrandBackground } from '@/lib/constants';

export const dynamic = 'force-dynamic';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
});

export async function generateMetadata() {
  const settings = await getStoreSettings();
  const siteUrl = getSiteUrl();
  const ogImageUrl = getOgBannerUrl(settings.bannerUrl, siteUrl);
  const fullTitle = settings.tagline
    ? `${settings.storeName} — ${settings.tagline}`
    : settings.storeName;

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: fullTitle,
      template: `%s — ${settings.storeName}`,
    },
    description: settings.description,
    icons: {
      icon: settings.logoUrl || '/logo.png',
      apple: '/icon-192.png',
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: 'default',
      title: settings.storeName,
    },
    openGraph: {
      title: fullTitle,
      description: settings.description,
      siteName: settings.storeName,
      type: 'website',
      url: siteUrl,
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: settings.storeName,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description: settings.description,
      images: [ogImageUrl],
    },
  };
}

export async function generateViewport() {
  const settings = await getStoreSettings();
  return {
    width: 'device-width',
    initialScale: 1,
    maximumScale: 5,
    themeColor: settings.primaryColor || '#880E4F',
  };
}

export default async function RootLayout({ children }) {
  const settings = await getStoreSettings();
  const brandBg = getBrandBackground(settings);

  return (
    <html
      lang="en"
      className={inter.variable}
      style={{
        '--brand-primary': settings.primaryColor || '#880E4F',
        '--brand-secondary': settings.secondaryColor || '#E91E63',
        '--brand-bg': brandBg,
      }}
    >
      <body className="font-sans bg-[#F1F3F6] text-[#212121] antialiased min-h-screen">
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
