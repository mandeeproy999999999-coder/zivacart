'use client';

import { useEffect } from 'react';
import Image from 'next/image';
import {
  X,
  Home,
  Tag,
  Heart,
  ShoppingCart,
  Phone,
  MapPin,
  MessageCircle,
  Truck,
  ChevronRight,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { FREE_FEES_ABOVE } from '@/lib/constants';

export default function StoreSidebar({
  isOpen,
  onClose,
  settings,
  categories = [],
  activeCategory,
  onSelectCategory,
  onSelectDeals,
  onSelectSaved,
}) {
  const { totalCount, wishlistIds, setIsCartOpen } = useCart();

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const storeName = settings?.storeName || 'ZIVACART';
  const tagline = settings?.tagline || 'Cosmetics & Beauty Store';
  const logoSrc = settings?.logoUrl || '/logo.png';
  const whatsappRaw = (
    settings?.whatsappNumber ||
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ||
    '918811982301'
  ).replace(/[^\d]/g, '');

  function handleWhatsAppSupport() {
    const msg = encodeURIComponent(`Hi ${storeName}! I have a question about a product.`);
    const isMobile =
      typeof navigator !== 'undefined' &&
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
    const url = isMobile
      ? `whatsapp://send?phone=${whatsappRaw}&text=${msg}`
      : `https://wa.me/${whatsappRaw}?text=${msg}`;
    onClose();
    window.location.href = url;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Store menu"
      className="fixed inset-0 z-[90] flex bg-black/50 animate-fade-in"
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="w-[82%] max-w-[310px] h-[100dvh] bg-white shadow-2xl flex flex-col overflow-hidden animate-slide-in-left"
      >
        {/* Branded Top Header */}
        <div
          className="px-4 py-4 text-white flex items-center justify-between gap-2 shrink-0"
          style={{
            background: 'var(--brand-bg, var(--brand-primary, #880E4F))',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="relative w-10 h-10 rounded-full bg-white p-0.5 shrink-0 overflow-hidden shadow-sm">
              <Image
                src={logoSrc}
                alt={storeName}
                fill
                sizes="40px"
                className="object-cover rounded-full"
              />
            </div>
            <div className="min-w-0">
              <p className="text-base font-extrabold leading-tight truncate">
                {storeName}
              </p>
              <p className="text-[11px] text-white/85 truncate">{tagline}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto divide-y divide-[#F1F3F6]">
          {/* Quick Links */}
          <div className="p-2.5 space-y-0.5">
            <button
              type="button"
              onClick={() => {
                onSelectCategory('All');
                onClose();
              }}
              className="w-full min-h-[44px] px-3 rounded-md hover:bg-[#F1F3F6] flex items-center justify-between text-sm font-semibold text-[#212121] transition-colors"
            >
              <span className="flex items-center gap-3">
                <Home
                  className="w-4 h-4"
                  style={{ color: 'var(--brand-primary, #880E4F)' }}
                />
                All Products
              </span>
              <ChevronRight className="w-4 h-4 text-gray-400" />
            </button>

            <button
              type="button"
              onClick={() => {
                onSelectDeals();
                onClose();
              }}
              className="w-full min-h-[44px] px-3 rounded-md hover:bg-[#F1F3F6] flex items-center justify-between text-sm font-semibold text-[#212121] transition-colors"
            >
              <span className="flex items-center gap-3">
                <Tag className="w-4 h-4 text-[#388E3C]" />
                Top Deals &amp; Discounts
              </span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-green-100 text-[#388E3C]">
                HOT
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onSelectSaved();
                onClose();
              }}
              className="w-full min-h-[44px] px-3 rounded-md hover:bg-[#F1F3F6] flex items-center justify-between text-sm font-semibold text-[#212121] transition-colors"
            >
              <span className="flex items-center gap-3">
                <Heart className="w-4 h-4 text-[#E91E63]" />
                Saved Wishlist
              </span>
              {wishlistIds.length > 0 && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#FCE4EC] text-[#880E4F]">
                  {wishlistIds.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                setIsCartOpen(true);
              }}
              className="w-full min-h-[44px] px-3 rounded-md hover:bg-[#F1F3F6] flex items-center justify-between text-sm font-semibold text-[#212121] transition-colors"
            >
              <span className="flex items-center gap-3">
                <ShoppingCart className="w-4 h-4 text-[#FB641B]" />
                My Cart
              </span>
              {totalCount > 0 && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#FB641B] text-white">
                  {totalCount}
                </span>
              )}
            </button>
          </div>

          {/* Shop by Category */}
          {categories.length > 0 && (
            <div className="p-3 space-y-1.5">
              <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Shop by Category
              </p>
              <div className="space-y-0.5">
                {categories.map((cat) => {
                  const isActive = activeCategory === cat.name;
                  return (
                    <button
                      key={cat.name}
                      type="button"
                      onClick={() => {
                        onSelectCategory(cat.name);
                        onClose();
                      }}
                      className={`w-full min-h-[40px] px-3 rounded-md flex items-center justify-between text-sm transition-colors ${
                        isActive
                          ? 'bg-[#FCE4EC]/70 font-bold text-[#212121]'
                          : 'text-gray-700 hover:bg-[#F1F3F6] font-medium'
                      }`}
                    >
                      <span className="truncate">{cat.name}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {cat.discountPercent > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-[#388E3C] text-white text-[10px] font-bold">
                            -{cat.discountPercent}%
                          </span>
                        )}
                        <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Perks & Support */}
          <div className="p-3 space-y-2.5">
            <div className="rounded-md bg-green-50 border border-green-200 px-3 py-2 flex items-center gap-2 text-xs font-semibold text-[#2E7D32]">
              <Truck className="w-4 h-4 shrink-0" />
              <span>FREE Delivery &amp; Packaging above ₹{FREE_FEES_ABOVE}!</span>
            </div>

            <button
              type="button"
              onClick={handleWhatsAppSupport}
              className="w-full min-h-[44px] px-3 rounded-md bg-[#25D366] hover:bg-[#20BD5A] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              Chat with {storeName} on WhatsApp
            </button>

            {(settings?.contactPhone || settings?.storeAddress) && (
              <div className="space-y-1.5 pt-1 text-xs text-gray-600 px-1">
                {settings?.contactPhone && (
                  <a
                    href={`tel:${settings.contactPhone.replace(/\s+/g, '')}`}
                    className="flex items-center gap-2 text-gray-700 font-medium hover:underline"
                  >
                    <Phone className="w-3.5 h-3.5 shrink-0 text-gray-500" />
                    {settings.contactPhone}
                  </a>
                )}
                {settings?.storeAddress && (
                  <p className="flex items-start gap-2 leading-snug">
                    <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0 text-gray-500" />
                    <span>{settings.storeAddress}</span>
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Footer */}
        <div className="px-4 py-3 border-t border-[#E0E0E0] bg-[#FAFAFA] flex items-center justify-between text-[11px] text-gray-500 pb-safe shrink-0">
          <span className="truncate">
            {settings?.copyrightText || `© ${storeName}`}
          </span>
          <a
            href="/admin"
            className="inline-flex items-center gap-1 font-semibold text-gray-600 hover:underline shrink-0 ml-2"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Admin
          </a>
        </div>
      </aside>
    </div>
  );
}
