import mongoose from 'mongoose';

export const STORE_SETTINGS_KEY = 'main_store_settings';

export const DEFAULT_STORE_SETTINGS = {
  key: STORE_SETTINGS_KEY,
  storeName: 'ZIVACART',
  tagline: 'Cosmetics & Beauty Store',
  description:
    'Shop authentic cosmetics, skincare, lipsticks, makeup & beauty essentials at ZIVACART.',
  logoUrl: '',
  logoPublicId: '',
  bannerUrl: '',
  bannerPublicId: '',
  showBanner: true,
  announcementText: '',
  announcementSize: 'md', // 'sm' | 'md' | 'lg'
  announcementStyle: 'glow', // 'glow' | 'festive' | 'ribbon'
  themeType: 'solid', // 'solid' | 'gradient'
  primaryColor: '#880E4F',
  secondaryColor: '#E91E63',
  gradientAngle: 135,
  whatsappNumber: '',
  whatsappGreeting: 'Hello ZIVACART! I would like to place an order:',
  deliveryCharge: 30,
  packagingCharge: 15,
  footerAbout:
    'Your trusted local destination for genuine cosmetics & beauty essentials.',
  contactPhone: '',
  storeAddress: '',
  copyrightText: '© ZIVACART. All rights reserved.',
};

const StoreSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: STORE_SETTINGS_KEY,
      index: true,
    },
    storeName: {
      type: String,
      trim: true,
      default: DEFAULT_STORE_SETTINGS.storeName,
      maxlength: 80,
    },
    tagline: {
      type: String,
      trim: true,
      default: DEFAULT_STORE_SETTINGS.tagline,
      maxlength: 120,
    },
    description: {
      type: String,
      trim: true,
      default: DEFAULT_STORE_SETTINGS.description,
      maxlength: 300,
    },
    logoUrl: {
      type: String,
      trim: true,
      default: '',
    },
    logoPublicId: {
      type: String,
      trim: true,
      default: '',
    },
    bannerUrl: {
      type: String,
      trim: true,
      default: '',
    },
    bannerPublicId: {
      type: String,
      trim: true,
      default: '',
    },
    showBanner: {
      type: Boolean,
      default: true,
    },
    announcementText: {
      type: String,
      trim: true,
      default: '',
      maxlength: 180,
    },
    announcementSize: {
      type: String,
      enum: ['sm', 'md', 'lg'],
      default: 'md',
    },
    announcementStyle: {
      type: String,
      enum: ['glow', 'festive', 'ribbon'],
      default: 'glow',
    },
    themeType: {
      type: String,
      enum: ['solid', 'gradient'],
      default: 'solid',
    },
    primaryColor: {
      type: String,
      trim: true,
      default: DEFAULT_STORE_SETTINGS.primaryColor,
    },
    secondaryColor: {
      type: String,
      trim: true,
      default: DEFAULT_STORE_SETTINGS.secondaryColor,
    },
    gradientAngle: {
      type: Number,
      min: 0,
      max: 360,
      default: DEFAULT_STORE_SETTINGS.gradientAngle,
    },
    whatsappNumber: {
      type: String,
      trim: true,
      default: '',
      maxlength: 30,
    },
    whatsappGreeting: {
      type: String,
      trim: true,
      default: DEFAULT_STORE_SETTINGS.whatsappGreeting,
      maxlength: 200,
    },
    deliveryCharge: {
      type: Number,
      min: 0,
      default: DEFAULT_STORE_SETTINGS.deliveryCharge,
    },
    packagingCharge: {
      type: Number,
      min: 0,
      default: DEFAULT_STORE_SETTINGS.packagingCharge,
    },
    footerAbout: {
      type: String,
      trim: true,
      default: DEFAULT_STORE_SETTINGS.footerAbout,
      maxlength: 400,
    },
    contactPhone: {
      type: String,
      trim: true,
      default: '',
      maxlength: 30,
    },
    storeAddress: {
      type: String,
      trim: true,
      default: '',
      maxlength: 300,
    },
    copyrightText: {
      type: String,
      trim: true,
      default: DEFAULT_STORE_SETTINGS.copyrightText,
      maxlength: 140,
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.models.StoreSettings ||
  mongoose.model('StoreSettings', StoreSettingsSchema);
