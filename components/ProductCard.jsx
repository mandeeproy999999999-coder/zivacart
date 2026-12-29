'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
import Image from 'next/image';
import { Minus, Plus } from 'lucide-react';
import { useCart, makeCartKey } from '@/context/CartContext';
import { formatINR, getDiscountPercent } from '@/lib/constants';

export default function ProductCard({ product, onOpenDetail }) {
  const { getItemQuantity, addItem, incrementItem, decrementItem } = useCart();

  const productImages = useMemo(() => {
    if (Array.isArray(product.images) && product.images.length > 0) {
      return product.images.map((img) => img.url).filter(Boolean);
    }
    return product.imageUrl ? [product.imageUrl] : [];
  }, [product.images, product.imageUrl]);

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const touchStartXRef = useRef(null);
  const swipedRef = useRef(false);

  useEffect(() => {
    setActiveImageIdx(0);
  }, [product._id]);

  const variants = useMemo(() => {
    if (Array.isArray(product.variants) && product.variants.length > 0) {
      return product.variants;
    }
    return [{ size: 'Standard', stock: product.inStock === false ? 0 : 10 }];
  }, [product.variants, product.inStock]);

  const defaultSize = useMemo(() => {
    const firstAvailable = variants.find((v) => v.stock > 0);
    return (firstAvailable || variants[0]).size;
  }, [variants]);

  const [selectedSize, setSelectedSize] = useState(defaultSize);

  useEffect(() => {
    if (!variants.some((v) => v.size === selectedSize)) {
      setSelectedSize(defaultSize);
    }
  }, [variants, selectedSize, defaultSize]);

  const activeVariant =
    variants.find((v) => v.size === selectedSize) || variants[0];
  const activeStock = Math.max(0, Number(activeVariant?.stock) || 0);
  const totalProductStock = variants.reduce(
    (s, v) => s + (Number(v.stock) || 0),
    0
  );
  const isProductOutOfStock = product.inStock === false || totalProductStock <= 0;
  const isSelectedSizeOut = isProductOutOfStock || activeStock <= 0;

  const showSizePills =
    variants.length > 1 ||
    (variants.length === 1 && variants[0].size.toLowerCase() !== 'standard');

  const cartKey = makeCartKey(product._id, activeVariant.size);
  const quantity = getItemQuantity(product._id, activeVariant.size);
  const atStockLimit = quantity >= activeStock;
  const discount = getDiscountPercent(product.price, product.mrp);
  const currentImgSrc = productImages[activeImageIdx] || product.imageUrl;

  function handleTouchStart(e) {
    if (productImages.length <= 1) return;
    touchStartXRef.current = e.touches[0].clientX;
    swipedRef.current = false;
  }

  function handleTouchEnd(e) {
    if (productImages.length <= 1 || touchStartXRef.current === null) return;
    const deltaX = e.changedTouches[0].clientX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(deltaX) > 35) {
      swipedRef.current = true;
      if (deltaX < 0) {
        setActiveImageIdx((prev) => (prev + 1) % productImages.length);
      } else {
        setActiveImageIdx(
          (prev) => (prev - 1 + productImages.length) % productImages.length
        );
      }
    }
  }

  function handleCardOpen() {
    if (swipedRef.current) {
      swipedRef.current = false;
      return;
    }
    onOpenDetail(product);
  }

  return (
    <article className="bg-white border border-[#E0E0E0] rounded-md overflow-hidden flex flex-col justify-between">
      {/* Tappable Product Image & Info */}
      <div>
        <div
          role="button"
          tabIndex={0}
          onClick={handleCardOpen}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onOpenDetail(product);
            }
          }}
          className="cursor-pointer focus:outline-none group"
        >
          {/* 1:1 Square Product Photo (Swipeable if multiple photos) */}
          <div
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="relative w-full aspect-square bg-[#FAFAFA] overflow-hidden border-b border-[#F1F3F6]"
          >
            <Image
              src={currentImgSrc}
              alt={product.title}
              fill
              loading="lazy"
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
              className={`object-cover transition-transform duration-200 group-hover:scale-[1.02] ${
                isProductOutOfStock ? 'opacity-60 grayscale-[35%]' : ''
              }`}
            />
            {isProductOutOfStock && (
              <span className="absolute top-1.5 left-1.5 bg-gray-800/85 text-white text-[10px] font-semibold px-2 py-0.5 rounded-sm uppercase tracking-wide">
                Out of Stock
              </span>
            )}
            {!isProductOutOfStock && discount >= 5 && (
              <span className="absolute top-1.5 left-1.5 bg-[#388E3C] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-sm">
                {discount}% OFF
              </span>
            )}
            {productImages.length > 1 && (
              <>
                <span className="absolute top-1.5 right-1.5 bg-black/60 text-white text-[10px] font-semibold px-1.5 py-0.5 rounded-sm">
                  {activeImageIdx + 1}/{productImages.length}
                </span>
                <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-black/35 px-1.5 py-0.5 rounded-full">
                  {productImages.map((_, idx) => (
                    <span
                      key={idx}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === activeImageIdx
                          ? 'w-3 bg-white'
                          : 'w-1.5 bg-white/60'
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Title & Price Hierarchy */}
          <div className="px-2 pt-2 sm:px-2.5 sm:pt-2.5">
            <p className="text-[11px] text-gray-500 font-medium truncate">
              {product.category}
            </p>
            <h3 className="text-[13px] sm:text-sm font-medium text-[#212121] line-clamp-2 min-h-[2.4em] leading-snug mt-0.5">
              {product.title}
            </h3>

            <div className="flex items-baseline flex-wrap gap-x-1.5 gap-y-0.5 mt-1.5">
              <span className="text-[15px] sm:text-base font-bold text-[#212121]">
                {formatINR(product.price)}
              </span>
              {product.mrp && product.mrp > product.price && (
                <>
                  <span className="text-xs text-gray-500 line-through">
                    {formatINR(product.mrp)}
                  </span>
                  {discount > 0 && (
                    <span className="text-xs font-semibold text-[#388E3C]">
                      {discount}% off
                    </span>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        {/* Size Pills & Low Stock Notice */}
        <div className="px-2 pt-1.5 pb-1 sm:px-2.5">
          {showSizePills && (
            <div className="flex flex-wrap gap-1 mb-1">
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
                            backgroundColor: 'var(--brand-primary, #880E4F)',
                            borderColor: 'var(--brand-primary, #880E4F)',
                          }
                        : undefined
                    }
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold border transition-colors ${
                      vOut
                        ? 'bg-gray-100 text-gray-400 border-gray-200 line-through cursor-not-allowed'
                        : isSelected
                          ? 'text-white'
                          : 'bg-[#F1F3F6] text-[#212121] border-[#E0E0E0] hover:bg-gray-200'
                    }`}
                  >
                    {v.size}
                  </button>
                );
              })}
            </div>
          )}

          {!isSelectedSizeOut && activeStock >= 1 && activeStock <= 5 && (
            <p className="text-[11px] font-semibold text-amber-700">
              Only {activeStock} left
            </p>
          )}
        </div>
      </div>

      {/* Thumb-Friendly 44px "+ ADD" / "- qty +" Stepper */}
      <div className="px-2 pb-2 sm:px-2.5 sm:pb-2.5 pt-1">
        {isSelectedSizeOut ? (
          <button
            type="button"
            disabled
            className="w-full min-h-[44px] rounded border border-[#E0E0E0] bg-gray-100 text-gray-500 text-xs font-semibold cursor-not-allowed"
          >
            Out of Stock
          </button>
        ) : quantity === 0 ? (
          <button
            type="button"
            onClick={() => addItem(product, activeVariant.size, activeStock)}
            className="w-full min-h-[44px] rounded bg-[#FB641B] hover:bg-[#E55A14] active:bg-[#D14F0F] text-white text-sm font-bold tracking-wide transition-colors flex items-center justify-center gap-1"
          >
            + ADD
          </button>
        ) : (
          <div
            className="w-full min-h-[44px] rounded border-2 bg-white flex items-center justify-between overflow-hidden"
            style={{ borderColor: 'var(--brand-primary, #880E4F)' }}
          >
            <button
              type="button"
              onClick={() => decrementItem(cartKey)}
              aria-label={`Decrease quantity of ${product.title}`}
              style={{ backgroundColor: 'var(--brand-primary, #880E4F)' }}
              className="w-11 min-h-[42px] flex items-center justify-center text-white hover:opacity-90 transition-opacity"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span
              className="text-sm font-bold px-2 select-none"
              style={{ color: 'var(--brand-primary, #880E4F)' }}
            >
              {quantity}
            </span>
            <button
              type="button"
              disabled={atStockLimit}
              onClick={() => incrementItem(cartKey, activeStock)}
              aria-label={`Increase quantity of ${product.title}`}
              style={{ backgroundColor: 'var(--brand-primary, #880E4F)' }}
              className="w-11 min-h-[42px] flex items-center justify-center text-white hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
