'use client';

import Image from 'next/image';
import { Search, ShoppingCart, X, Menu } from 'lucide-react';
import { useCart } from '@/context/CartContext';

export default function Header({
  settings,
  searchQuery,
  onSearchChange,
  onOpenMenu,
}) {
  const { totalCount, setIsCartOpen } = useCart();
  const storeName = settings?.storeName || 'ZIVACART';
  const tagline = settings?.tagline || 'Cosmetics & Beauty Store';
  const logoSrc = settings?.logoUrl || '/logo.png';

  return (
    <header
      className="sticky top-0 z-30 text-white shadow-sm"
      style={{
        background: 'var(--brand-bg, var(--brand-primary, #880E4F))',
      }}
    >
      <div className="max-w-7xl mx-auto px-2.5 sm:px-4">
        {/* Top Row: Menu + Brand + Desktop Inline Search + Cart Badge */}
        <div className="flex items-center justify-between gap-2 sm:gap-3 h-14">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => onOpenMenu?.()}
              aria-label="Open menu"
              className="w-10 h-10 rounded-md hover:bg-black/15 active:bg-black/25 flex items-center justify-center shrink-0 transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>

            <a
              href="/"
              className="flex items-center gap-2 min-w-0 shrink-0 focus:outline-none"
            >
              <div className="relative w-9 h-9 rounded-full bg-white p-0.5 shrink-0 overflow-hidden">
                <Image
                  src={logoSrc}
                  alt={storeName}
                  fill
                  sizes="36px"
                  className="object-cover rounded-full"
                  priority
                />
              </div>
              <div className="leading-tight min-w-0">
                <span className="block text-[15px] sm:text-base font-bold tracking-tight truncate">
                  {storeName}
                </span>
                {tagline && (
                  <span className="block text-[10px] text-white/85 font-medium tracking-wide truncate">
                    {tagline}
                  </span>
                )}
              </div>
            </a>
          </div>

          {/* Desktop Inline Search Bar */}
          <div className="hidden md:flex flex-1 max-w-xl mx-4">
            <div className="relative w-full">
              <Search className="w-4 h-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search lipsticks, serums, kajal, combos..."
                aria-label="Search products"
                className="w-full h-10 pl-9 pr-9 rounded-sm bg-white text-[#212121] text-sm placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-[#FB641B]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-800 p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Cart Button with Live Count Badge */}
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            aria-label={`Open cart (${totalCount} items)`}
            className="relative flex items-center gap-1.5 min-h-[44px] px-2.5 rounded hover:bg-black/15 active:bg-black/25 transition-colors shrink-0"
          >
            <div className="relative">
              <ShoppingCart className="w-5 h-5" />
              {totalCount > 0 && (
                <span
                  className="absolute -top-2 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FB641B] text-white text-[11px] font-bold flex items-center justify-center leading-none border"
                  style={{ borderColor: 'var(--brand-primary, #880E4F)' }}
                >
                  {totalCount > 99 ? '99+' : totalCount}
                </span>
              )}
            </div>
            <span className="text-sm font-semibold hidden sm:inline">Cart</span>
          </button>
        </div>

        {/* Mobile Full-Width Live Search Bar */}
        <div className="pb-2.5 md:hidden">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search lipsticks, skincare, makeup..."
              aria-label="Search products"
              className="w-full h-10 pl-9 pr-9 rounded bg-white text-[#212121] text-sm placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-[#FB641B]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 p-1.5"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
