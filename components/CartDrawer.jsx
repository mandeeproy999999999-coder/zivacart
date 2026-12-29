'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import {
  Minus,
  Plus,
  Trash2,
  X,
  ShoppingCart,
  MessageCircle,
  Loader2,
  MapPin,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { formatINR, buildWhatsAppOrderUrl } from '@/lib/constants';
import { getCustomerLocationUrl } from '@/lib/geolocation';

export default function CartDrawer({ settings, onNotify }) {
  const {
    items,
    totalCount,
    totalAmount,
    totalSavings,
    isCartOpen,
    setIsCartOpen,
    incrementItem,
    decrementItem,
    removeItem,
    clearCart,
  } = useCart();

  const [checkingOut, setCheckingOut] = useState(false);

  const deliveryCharge = Math.max(0, Number(settings?.deliveryCharge ?? 30));
  const packagingCharge = Math.max(0, Number(settings?.packagingCharge ?? 15));
  const grandTotal = totalAmount + deliveryCharge + packagingCharge;

  useEffect(() => {
    if (!isCartOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') setIsCartOpen(false);
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKey);
    };
  }, [isCartOpen, setIsCartOpen]);

  if (!isCartOpen) return null;

  async function handleWhatsAppCheckout() {
    if (items.length === 0 || checkingOut) return;
    setCheckingOut(true);

    try {
      // Capture GPS location non-blockingly (continues smoothly if denied/unavailable)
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
        throw new Error(data.error || 'Could not create order link.');
      }

      const host =
        window.location.host ||
        process.env.NEXT_PUBLIC_SITE_URL?.replace(/^https?:\/\//, '') ||
        'localhost:3000';

      // 1. Build the WhatsApp URL first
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

      // 2. Clear cart state & localStorage, and close the drawer
      clearCart();
      setIsCartOpen(false);
      setCheckingOut(false);

      // 3. Redirect directly via window.location.href so mobile browsers don't block it
      window.location.href = waUrl;
    } catch (error) {
      onNotify?.(error.message || 'Unable to place order right now.', 'error');
      setCheckingOut(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart"
      className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end bg-black/50"
      onClick={() => !checkingOut && setIsCartOpen(false)}
    >
      {/* Mobile: Full-Width Bottom Sheet | Desktop: Right-Side Slide-Over Drawer */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full md:w-[420px] bg-white rounded-t-2xl md:rounded-none max-h-[90vh] md:max-h-full md:h-full flex flex-col shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#E0E0E0] bg-white shrink-0">
          <div className="flex items-center gap-2">
            <ShoppingCart
              className="w-5 h-5"
              style={{ color: 'var(--brand-primary, #880E4F)' }}
            />
            <h2 className="text-base font-bold text-[#212121]">
              My Cart ({totalCount})
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {items.length > 0 && !checkingOut && (
              <button
                type="button"
                onClick={clearCart}
                className="text-xs font-medium text-gray-500 hover:text-red-600 px-2 py-1"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              disabled={checkingOut}
              onClick={() => setIsCartOpen(false)}
              aria-label="Close cart"
              className="w-9 h-9 rounded-full flex items-center justify-center text-gray-600 hover:bg-gray-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Cart Items List */}
        {items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="w-16 h-16 rounded-full bg-[#F1F3F6] flex items-center justify-center mb-3">
              <ShoppingCart className="w-8 h-8 text-gray-400" />
            </div>
            <p className="text-base font-semibold text-[#212121]">
              Your cart is empty
            </p>
            <p className="text-sm text-gray-500 mt-1">
              Tap &quot;+ ADD&quot; on any product to start building your order.
            </p>
            <button
              type="button"
              onClick={() => setIsCartOpen(false)}
              style={{ backgroundColor: 'var(--brand-primary, #880E4F)' }}
              className="mt-5 min-h-[44px] px-6 rounded text-white text-sm font-semibold"
            >
              Browse Products
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto divide-y divide-[#E0E0E0] bg-[#F1F3F6]">
              {items.map((item) => {
                const atLimit = item.quantity >= (item.maxStock ?? 99);
                return (
                  <div
                    key={item.cartKey}
                    className="flex gap-3 p-3.5 bg-white"
                  >
                    <div className="relative w-16 h-16 rounded border border-[#E0E0E0] bg-[#FAFAFA] overflow-hidden shrink-0">
                      <Image
                        src={item.imageUrl}
                        alt={item.title}
                        fill
                        sizes="64px"
                        className="object-cover"
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-medium text-[#212121] line-clamp-2 leading-snug">
                            {item.title}
                          </h3>
                          <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-[#F1F3F6] text-[11px] font-semibold text-gray-700">
                            Size: {item.size || 'Standard'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item.cartKey)}
                          aria-label={`Remove ${item.title}`}
                          className="text-gray-400 hover:text-red-600 p-1 shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between mt-2.5">
                        <div>
                          <span className="text-sm font-bold text-[#212121]">
                            {formatINR(item.price * item.quantity)}
                          </span>
                          {item.quantity > 1 && (
                            <span className="text-[11px] text-gray-500 ml-1.5">
                              ({formatINR(item.price)} each)
                            </span>
                          )}
                        </div>

                        <div
                          className="flex items-center border rounded overflow-hidden min-h-[36px]"
                          style={{ borderColor: 'var(--brand-primary, #880E4F)' }}
                        >
                          <button
                            type="button"
                            onClick={() => decrementItem(item.cartKey)}
                            aria-label={`Decrease ${item.title}`}
                            style={{ backgroundColor: 'var(--brand-primary, #880E4F)' }}
                            className="w-9 h-9 flex items-center justify-center text-white hover:opacity-90"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-8 text-center text-sm font-bold text-[#212121]">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={atLimit}
                            onClick={() => incrementItem(item.cartKey)}
                            aria-label={`Increase ${item.title}`}
                            style={{ backgroundColor: 'var(--brand-primary, #880E4F)' }}
                            className="w-9 h-9 flex items-center justify-center text-white hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Itemized Pricing Breakdown & WhatsApp Checkout Footer */}
            <div className="border-t border-[#E0E0E0] bg-white p-4 pb-safe space-y-3 shrink-0">
              {totalSavings > 0 && (
                <div className="bg-green-50 border border-green-200 text-[#388E3C] text-xs font-semibold px-3 py-1.5 rounded">
                  You save {formatINR(totalSavings)} on product MRP!
                </div>
              )}

              <div className="space-y-1.5 text-xs text-gray-600">
                <div className="flex items-center justify-between">
                  <span>
                    Subtotal ({totalCount} {totalCount === 1 ? 'item' : 'items'})
                  </span>
                  <span className="font-semibold text-[#212121]">
                    {formatINR(totalAmount)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Delivery Charge</span>
                  <span className="font-semibold text-[#212121]">
                    {formatINR(deliveryCharge)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Packaging Charge</span>
                  <span className="font-semibold text-[#212121]">
                    {formatINR(packagingCharge)}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#E0E0E0] text-sm">
                  <span className="font-bold text-[#212121]">Grand Total</span>
                  <span
                    className="text-lg font-bold"
                    style={{ color: 'var(--brand-primary, #880E4F)' }}
                  >
                    {formatINR(grandTotal)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={checkingOut}
                onClick={handleWhatsAppCheckout}
                className="w-full min-h-[48px] rounded bg-[#25D366] hover:bg-[#1EBE5D] active:bg-[#19A751] disabled:opacity-75 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors shadow-sm"
              >
                {checkingOut ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Getting location &amp; preparing order...
                  </>
                ) : (
                  <>
                    <MessageCircle className="w-5 h-5" />
                    Place Order on WhatsApp
                  </>
                )}
              </button>

              <p className="text-[11px] text-gray-500 flex items-center justify-center gap-1 text-center">
                <MapPin className="w-3 h-3 shrink-0" />
                Shares your GPS pin automatically (optional) for faster local delivery
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
