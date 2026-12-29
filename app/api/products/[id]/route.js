import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import Product, { normalizeProduct } from '@/models/Product';
import { getAdminSession } from '@/lib/auth';
import {
  deleteFromCloudinary,
  extractCloudinaryPublicId,
} from '@/lib/cloudinary';
import { MAX_PRODUCT_IMAGES } from '@/lib/constants';

export const dynamic = 'force-dynamic';

function collectProductPublicIds(productDoc) {
  const ids = new Set();
  if (!productDoc) return ids;

  const primaryId =
    String(productDoc.imagePublicId || '').trim() ||
    extractCloudinaryPublicId(productDoc.imageUrl);
  if (primaryId) ids.add(primaryId);

  if (Array.isArray(productDoc.images)) {
    for (const img of productDoc.images) {
      const pubId =
        String(img?.publicId || '').trim() ||
        extractCloudinaryPublicId(img?.url);
      if (pubId) ids.add(pubId);
    }
  }
  return ids;
}

function parseAndValidateVariants(rawVariants) {
  if (!Array.isArray(rawVariants) || rawVariants.length === 0) {
    return { variants: null, error: 'At least one size variant is required.' };
  }

  const seen = new Set();
  const cleaned = [];

  for (const item of rawVariants) {
    const size = String(item?.size || '').trim();
    const stock = Math.floor(Number(item?.stock));

    if (!size) {
      return { variants: null, error: 'Every size row must have a size name.' };
    }
    if (size.length > 40) {
      return {
        variants: null,
        error: 'Size name cannot exceed 40 characters.',
      };
    }

    const key = size.toLowerCase();
    if (seen.has(key)) {
      return {
        variants: null,
        error: `Duplicate size "${size}" is not allowed in the same product.`,
      };
    }
    seen.add(key);

    if (!Number.isFinite(stock) || stock < 0) {
      return {
        variants: null,
        error: `Stock for "${size}" must be 0 or higher.`,
      };
    }

    cleaned.push({ size, stock });
  }

  return { variants: cleaned, error: null };
}

export async function GET(_request, { params }) {
  try {
    const { id } = await Promise.resolve(params);
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Invalid product ID.' }, { status: 400 });
    }

    await connectDB();
    const product = await Product.findById(id).lean();
    if (!product) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }

    return NextResponse.json({ product: normalizeProduct(product) });
  } catch (error) {
    console.error('GET /api/products/[id] error:', error);
    return NextResponse.json(
      { error: 'Failed to load product.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request, { params }) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    const { id } = await Promise.resolve(params);
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Invalid product ID.' }, { status: 400 });
    }

    const body = await request.json();
    await connectDB();

    const existing = await Product.findById(id);
    if (!existing) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }

    const updates = {};

    if (body.title !== undefined) {
      const title = String(body.title).trim();
      if (!title) {
        return NextResponse.json(
          { error: 'Product name cannot be empty.' },
          { status: 400 }
        );
      }
      updates.title = title;
    }

    if (body.category !== undefined) {
      const category = String(body.category).trim();
      if (!category || category.length > 50) {
        return NextResponse.json(
          { error: 'Please select a valid product category.' },
          { status: 400 }
        );
      }
      updates.category = category;
    }

    if (body.price !== undefined) {
      const price = Number(body.price);
      if (!Number.isFinite(price) || price <= 0) {
        return NextResponse.json(
          { error: 'Selling price must be greater than 0.' },
          { status: 400 }
        );
      }
      updates.price = price;
    }

    if (body.mrp !== undefined) {
      const effectivePrice = updates.price ?? existing.price;
      if (body.mrp === '' || body.mrp === null) {
        updates.mrp = null;
      } else {
        const mrp = Number(body.mrp);
        if (!Number.isFinite(mrp) || mrp < 0) {
          return NextResponse.json(
            { error: 'MRP must be a valid number.' },
            { status: 400 }
          );
        }
        updates.mrp = mrp > effectivePrice ? mrp : null;
      }
    }

    if (body.description !== undefined) {
      updates.description = String(body.description).trim();
    }

    if (body.variants !== undefined) {
      const { variants, error: variantError } = parseAndValidateVariants(
        body.variants
      );
      if (variantError) {
        return NextResponse.json({ error: variantError }, { status: 400 });
      }
      updates.variants = variants;
      const totalStock = variants.reduce((sum, v) => sum + v.stock, 0);
      updates.inStock = totalStock > 0;
    } else if (body.inStock !== undefined) {
      const nextInStock = Boolean(body.inStock);
      updates.inStock = nextInStock;
      const normalized = normalizeProduct(existing);
      const totalStock = normalized.variants.reduce((sum, v) => sum + v.stock, 0);
      if (nextInStock && totalStock === 0) {
        updates.variants = normalized.variants.map((v) => ({
          size: v.size,
          stock: 10,
        }));
      }
    }

    // Multi-image update with guaranteed Cloudinary cleanup for removed photos
    if (Array.isArray(body.images)) {
      const cleanedImages = body.images
        .filter((img) => img && typeof img.url === 'string' && img.url.trim())
        .slice(0, MAX_PRODUCT_IMAGES)
        .map((img) => {
          const url = img.url.trim();
          const publicId =
            String(img.publicId || '').trim() ||
            extractCloudinaryPublicId(url);
          return { url, publicId };
        });

      if (cleanedImages.length === 0) {
        return NextResponse.json(
          { error: 'At least one product photo is required.' },
          { status: 400 }
        );
      }

      const oldPublicIds = collectProductPublicIds(existing);
      const newPublicIds = new Set(
        cleanedImages.map((img) => img.publicId).filter(Boolean)
      );

      const removedIds = Array.from(oldPublicIds).filter(
        (oldId) => !newPublicIds.has(oldId)
      );

      if (removedIds.length > 0) {
        await Promise.allSettled(
          removedIds.map((oldId) =>
            deleteFromCloudinary(oldId).catch((err) =>
              console.error('Old Cloudinary image cleanup failed:', err)
            )
          )
        );
      }

      updates.images = cleanedImages;
      updates.imageUrl = cleanedImages[0].url;
      updates.imagePublicId = cleanedImages[0].publicId;
    } else if (body.imageUrl && body.imageUrl !== existing.imageUrl) {
      const oldPublicIds = collectProductPublicIds(existing);
      const nextUrl = String(body.imageUrl).trim();
      const nextPublicId =
        String(body.imagePublicId || '').trim() ||
        extractCloudinaryPublicId(nextUrl);

      updates.imageUrl = nextUrl;
      updates.imagePublicId = nextPublicId;
      updates.images = [{ url: nextUrl, publicId: nextPublicId }];

      const removedIds = Array.from(oldPublicIds).filter(
        (oldId) => oldId !== nextPublicId
      );
      if (removedIds.length > 0) {
        await Promise.allSettled(
          removedIds.map((oldId) =>
            deleteFromCloudinary(oldId).catch((err) =>
              console.error('Old Cloudinary image cleanup failed:', err)
            )
          )
        );
      }
    }

    const updated = await Product.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    }).lean();

    return NextResponse.json({ product: normalizeProduct(updated) });
  } catch (error) {
    console.error('PATCH /api/products/[id] error:', error);
    return NextResponse.json(
      { error: 'Failed to update product.' },
      { status: 500 }
    );
  }
}

export async function DELETE(_request, { params }) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    const { id } = await Promise.resolve(params);
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Invalid product ID.' }, { status: 400 });
    }

    await connectDB();
    const product = await Product.findById(id);
    if (!product) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }

    // Delete EVERY Cloudinary image belonging to this product (using publicId or URL fallback)
    const publicIdsToDelete = collectProductPublicIds(product);

    const deletionResults = await Promise.allSettled(
      Array.from(publicIdsToDelete).map((pubId) =>
        deleteFromCloudinary(pubId).catch((cloudErr) => {
          console.error(`Cloudinary delete warning for ${pubId}:`, cloudErr);
          return { result: 'error', publicId: pubId };
        })
      )
    );

    await Product.findByIdAndDelete(id);

    return NextResponse.json({
      deleted: true,
      id,
      deletedImagesCount: deletionResults.length,
    });
  } catch (error) {
    console.error('DELETE /api/products/[id] error:', error);
    return NextResponse.json(
      { error: 'Failed to delete product.' },
      { status: 500 }
    );
  }
}
