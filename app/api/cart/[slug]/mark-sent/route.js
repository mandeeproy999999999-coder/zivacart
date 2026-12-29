import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import TempCart from '@/models/TempCart';
import Product, { normalizeProduct } from '@/models/Product';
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
      // Already marked sent — return idempotently without modifying stock again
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

    // Deduct stock per productId + variant.size (clamped at 0)
    for (const [productId, sizeMap] of deductionsByProduct.entries()) {
      const product = await Product.findById(productId);
      if (!product) continue;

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

    return NextResponse.json(
      {
        alreadySent: false,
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
      { error: 'Failed to mark order as sent.' },
      { status: 500 }
    );
  }
}
