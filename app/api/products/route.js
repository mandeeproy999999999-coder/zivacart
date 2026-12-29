import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import Product, { normalizeProduct } from '@/models/Product';
import { getAdminSession } from '@/lib/auth';
import { MAX_PRODUCT_IMAGES } from '@/lib/constants';

export const dynamic = 'force-dynamic';

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseAndValidateVariants(rawVariants) {
  if (!Array.isArray(rawVariants) || rawVariants.length === 0) {
    return { variants: [{ size: 'Standard', stock: 10 }], error: null };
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

function parseAndValidateImages(rawImages, fallbackUrl, fallbackPublicId) {
  let list = [];
  if (Array.isArray(rawImages) && rawImages.length > 0) {
    list = rawImages
      .filter((img) => img && typeof img.url === 'string' && img.url.trim())
      .slice(0, MAX_PRODUCT_IMAGES)
      .map((img) => ({
        url: img.url.trim(),
        publicId: String(img.publicId || '').trim(),
      }));
  } else if (fallbackUrl && String(fallbackUrl).trim()) {
    list = [
      {
        url: String(fallbackUrl).trim(),
        publicId: String(fallbackPublicId || '').trim(),
      },
    ];
  }

  if (list.length === 0) {
    return { images: null, error: 'Please upload at least one product photo.' };
  }

  return { images: list, error: null };
}

export async function GET(request) {
  try {
    await connectDB();

    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category')?.trim();
    const size = searchParams.get('size')?.trim();
    const search = searchParams.get('search')?.trim();
    const includeAll = searchParams.get('all') === 'true';

    const query = {};

    if (category && category !== 'All') {
      query.category = category;
    }

    if (size && size !== 'All') {
      query['variants.size'] = size;
    }

    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      query.$or = [
        { title: regex },
        { category: regex },
        { description: regex },
        { 'variants.size': regex },
      ];
    }

    const sortOrder = includeAll
      ? { createdAt: -1 }
      : { inStock: -1, createdAt: -1 };

    const products = await Product.find(query).sort(sortOrder).lean();
    const serialized = products.map((p) => normalizeProduct(p));

    return NextResponse.json({ products: serialized }, { status: 200 });
  } catch (error) {
    console.error('GET /api/products error:', error);
    return NextResponse.json(
      { error: 'Failed to load products. Please try again.' },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized. Please log in to the admin panel.' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const title = body.title?.trim();
    const category = body.category?.trim();
    const price = Number(body.price);
    const mrp =
      body.mrp !== undefined && body.mrp !== null && body.mrp !== ''
        ? Number(body.mrp)
        : null;
    const description = body.description?.trim() || '';

    if (!title) {
      return NextResponse.json(
        { error: 'Product name is required.' },
        { status: 400 }
      );
    }

    if (!category || category.length > 50) {
      return NextResponse.json(
        { error: 'Please select a valid product category.' },
        { status: 400 }
      );
    }

    if (!Number.isFinite(price) || price <= 0) {
      return NextResponse.json(
        { error: 'Please enter a valid selling price.' },
        { status: 400 }
      );
    }

    if (mrp !== null && (!Number.isFinite(mrp) || mrp < 0)) {
      return NextResponse.json(
        { error: 'MRP must be a valid number.' },
        { status: 400 }
      );
    }

    const { images, error: imageError } = parseAndValidateImages(
      body.images,
      body.imageUrl,
      body.imagePublicId
    );
    if (imageError) {
      return NextResponse.json({ error: imageError }, { status: 400 });
    }

    const { variants, error: variantError } = parseAndValidateVariants(
      body.variants
    );
    if (variantError) {
      return NextResponse.json({ error: variantError }, { status: 400 });
    }

    const totalStock = variants.reduce((sum, v) => sum + v.stock, 0);
    const inStock = totalStock > 0;

    await connectDB();

    const created = await Product.create({
      title,
      category,
      price,
      mrp: mrp && mrp > price ? mrp : null,
      description,
      imageUrl: images[0].url,
      imagePublicId: images[0].publicId,
      images,
      variants,
      inStock,
    });

    return NextResponse.json(
      { product: normalizeProduct(created) },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/products error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to publish product.' },
      { status: 500 }
    );
  }
}
