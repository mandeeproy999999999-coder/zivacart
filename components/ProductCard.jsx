'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
import Image from 'next/image';
import { Minus, Plus, Heart, Star } from 'lucide-react';
import { useCart, makeCartKey } from '@/context/CartContext';
import { formatINR, getEffectiveProductPricing } from '@/lib/constants';

export default function ProductCard({
  product,
  categoryDiscountMap = {},
  onOpenDetail,
}) {
  const {
    getItemQuantity,
    addItem,
    incrementItem,
    decrementItem,
    isWishlisted,
    toggleWishlist,
  } = useCart();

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

  const hasMultipleSizes = variants.length > 1;
  const primaryVariant = variants[0];
  const primaryStock = Math.max(0, Number(primaryVariant?.stock) || 0);
  const totalProductStock = variants.reduce(
    (s, v) => s + (Number(v.stock) || 0),
    0
  );
  const isProductOutOfStock = product.inStock === false || totalProductStock <= 0;

  const pricing = useMemo(
    () => getEffectiveProductPricing(product, categoryDiscountMap),
    [product, categoryDiscountMap]
  );

  const cartKey = makeCartKey(product._id, primaryVariant.size);
  const quantity = hasMultipleSizes
    ? variants.reduce((sum, v) => sum + getItemQuantity(product._id, v.size), 0)
    : getItemQuantity(product._id, primaryVariant.size);
  const atStockLimit = !hasMultipleSizes && quantity >= primaryStock;

  const saved = isWishlisted(product._id);
  const currentImgSrc = productImages[activeImageIdx] || product.imageUrl;
  const hasRating =
    Number(product.reviewCount) > 0 && Number(product.avgRating) > 0;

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
    <article className="bg-white border border-[#E0E0E0] rounded-md overflow-hidden flex flex-col justify-between card-interactive">
      {/* Tappable Product Image & Info (Sizes hidden on Home Page — shown inside product) */}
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
              className={`object-cover transition-transform duration-200 group-hover:scale-[1.03] ${
                isProductOutOfStock ? 'opacity-60 grayscale-[35%]' : ''
              }`}
            />

            {isProductOutOfStock && (
              <span className="absolute top-1.5 left-1.5 bg-gray-800/85 text-white text-[10px] font-semibold px-2 py-0.5 rounded-sm uppercase tracking-wide">
                Out of Stock
              </span>
            )}

            {!isProductOutOfStock && pricing.displayDiscountPercent >= 1 && (
              <span className="absolute top-1.5 left-1.5 bg-[#388E3C] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-sm">
                {pricing.displayDiscountPercent}% OFF
              </span>
            )}

            {/* Wishlist Heart Toggle */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleWishlist(product._id);
              }}
              aria-label={saved ? 'Remove from saved' : 'Save product'}
              className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-white/90 hover:bg-white shadow-sm flex items-center justify-center transition-transform active:scale-90"
            >
              <Heart
                className={`w-3.5 h-3.5 ${
                  saved
                    ? 'fill-[#E91E63] text-[#E91E63]'
                    : 'text-gray-500'
                }`}
              />
            </button>

            {/* Star Rating Pill (when product has reviews) */}
            {hasRating && (
              <span className="absolute bottom-1.5 left-1.5 bg-white/95 text-[#212121] text-[10px] font-bold px-1.5 py-0.5 rounded shadow-sm inline-flex items-center gap-0.5">
                <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                {Number(product.avgRating).toFixed(1)}
                <span className="text-gray-500 font-normal">
                  ({product.reviewCount})
                </span>
              </span>
            )}

            {productImages.length > 1 && (
              <div className="absolute bottom-1.5 right-1.5 flex items-center gap-1 bg-black/40 px-1.5 py-0.5 rounded-full">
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
            )}
          </div>

          {/* Title & Price Hierarchy */}
          <div className="px-2 pt-2 pb-1 sm:px-2.5 sm:pt-2.5">
            <p className="text-[11px] text-gray-500 font-medium truncate">
              {product.category}
            </p>
            <h3 className="text-[13px] sm:text-sm font-medium text-[#212121] line-clamp-2 min-h-[2.4em] leading-snug mt-0.5">
              {product.title}
            </h3>

            <div className="flex items-baseline flex-wrap gap-x-1.5 gap-y-0.5 mt-1.5">
              <span className="text-[15px] sm:text-base font-bold text-[#212121]">
                {formatINR(pricing.finalPrice)}
              </span>
              {pricing.strikePrice &&
                pricing.strikePrice > pricing.finalPrice && (
                  <>
                    <span className="text-xs text-gray-500 line-through">
                      {formatINR(pricing.strikePrice)}
                    </span>
                    {pricing.displayDiscountPercent > 0 && (
                      <span className="text-xs font-semibold text-[#388E3C]">
                        {pricing.displayDiscountPercent}% off
                      </span>
                    )}
                  </>
                )}
            </div>

            {!isProductOutOfStock && totalProductStock <= 5 && (
              <p className="text-[11px] font-semibold text-amber-700 mt-1">
                Only {totalProductStock} left
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Thumb-Friendly 44px CTA */}
      <div className="px-2 pb-2 sm:px-2.5 sm:pb-2.5 pt-1.5">
        {isProductOutOfStock ? (
          <button
            type="button"
            disabled
            className="w-full min-h-[44px] rounded border border-[#E0E0E0] bg-gray-100 text-gray-500 text-xs font-semibold cursor-not-allowed"
          >
            Out of Stock
          </button>
        ) : hasMultipleSizes ? (
          <button
            type="button"
            onClick={() => onOpenDetail(product)}
            className="w-full min-h-[44px] rounded bg-[#FB641B] hover:bg-[#E55A14] active:bg-[#D14F0F] text-white text-sm font-bold tracking-wide transition-colors flex items-center justify-center gap-1"
          >
            {quantity > 0 ? `In Cart (${quantity}) · View` : '+ ADD'}
          </button>
        ) : quantity === 0 ? (
          <button
            type="button"
            onClick={() =>
              addItem(
                product,
                primaryVariant.size,
                primaryStock,
                pricing.finalPrice,
                pricing.strikePrice
              )
            }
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
              onClick={() => incrementItem(cartKey, primaryStock)}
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
