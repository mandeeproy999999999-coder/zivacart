import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import Category from '@/models/Category';
import { getAdminSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function PATCH(request, { params }) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized. Please log in to the admin panel.' },
        { status: 401 }
      );
    }

    const { id } = await Promise.resolve(params);
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { error: 'Invalid category ID.' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const rawDiscount = Number(body.discountPercent);
    if (!Number.isFinite(rawDiscount) || rawDiscount < 0 || rawDiscount > 90) {
      return NextResponse.json(
        { error: 'Category discount must be between 0% and 90%.' },
        { status: 400 }
      );
    }

    const discountPercent = Math.round(rawDiscount);

    await connectDB();
    const updated = await Category.findByIdAndUpdate(
      id,
      { $set: { discountPercent } },
      { new: true, runValidators: true }
    ).lean();

    if (!updated) {
      return NextResponse.json(
        { error: 'Category not found.' },
        { status: 404 }
      );
    }

    revalidatePath('/');

    return NextResponse.json(
      {
        category: {
          _id: updated._id.toString(),
          name: updated.name,
          discountPercent: updated.discountPercent || 0,
          createdAt: updated.createdAt
            ? new Date(updated.createdAt).toISOString()
            : null,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('PATCH /api/categories/[id] error:', error);
    return NextResponse.json(
      { error: 'Failed to update category discount.' },
      { status: 500 }
    );
  }
}

export async function DELETE(_request, { params }) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized. Please log in to the admin panel.' },
        { status: 401 }
      );
    }

    const { id } = await Promise.resolve(params);
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { error: 'Invalid category ID.' },
        { status: 400 }
      );
    }

    await connectDB();

    const totalCategories = await Category.countDocuments();
    if (totalCategories <= 1) {
      return NextResponse.json(
        { error: 'At least one category must remain in the store.' },
        { status: 400 }
      );
    }

    const deleted = await Category.findByIdAndDelete(id).lean();
    if (!deleted) {
      return NextResponse.json(
        { error: 'Category not found.' },
        { status: 404 }
      );
    }

    revalidatePath('/');

    return NextResponse.json({ deleted: true, id }, { status: 200 });
  } catch (error) {
    console.error('DELETE /api/categories/[id] error:', error);
    return NextResponse.json(
      { error: 'Failed to delete category.' },
      { status: 500 }
    );
  }
}
