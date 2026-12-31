import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import Review from '@/models/Review';
import Product from '@/models/Product';
import { getAdminSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

async function syncProductRating(productObjectId) {
  const stats = await Review.aggregate([
    { $match: { productId: productObjectId } },
    {
      $group: {
        _id: '$productId',
        avgRating: { $avg: '$rating' },
        reviewCount: { $sum: 1 },
      },
    },
  ]);

  const avgRating =
    stats.length > 0 ? Math.round(stats[0].avgRating * 10) / 10 : 0;
  const reviewCount = stats.length > 0 ? stats[0].reviewCount : 0;

  await Product.findByIdAndUpdate(productObjectId, {
    $set: { avgRating, reviewCount },
  });

  return { avgRating, reviewCount };
}

export async function GET(_request, { params }) {
  try {
    const { id } = await Promise.resolve(params);
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Invalid product ID.' }, { status: 400 });
    }

    await connectDB();
    const productObjectId = new mongoose.Types.ObjectId(id);

    const reviews = await Review.find({ productId: productObjectId })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let sum = 0;
    for (const r of reviews) {
      const star = Math.max(1, Math.min(5, Math.round(Number(r.rating) || 5)));
      breakdown[star] += 1;
      sum += star;
    }

    const reviewCount = reviews.length;
    const avgRating =
      reviewCount > 0 ? Math.round((sum / reviewCount) * 10) / 10 : 0;

    return NextResponse.json(
      {
        avgRating,
        reviewCount,
        breakdown,
        reviews: reviews.map((r) => ({
          _id: r._id.toString(),
          customerName: r.customerName,
          rating: r.rating,
          comment: r.comment || '',
          createdAt: r.createdAt ? new Date(r.createdAt).toISOString() : null,
        })),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('GET /api/products/[id]/reviews error:', error);
    return NextResponse.json(
      { error: 'Failed to load reviews.' },
      { status: 500 }
    );
  }
}

export async function POST(request, { params }) {
  try {
    const { id } = await Promise.resolve(params);
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Invalid product ID.' }, { status: 400 });
    }

    const body = await request.json();
    const customerName = String(body.customerName || '').trim().slice(0, 60);
    const rating = Math.round(Number(body.rating));
    const comment = String(body.comment || '').trim().slice(0, 500);

    if (customerName.length < 2) {
      return NextResponse.json(
        { error: 'Please enter your name (at least 2 characters).' },
        { status: 400 }
      );
    }

    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      return NextResponse.json(
        { error: 'Please select a star rating between 1 and 5.' },
        { status: 400 }
      );
    }

    await connectDB();
    const productExists = await Product.exists({ _id: id });
    if (!productExists) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }

    const productObjectId = new mongoose.Types.ObjectId(id);
    const created = await Review.create({
      productId: productObjectId,
      customerName,
      rating,
      comment,
    });

    const summary = await syncProductRating(productObjectId);

    return NextResponse.json(
      {
        review: {
          _id: created._id.toString(),
          customerName: created.customerName,
          rating: created.rating,
          comment: created.comment,
          createdAt: created.createdAt.toISOString(),
        },
        avgRating: summary.avgRating,
        reviewCount: summary.reviewCount,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/products/[id]/reviews error:', error);
    return NextResponse.json(
      { error: 'Could not submit review. Please try again.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request, { params }) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized. Admin login required.' },
        { status: 401 }
      );
    }

    const { id } = await Promise.resolve(params);
    const { searchParams } = new URL(request.url);
    const reviewId = String(searchParams.get('reviewId') || '').trim();

    if (
      !mongoose.Types.ObjectId.isValid(id) ||
      !mongoose.Types.ObjectId.isValid(reviewId)
    ) {
      return NextResponse.json({ error: 'Invalid ID.' }, { status: 400 });
    }

    await connectDB();
    await Review.findOneAndDelete({ _id: reviewId, productId: id });
    const summary = await syncProductRating(new mongoose.Types.ObjectId(id));

    return NextResponse.json(
      { deletedId: reviewId, ...summary },
      { status: 200 }
    );
  } catch (error) {
    console.error('DELETE /api/products/[id]/reviews error:', error);
    return NextResponse.json(
      { error: 'Failed to delete review.' },
      { status: 500 }
    );
  }
}
