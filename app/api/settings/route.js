import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { connectDB } from '@/lib/mongodb';
import StoreSettings, {
  STORE_SETTINGS_KEY,
  DEFAULT_STORE_SETTINGS,
} from '@/models/StoreSettings';
import {
  getStoreSettings,
  serializeStoreSettings,
} from '@/lib/getStoreSettings';
import { getAdminSession } from '@/lib/auth';
import { deleteFromCloudinary } from '@/lib/cloudinary';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const settings = await getStoreSettings();
    return NextResponse.json({ settings }, { status: 200 });
  } catch (error) {
    console.error('GET /api/settings error:', error);
    return NextResponse.json(
      { error: 'Failed to load store settings.' },
      { status: 500 }
    );
  }
}

export async function PUT(request) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized. Please log in to the admin panel.' },
        { status: 401 }
      );
    }

    const body = await request.json();
    await connectDB();

    let existing = await StoreSettings.findOne({ key: STORE_SETTINGS_KEY });
    if (!existing) {
      existing = await StoreSettings.create(DEFAULT_STORE_SETTINGS);
    }

    const updates = {};

    if (body.storeName !== undefined) {
      const storeName = String(body.storeName).trim();
      if (!storeName) {
        return NextResponse.json(
          { error: 'Store Name cannot be empty.' },
          { status: 400 }
        );
      }
      updates.storeName = storeName.slice(0, 80);
    }

    if (body.tagline !== undefined) {
      updates.tagline = String(body.tagline).trim().slice(0, 120);
    }

    if (body.description !== undefined) {
      updates.description = String(body.description).trim().slice(0, 300);
    }

    if (body.announcementText !== undefined) {
      updates.announcementText = String(body.announcementText).trim().slice(0, 180);
    }

    if (body.announcementSize !== undefined) {
      updates.announcementSize = ['sm', 'md', 'lg'].includes(body.announcementSize)
        ? body.announcementSize
        : 'md';
    }

    if (body.announcementStyle !== undefined) {
      updates.announcementStyle = ['glow', 'festive', 'ribbon'].includes(
        body.announcementStyle
      )
        ? body.announcementStyle
        : 'glow';
    }

    if (body.themeType !== undefined) {
      updates.themeType = body.themeType === 'gradient' ? 'gradient' : 'solid';
    }

    if (body.primaryColor !== undefined) {
      const hex = String(body.primaryColor).trim();
      if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) {
        return NextResponse.json(
          { error: 'Primary theme color must be a valid hex code (e.g., #880E4F).' },
          { status: 400 }
        );
      }
      updates.primaryColor = hex;
    }

    if (body.secondaryColor !== undefined) {
      const hex = String(body.secondaryColor).trim();
      if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) {
        return NextResponse.json(
          { error: 'Secondary gradient color must be a valid hex code (e.g., #E91E63).' },
          { status: 400 }
        );
      }
      updates.secondaryColor = hex;
    }

    if (body.gradientAngle !== undefined) {
      const angle = Number(body.gradientAngle);
      if (Number.isFinite(angle)) {
        updates.gradientAngle = Math.max(0, Math.min(360, Math.round(angle)));
      }
    }

    if (body.showBanner !== undefined) {
      updates.showBanner = Boolean(body.showBanner);
    }

    if (body.whatsappNumber !== undefined) {
      updates.whatsappNumber = String(body.whatsappNumber).trim().slice(0, 30);
    }

    if (body.whatsappGreeting !== undefined) {
      const greeting = String(body.whatsappGreeting).trim();
      updates.whatsappGreeting =
        greeting.slice(0, 200) || DEFAULT_STORE_SETTINGS.whatsappGreeting;
    }

    if (body.deliveryCharge !== undefined) {
      const val = Number(body.deliveryCharge);
      if (!Number.isFinite(val) || val < 0) {
        return NextResponse.json(
          { error: 'Delivery charge must be 0 or higher.' },
          { status: 400 }
        );
      }
      updates.deliveryCharge = Math.round(val);
    }

    if (body.packagingCharge !== undefined) {
      const val = Number(body.packagingCharge);
      if (!Number.isFinite(val) || val < 0) {
        return NextResponse.json(
          { error: 'Packaging charge must be 0 or higher.' },
          { status: 400 }
        );
      }
      updates.packagingCharge = Math.round(val);
    }

    if (body.footerAbout !== undefined) {
      updates.footerAbout = String(body.footerAbout).trim().slice(0, 400);
    }

    if (body.contactPhone !== undefined) {
      updates.contactPhone = String(body.contactPhone).trim().slice(0, 30);
    }

    if (body.storeAddress !== undefined) {
      updates.storeAddress = String(body.storeAddress).trim().slice(0, 300);
    }

    if (body.copyrightText !== undefined) {
      updates.copyrightText = String(body.copyrightText).trim().slice(0, 140);
    }

    const oldLogoPublicId = existing.logoPublicId;
    if (body.logoUrl !== undefined) {
      updates.logoUrl = String(body.logoUrl || '').trim();
      updates.logoPublicId = String(body.logoPublicId || '').trim();
      if (oldLogoPublicId && oldLogoPublicId !== updates.logoPublicId) {
        deleteFromCloudinary(oldLogoPublicId).catch((err) =>
          console.error('Old logo Cloudinary cleanup warning:', err)
        );
      }
    }

    const oldBannerPublicId = existing.bannerPublicId;
    if (body.bannerUrl !== undefined) {
      updates.bannerUrl = String(body.bannerUrl || '').trim();
      updates.bannerPublicId = String(body.bannerPublicId || '').trim();
      if (oldBannerPublicId && oldBannerPublicId !== updates.bannerPublicId) {
        deleteFromCloudinary(oldBannerPublicId).catch((err) =>
          console.error('Old banner Cloudinary cleanup warning:', err)
        );
      }
    }

    const updated = await StoreSettings.findOneAndUpdate(
      { key: STORE_SETTINGS_KEY },
      { $set: updates },
      { new: true, runValidators: true }
    ).lean();

    revalidatePath('/', 'layout');

    return NextResponse.json(
      { settings: serializeStoreSettings(updated) },
      { status: 200 }
    );
  } catch (error) {
    console.error('PUT /api/settings error:', error);
    return NextResponse.json(
      { error: 'Failed to save store settings.' },
      { status: 500 }
    );
  }
}
