import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { uploadBufferToCloudinary } from '@/lib/cloudinary';

export const dynamic = 'force-dynamic';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5MB safety cap
const ALLOWED_TYPES = new Set(['product', 'logo', 'banner']);

export async function POST(request) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized. Please log in first.' },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('file');
    const rawType = String(formData.get('type') || 'product').trim().toLowerCase();
    const uploadType = ALLOWED_TYPES.has(rawType) ? rawType : 'product';

    if (!file || typeof file === 'string') {
      return NextResponse.json(
        { error: 'No image file received.' },
        { status: 400 }
      );
    }

    if (!file.type || !file.type.startsWith('image/')) {
      return NextResponse.json(
        { error: 'Only image files are allowed.' },
        { status: 400 }
      );
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: 'Image is too large. Maximum size is 5MB.' },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const { imageUrl, imagePublicId } = await uploadBufferToCloudinary(
      buffer,
      uploadType
    );

    return NextResponse.json({ imageUrl, imagePublicId }, { status: 201 });
  } catch (error) {
    console.error('POST /api/upload error:', error);
    return NextResponse.json(
      { error: 'Photo upload failed. Please check Cloudinary settings and try again.' },
      { status: 500 }
    );
  }
}
