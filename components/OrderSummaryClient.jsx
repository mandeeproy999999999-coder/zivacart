'use client';

import { useState, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Check,
  Clock,
  PackageCheck,
  Store,
  MapPin,
  CheckCircle2,
  Loader2,
  AlertTriangle,
  BarChart3,
} from 'lucide-react';
import { formatINR } from '@/lib/constants';
import Toast from '@/components/Toast';

export default function OrderSummaryClient({
  cart,
  settings,
  isAdmin = false,
}) {
  const [checkedMap, setCheckedMap] = useState({});
  const [isSent, setIsSent] = useState(Boolean(cart.isSent));
  const [sentAt, setSentAt] = useState(cart.sentAt || null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [markingSent, setMarkingSent] = useState(false);
  const [toast, setToast] = useState({ message: '', type: 'success' });

  const storeName = settings?.storeName || 'ZIVACART';
  const logoSrc = settings?.logoUrl || '/logo.png';

  const totalUnits = useMemo(
    () => cart.items.reduce((sum, item) => sum + Number(item.quantity), 0),
    [cart.items]
  );

  const packedCount = useMemo(
    () => cart.items.filter((_, idx) => Boolean(checkedMap[idx])).length,
    [cart.items, checkedMap]
  );

  const allPacked = packedCount === cart.items.length && cart.items.length > 0;

  function toggleItem(index) {
    setCheckedMap((prev) => ({
      ...prev,
      [index]: !prev[index],
    }));
  }

  async function handleConfirmMarkSent() {
    if (markingSent || isSent) return;
    setMarkingSent(true);

    try {
      const res = await fetch(`/api/cart/${cart.slug}/mark-sent`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not update stock for this order.');
      }

      setIsSent(true);
      setSentAt(data.cart?.sentAt || new Date().toISOString());
      setShowConfirmModal(false);
      setToast({
        message: data.alreadySent
          ? 'Delivery was already marked done.'
          : 'Delivery done! Stock updated & recorded in Hisaab Analytics.',
        type: 'success',
      });
    } catch (err) {
      setToast({
        message: err.message || 'Failed to mark delivery done.',
        type: 'error',
      });
    } finally {
      setMarkingSent(false);
    }
  }

  const createdFormatted = new Date(cart.createdAt).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });

  const sentFormatted = sentAt
    ? new Date(sentAt).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
      })
    : '';

  return (
    <div className="min-h-screen bg-[#F1F3F6] pb-10">
      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: '', type: 'success' })}
      />

      {/* Compact Brand Header */}
      <header
        className="text-white sticky top-0 z-20 shadow-sm"
        style={{ background: 'var(--brand-bg, var(--brand-primary, #880E4F))' }}
      >
        <div className="max-w-lg mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <div className="relative w-8 h-8 rounded-full bg-white p-0.5 shrink-0 overflow-hidden">
              <Image
                src={logoSrc}
                alt={storeName}
                fill
                sizes="32px"
                className="object-cover rounded-full"
              />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold leading-tight truncate">
                {storeName}
              </p>
              <p className="text-[11px] text-white/85">Order Summary Sheet</p>
            </div>
          </div>
          <span className="text-xs font-mono bg-white/15 px-2.5 py-1 rounded shrink-0">
            #{cart.slug}
          </span>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-3 pt-3 space-y-3 animate-fade-in">
        {/* Packing Progress Banner */}
        <div className="bg-white border border-[#E0E0E0] rounded-md p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <PackageCheck
                className={`w-5 h-5 ${allPacked ? 'text-[#388E3C]' : ''}`}
                style={
                  !allPacked
                    ? { color: 'var(--brand-primary, #880E4F)' }
                    : undefined
                }
              />
              <span className="text-sm font-bold text-[#212121]">
                {allPacked
                  ? 'All items packed!'
                  : `Packing Checklist (${packedCount}/${cart.items.length})`}
              </span>
            </div>
            <span className="text-xs text-gray-500 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {createdFormatted}
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Tap any item below to tick it off while packing. Link valid for 10
            hours.
          </p>
        </div>

        {/* Customer Google Maps Delivery Location Button (if shared) */}
        {cart.locationUrl && (
          <a
            href={cart.locationUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[48px] px-4 rounded-md bg-[#2874F0] hover:bg-[#1E63D6] text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-colors"
          >
            <MapPin className="w-4 h-4 shrink-0" />
            Open Customer Location in Google Maps
          </a>
        )}

        {/* Checklist Items */}
        <div className="bg-white border border-[#E0E0E0] rounded-md divide-y divide-[#E0E0E0] overflow-hidden">
          {cart.items.map((item, idx) => {
            const isChecked = Boolean(checkedMap[idx]);
            const subtotal = Number(item.price) * Number(item.quantity);

            return (
              <button
                key={`${item.productId}-${item.size || 'Standard'}-${idx}`}
                type="button"
                onClick={() => toggleItem(idx)}
                className={`w-full text-left flex items-center gap-3 p-3.5 transition-colors ${
                  isChecked ? 'bg-green-50/70' : 'bg-white hover:bg-gray-50'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`w-6 h-6 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${
                    isChecked
                      ? 'bg-[#388E3C] border-[#388E3C] text-white'
                      : 'border-gray-400 bg-white'
                  }`}
                >
                  {isChecked && <Check className="w-4 h-4 stroke-[3]" />}
                </span>

                <div className="relative w-14 h-14 rounded border border-[#E0E0E0] bg-[#FAFAFA] overflow-hidden shrink-0">
                  <Image
                    src={item.imageUrl}
                    alt={item.title}
                    fill
                    sizes="56px"
                    className={`object-cover ${isChecked ? 'opacity-70' : ''}`}
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <p
                    className={`text-sm font-medium leading-snug line-clamp-2 ${
                      isChecked
                        ? 'line-through text-gray-500'
                        : 'text-[#212121]'
                    }`}
                  >
                    {item.title}
                  </p>
                  <div className="flex items-center justify-between gap-2 mt-1.5">
                    <div className="flex items-center flex-wrap gap-1.5">
                      <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#F1F3F6] text-[11px] font-semibold text-gray-700">
                        {item.size || 'Standard'}
                      </span>
                      <span
                        className="inline-flex items-center px-2 py-0.5 rounded bg-[#F1F3F6] text-xs font-bold"
                        style={{ color: 'var(--brand-primary, #880E4F)' }}
                      >
                        Qty: {item.quantity}
                      </span>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-sm font-bold text-[#212121]">
                        {formatINR(subtotal)}
                      </span>
                      {item.quantity > 1 && (
                        <span className="block text-[11px] text-gray-500">
                          {formatINR(item.price)} × {item.quantity}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Itemized Pricing Card */}
        <div className="bg-white border border-[#E0E0E0] rounded-md p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-gray-600">
            <span>
              Subtotal ({cart.items.length} items · {totalUnits}{' '}
              {totalUnits === 1 ? 'unit' : 'units'})
            </span>
            <span className="font-semibold text-[#212121]">
              {formatINR(cart.subtotal)}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs text-gray-600">
            <span>Delivery Charge</span>
            {Number(cart.deliveryCharge) === 0 ? (
              <span className="font-bold text-[#388E3C]">FREE</span>
            ) : (
              <span className="font-semibold text-[#212121]">
                {formatINR(cart.deliveryCharge)}
              </span>
            )}
          </div>
          <div className="flex items-center justify-between text-xs text-gray-600">
            <span>Packaging Charge</span>
            {Number(cart.packagingCharge) === 0 ? (
              <span className="font-bold text-[#388E3C]">FREE</span>
            ) : (
              <span className="font-semibold text-[#212121]">
                {formatINR(cart.packagingCharge)}
              </span>
            )}
          </div>
          <div className="flex items-center justify-between pt-2.5 border-t border-[#E0E0E0]">
            <span className="text-base font-bold text-[#212121]">
              Grand Total
            </span>
            <span
              className="text-xl font-bold"
              style={{ color: 'var(--brand-primary, #880E4F)' }}
            >
              {formatINR(cart.grandTotal)}
            </span>
          </div>
        </div>

        {/* Admin-Only Delivery Done & Hisaab Recording Control */}
        {isAdmin && (
          <div className="bg-white border border-[#E0E0E0] rounded-md p-4 space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
              Admin Delivery &amp; Hisaab
            </p>
            {isSent ? (
              <div className="space-y-2">
                <div className="w-full min-h-[48px] px-4 py-2.5 rounded-md bg-green-50 border border-green-300 text-[#388E3C] flex items-center justify-center gap-2 text-sm font-bold">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span>
                    Delivery Done ✓ — Stock &amp; Hisaab Updated
                    {sentFormatted ? ` (${sentFormatted})` : ''}
                  </span>
                </div>
                <Link
                  href="/admin"
                  className="w-full min-h-[42px] px-4 rounded-md border border-[#E0E0E0] bg-[#FAFAFA] hover:bg-gray-100 text-xs font-bold text-[#212121] flex items-center justify-center gap-1.5"
                >
                  <BarChart3
                    className="w-4 h-4"
                    style={{ color: 'var(--brand-primary, #880E4F)' }}
                  />
                  View in Admin Hisaab Analytics
                </Link>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowConfirmModal(true)}
                className="w-full min-h-[52px] px-4 rounded-md bg-[#388E3C] hover:bg-[#2E7D32] active:bg-[#256628] text-white text-sm font-bold flex items-center justify-center gap-2.5 shadow-sm transition-colors"
              >
                <span className="w-5 h-5 rounded border-2 border-white/90 flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                </span>
                Tick Delivery Done · Deduct Stock &amp; Save Hisaab
              </button>
            )}
          </div>
        )}

        {/* Return to Store Button */}
        <Link
          href="/"
          className="w-full min-h-[48px] rounded border border-[#E0E0E0] bg-white hover:bg-gray-50 text-[#212121] text-sm font-semibold flex items-center justify-center gap-2"
        >
          <Store
            className="w-4 h-4"
            style={{ color: 'var(--brand-primary, #880E4F)' }}
          />
          Browse {storeName}
        </Link>
      </main>

      {/* Admin Confirmation Dialog */}
      {isAdmin && showConfirmModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm delivery done"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 animate-fade-in"
          onClick={() => !markingSent && setShowConfirmModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white rounded-lg p-5 shadow-xl space-y-4 animate-pop-in"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-green-50 text-[#388E3C] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#212121]">
                  Confirm Delivery Done
                </h2>
                <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                  Mark this order as delivered, deduct per-size stock, and
                  permanently add <strong>{formatINR(cart.grandTotal)}</strong>{' '}
                  to your Admin Hisaab Analytics?
                </p>
              </div>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                disabled={markingSent}
                onClick={() => setShowConfirmModal(false)}
                className="flex-1 min-h-[44px] rounded border border-[#E0E0E0] bg-white text-sm font-semibold text-[#212121]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={markingSent}
                onClick={handleConfirmMarkSent}
                className="flex-1 min-h-[44px] rounded bg-[#388E3C] hover:bg-[#2E7D32] disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-1.5"
              >
                {markingSent ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  'Yes, Done ✓'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
