'use client';

import { ArrowRight, ShoppingCart } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { formatINR, calculateOrderCharges } from '@/lib/constants';

export default function StickyCheckoutBar({ settings }) {
  const { hydrated, totalCount, totalAmount, setIsCartOpen } = useCart();

  if (!hydrated || totalCount === 0) return null;

  const { grandTotal, qualifiesForFree } = calculateOrderCharges(
    totalAmount,
    settings?.deliveryCharge ?? 30,
    settings?.packagingCharge ?? 15
  );

  return (
    <div className="fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E0E0E0] shadow-[0_-2px_10px_rgba(0,0,0,0.08)] pb-safe">
      <div className="max-w-7xl mx-auto px-3 py-2.5 flex items-center justify-between gap-3">
        {/* Summary info */}
        <button
          type="button"
          onClick={() => setIsCartOpen(true)}
          className="flex flex-col items-start justify-center min-h-[44px] text-left focus:outline-none"
        >
          <p className="text-[11px] font-medium text-gray-600">
            {totalCount} {totalCount === 1 ? 'item' : 'items'}
            {qualifiesForFree ? (
              <span className="text-[#388E3C] font-bold ml-1.5">
                · FREE Delivery
              </span>
            ) : (
              <span className="ml-1">· incl. fees</span>
            )}
          </p>
          <p className="text-base sm:text-lg font-bold text-[#212121] leading-tight">
            {formatINR(grandTotal)}
          </p>
        </button>

        {/* Go to Cart CTA (never direct order from homepage) */}
        <button
          type="button"
          onClick={() => setIsCartOpen(true)}
          style={{
            background: 'var(--brand-bg, var(--brand-primary, #880E4F))',
          }}
          className="min-h-[46px] px-5 sm:px-6 rounded hover:opacity-95 active:opacity-90 text-white text-sm font-bold flex items-center justify-center gap-2 transition-opacity shadow-sm shrink-0"
        >
          <ShoppingCart className="w-4 h-4" />
          Go to Cart
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
