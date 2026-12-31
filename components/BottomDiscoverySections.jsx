'use client';

import { useMemo } from 'react';
import Image from 'next/image';
import { Flame, Star, Sparkles, ChevronRight, Tag } from 'lucide-react';
import { formatINR, getEffectiveProductPricing } from '@/lib/constants';

function MiniProductCard({ product, categoryDiscountMap, onOpenDetail }) {
  const pricing = getEffectiveProductPricing(product, categoryDiscountMap);
  const hasRating = Number(product.reviewCount) > 0 && Number(product.avgRating) > 0;

  return (
    <button
      type="button"
      onClick={() => onOpenDetail(product)}
      className="w-[142px] sm:w-[162px] shrink-0 bg-white border border-[#E0E0E0] rounded-md overflow-hidden text-left card-interactive flex flex-col"
    >
      <div className="relative w-full aspect-square bg-[#FAFAFA] border-b border-[#F1F3F6] overflow-hidden">
        <Image
          src={product.imageUrl}
          alt={product.title}
          fill
          loading="lazy"
          sizes="162px"
          className="object-cover"
        />
        {pricing.displayDiscountPercent >= 1 && (
          <span className="absolute top-1.5 left-1.5 bg-[#388E3C] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-sm shadow-sm">
            {pricing.displayDiscountPercent}% OFF
          </span>
        )}
        {hasRating && (
          <span className="absolute bottom-1.5 left-1.5 bg-white/95 text-[#212121] text-[10px] font-bold px-1.5 py-0.5 rounded shadow-sm inline-flex items-center gap-0.5">
            <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
            {Number(product.avgRating).toFixed(1)}
          </span>
        )}
      </div>

      <div className="p-2 flex-1 flex flex-col justify-between">
        <p className="text-xs font-medium text-[#212121] line-clamp-2 leading-snug">
          {product.title}
        </p>
        <div className="flex items-baseline flex-wrap gap-1 mt-1.5">
          <span className="text-sm font-bold text-[#212121]">
            {formatINR(pricing.finalPrice)}
          </span>
          {pricing.strikePrice && pricing.strikePrice > pricing.finalPrice && (
            <span className="text-[11px] text-gray-500 line-through">
              {formatINR(pricing.strikePrice)}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

export default function BottomDiscoverySections({
  products = [],
  categoryList = [],
  categoryDiscountMap = {},
  onOpenDetail,
  onSelectCategory,
}) {
  const inStockProducts = useMemo(
    () => products.filter((p) => p.inStock !== false),
    [products]
  );

  // 1. Top Discounted Deals
  const topDiscounted = useMemo(() => {
    return [...inStockProducts]
      .map((p) => ({
        product: p,
        discount: getEffectiveProductPricing(p, categoryDiscountMap)
          .displayDiscountPercent,
      }))
      .filter((entry) => entry.discount > 0)
      .sort((a, b) => b.discount - a.discount)
      .slice(0, 10)
      .map((entry) => entry.product);
  }, [inStockProducts, categoryDiscountMap]);

  // 2. Top Rated Products (when ratings exist)
  const topRated = useMemo(() => {
    return [...inStockProducts]
      .filter((p) => Number(p.reviewCount) > 0 && Number(p.avgRating) >= 4)
      .sort(
        (a, b) =>
          Number(b.avgRating) - Number(a.avgRating) ||
          Number(b.reviewCount) - Number(a.reviewCount)
      )
      .slice(0, 10);
  }, [inStockProducts]);

  // 3. Budget Picks Under ₹299
  const budgetPicks = useMemo(() => {
    return [...inStockProducts]
      .filter(
        (p) =>
          getEffectiveProductPricing(p, categoryDiscountMap).finalPrice <= 299
      )
      .sort(
        (a, b) =>
          getEffectiveProductPricing(a, categoryDiscountMap).finalPrice -
          getEffectiveProductPricing(b, categoryDiscountMap).finalPrice
      )
      .slice(0, 10);
  }, [inStockProducts, categoryDiscountMap]);

  // 4. Category-by-Category Product Shelves
  const categoryShelves = useMemo(() => {
    const names = categoryList.map((c) => c.name).filter((n) => n && n !== 'All');
    // Also include any product category not in categoryList
    for (const p of inStockProducts) {
      if (p.category && !names.includes(p.category)) {
        names.push(p.category);
      }
    }

    return names
      .map((catName) => ({
        name: catName,
        discountPercent: categoryDiscountMap[catName] || 0,
        items: inStockProducts
          .filter((p) => p.category === catName)
          .slice(0, 10),
      }))
      .filter((shelf) => shelf.items.length > 0);
  }, [categoryList, inStockProducts, categoryDiscountMap]);

  if (inStockProducts.length === 0) return null;

  return (
    <div className="space-y-4 mt-6 pt-5 border-t border-[#E0E0E0]">
      {/* Top Discounted Deals Shelf */}
      {topDiscounted.length > 0 && (
        <section className="bg-white border border-[#E0E0E0] rounded-lg p-3 sm:p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-full bg-orange-50 text-[#FB641B] flex items-center justify-center shrink-0">
                <Flame className="w-4 h-4 fill-[#FB641B]" />
              </span>
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-[#212121] leading-tight">
                  Top Discounted Deals
                </h2>
                <p className="text-[11px] text-gray-500">
                  Biggest savings live right now
                </p>
              </div>
            </div>
          </div>

          <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
            {topDiscounted.map((product) => (
              <MiniProductCard
                key={`deal-${product._id}`}
                product={product}
                categoryDiscountMap={categoryDiscountMap}
                onOpenDetail={onOpenDetail}
              />
            ))}
          </div>
        </section>
      )}

      {/* Top Rated Shelf */}
      {topRated.length > 0 && (
        <section className="bg-white border border-[#E0E0E0] rounded-lg p-3 sm:p-4 space-y-3">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-full bg-amber-50 text-amber-500 flex items-center justify-center shrink-0">
              <Star className="w-4 h-4 fill-amber-400" />
            </span>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-[#212121] leading-tight">
                Customer Favorites
              </h2>
              <p className="text-[11px] text-gray-500">
                Highest rated by shoppers
              </p>
            </div>
          </div>

          <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
            {topRated.map((product) => (
              <MiniProductCard
                key={`rated-${product._id}`}
                product={product}
                categoryDiscountMap={categoryDiscountMap}
                onOpenDetail={onOpenDetail}
              />
            ))}
          </div>
        </section>
      )}

      {/* Budget Picks Under ₹299 */}
      {budgetPicks.length >= 2 && (
        <section className="bg-white border border-[#E0E0E0] rounded-lg p-3 sm:p-4 space-y-3">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-full bg-green-50 text-[#388E3C] flex items-center justify-center shrink-0">
              <Tag className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-[#212121] leading-tight">
                Pocket-Friendly Picks Under ₹299
              </h2>
              <p className="text-[11px] text-gray-500">
                Everyday beauty essentials at great prices
              </p>
            </div>
          </div>

          <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
            {budgetPicks.map((product) => (
              <MiniProductCard
                key={`budget-${product._id}`}
                product={product}
                categoryDiscountMap={categoryDiscountMap}
                onOpenDetail={onOpenDetail}
              />
            ))}
          </div>
        </section>
      )}

      {/* Category-by-Category Showcases */}
      {categoryShelves.map((shelf) => (
        <section
          key={`shelf-${shelf.name}`}
          className="bg-white border border-[#E0E0E0] rounded-lg p-3 sm:p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles
                className="w-4 h-4 shrink-0"
                style={{ color: 'var(--brand-primary, #880E4F)' }}
              />
              <h2 className="text-sm sm:text-base font-extrabold text-[#212121] truncate">
                {shelf.name}
              </h2>
              {shelf.discountPercent > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-[#388E3C] text-white text-[10px] font-bold shrink-0">
                  Flat {shelf.discountPercent}% OFF
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                onSelectCategory(shelf.name);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              style={{ color: 'var(--brand-primary, #880E4F)' }}
              className="text-xs font-bold inline-flex items-center gap-0.5 hover:underline shrink-0"
            >
              View All
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
            {shelf.items.map((product) => (
              <MiniProductCard
                key={`cat-${shelf.name}-${product._id}`}
                product={product}
                categoryDiscountMap={categoryDiscountMap}
                onOpenDetail={onOpenDetail}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
