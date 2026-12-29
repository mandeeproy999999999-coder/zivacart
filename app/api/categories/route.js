import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import Category, { getOrSeedCategories } from '@/models/Category';
import { getAdminSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function GET() {
  try {
    await connectDB();
    const categories = await getOrSeedCategories();
    return NextResponse.json({ categories }, { status: 200 });
  } catch (error) {
    console.error('GET /api/categories error:', error);
    return NextResponse.json(
      { error: 'Failed to load categories.' },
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
    const name = String(body.name || '').trim().replace(/\s+/g, ' ');

    if (!name) {
      return NextResponse.json(
        { error: 'Category name cannot be empty.' },
        { status: 400 }
      );
    }

    if (name.length > 50) {
      return NextResponse.json(
        { error: 'Category name cannot exceed 50 characters.' },
        { status: 400 }
      );
    }

    if (name.toLowerCase() === 'all') {
      return NextResponse.json(
        { error: '"All" is reserved for the storefront filter.' },
        { status: 400 }
      );
    }

    await connectDB();

    // Ensure defaults exist before inserting a new category into an empty DB
    await getOrSeedCategories();

    // Prevent case-insensitive duplicates
    const existing = await Category.findOne({
      name: { $regex: new RegExp(`^${escapeRegex(name)}$`, 'i') },
    }).lean();

    if (existing) {
      return NextResponse.json(
        { error: `Category "${existing.name}" already exists.` },
        { status: 409 }
      );
    }

    const created = await Category.create({ name });

    return NextResponse.json(
      {
        category: {
          _id: created._id.toString(),
          name: created.name,
          createdAt: created.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (error?.code === 11000) {
      return NextResponse.json(
        { error: 'That category already exists.' },
        { status: 409 }
      );
    }
    console.error('POST /api/categories error:', error);
    return NextResponse.json(
      { error: 'Failed to create category.' },
      { status: 500 }
    );
  }
}
