'use client';

import { useEffect, useState, useMemo, useRef } from 'react';
import Image from 'next/image';
import {
  Minus,
  Plus,
  X,
  ShoppingBag,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useCart, makeCartKey } from '@/context/CartContext';
import { formatINR, getDiscountPercent } from '@/lib/constants';

export default function ProductDetailModal({ product, settings, onClose }) {
  const {
    getItemQuantity,
    addItem,
    incrementItem,
    decrementItem,
    setIsCartOpen,
  } = useCart();

  const sliderRef = useRef(null);

  const productImages = useMemo(() => {
    if (!product) return [];
    if (Array.isArray(product.images) && product.images.length > 0) {
      return product.images.map((img) => img.url).filter(Boolean);
    }
    return product.imageUrl ? [product.imageUrl] : [];
  }, [product]);

  const [activeSlide, setActiveSlide] = useState(0);

  const variants = useMemo(() => {
    if (!product) return [];
    if (Array.isArray(product.variants) && product.variants.length > 0) {
      return product.variants;
    }
    return [{ size: 'Standard', stock: product.inStock === false ? 0 : 10 }];
  }, [product]);

  const defaultSize = useMemo(() => {
    if (variants.length === 0) return 'Standard';
    const firstAvailable = variants.find((v) => v.stock > 0);
    return (firstAvailable || variants[0]).size;
  }, [variants]);

  const [selectedSize, setSelectedSize] = useState(defaultSize);

  useEffect(() => {
    setSelectedSize(defaultSize);
    setActiveSlide(0);
    if (sliderRef.current) {
      sliderRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
  }, [defaultSize, product?._id]);

  useEffect(() => {
    if (!product) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKey);
    };
  }, [product, onClose]);

  if (!product) return null;

  function scrollToSlide(index) {
    const clamped = Math.max(0, Math.min(productImages.length - 1, index));
    setActiveSlide(clamped);
    if (sliderRef.current) {
      sliderRef.current.scrollTo({
        left: clamped * sliderRef.current.clientWidth,
        behavior: 'smooth',
      });
    }
  }

  function handleSliderScroll() {
    if (!sliderRef.current) return;
    const width = sliderRef.current.clientWidth;
    if (width <= 0) return;
    const nextIdx = Math.round(sliderRef.current.scrollLeft / width);
    if (nextIdx !== activeSlide) {
      setActiveSlide(nextIdx);
    }
  }

  const activeVariant =
    variants.find((v) => v.size === selectedSize) ||
    variants[0] || { size: 'Standard', stock: 0 };
  const activeStock = Math.max(0, Number(activeVariant.stock) || 0);
  const totalStock = variants.reduce((s, v) => s + (Number(v.stock) || 0), 0);
  const isProductOut = product.inStock === false || totalStock <= 0;
  const isSelectedSizeOut = isProductOut || activeStock <= 0;

  const showSizePills =
    variants.length > 1 ||
    (variants.length === 1 && variants[0].size.toLowerCase() !== 'standard');

  const cartKey = makeCartKey(product._id, activeVariant.size);
  const quantity = getItemQuantity(product._id, activeVariant.size);
  const atStockLimit = quantity >= activeStock;
  const discount = getDiscountPercent(product.price, product.mrp);
  const storeName = settings?.storeName || 'ZIVACART';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={product.title}
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/50"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full md:max-w-lg bg-white rounded-t-2xl md:rounded-lg max-h-[90vh] flex flex-col overflow-hidden shadow-xl"
      >
        {/* Top Sheet Handle & Close Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#E0E0E0] shrink-0">
          <span
            className="text-xs font-semibold uppercase tracking-wider"
            style={{ color: 'var(--brand-primary, #880E4F)' }}
          >
            {product.category}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product details"
            className="w-9 h-9 rounded-full flex items-center justify-center text-gray-600 hover:bg-gray-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto flex-1">
          {/* Swipeable Multi-Image Gallery */}
          <div className="relative bg-[#FAFAFA] border-b border-[#F1F3F6]">
            <div
              ref={sliderRef}
              onScroll={handleSliderScroll}
              className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar scroll-smooth"
            >
              {productImages.map((imgUrl, idx) => (
                <div
                  key={`${imgUrl}-${idx}`}
                  className="relative w-full shrink-0 snap-center aspect-square max-h-[340px]"
                >
                  <Image
                    src={imgUrl}
                    alt={`${product.title} - photo ${idx + 1}`}
                    fill
                    sizes="(max-width: 768px) 100vw, 512px"
                    className={`object-contain p-2 ${isProductOut ? 'opacity-60' : ''}`}
                  />
                </div>
              ))}
            </div>

            {isProductOut && (
              <span className="absolute top-3 left-3 bg-gray-800 text-white text-xs font-semibold px-2.5 py-1 rounded">
                Out of Stock
              </span>
            )}

            {productImages.length > 1 && (
              <>
                <span className="absolute top-3 right-3 bg-black/65 text-white text-[11px] font-semibold px-2 py-0.5 rounded-full">
                  {activeSlide + 1} / {productImages.length}
                </span>

                {activeSlide > 0 && (
                  <button
                    type="button"
                    onClick={() => scrollToSlide(activeSlide - 1)}
                    aria-label="Previous photo"
                    className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white border border-[#E0E0E0] shadow flex items-center justify-center text-[#212121]"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                )}

                {activeSlide < productImages.length - 1 && (
                  <button
                    type="button"
                    onClick={() => scrollToSlide(activeSlide + 1)}
                    aria-label="Next photo"
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white border border-[#E0E0E0] shadow flex items-center justify-center text-[#212121]"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                )}

                {/* Dot Indicators */}
                <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-black/40 px-2 py-1 rounded-full">
                  {productImages.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => scrollToSlide(idx)}
                      aria-label={`View photo ${idx + 1}`}
                      className={`h-2 rounded-full transition-all ${
                        idx === activeSlide
                          ? 'w-4 bg-white'
                          : 'w-2 bg-white/60 hover:bg-white/85'
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Clickable Thumbnail Strip when multiple photos */}
          {productImages.length > 1 && (
            <div className="flex items-center gap-2 px-4 py-2 bg-white border-b border-[#F1F3F6] overflow-x-auto no-scrollbar">
              {productImages.map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}-thumb-${idx}`}
                  type="button"
                  onClick={() => scrollToSlide(idx)}
                  style={
                    idx === activeSlide
                      ? { borderColor: 'var(--brand-primary, #880E4F)' }
                      : undefined
                  }
                  className={`relative w-12 h-12 rounded overflow-hidden shrink-0 border-2 bg-[#FAFAFA] ${
                    idx === activeSlide
                      ? ''
                      : 'border-[#E0E0E0] opacity-75 hover:opacity-100'
                  }`}
                >
                  <Image
                    src={imgUrl}
                    alt={`Thumbnail ${idx + 1}`}
                    fill
                    sizes="48px"
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          <div className="p-4 space-y-3">
            <h2 className="text-base sm:text-lg font-semibold text-[#212121] leading-snug">
              {product.title}
            </h2>

            <div className="flex items-baseline flex-wrap gap-2">
              <span className="text-2xl font-bold text-[#212121]">
                {formatINR(product.price)}
              </span>
              {product.mrp && product.mrp > product.price && (
                <>
                  <span className="text-sm text-gray-500 line-through">
                    {formatINR(product.mrp)}
                  </span>
                  {discount > 0 && (
                    <span className="text-sm font-bold text-[#388E3C]">
                      {discount}% off
                    </span>
                  )}
                </>
              )}
            </div>

            {/* Size Variant Selector */}
            {showSizePills && (
              <div className="pt-2 border-t border-[#E0E0E0]">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-gray-600">
                    Select Size / Variant
                  </span>
                  {!isSelectedSizeOut && activeStock <= 5 && (
                    <span className="text-xs font-semibold text-amber-700">
                      Only {activeStock} left
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {variants.map((v) => {
                    const isSelected = v.size === activeVariant.size;
                    const vOut = v.stock <= 0;
                    return (
                      <button
                        key={v.size}
                        type="button"
                        disabled={vOut}
                        onClick={() => setSelectedSize(v.size)}
                        style={
                          isSelected && !vOut
                            ? {
                                backgroundColor:
                                  'var(--brand-primary, #880E4F)',
                                borderColor: 'var(--brand-primary, #880E4F)',
                              }
                            : undefined
                        }
                        className={`min-h-[38px] px-3.5 py-1.5 rounded text-xs font-semibold border transition-colors ${
                          vOut
                            ? 'bg-gray-100 text-gray-400 border-gray-200 line-through cursor-not-allowed'
                            : isSelected
                              ? 'text-white'
                              : 'bg-[#F1F3F6] text-[#212121] border-[#E0E0E0] hover:bg-gray-200'
                        }`}
                      >
                        {v.size}
                        {vOut ? ' (Out)' : ''}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {!showSizePills && !isSelectedSizeOut && activeStock <= 5 && (
              <p className="text-xs font-semibold text-amber-700">
                Hurry — only {activeStock} left in stock
              </p>
            )}

            {product.description ? (
              <div className="pt-2 border-t border-[#E0E0E0]">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1">
                  Product Details
                </h3>
                <p className="text-sm text-gray-700 whitespace-pre-line leading-relaxed">
                  {product.description}
                </p>
              </div>
            ) : (
              <p className="text-xs text-gray-500 pt-1">
                100% genuine cosmetic product from {storeName}.
              </p>
            )}
          </div>
        </div>

        {/* Bottom Sticky Action Footer */}
        <div className="p-3 sm:p-4 border-t border-[#E0E0E0] bg-white pb-safe shrink-0">
          {isSelectedSizeOut ? (
            <button
              type="button"
              disabled
              className="w-full min-h-[48px] rounded bg-gray-200 text-gray-500 text-sm font-semibold cursor-not-allowed"
            >
              Out of Stock
            </button>
          ) : quantity === 0 ? (
            <button
              type="button"
              onClick={() => addItem(product, activeVariant.size, activeStock)}
              className="w-full min-h-[48px] rounded bg-[#FB641B] hover:bg-[#E55A14] text-white text-sm font-bold tracking-wide transition-colors"
            >
              + ADD TO CART · {formatINR(product.price)}
            </button>
          ) : (
            <div className="flex items-center gap-2.5">
              <div
                className="flex items-center justify-between border-2 rounded min-h-[48px] w-36 overflow-hidden shrink-0"
                style={{ borderColor: 'var(--brand-primary, #880E4F)' }}
              >
                <button
                  type="button"
                  onClick={() => decrementItem(cartKey)}
                  aria-label="Decrease quantity"
                  style={{ backgroundColor: 'var(--brand-primary, #880E4F)' }}
                  className="w-11 min-h-[46px] flex items-center justify-center text-white hover:opacity-90"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span
                  className="text-sm font-bold"
                  style={{ color: 'var(--brand-primary, #880E4F)' }}
                >
                  {quantity}
                </span>
                <button
                  type="button"
                  disabled={atStockLimit}
                  onClick={() => incrementItem(cartKey, activeStock)}
                  aria-label="Increase quantity"
                  style={{ backgroundColor: 'var(--brand-primary, #880E4F)' }}
                  className="w-11 min-h-[46px] flex items-center justify-center text-white hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  setIsCartOpen(true);
                }}
                style={{ backgroundColor: 'var(--brand-primary, #880E4F)' }}
                className="flex-1 min-h-[48px] rounded hover:opacity-95 text-white text-sm font-bold flex items-center justify-center gap-2"
              >
                <ShoppingBag className="w-4 h-4" />
                View Cart
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
