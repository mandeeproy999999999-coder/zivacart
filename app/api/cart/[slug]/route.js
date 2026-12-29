import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import TempCart from '@/models/TempCart';
import { CART_TTL_SECONDS } from '@/lib/constants';

export const dynamic = 'force-dynamic';

export async function GET(_request, { params }) {
  try {
    const { slug } = await Promise.resolve(params);
    const cleanSlug = String(slug || '').trim().toLowerCase();

    if (!cleanSlug || cleanSlug.length > 16) {
      return NextResponse.json(
        { error: 'This cart link has expired.', expired: true },
        { status: 404 }
      );
    }

    await connectDB();
    const cart = await TempCart.findOne({ slug: cleanSlug }).lean();

    if (!cart) {
      return NextResponse.json(
        { error: 'This cart link has expired.', expired: true },
        { status: 404 }
      );
    }

    const ageMs = Date.now() - new Date(cart.createdAt).getTime();
    if (ageMs > CART_TTL_SECONDS * 1000) {
      return NextResponse.json(
        { error: 'This cart link has expired.', expired: true },
        { status: 404 }
      );
    }

    const itemsSubtotal = cart.items.reduce(
      (sum, item) => sum + Number(item.price) * Number(item.quantity),
      0
    );
    const subtotal =
      cart.subtotal !== undefined ? Number(cart.subtotal) : itemsSubtotal;
    const deliveryCharge =
      cart.deliveryCharge !== undefined ? Number(cart.deliveryCharge) : 0;
    const packagingCharge =
      cart.packagingCharge !== undefined ? Number(cart.packagingCharge) : 0;
    const grandTotal =
      cart.grandTotal !== undefined
        ? Number(cart.grandTotal)
        : Number(cart.totalAmount ?? subtotal + deliveryCharge + packagingCharge);

    return NextResponse.json({
      cart: {
        slug: cart.slug,
        items: cart.items.map((item) => ({
          productId: item.productId,
          title: item.title,
          size: item.size || 'Standard',
          price: item.price,
          imageUrl: item.imageUrl,
          quantity: item.quantity,
        })),
        subtotal,
        deliveryCharge,
        packagingCharge,
        grandTotal,
        totalAmount: grandTotal,
        locationUrl: cart.locationUrl || null,
        isSent: Boolean(cart.isSent),
        sentAt: cart.sentAt ? new Date(cart.sentAt).toISOString() : null,
        createdAt: cart.createdAt,
        expiresAt: new Date(
          new Date(cart.createdAt).getTime() + CART_TTL_SECONDS * 1000
        ).toISOString(),
      },
    });
  } catch (error) {
    console.error('GET /api/cart/[slug] error:', error);
    return NextResponse.json(
      { error: 'Failed to load cart summary.' },
      { status: 500 }
    );
  }
}
