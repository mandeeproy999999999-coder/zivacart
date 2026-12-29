import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import TempCart from '@/models/TempCart';
import { getStoreSettings } from '@/lib/getStoreSettings';
import { calculateOrderCharges } from '@/lib/constants';

export const dynamic = 'force-dynamic';

const SLUG_CHARS = 'abcdefghjkmnpqrstuvwxyz23456789';

function generateSlug(length = 6) {
  const bytes = crypto.randomBytes(length);
  let slug = '';
  for (let i = 0; i < length; i++) {
    slug += SLUG_CHARS[bytes[i] % SLUG_CHARS.length];
  }
  return slug;
}

function sanitizeLocationUrl(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (
    trimmed.startsWith('https://www.google.com/maps?q=') ||
    trimmed.startsWith('https://maps.google.com/?q=')
  ) {
    return trimmed.slice(0, 200);
  }
  return null;
}

export async function POST(request) {
  try {
    const body = await request.json();
    const rawItems = Array.isArray(body.items) ? body.items : [];

    if (rawItems.length === 0) {
      return NextResponse.json(
        { error: 'Your cart is empty.' },
        { status: 400 }
      );
    }

    const locationUrl = sanitizeLocationUrl(body.locationUrl);
    if (!locationUrl) {
      return NextResponse.json(
        {
          error:
            'Live GPS location is required to place an order. Please enable location access and try again.',
        },
        { status: 400 }
      );
    }

    const items = rawItems
      .map((item) => ({
        productId: String(item.productId || item._id || ''),
        title: String(item.title || '').trim(),
        size: String(item.size || 'Standard').trim() || 'Standard',
        price: Number(item.price),
        imageUrl: String(item.imageUrl || '').trim(),
        quantity: Math.min(99, Math.max(1, Math.floor(Number(item.quantity) || 1))),
      }))
      .filter(
        (item) =>
          item.productId &&
          item.title &&
          item.imageUrl &&
          Number.isFinite(item.price) &&
          item.price >= 0
      );

    if (items.length === 0) {
      return NextResponse.json(
        { error: 'No valid cart items provided.' },
        { status: 400 }
      );
    }

    await connectDB();
    const settings = await getStoreSettings();

    const rawSubtotal = items.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );

    // Server-side enforcement: above ₹499 -> Delivery & Packaging are FREE
    const { subtotal, deliveryCharge, packagingCharge, grandTotal } =
      calculateOrderCharges(
        rawSubtotal,
        settings.deliveryCharge,
        settings.packagingCharge
      );

    let savedCart = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const slug = generateSlug(6);
      try {
        savedCart = await TempCart.create({
          slug,
          items,
          subtotal,
          deliveryCharge,
          packagingCharge,
          grandTotal,
          totalAmount: grandTotal,
          locationUrl,
          isSent: false,
          sentAt: null,
        });
        break;
      } catch (err) {
        if (err?.code === 11000) continue;
        throw err;
      }
    }

    if (!savedCart) {
      return NextResponse.json(
        { error: 'Could not generate order link. Please retry.' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        slug: savedCart.slug,
        subtotal: savedCart.subtotal,
        deliveryCharge: savedCart.deliveryCharge,
        packagingCharge: savedCart.packagingCharge,
        grandTotal: savedCart.grandTotal,
        totalAmount: savedCart.grandTotal,
        locationUrl: savedCart.locationUrl,
        isSent: savedCart.isSent,
        createdAt: savedCart.createdAt,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/cart error:', error);
    return NextResponse.json(
      { error: 'Failed to save cart snapshot. Please try again.' },
      { status: 500 }
    );
  }
}
