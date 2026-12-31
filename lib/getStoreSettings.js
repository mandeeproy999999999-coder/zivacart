import { cache } from 'react';
import { connectDB } from '@/lib/mongodb';
import StoreSettings, {
  STORE_SETTINGS_KEY,
  DEFAULT_STORE_SETTINGS,
} from '@/models/StoreSettings';

export function getSiteUrl() {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : 'http://localhost:3000');
  return raw.replace(/\/+$/, '');
}

/**
 * Returns a WhatsApp-guaranteed 1200x630 JPEG Open Graph image URL.
 */
export function getOgBannerUrl(bannerUrl, siteUrl = getSiteUrl()) {
  const cleanBanner = String(bannerUrl || '').trim();
  if (!cleanBanner) {
    return `${siteUrl}/banner.jpg`;
  }

  if (
    cleanBanner.includes('res.cloudinary.com') &&
    cleanBanner.includes('/upload/')
  ) {
    if (cleanBanner.includes('/upload/w_1200,h_630,c_fill,f_jpg')) {
      return cleanBanner;
    }
    return cleanBanner.replace(
      '/upload/',
      '/upload/w_1200,h_630,c_fill,f_jpg,q_auto:good/'
    );
  }

  if (cleanBanner.startsWith('http://') || cleanBanner.startsWith('https://')) {
    return cleanBanner;
  }

  const normalizedPath = cleanBanner.startsWith('/')
    ? cleanBanner
    : `/${cleanBanner}`;
  return `${siteUrl}${normalizedPath}`;
}

export function serializeStoreSettings(doc) {
  const source = doc || {};
  const validSizes = ['sm', 'md', 'lg'];
  const validStyles = ['glow', 'festive', 'ribbon'];

  return {
    storeName: source.storeName || DEFAULT_STORE_SETTINGS.storeName,
    tagline: source.tagline || DEFAULT_STORE_SETTINGS.tagline,
    description: source.description || DEFAULT_STORE_SETTINGS.description,
    logoUrl: source.logoUrl || '',
    logoPublicId: source.logoPublicId || '',
    bannerUrl: source.bannerUrl || '',
    bannerPublicId: source.bannerPublicId || '',
    showBanner:
      source.showBanner !== undefined
        ? Boolean(source.showBanner)
        : DEFAULT_STORE_SETTINGS.showBanner,
    announcementText: source.announcementText || '',
    announcementSize: validSizes.includes(source.announcementSize)
      ? source.announcementSize
      : DEFAULT_STORE_SETTINGS.announcementSize,
    announcementStyle: validStyles.includes(source.announcementStyle)
      ? source.announcementStyle
      : DEFAULT_STORE_SETTINGS.announcementStyle,
    themeType: source.themeType === 'gradient' ? 'gradient' : 'solid',
    primaryColor: /^#[0-9A-Fa-f]{6}$/.test(source.primaryColor || '')
      ? source.primaryColor
      : DEFAULT_STORE_SETTINGS.primaryColor,
    secondaryColor: /^#[0-9A-Fa-f]{6}$/.test(source.secondaryColor || '')
      ? source.secondaryColor
      : DEFAULT_STORE_SETTINGS.secondaryColor,
    gradientAngle: Number.isFinite(Number(source.gradientAngle))
      ? Math.max(0, Math.min(360, Number(source.gradientAngle)))
      : DEFAULT_STORE_SETTINGS.gradientAngle,
    whatsappNumber: source.whatsappNumber || '',
    whatsappGreeting:
      source.whatsappGreeting || DEFAULT_STORE_SETTINGS.whatsappGreeting,
    deliveryCharge: Number.isFinite(Number(source.deliveryCharge))
      ? Math.max(0, Number(source.deliveryCharge))
      : DEFAULT_STORE_SETTINGS.deliveryCharge,
    packagingCharge: Number.isFinite(Number(source.packagingCharge))
      ? Math.max(0, Number(source.packagingCharge))
      : DEFAULT_STORE_SETTINGS.packagingCharge,
    footerAbout: source.footerAbout || DEFAULT_STORE_SETTINGS.footerAbout,
    contactPhone: source.contactPhone || '',
    storeAddress: source.storeAddress || '',
    copyrightText: source.copyrightText || DEFAULT_STORE_SETTINGS.copyrightText,
  };
}

/**
 * Fetches singleton StoreSettings from MongoDB (auto-seeding ZIVACART defaults
 * if missing). Wrapped in React cache() for per-request deduplication.
 */
export const getStoreSettings = cache(async () => {
  try {
    await connectDB();
    let doc = await StoreSettings.findOne({ key: STORE_SETTINGS_KEY }).lean();

    if (!doc) {
      try {
        const created = await StoreSettings.create(DEFAULT_STORE_SETTINGS);
        doc = created.toObject();
      } catch (err) {
        if (err?.code === 11000) {
          doc = await StoreSettings.findOne({ key: STORE_SETTINGS_KEY }).lean();
        } else {
          throw err;
        }
      }
    }

    return serializeStoreSettings(doc);
  } catch (error) {
    console.error('getStoreSettings fallback to defaults:', error);
    return serializeStoreSettings(DEFAULT_STORE_SETTINGS);
  }
});
