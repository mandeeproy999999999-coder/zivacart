'use client';

import { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import imageCompression from 'browser-image-compression';
import {
  Camera,
  Loader2,
  Trash2,
  Save,
  Palette,
  IndianRupee,
  LayoutTemplate,
} from 'lucide-react';
import { THEME_COLOR_PRESETS } from '@/lib/constants';

export default function StoreSettingsTab({
  settings,
  onSettingsSaved,
  onNotify,
}) {
  const logoInputRef = useRef(null);
  const bannerInputRef = useRef(null);

  const [form, setForm] = useState({
    storeName: settings?.storeName || 'ZIVACART',
    tagline: settings?.tagline || 'Cosmetics & Beauty Store',
    description: settings?.description || '',
    logoUrl: settings?.logoUrl || '',
    logoPublicId: settings?.logoPublicId || '',
    bannerUrl: settings?.bannerUrl || '',
    bannerPublicId: settings?.bannerPublicId || '',
    showBanner: settings?.showBanner !== false,
    announcementText: settings?.announcementText || '',
    primaryColor: settings?.primaryColor || '#880E4F',
    whatsappNumber: settings?.whatsappNumber || '',
    whatsappGreeting:
      settings?.whatsappGreeting ||
      'Hello ZIVACART! I would like to place an order:',
    deliveryCharge: String(settings?.deliveryCharge ?? 30),
    packagingCharge: String(settings?.packagingCharge ?? 15),
    footerAbout: settings?.footerAbout || '',
    contactPhone: settings?.contactPhone || '',
    storeAddress: settings?.storeAddress || '',
    copyrightText: settings?.copyrightText || '© ZIVACART. All rights reserved.',
  });

  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!settings) return;
    setForm({
      storeName: settings.storeName || 'ZIVACART',
      tagline: settings.tagline || 'Cosmetics & Beauty Store',
      description: settings.description || '',
      logoUrl: settings.logoUrl || '',
      logoPublicId: settings.logoPublicId || '',
      bannerUrl: settings.bannerUrl || '',
      bannerPublicId: settings.bannerPublicId || '',
      showBanner: settings.showBanner !== false,
      announcementText: settings.announcementText || '',
      primaryColor: settings.primaryColor || '#880E4F',
      whatsappNumber: settings.whatsappNumber || '',
      whatsappGreeting:
        settings.whatsappGreeting ||
        'Hello ZIVACART! I would like to place an order:',
      deliveryCharge: String(settings.deliveryCharge ?? 30),
      packagingCharge: String(settings.packagingCharge ?? 15),
      footerAbout: settings.footerAbout || '',
      contactPhone: settings.contactPhone || '',
      storeAddress: settings.storeAddress || '',
      copyrightText: settings.copyrightText || '© ZIVACART. All rights reserved.',
    });
  }, [settings]);

  async function handleLogoUpload(e) {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;

    setUploadingLogo(true);
    try {
      const compressed = await imageCompression(rawFile, {
        maxWidthOrHeight: 512,
        maxSizeMB: 0.08,
        fileType: 'image/webp',
        useWebWorker: true,
      });

      const formData = new FormData();
      formData.append(
        'file',
        new File([compressed], `logo-${Date.now()}.webp`, {
          type: 'image/webp',
        })
      );
      formData.append('type', 'logo');

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.imageUrl) {
        throw new Error(data.error || 'Logo upload failed.');
      }

      setForm((f) => ({
        ...f,
        logoUrl: data.imageUrl,
        logoPublicId: data.imagePublicId || '',
      }));
      onNotify?.('Logo uploaded — tap "Save All Changes" to apply.', 'success');
    } catch (err) {
      onNotify?.(err.message || 'Could not upload logo.', 'error');
    } finally {
      setUploadingLogo(false);
      if (logoInputRef.current) logoInputRef.current.value = '';
    }
  }

  async function handleBannerUpload(e) {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;

    setUploadingBanner(true);
    try {
      // Sharp banner compressed under 300KB for fast storefront & WhatsApp previews
      const compressed = await imageCompression(rawFile, {
        maxWidthOrHeight: 1400,
        maxSizeMB: 0.22,
        fileType: 'image/webp',
        useWebWorker: true,
      });

      const formData = new FormData();
      formData.append(
        'file',
        new File([compressed], `banner-${Date.now()}.webp`, {
          type: 'image/webp',
        })
      );
      formData.append('type', 'banner');

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.imageUrl) {
        throw new Error(data.error || 'Banner upload failed.');
      }

      setForm((f) => ({
        ...f,
        bannerUrl: data.imageUrl,
        bannerPublicId: data.imagePublicId || '',
      }));
      onNotify?.('Banner uploaded — tap "Save All Changes" to apply.', 'success');
    } catch (err) {
      onNotify?.(err.message || 'Could not upload banner.', 'error');
    } finally {
      setUploadingBanner(false);
      if (bannerInputRef.current) bannerInputRef.current.value = '';
    }
  }

  async function handleSaveAll(e) {
    e.preventDefault();
    if (saving || uploadingLogo || uploadingBanner) return;

    if (!form.storeName.trim()) {
      onNotify?.('Store Name cannot be empty.', 'error');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          deliveryCharge: Math.max(0, Number(form.deliveryCharge) || 0),
          packagingCharge: Math.max(0, Number(form.packagingCharge) || 0),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not save settings.');
      }

      onSettingsSaved?.(data.settings);
      onNotify?.('Store settings saved & live!', 'success');
    } catch (err) {
      onNotify?.(err.message || 'Failed to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSaveAll} className="space-y-4">
      {/* Section 1: Brand & Visuals */}
      <section className="bg-white border border-[#E0E0E0] rounded-lg p-4 space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-[#F1F3F6]">
          <Palette
            className="w-4 h-4"
            style={{ color: 'var(--brand-primary, #880E4F)' }}
          />
          <h2 className="text-sm font-bold text-[#212121]">
            1. Brand &amp; Visuals
          </h2>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#212121] mb-1">
            Store Name *
          </label>
          <input
            type="text"
            required
            maxLength={80}
            value={form.storeName}
            onChange={(e) =>
              setForm((f) => ({ ...f, storeName: e.target.value }))
            }
            placeholder="ZIVACART"
            className="w-full min-h-[44px] px-3 rounded border border-[#E0E0E0] text-sm font-semibold focus:outline-none focus:border-[#880E4F]"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#212121] mb-1">
            Tagline
          </label>
          <input
            type="text"
            maxLength={120}
            value={form.tagline}
            onChange={(e) => setForm((f) => ({ ...f, tagline: e.target.value }))}
            placeholder="Cosmetics & Beauty Store"
            className="w-full min-h-[44px] px-3 rounded border border-[#E0E0E0] text-sm focus:outline-none focus:border-[#880E4F]"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#212121] mb-1">
            Site Description
          </label>
          <textarea
            rows={2}
            maxLength={300}
            value={form.description}
            onChange={(e) =>
              setForm((f) => ({ ...f, description: e.target.value }))
            }
            className="w-full p-2.5 rounded border border-[#E0E0E0] text-sm focus:outline-none focus:border-[#880E4F]"
          />
          <p className="text-[11px] text-gray-500 mt-1">
            Shown when sharing website link on WhatsApp
          </p>
        </div>

        {/* Primary Theme Color */}
        <div>
          <label className="block text-xs font-bold text-[#212121] mb-2">
            Primary Theme Color
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {THEME_COLOR_PRESETS.map((preset) => {
              const active =
                form.primaryColor.toLowerCase() === preset.hex.toLowerCase();
              return (
                <button
                  key={preset.hex}
                  type="button"
                  title={preset.name}
                  onClick={() =>
                    setForm((f) => ({ ...f, primaryColor: preset.hex }))
                  }
                  style={{ backgroundColor: preset.hex }}
                  className={`w-9 h-9 rounded-full border-2 transition-transform ${
                    active
                      ? 'border-[#212121] scale-110 ring-2 ring-offset-1 ring-gray-300'
                      : 'border-white shadow-sm'
                  }`}
                />
              );
            })}
            <label className="inline-flex items-center gap-1.5 px-2.5 h-9 rounded border border-[#E0E0E0] bg-[#F1F3F6] text-xs font-mono cursor-pointer">
              <input
                type="color"
                value={form.primaryColor}
                onChange={(e) =>
                  setForm((f) => ({ ...f, primaryColor: e.target.value }))
                }
                className="w-5 h-5 border-0 bg-transparent cursor-pointer"
              />
              {form.primaryColor.toUpperCase()}
            </label>
          </div>
        </div>

        {/* Logo Upload */}
        <div className="pt-2 border-t border-[#F1F3F6]">
          <label className="block text-xs font-bold text-[#212121] mb-2">
            Store Logo
          </label>
          <input
            ref={logoInputRef}
            type="file"
            accept="image/*"
            onChange={handleLogoUpload}
            className="hidden"
          />
          <div className="flex items-center gap-3">
            <div className="relative w-14 h-14 rounded-full border border-[#E0E0E0] bg-[#FAFAFA] overflow-hidden shrink-0">
              <Image
                src={form.logoUrl || '/logo.png'}
                alt="Store logo preview"
                fill
                sizes="56px"
                className="object-cover"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={uploadingLogo}
                onClick={() => logoInputRef.current?.click()}
                className="min-h-[40px] px-3 rounded border border-[#E0E0E0] bg-[#F1F3F6] hover:bg-gray-200 text-xs font-semibold text-[#212121] flex items-center gap-1.5"
              >
                {uploadingLogo ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Camera className="w-3.5 h-3.5" />
                )}
                {uploadingLogo ? 'Uploading...' : 'Upload Logo'}
              </button>
              {form.logoUrl && (
                <button
                  type="button"
                  onClick={() =>
                    setForm((f) => ({ ...f, logoUrl: '', logoPublicId: '' }))
                  }
                  className="min-h-[40px] px-3 rounded border border-red-200 bg-red-50 text-red-700 text-xs font-semibold flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Banner Image Upload & Show/Hide Toggle */}
        <div className="pt-2 border-t border-[#F1F3F6] space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-[#212121]">
              Store Banner &amp; WhatsApp Preview Image
            </label>
            <button
              type="button"
              onClick={() =>
                setForm((f) => ({ ...f, showBanner: !f.showBanner }))
              }
              aria-pressed={form.showBanner}
              className="flex items-center gap-1.5 text-xs font-semibold"
            >
              <span
                className={`w-10 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                  form.showBanner ? 'bg-[#388E3C]' : 'bg-gray-300'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full bg-white shadow transition-transform ${
                    form.showBanner ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </span>
              <span className="text-gray-700">
                {form.showBanner ? 'Visible' : 'Hidden'}
              </span>
            </button>
          </div>

          <input
            ref={bannerInputRef}
            type="file"
            accept="image/*"
            onChange={handleBannerUpload}
            className="hidden"
          />

          <div className="relative w-full aspect-[1200/630] rounded-md overflow-hidden border border-[#E0E0E0] bg-[#FAFAFA]">
            <Image
              src={form.bannerUrl || '/banner.jpg'}
              alt="Store banner preview"
              fill
              sizes="420px"
              className="object-cover"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={uploadingBanner}
              onClick={() => bannerInputRef.current?.click()}
              className="min-h-[40px] px-3 rounded border border-[#E0E0E0] bg-[#F1F3F6] hover:bg-gray-200 text-xs font-semibold text-[#212121] flex items-center gap-1.5"
            >
              {uploadingBanner ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Camera className="w-3.5 h-3.5" />
              )}
              {uploadingBanner ? 'Compressing & Uploading...' : 'Upload Banner'}
            </button>
            {form.bannerUrl && (
              <button
                type="button"
                onClick={() =>
                  setForm((f) => ({ ...f, bannerUrl: '', bannerPublicId: '' }))
                }
                className="min-h-[40px] px-3 rounded border border-red-200 bg-red-50 text-red-700 text-xs font-semibold flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Section 2: Charges & WhatsApp */}
      <section className="bg-white border border-[#E0E0E0] rounded-lg p-4 space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-[#F1F3F6]">
          <IndianRupee
            className="w-4 h-4"
            style={{ color: 'var(--brand-primary, #880E4F)' }}
          />
          <h2 className="text-sm font-bold text-[#212121]">
            2. Charges &amp; WhatsApp
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-[#212121] mb-1">
              Delivery Charge (₹)
            </label>
            <input
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              value={form.deliveryCharge}
              onChange={(e) =>
                setForm((f) => ({ ...f, deliveryCharge: e.target.value }))
              }
              className="w-full min-h-[44px] px-3 rounded border border-[#E0E0E0] text-sm font-semibold focus:outline-none focus:border-[#880E4F]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#212121] mb-1">
              Packaging Charge (₹)
            </label>
            <input
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              value={form.packagingCharge}
              onChange={(e) =>
                setForm((f) => ({ ...f, packagingCharge: e.target.value }))
              }
              className="w-full min-h-[44px] px-3 rounded border border-[#E0E0E0] text-sm font-semibold focus:outline-none focus:border-[#880E4F]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#212121] mb-1">
            WhatsApp Order Number
          </label>
          <input
            type="tel"
            maxLength={30}
            value={form.whatsappNumber}
            onChange={(e) =>
              setForm((f) => ({ ...f, whatsappNumber: e.target.value }))
            }
            placeholder="e.g., 918811982301 (leave blank to use default)"
            className="w-full min-h-[44px] px-3 rounded border border-[#E0E0E0] text-sm focus:outline-none focus:border-[#880E4F]"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#212121] mb-1">
            Custom WhatsApp Greeting Text
          </label>
          <input
            type="text"
            maxLength={200}
            value={form.whatsappGreeting}
            onChange={(e) =>
              setForm((f) => ({ ...f, whatsappGreeting: e.target.value }))
            }
            placeholder="Hello ZIVACART! I would like to place an order:"
            className="w-full min-h-[44px] px-3 rounded border border-[#E0E0E0] text-sm focus:outline-none focus:border-[#880E4F]"
          />
        </div>
      </section>

      {/* Section 3: Storefront & Footer Content */}
      <section className="bg-white border border-[#E0E0E0] rounded-lg p-4 space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-[#F1F3F6]">
          <LayoutTemplate
            className="w-4 h-4"
            style={{ color: 'var(--brand-primary, #880E4F)' }}
          />
          <h2 className="text-sm font-bold text-[#212121]">
            3. Storefront &amp; Footer Content
          </h2>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#212121] mb-1">
            Top Announcement Bar Text{' '}
            <span className="font-normal text-gray-500">(Optional)</span>
          </label>
          <input
            type="text"
            maxLength={180}
            value={form.announcementText}
            onChange={(e) =>
              setForm((f) => ({ ...f, announcementText: e.target.value }))
            }
            placeholder="e.g., Same-day local delivery available!"
            className="w-full min-h-[44px] px-3 rounded border border-[#E0E0E0] text-sm focus:outline-none focus:border-[#880E4F]"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#212121] mb-1">
            Footer About Text
          </label>
          <textarea
            rows={2}
            maxLength={400}
            value={form.footerAbout}
            onChange={(e) =>
              setForm((f) => ({ ...f, footerAbout: e.target.value }))
            }
            className="w-full p-2.5 rounded border border-[#E0E0E0] text-sm focus:outline-none focus:border-[#880E4F]"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#212121] mb-1">
            Store Address{' '}
            <span className="font-normal text-gray-500">(Optional)</span>
          </label>
          <input
            type="text"
            maxLength={300}
            value={form.storeAddress}
            onChange={(e) =>
              setForm((f) => ({ ...f, storeAddress: e.target.value }))
            }
            placeholder="Shop address, market, city"
            className="w-full min-h-[44px] px-3 rounded border border-[#E0E0E0] text-sm focus:outline-none focus:border-[#880E4F]"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#212121] mb-1">
            Contact Phone{' '}
            <span className="font-normal text-gray-500">(Optional)</span>
          </label>
          <input
            type="tel"
            maxLength={30}
            value={form.contactPhone}
            onChange={(e) =>
              setForm((f) => ({ ...f, contactPhone: e.target.value }))
            }
            placeholder="+91 8811982301"
            className="w-full min-h-[44px] px-3 rounded border border-[#E0E0E0] text-sm focus:outline-none focus:border-[#880E4F]"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#212121] mb-1">
            Copyright Text
          </label>
          <input
            type="text"
            maxLength={140}
            value={form.copyrightText}
            onChange={(e) =>
              setForm((f) => ({ ...f, copyrightText: e.target.value }))
            }
            placeholder="© ZIVACART. All rights reserved."
            className="w-full min-h-[44px] px-3 rounded border border-[#E0E0E0] text-sm focus:outline-none focus:border-[#880E4F]"
          />
        </div>
      </section>

      {/* Big Save All Changes Button */}
      <button
        type="submit"
        disabled={saving || uploadingLogo || uploadingBanner}
        className="w-full min-h-[52px] rounded-lg bg-[#388E3C] hover:bg-[#2E7D32] active:bg-[#256628] disabled:opacity-60 text-white text-base font-bold flex items-center justify-center gap-2 shadow-sm transition-colors"
      >
        {saving ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" />
            Saving Changes...
          </>
        ) : (
          <>
            <Save className="w-5 h-5" />
            Save All Changes
          </>
        )}
      </button>
    </form>
  );
}
