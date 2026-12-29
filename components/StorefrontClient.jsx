'use client';

import { useState, useMemo, useCallback, useEffect } from 'react';
import Image from 'next/image';
import { RefreshCw, SearchX, Sparkles, Phone, MapPin } from 'lucide-react';
import Header from '@/components/Header';
import CategoryStrip from '@/components/CategoryStrip';
import ProductCard from '@/components/ProductCard';
import ProductSkeleton from '@/components/ProductSkeleton';
import ProductDetailModal from '@/components/ProductDetailModal';
import CartDrawer from '@/components/CartDrawer';
import StickyCheckoutBar from '@/components/StickyCheckoutBar';
import Toast from '@/components/Toast';
import { useCart } from '@/context/CartContext';

export default function StorefrontClient({
  initialProducts = [],
  initialCategories = [],
  initialSettings = {},
  initialError = '',
}) {
  const { totalCount } = useCart();
  const [products, setProducts] = useState(initialProducts);
  const [categoryNames, setCategoryNames] = useState(initialCategories);
  const [settings, setSettings] = useState(initialSettings);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(initialError);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [activeSize, setActiveSize] = useState('All');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [toast, setToast] = useState({ message: '', type: 'success' });

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
  }, []);

  // Keep categories & settings fresh on client load
  useEffect(() => {
    let active = true;
    async function refreshMeta() {
      try {
        const [catRes, setRes] = await Promise.all([
          fetch('/api/categories', { cache: 'no-store' }),
          fetch('/api/settings', { cache: 'no-store' }),
        ]);
        if (active && catRes.ok) {
          const catData = await catRes.json();
          if (Array.isArray(catData.categories)) {
            setCategoryNames(catData.categories.map((c) => c.name));
          }
        }
        if (active && setRes.ok) {
          const setData = await setRes.json();
          if (setData.settings) {
            setSettings(setData.settings);
            if (setData.settings.primaryColor) {
              document.documentElement.style.setProperty(
                '--brand-primary',
                setData.settings.primaryColor
              );
            }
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
  }, []);

  const filterCategories = useMemo(
    () => ['All', ...categoryNames.filter((name) => name && name !== 'All')],
    [categoryNames]
  );

  useEffect(() => {
    if (activeCategory !== 'All' && !filterCategories.includes(activeCategory)) {
      setActiveCategory('All');
    }
  }, [activeCategory, filterCategories]);

  // Dynamically collect all non-Standard sizes available in the active category
  const availableSizes = useMemo(() => {
    const sizeSet = new Set();
    for (const product of products) {
      if (activeCategory !== 'All' && product.category !== activeCategory) {
        continue;
      }
      const variants = Array.isArray(product.variants) ? product.variants : [];
      for (const v of variants) {
        const label = String(v?.size || '').trim();
        if (label && label.toLowerCase() !== 'standard') {
          sizeSet.add(label);
        }
      }
    }
    return Array.from(sizeSet).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
    );
  }, [products, activeCategory]);

  useEffect(() => {
    if (activeSize !== 'All' && !availableSizes.includes(activeSize)) {
      setActiveSize('All');
    }
  }, [activeSize, availableSizes]);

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
          setCategoryNames(catData.categories.map((c) => c.name));
        }
      }
    } catch (err) {
      setError(err.message || 'Could not load catalog. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((product) => {
      const categoryMatch =
        activeCategory === 'All' || product.category === activeCategory;
      if (!categoryMatch) return false;

      if (activeSize !== 'All') {
        const hasSize =
          Array.isArray(product.variants) &&
          product.variants.some((v) => v.size === activeSize);
        if (!hasSize) return false;
      }

      if (!q) return true;
      return (
        product.title?.toLowerCase().includes(q) ||
        product.category?.toLowerCase().includes(q) ||
        product.description?.toLowerCase().includes(q) ||
        product.variants?.some((v) => v.size?.toLowerCase().includes(q))
      );
    });
  }, [products, activeCategory, activeSize, searchQuery]);

  const bannerSrc = settings?.bannerUrl || '/banner.jpg';
  const showBanner = settings?.showBanner !== false;

  return (
    <div className="min-h-screen flex flex-col bg-[#F1F3F6]">
      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: '', type: 'success' })}
      />

      {/* Optional Top Announcement Bar */}
      {settings?.announcementText && (
        <div className="bg-[#212121] text-white text-xs font-medium text-center py-1.5 px-3">
          <div className="max-w-7xl mx-auto truncate">
            {settings.announcementText}
          </div>
        </div>
      )}

      <Header
        settings={settings}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />

      {/* Responsive Store Banner (compact utility style, never oversized) */}
      {showBanner && (
        <div className="bg-white border-b border-[#E0E0E0]">
          <div className="max-w-7xl mx-auto px-2 sm:px-4 py-2">
            <div className="relative w-full aspect-[8/3] max-h-[340px] rounded-md overflow-hidden border border-[#E0E0E0] bg-[#880E4F]">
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

      <CategoryStrip
        categories={filterCategories}
        activeCategory={activeCategory}
        onSelectCategory={setActiveCategory}
      />

      {/* Horizontal Size Filter Strip (shown when products have sizes like 500 ml, 1 Kg, etc.) */}
      {availableSizes.length > 0 && (
        <div className="bg-[#FAFAFA] border-b border-[#E0E0E0]">
          <div className="max-w-7xl mx-auto px-2 sm:px-4 py-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wide shrink-0 mr-1">
              Size:
            </span>
            <button
              type="button"
              onClick={() => setActiveSize('All')}
              style={
                activeSize === 'All'
                  ? {
                      backgroundColor: 'var(--brand-primary, #880E4F)',
                      borderColor: 'var(--brand-primary, #880E4F)',
                    }
                  : undefined
              }
              className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors ${
                activeSize === 'All'
                  ? 'text-white'
                  : 'bg-white text-[#212121] border-[#E0E0E0] hover:bg-gray-100'
              }`}
            >
              All Sizes
            </button>
            {availableSizes.map((sz) => {
              const selected = activeSize === sz;
              return (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setActiveSize(sz)}
                  style={
                    selected
                      ? {
                          backgroundColor: 'var(--brand-primary, #880E4F)',
                          borderColor: 'var(--brand-primary, #880E4F)',
                        }
                      : undefined
                  }
                  className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors ${
                    selected
                      ? 'text-white'
                      : 'bg-white text-[#212121] border-[#E0E0E0] hover:bg-gray-100'
                  }`}
                >
                  {sz}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <main
        className={`flex-1 w-full max-w-7xl mx-auto px-2 sm:px-4 pt-2.5 sm:pt-4 ${
          totalCount > 0 ? 'pb-24' : 'pb-8'
        }`}
      >
        {/* Compact Utility Result Strip */}
        <div className="flex items-center justify-between px-1 mb-2 text-xs text-gray-600">
          <span>
            {activeCategory === 'All' ? 'All Products' : activeCategory}
            {activeSize !== 'All' ? ` · Size: ${activeSize}` : ''}
            {searchQuery.trim() ? ` · "${searchQuery.trim()}"` : ''}
          </span>
          <span className="font-medium">
            {filteredProducts.length}{' '}
            {filteredProducts.length === 1 ? 'item' : 'items'}
          </span>
        </div>

        {/* Error State */}
        {error && (
          <div className="bg-white border border-red-200 rounded-md p-4 mb-3 flex items-center justify-between gap-3">
            <p className="text-sm text-red-700">{error}</p>
            <button
              type="button"
              onClick={refreshProducts}
              style={{ backgroundColor: 'var(--brand-primary, #880E4F)' }}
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
          <div className="bg-white border border-[#E0E0E0] rounded-md p-8 sm:p-12 text-center my-2">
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
                : 'No matching products found'}
            </h2>
            <p className="text-sm text-gray-500 mt-1 max-w-sm mx-auto">
              {products.length === 0
                ? 'Products added from the admin panel will appear here immediately.'
                : 'Try a different keyword or reset your category/size filter.'}
            </p>
            {(searchQuery || activeCategory !== 'All' || activeSize !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveCategory('All');
                  setActiveSize('All');
                }}
                style={{ backgroundColor: 'var(--brand-primary, #880E4F)' }}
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
                onOpenDetail={setSelectedProduct}
              />
            ))}
          </div>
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
        settings={settings}
        onClose={() => setSelectedProduct(null)}
      />
      <CartDrawer settings={settings} onNotify={showToast} />
      <StickyCheckoutBar settings={settings} onNotify={showToast} />
    </div>
  );
}
