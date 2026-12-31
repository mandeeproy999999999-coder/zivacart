import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import TempCart from '@/models/TempCart';
import Product, { normalizeProduct } from '@/models/Product';
import OrderRecord from '@/models/OrderRecord';
import { getAdminSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST(_request, { params }) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized. Admin login required.' },
        { status: 401 }
      );
    }

    const { slug } = await Promise.resolve(params);
    const cleanSlug = String(slug || '').trim().toLowerCase();

    if (!cleanSlug) {
      return NextResponse.json({ error: 'Invalid order link.' }, { status: 400 });
    }

    await connectDB();

    // Atomically flip isSent from false -> true to prevent double stock deduction
    const sentAt = new Date();
    const lockedCart = await TempCart.findOneAndUpdate(
      { slug: cleanSlug, isSent: { $ne: true } },
      { $set: { isSent: true, sentAt } },
      { new: true }
    );

    if (!lockedCart) {
      const existing = await TempCart.findOne({ slug: cleanSlug }).lean();
      if (!existing) {
        return NextResponse.json(
          { error: 'This order link has expired or does not exist.' },
          { status: 404 }
        );
      }
      // Already marked sent — return idempotently without modifying stock or analytics again
      return NextResponse.json(
        {
          alreadySent: true,
          cart: {
            slug: existing.slug,
            isSent: true,
            sentAt: existing.sentAt
              ? new Date(existing.sentAt).toISOString()
              : null,
          },
        },
        { status: 200 }
      );
    }

    // Group quantities by productId so multiple sizes of the same product update cleanly in one save
    const deductionsByProduct = new Map();
    const categoryByProductId = new Map();

    for (const item of lockedCart.items || []) {
      const pid = String(item.productId || '');
      if (!mongoose.Types.ObjectId.isValid(pid)) continue;
      const sizeKey = (String(item.size || 'Standard').trim() || 'Standard').toLowerCase();
      const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));

      if (!deductionsByProduct.has(pid)) {
        deductionsByProduct.set(pid, new Map());
      }
      const sizeMap = deductionsByProduct.get(pid);
      sizeMap.set(sizeKey, (sizeMap.get(sizeKey) || 0) + qty);
    }

    // Deduct stock per productId + variant.size (clamped at 0) and collect categories for analytics
    for (const [productId, sizeMap] of deductionsByProduct.entries()) {
      const product = await Product.findById(productId);
      if (!product) continue;

      categoryByProductId.set(productId, product.category || 'Uncategorized');

      const normalized = normalizeProduct(product);
      const updatedVariants = normalized.variants.map((variant) => {
        const key = variant.size.trim().toLowerCase();
        const deduct = sizeMap.get(key) || 0;
        return {
          size: variant.size,
          stock: Math.max(0, variant.stock - deduct),
        };
      });

      const remainingTotal = updatedVariants.reduce((sum, v) => sum + v.stock, 0);
      product.variants = updatedVariants;
      product.inStock = remainingTotal > 0;
      await product.save();
    }

    // Save permanent Hisaab / Analytics OrderRecord (idempotent by cartSlug)
    const recordItems = (lockedCart.items || []).map((item) => {
      const pid = String(item.productId || '');
      const unitPrice = Math.max(0, Number(item.price) || 0);
      const quantity = Math.max(1, Math.floor(Number(item.quantity) || 1));
      return {
        productId: pid,
        title: String(item.title || 'Product').trim(),
        category: categoryByProductId.get(pid) || 'Uncategorized',
        size: String(item.size || 'Standard').trim() || 'Standard',
        unitPrice,
        quantity,
        lineTotal: unitPrice * quantity,
        imageUrl: String(item.imageUrl || '').trim(),
      };
    });

    const totalUnits = recordItems.reduce((sum, it) => sum + it.quantity, 0);
    const itemsSubtotal = recordItems.reduce((sum, it) => sum + it.lineTotal, 0);
    const subtotal =
      lockedCart.subtotal !== undefined
        ? Math.max(0, Number(lockedCart.subtotal) || 0)
        : itemsSubtotal;
    const deliveryCharge = Math.max(0, Number(lockedCart.deliveryCharge) || 0);
    const packagingCharge = Math.max(0, Number(lockedCart.packagingCharge) || 0);
    const grandTotal =
      lockedCart.grandTotal !== undefined
        ? Math.max(0, Number(lockedCart.grandTotal) || 0)
        : subtotal + deliveryCharge + packagingCharge;

    await OrderRecord.findOneAndUpdate(
      { cartSlug: lockedCart.slug },
      {
        $setOnInsert: {
          cartSlug: lockedCart.slug,
          items: recordItems,
          totalUnits,
          subtotal,
          deliveryCharge,
          packagingCharge,
          grandTotal,
          locationUrl: lockedCart.locationUrl || null,
          completedAt: sentAt,
        },
      },
      { upsert: true, new: true }
    );

    return NextResponse.json(
      {
        alreadySent: false,
        analyticsRecorded: true,
        cart: {
          slug: lockedCart.slug,
          isSent: true,
          sentAt: lockedCart.sentAt.toISOString(),
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('POST /api/cart/[slug]/mark-sent error:', error);
    return NextResponse.json(
      { error: 'Failed to mark order as delivered.' },
      { status: 500 }
    );
  }
}
