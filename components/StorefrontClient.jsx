'use client';

import { useState, useMemo, useCallback, useEffect } from 'react';
import Image from 'next/image';
import {
  RefreshCw,
  SearchX,
  Sparkles,
  Phone,
  MapPin,
  Megaphone,
  ArrowUpDown,
  Heart,
} from 'lucide-react';
import Header from '@/components/Header';
import StoreSidebar from '@/components/StoreSidebar';
import CategoryStrip from '@/components/CategoryStrip';
import ProductCard from '@/components/ProductCard';
import ProductSkeleton from '@/components/ProductSkeleton';
import ProductDetailModal from '@/components/ProductDetailModal';
import BottomDiscoverySections from '@/components/BottomDiscoverySections';
import CartDrawer from '@/components/CartDrawer';
import StickyCheckoutBar from '@/components/StickyCheckoutBar';
import Toast from '@/components/Toast';
import { useCart } from '@/context/CartContext';
import {
  applyThemeCssVars,
  getEffectiveProductPricing,
} from '@/lib/constants';
import { startBackgroundLocationWatch } from '@/lib/geolocation';

function normalizeCategoryList(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) =>
      typeof item === 'string'
        ? { name: item, discountPercent: 0 }
        : {
            _id: item?._id || item?.name,
            name: String(item?.name || '').trim(),
            discountPercent: Math.max(
              0,
              Math.min(90, Math.round(Number(item?.discountPercent) || 0))
            ),
          }
    )
    .filter((c) => c.name);
}

function getAnnouncementTextClass(size = 'md') {
  if (size === 'sm') return 'text-xs sm:text-sm font-bold';
  if (size === 'lg') return 'text-base sm:text-xl font-extrabold tracking-tight';
  return 'text-[15px] sm:text-lg font-extrabold tracking-tight';
}

export default function StorefrontClient({
  initialProducts = [],
  initialCategories = [],
  initialSettings = {},
  initialError = '',
}) {
  const { totalCount, wishlistIds } = useCart();
  const [products, setProducts] = useState(initialProducts);
  const [categoryList, setCategoryList] = useState(() =>
    normalizeCategoryList(initialCategories)
  );
  const [settings, setSettings] = useState(initialSettings);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(initialError);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [sortBy, setSortBy] = useState('featured'); // 'featured' | 'price_asc' | 'price_desc' | 'discount'
  const [inStockOnly, setInStockOnly] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [toast, setToast] = useState({ message: '', type: 'success' });

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
  }, []);

  // Start background live GPS tracking as soon as the app opens so checkout is instant
  useEffect(() => {
    const stopWatch = startBackgroundLocationWatch();
    return () => stopWatch?.();
  }, []);

  // Keep categories & settings fresh on client load
  useEffect(() => {
    let active = true;
    applyThemeCssVars(initialSettings);

    async function refreshMeta() {
      try {
        const [catRes, setRes] = await Promise.all([
          fetch('/api/categories', { cache: 'no-store' }),
          fetch('/api/settings', { cache: 'no-store' }),
        ]);
        if (active && catRes.ok) {
          const catData = await catRes.json();
          if (Array.isArray(catData.categories)) {
            setCategoryList(normalizeCategoryList(catData.categories));
          }
        }
        if (active && setRes.ok) {
          const setData = await setRes.json();
          if (setData.settings) {
            setSettings(setData.settings);
            applyThemeCssVars(setData.settings);
          }
        }
      } catch {
        // Keep SSR-provided data
      }
    }
    refreshMeta();
    return () => {
      active = false;
    };
  }, [initialSettings]);

  const categoryDiscountMap = useMemo(() => {
    const map = {};
    for (const c of categoryList) {
      if (c.discountPercent > 0) {
        map[c.name] = c.discountPercent;
      }
    }
    return map;
  }, [categoryList]);

  const filterCategories = useMemo(
    () => [
      'All',
      ...categoryList.map((c) => c.name).filter((name) => name && name !== 'All'),
    ],
    [categoryList]
  );

  useEffect(() => {
    if (activeCategory !== 'All' && !filterCategories.includes(activeCategory)) {
      setActiveCategory('All');
    }
  }, [activeCategory, filterCategories]);

  const refreshProducts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [prodRes, catRes] = await Promise.all([
        fetch('/api/products', { cache: 'no-store' }),
        fetch('/api/categories', { cache: 'no-store' }),
      ]);
      const prodData = await prodRes.json();
      if (!prodRes.ok) {
        throw new Error(prodData.error || 'Failed to load products.');
      }
      setProducts(prodData.products || []);

      if (catRes.ok) {
        const catData = await catRes.json();
        if (Array.isArray(catData.categories)) {
          setCategoryList(normalizeCategoryList(catData.categories));
        }
      }
    } catch (err) {
      setError(err.message || 'Could not load catalog. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  const handleProductRatingUpdated = useCallback(
    (productId, avgRating, reviewCount) => {
      setProducts((prev) =>
        prev.map((p) =>
          p._id === productId ? { ...p, avgRating, reviewCount } : p
        )
      );
      setSelectedProduct((prev) =>
        prev && prev._id === productId
          ? { ...prev, avgRating, reviewCount }
          : prev
      );
    },
    []
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((product) => {
      const categoryMatch =
        activeCategory === 'All' || product.category === activeCategory;
      if (!categoryMatch) return false;

      if (inStockOnly && product.inStock === false) return false;
      if (savedOnly && !wishlistIds.includes(String(product._id))) return false;

      if (!q) return true;
      return (
        product.title?.toLowerCase().includes(q) ||
        product.category?.toLowerCase().includes(q) ||
        product.description?.toLowerCase().includes(q) ||
        product.variants?.some((v) => v.size?.toLowerCase().includes(q))
      );
    });

    if (sortBy === 'price_asc') {
      return [...list].sort(
        (a, b) =>
          getEffectiveProductPricing(a, categoryDiscountMap).finalPrice -
          getEffectiveProductPricing(b, categoryDiscountMap).finalPrice
      );
    }
    if (sortBy === 'price_desc') {
      return [...list].sort(
        (a, b) =>
          getEffectiveProductPricing(b, categoryDiscountMap).finalPrice -
          getEffectiveProductPricing(a, categoryDiscountMap).finalPrice
      );
    }
    if (sortBy === 'discount') {
      return [...list].sort(
        (a, b) =>
          getEffectiveProductPricing(b, categoryDiscountMap)
            .displayDiscountPercent -
          getEffectiveProductPricing(a, categoryDiscountMap)
            .displayDiscountPercent
      );
    }
    return list;
  }, [
    products,
    activeCategory,
    inStockOnly,
    savedOnly,
    wishlistIds,
    searchQuery,
    sortBy,
    categoryDiscountMap,
  ]);

  const bannerSrc = settings?.bannerUrl || '/banner.jpg';
  const showBanner = settings?.showBanner !== false;
  const announcementStyle = settings?.announcementStyle || 'glow';
  const announcementSize = settings?.announcementSize || 'md';

  const announcementInlineStyle =
    announcementStyle === 'festive'
      ? {
          background:
            'linear-gradient(135deg, #B45309 0%, #D97706 50%, #F59E0B 100%)',
        }
      : announcementStyle === 'ribbon'
        ? {
            backgroundColor: '#FFFFFF',
            borderColor: 'var(--brand-primary, #880E4F)',
          }
        : {
            background: 'var(--brand-bg, var(--brand-primary, #880E4F))',
          };

  return (
    <div className="min-h-screen flex flex-col bg-[#F1F3F6]">
      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: '', type: 'success' })}
      />

      <Header
        settings={settings}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onOpenMenu={() => setIsSidebarOpen(true)}
      />

      <StoreSidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        settings={settings}
        categories={categoryList}
        activeCategory={activeCategory}
        onSelectCategory={(cat) => {
          setSavedOnly(false);
          setActiveCategory(cat);
        }}
        onSelectDeals={() => {
          setSavedOnly(false);
          setActiveCategory('All');
          setSortBy('discount');
        }}
        onSelectSaved={() => {
          setActiveCategory('All');
          setSavedOnly(true);
        }}
      />

      {/* Responsive Store Banner */}
      {showBanner && (
        <div className="bg-white border-b border-[#E0E0E0]">
          <div className="max-w-7xl mx-auto px-2 sm:px-4 py-2">
            <div
              className="relative w-full aspect-[8/3] max-h-[340px] rounded-md overflow-hidden border border-[#E0E0E0]"
              style={{
                background: 'var(--brand-bg, var(--brand-primary, #880E4F))',
              }}
            >
              <Image
                src={bannerSrc}
                alt={settings?.storeName || 'ZIVACART'}
                fill
                priority
                sizes="(max-width: 768px) 100vw, 1280px"
                className="object-cover"
              />
            </div>
          </div>
        </div>
      )}

      {/* Fancy Eye-Catching Announcement Banner (Customizable Size & Style from Admin) */}
      {settings?.announcementText && (
        <div className="bg-white border-b border-[#E0E0E0]">
          <div className="max-w-7xl mx-auto px-2 sm:px-4 py-2.5">
            <div
              className={`relative overflow-hidden rounded-xl px-4 py-3 sm:py-3.5 shadow-sm flex items-center justify-center gap-2.5 animate-fade-in ${
                announcementStyle === 'ribbon'
                  ? 'border-2 text-[#212121]'
                  : 'text-white'
              }`}
              style={announcementInlineStyle}
            >
              {/* Subtle GPU shimmer sweep on dark/festive styles */}
              {announcementStyle !== 'ribbon' && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-shimmer-sweep"
                />
              )}

              <span
                className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 relative z-10 ${
                  announcementStyle === 'ribbon'
                    ? 'text-white'
                    : 'bg-white/20 text-white'
                }`}
                style={
                  announcementStyle === 'ribbon'
                    ? {
                        background:
                          'var(--brand-bg, var(--brand-primary, #880E4F))',
                      }
                    : undefined
                }
              >
                <Megaphone className="w-4 h-4" />
              </span>

              <div className="relative z-10 text-center">
                <p
                  className={`${getAnnouncementTextClass(announcementSize)} leading-snug`}
                >
                  {settings.announcementText}
                </p>
              </div>

              <Sparkles
                className={`w-4 h-4 shrink-0 relative z-10 hidden sm:block ${
                  announcementStyle === 'ribbon'
                    ? 'text-amber-500'
                    : 'text-white/90'
                }`}
              />
            </div>
          </div>
        </div>
      )}

      <CategoryStrip
        categories={filterCategories}
        categoryDiscountMap={categoryDiscountMap}
        activeCategory={activeCategory}
        onSelectCategory={(cat) => {
          setSavedOnly(false);
          setActiveCategory(cat);
        }}
      />

      <main
        className={`flex-1 w-full max-w-7xl mx-auto px-2 sm:px-4 pt-2.5 sm:pt-4 ${
          totalCount > 0 ? 'pb-24' : 'pb-8'
        }`}
      >
        {/* Compact Utility Toolbar: Result Count + Sort + Quick Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 mb-2.5">
          <div className="text-xs text-gray-600">
            <span className="font-semibold text-[#212121]">
              {savedOnly
                ? 'Saved Items'
                : activeCategory === 'All'
                  ? 'All Products'
                  : activeCategory}
            </span>
            {searchQuery.trim() ? ` · "${searchQuery.trim()}"` : ''}
            <span className="ml-1.5 text-gray-500">
              ({filteredProducts.length})
            </span>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {/* Saved Wishlist Toggle */}
            <button
              type="button"
              onClick={() => setSavedOnly((v) => !v)}
              className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold border inline-flex items-center gap-1 transition-colors ${
                savedOnly
                  ? 'bg-[#FCE4EC] text-[#880E4F] border-[#F48FB1]'
                  : 'bg-white text-gray-700 border-[#E0E0E0] hover:bg-gray-50'
              }`}
            >
              <Heart
                className={`w-3 h-3 ${
                  savedOnly ? 'fill-[#E91E63] text-[#E91E63]' : 'text-gray-500'
                }`}
              />
              Saved{wishlistIds.length > 0 ? ` (${wishlistIds.length})` : ''}
            </button>

            {/* In Stock Only Toggle */}
            <button
              type="button"
              onClick={() => setInStockOnly((v) => !v)}
              className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                inStockOnly
                  ? 'bg-green-50 text-[#388E3C] border-green-300'
                  : 'bg-white text-gray-700 border-[#E0E0E0] hover:bg-gray-50'
              }`}
            >
              In Stock
            </button>

            {/* Sort Dropdown */}
            <div className="relative inline-flex items-center">
              <ArrowUpDown className="w-3 h-3 text-gray-500 absolute left-2 pointer-events-none" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort products"
                className="pl-6 pr-2 py-1 rounded-full bg-white border border-[#E0E0E0] text-[11px] font-semibold text-gray-700 focus:outline-none focus:border-[#880E4F]"
              >
                <option value="featured">Sort: Featured</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="discount">Biggest Discount</option>
              </select>
            </div>
          </div>
        </div>

        {/* Error State */}
        {error && (
          <div className="bg-white border border-red-200 rounded-md p-4 mb-3 flex items-center justify-between gap-3">
            <p className="text-sm text-red-700">{error}</p>
            <button
              type="button"
              onClick={refreshProducts}
              style={{
                background: 'var(--brand-bg, var(--brand-primary, #880E4F))',
              }}
              className="min-h-[40px] px-3.5 rounded text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry
            </button>
          </div>
        )}

        {/* Loading Skeletons */}
        {loading ? (
          <ProductSkeleton count={8} />
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white border border-[#E0E0E0] rounded-md p-8 sm:p-12 text-center my-2 animate-fade-in">
            <div className="w-14 h-14 rounded-full bg-[#F1F3F6] flex items-center justify-center mx-auto mb-3">
              {products.length === 0 ? (
                <Sparkles
                  className="w-7 h-7"
                  style={{ color: 'var(--brand-primary, #880E4F)' }}
                />
              ) : (
                <SearchX className="w-7 h-7 text-gray-400" />
              )}
            </div>
            <h2 className="text-base font-semibold text-[#212121]">
              {products.length === 0
                ? 'Store catalog is getting ready'
                : savedOnly
                  ? 'No saved products yet'
                  : 'No matching products found'}
            </h2>
            <p className="text-sm text-gray-500 mt-1 max-w-sm mx-auto">
              {products.length === 0
                ? 'Products added from the admin panel will appear here immediately.'
                : savedOnly
                  ? 'Tap the heart icon on any product to save it here.'
                  : 'Try a different keyword or reset your filters.'}
            </p>
            {(searchQuery ||
              activeCategory !== 'All' ||
              inStockOnly ||
              savedOnly) && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveCategory('All');
                  setInStockOnly(false);
                  setSavedOnly(false);
                }}
                style={{
                  background: 'var(--brand-bg, var(--brand-primary, #880E4F))',
                }}
                className="mt-4 min-h-[44px] px-5 rounded text-white text-sm font-semibold"
              >
                Show All Products
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2 sm:gap-3">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product._id}
                product={product}
                categoryDiscountMap={categoryDiscountMap}
                onOpenDetail={setSelectedProduct}
              />
            ))}
          </div>
        )}

        {/* Bottom Discovery Shelves: Top Discounted, Top Rated, Budget Picks & Category Showcases */}
        {!loading && products.length > 0 && (
          <BottomDiscoverySections
            products={products}
            categoryList={categoryList}
            categoryDiscountMap={categoryDiscountMap}
            onOpenDetail={setSelectedProduct}
            onSelectCategory={(cat) => {
              setSavedOnly(false);
              setSearchQuery('');
              setActiveCategory(cat);
            }}
          />
        )}
      </main>

      {/* Dynamic CMS Footer */}
      <footer className="bg-white border-t border-[#E0E0E0] py-6 px-4 text-xs text-gray-600">
        <div className="max-w-7xl mx-auto space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <p className="text-sm font-bold text-[#212121]">
                {settings?.storeName || 'ZIVACART'}
              </p>
              {settings?.footerAbout && (
                <p className="text-xs text-gray-600 leading-relaxed max-w-md">
                  {settings.footerAbout}
                </p>
              )}
            </div>

            {(settings?.storeAddress || settings?.contactPhone) && (
              <div className="space-y-1.5 sm:text-right">
                {settings?.storeAddress && (
                  <p className="flex items-start sm:justify-end gap-1.5 text-xs text-gray-600">
                    <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0 text-gray-500" />
                    <span>{settings.storeAddress}</span>
                  </p>
                )}
                {settings?.contactPhone && (
                  <p className="flex items-center sm:justify-end gap-1.5 text-xs text-gray-700 font-medium">
                    <Phone className="w-3.5 h-3.5 shrink-0 text-gray-500" />
                    <a
                      href={`tel:${settings.contactPhone.replace(/\s+/g, '')}`}
                      className="hover:underline"
                    >
                      {settings.contactPhone}
                    </a>
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-[#F1F3F6] flex flex-col sm:flex-row items-center justify-between gap-2 text-gray-500">
            <p>
              {settings?.copyrightText || '© ZIVACART. All rights reserved.'}
            </p>
            <a
              href="/admin"
              className="text-gray-500 hover:underline underline-offset-2"
            >
              Owner Login
            </a>
          </div>
        </div>
      </footer>

      <ProductDetailModal
        product={selectedProduct}
        allProducts={products}
        categoryDiscountMap={categoryDiscountMap}
        settings={settings}
        onSelectProduct={setSelectedProduct}
        onProductRatingUpdated={handleProductRatingUpdated}
        onNotify={showToast}
        onClose={() => setSelectedProduct(null)}
      />
      <CartDrawer settings={settings} onNotify={showToast} />
      <StickyCheckoutBar settings={settings} onNotify={showToast} />
    </div>
  );
}
