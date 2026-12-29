'use client';

import { useState } from 'react';
import { ChevronUp, Loader2, MessageCircle } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { formatINR, buildWhatsAppOrderUrl } from '@/lib/constants';
import { getCustomerLocationUrl } from '@/lib/geolocation';

export default function StickyCheckoutBar({ settings, onNotify }) {
  const { items, hydrated, totalCount, totalAmount, setIsCartOpen, clearCart } =
    useCart();
  const [checkingOut, setCheckingOut] = useState(false);

  if (!hydrated || totalCount === 0) return null;

  const deliveryCharge = Math.max(0, Number(settings?.deliveryCharge ?? 30));
  const packagingCharge = Math.max(0, Number(settings?.packagingCharge ?? 15));
  const grandTotal = totalAmount + deliveryCharge + packagingCharge;

  async function handleQuickWhatsAppCheckout() {
    if (checkingOut || items.length === 0) return;
    setCheckingOut(true);

    try {
      const locationUrl = await getCustomerLocationUrl();

      const res = await fetch('/api/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((item) => ({
            productId: item.productId,
            title: item.title,
            size: item.size || 'Standard',
            price: item.price,
            imageUrl: item.imageUrl,
            quantity: item.quantity,
          })),
          locationUrl,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.slug) {
        throw new Error(data.error || 'Could not generate cart link.');
      }

      const host =
        window.location.host ||
        process.env.NEXT_PUBLIC_SITE_URL?.replace(/^https?:\/\//, '') ||
        'localhost:3000';

      // 1. Build WhatsApp URL first
      const waUrl = buildWhatsAppOrderUrl({
        items,
        subtotal: data.subtotal ?? totalAmount,
        deliveryCharge: data.deliveryCharge ?? deliveryCharge,
        packagingCharge: data.packagingCharge ?? packagingCharge,
        grandTotal: data.grandTotal ?? grandTotal,
        slug: data.slug,
        host,
        locationUrl: data.locationUrl ?? locationUrl,
        whatsappNumber: settings?.whatsappNumber || '',
        whatsappGreeting: settings?.whatsappGreeting || '',
      });

      // 2. Clear cart state & localStorage and close drawer
      clearCart();
      setIsCartOpen(false);
      setCheckingOut(false);

      // 3. Redirect via window.location.href
      window.location.href = waUrl;
    } catch (error) {
      onNotify?.(error.message || 'Unable to start WhatsApp order.', 'error');
      setCheckingOut(false);
    }
  }

  return (
    <div className="fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E0E0E0] shadow-[0_-2px_10px_rgba(0,0,0,0.08)] pb-safe">
      <div className="max-w-7xl mx-auto px-3 py-2.5 flex items-center justify-between gap-3">
        {/* Tap to review cart & fee breakdown */}
        <button
          type="button"
          onClick={() => setIsCartOpen(true)}
          className="flex items-center gap-2 min-h-[44px] text-left focus:outline-none"
        >
          <div>
            <p className="text-[11px] font-medium text-gray-600 flex items-center gap-0.5">
              {totalCount} {totalCount === 1 ? 'item' : 'items'} · incl. fees
              <ChevronUp
                className="w-3.5 h-3.5"
                style={{ color: 'var(--brand-primary, #880E4F)' }}
              />
            </p>
            <p className="text-base sm:text-lg font-bold text-[#212121] leading-tight">
              {formatINR(grandTotal)}
            </p>
          </div>
        </button>

        {/* Prominent WhatsApp Order CTA */}
        <button
          type="button"
          disabled={checkingOut}
          onClick={handleQuickWhatsAppCheckout}
          className="min-h-[46px] px-4 sm:px-6 rounded bg-[#25D366] hover:bg-[#1EBE5D] active:bg-[#19A751] disabled:opacity-75 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors shadow-sm shrink-0"
        >
          {checkingOut ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Getting location...
            </>
          ) : (
            <>
              <MessageCircle className="w-4 h-4" />
              Order on WhatsApp
            </>
          )}
        </button>
      </div>
    </div>
  );
}
