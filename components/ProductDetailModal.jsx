'use client';

import { useEffect, useState, useMemo } from 'react';
import Image from 'next/image';
import { Minus, Plus, X, ShoppingBag } from 'lucide-react';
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

  const activeVariant =
    variants.find((v) => v.size === selectedSize) ||
    variants[0] || { size: 'Standard', stock: 0 };
  const activeStock = Math.max(0, Number(activeVariant.stock) || 0);
  const totalStock = variants.reduce((s, v) => s + (Number(v.stock) || 0), 0);
  const isProductOut = product.inStock === false || totalStock <= 0;
  const isSelectedSizeOut = isProductOut || activeStock <= 0;

  const showSizePills =
    variants.length > 1 ||
    (variants.length === 1 &&
      variants[0].size.toLowerCase() !== 'standard');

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
          <div className="relative w-full aspect-square max-h-[340px] bg-[#FAFAFA] border-b border-[#F1F3F6] mx-auto">
            <Image
              src={product.imageUrl}
              alt={product.title}
              fill
              sizes="(max-width: 768px) 100vw, 512px"
              className={`object-contain p-2 ${isProductOut ? 'opacity-60' : ''}`}
            />
            {isProductOut && (
              <span className="absolute top-3 left-3 bg-gray-800 text-white text-xs font-semibold px-2.5 py-1 rounded">
                Out of Stock
              </span>
            )}
          </div>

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
                                backgroundColor: 'var(--brand-primary, #880E4F)',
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
