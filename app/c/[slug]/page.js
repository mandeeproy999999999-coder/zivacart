import Link from 'next/link';
import Image from 'next/image';
import { ClockAlert, Store } from 'lucide-react';
import { connectDB } from '@/lib/mongodb';
import TempCart from '@/models/TempCart';
import OrderSummaryClient from '@/components/OrderSummaryClient';
import { CART_TTL_SECONDS } from '@/lib/constants';
import {
  getStoreSettings,
  getSiteUrl,
  getOgBannerUrl,
} from '@/lib/getStoreSettings';
import { getAdminSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  const { slug } = await Promise.resolve(params);
  const settings = await getStoreSettings();
  const siteUrl = getSiteUrl();
  const ogImageUrl = getOgBannerUrl(settings.bannerUrl, siteUrl);
  const pageTitle = `Order Summary — ${settings.storeName}`;
  const pageUrl = `${siteUrl}/c/${slug || ''}`;

  return {
    title: pageTitle,
    description: settings.description,
    openGraph: {
      title: pageTitle,
      description: settings.description,
      siteName: settings.storeName,
      type: 'website',
      url: pageUrl,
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
      title: pageTitle,
      description: settings.description,
      images: [ogImageUrl],
    },
  };
}

function ExpiredCartView({ settings }) {
  const storeName = settings?.storeName || 'ZIVACART';
  const logoSrc = settings?.logoUrl || '/logo.png';

  return (
    <div className="min-h-screen bg-[#F1F3F6] flex flex-col">
      <header
        className="text-white"
        style={{ backgroundColor: 'var(--brand-primary, #880E4F)' }}
      >
        <div className="max-w-lg mx-auto px-4 h-14 flex items-center gap-2">
          <div className="relative w-8 h-8 rounded-full bg-white p-0.5 shrink-0 overflow-hidden">
            <Image
              src={logoSrc}
              alt={storeName}
              fill
              sizes="32px"
              className="object-cover rounded-full"
            />
          </div>
          <span className="text-sm font-bold">{storeName}</span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-white border border-[#E0E0E0] rounded-lg p-6 text-center shadow-sm">
          <div className="w-14 h-14 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-3">
            <ClockAlert className="w-7 h-7" />
          </div>
          <h1 className="text-lg font-bold text-[#212121]">
            This cart link has expired
          </h1>
          <p className="text-sm text-gray-600 mt-1.5 leading-relaxed">
            Temporary WhatsApp cart links stay active for 10 hours. Browse the
            store to pick your items and create a fresh order link.
          </p>
          <Link
            href="/"
            style={{ backgroundColor: 'var(--brand-primary, #880E4F)' }}
            className="mt-5 w-full min-h-[48px] rounded hover:opacity-95 text-white text-sm font-bold flex items-center justify-center gap-2 transition-opacity"
          >
            <Store className="w-4 h-4" />
            Browse Store
          </Link>
        </div>
      </main>
    </div>
  );
}

export default async function SharedCartPage({ params }) {
  const { slug } = await Promise.resolve(params);
  const cleanSlug = String(slug || '').trim().toLowerCase();
  const [settings, adminSession] = await Promise.all([
    getStoreSettings(),
    getAdminSession(),
  ]);

  if (!cleanSlug) {
    return <ExpiredCartView settings={settings} />;
  }

  let cartDoc = null;
  try {
    await connectDB();
    cartDoc = await TempCart.findOne({ slug: cleanSlug }).lean();
  } catch (error) {
    console.error('SharedCartPage DB error:', error);
    return <ExpiredCartView settings={settings} />;
  }

  if (!cartDoc) {
    return <ExpiredCartView settings={settings} />;
  }

  const ageMs = Date.now() - new Date(cartDoc.createdAt).getTime();
  if (ageMs > CART_TTL_SECONDS * 1000) {
    return <ExpiredCartView settings={settings} />;
  }

  const itemsSubtotal = cartDoc.items.reduce(
    (sum, item) => sum + Number(item.price) * Number(item.quantity),
    0
  );
  const subtotal =
    cartDoc.subtotal !== undefined ? Number(cartDoc.subtotal) : itemsSubtotal;
  const deliveryCharge =
    cartDoc.deliveryCharge !== undefined ? Number(cartDoc.deliveryCharge) : 0;
  const packagingCharge =
    cartDoc.packagingCharge !== undefined ? Number(cartDoc.packagingCharge) : 0;
  const grandTotal =
    cartDoc.grandTotal !== undefined
      ? Number(cartDoc.grandTotal)
      : Number(cartDoc.totalAmount ?? subtotal + deliveryCharge + packagingCharge);

  const serializedCart = {
    slug: cartDoc.slug,
    subtotal,
    deliveryCharge,
    packagingCharge,
    grandTotal,
    locationUrl: cartDoc.locationUrl || null,
    isSent: Boolean(cartDoc.isSent),
    sentAt: cartDoc.sentAt ? new Date(cartDoc.sentAt).toISOString() : null,
    createdAt: new Date(cartDoc.createdAt).toISOString(),
    items: cartDoc.items.map((item) => ({
      productId: item.productId,
      title: item.title,
      size: item.size || 'Standard',
      price: item.price,
      imageUrl: item.imageUrl,
      quantity: item.quantity,
    })),
  };

  return (
    <OrderSummaryClient
      cart={serializedCart}
      settings={settings}
      isAdmin={Boolean(adminSession)}
    />
  );
}
