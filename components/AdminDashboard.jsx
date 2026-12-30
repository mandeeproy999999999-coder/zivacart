'use client';

import { useState, useEffect, useCallback } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  PlusCircle,
  Package,
  Settings,
  LogOut,
  ExternalLink,
} from 'lucide-react';
import AdminLogin from '@/components/AdminLogin';
import AddProductTab from '@/components/AddProductTab';
import MyProductsTab from '@/components/MyProductsTab';
import StoreSettingsTab from '@/components/StoreSettingsTab';
import Toast from '@/components/Toast';
import { applyThemeCssVars } from '@/lib/constants';

export default function AdminDashboard({
  initialAuthenticated = false,
  initialSettings = {},
}) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [activeTab, setActiveTab] = useState('add'); // 'add' | 'list' | 'settings'
  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [categories, setCategories] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [settings, setSettings] = useState(initialSettings);
  const [toast, setToast] = useState({ message: '', type: 'success' });

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
  }, []);

  const fetchProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const res = await fetch('/api/products?all=true', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load products.');
      setProducts(data.products || []);
    } catch (err) {
      showToast(err.message || 'Failed to load products.', 'error');
    } finally {
      setLoadingProducts(false);
    }
  }, [showToast]);

  const fetchCategories = useCallback(async () => {
    setLoadingCategories(true);
    try {
      const res = await fetch('/api/categories', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load categories.');
      setCategories(data.categories || []);
    } catch (err) {
      showToast(err.message || 'Failed to load categories.', 'error');
    } finally {
      setLoadingCategories(false);
    }
  }, [showToast]);

  const fetchSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/settings', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && data.settings) {
        setSettings(data.settings);
        applyThemeCssVars(data.settings);
      }
    } catch {
      // Keep initial settings
    }
  }, []);

  useEffect(() => {
    applyThemeCssVars(initialSettings);
  }, [initialSettings]);

  useEffect(() => {
    if (authenticated) {
      fetchProducts();
      fetchCategories();
      fetchSettings();
    }
  }, [authenticated, fetchProducts, fetchCategories, fetchSettings]);

  const handleCategoryAdded = useCallback((newCategory) => {
    setCategories((prev) => [...prev, newCategory]);
  }, []);

  const handleCategoryUpdated = useCallback((updatedCategory) => {
    setCategories((prev) =>
      prev.map((cat) =>
        cat._id === updatedCategory._id ? updatedCategory : cat
      )
    );
  }, []);

  const handleCategoryDeleted = useCallback((deletedId) => {
    setCategories((prev) => prev.filter((cat) => cat._id !== deletedId));
  }, []);

  const handleSettingsSaved = useCallback((updatedSettings) => {
    setSettings(updatedSettings);
    applyThemeCssVars(updatedSettings);
  }, []);

  async function handleLogout() {
    await fetch('/api/admin/logout', { method: 'POST' });
    setAuthenticated(false);
    setProducts([]);
    setCategories([]);
  }

  if (!authenticated) {
    return (
      <AdminLogin
        settings={settings}
        onSuccess={() => {
          setAuthenticated(true);
          showToast('Welcome back!', 'success');
        }}
      />
    );
  }

  const storeName = settings?.storeName || 'ZIVACART';
  const logoSrc = settings?.logoUrl || '/logo.png';

  return (
    <div className="min-h-screen bg-[#F1F3F6] pb-24">
      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: '', type: 'success' })}
      />

      {/* Compact Sticky Top Bar */}
      <header
        className="sticky top-0 z-30 text-white shadow-sm"
        style={{
          background: 'var(--brand-bg, var(--brand-primary, #880E4F))',
        }}
      >
        <div className="max-w-md mx-auto px-4 h-14 flex items-center justify-between gap-2">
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
            <div className="leading-tight min-w-0">
              <p className="text-sm font-bold truncate">Admin Panel</p>
              <p className="text-[10px] text-white/85 truncate">{storeName}</p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <Link
              href="/"
              target="_blank"
              aria-label="View live store"
              className="min-h-[40px] px-2.5 rounded hover:bg-black/15 text-xs font-semibold flex items-center gap-1"
            >
              Store
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Log out"
              className="min-h-[40px] px-2.5 rounded hover:bg-black/15 text-xs font-semibold flex items-center gap-1"
            >
              <LogOut className="w-3.5 h-3.5" />
              Exit
            </button>
          </div>
        </div>
      </header>

      {/* Main Centered Mobile-First Container */}
      <main className="max-w-md mx-auto px-3 pt-4">
        {activeTab === 'add' ? (
          <AddProductTab
            categories={categories}
            loadingCategories={loadingCategories}
            onCategoryAdded={handleCategoryAdded}
            onCategoryDeleted={handleCategoryDeleted}
            onProductCreated={(newProduct) => {
              setProducts((prev) => [newProduct, ...prev]);
            }}
            onNotify={showToast}
          />
        ) : activeTab === 'list' ? (
          <MyProductsTab
            products={products}
            categories={categories}
            loading={loadingProducts}
            onCategoryAdded={handleCategoryAdded}
            onProductUpdated={(updated) => {
              setProducts((prev) =>
                prev.map((item) => (item._id === updated._id ? updated : item))
              );
            }}
            onProductDeleted={(deletedId) => {
              setProducts((prev) =>
                prev.filter((item) => item._id !== deletedId)
              );
            }}
            onNotify={showToast}
          />
        ) : (
          <StoreSettingsTab
            settings={settings}
            categories={categories}
            onSettingsSaved={handleSettingsSaved}
            onCategoryUpdated={handleCategoryUpdated}
            onNotify={showToast}
          />
        )}
      </main>

      {/* Fixed Bottom 3-Tab Navigation Bar */}
      <nav
        aria-label="Admin tabs"
        className="fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E0E0E0] pb-safe shadow-[0_-2px_8px_rgba(0,0,0,0.06)]"
      >
        <div className="max-w-md mx-auto grid grid-cols-3">
          <button
            type="button"
            onClick={() => setActiveTab('add')}
            style={
              activeTab === 'add'
                ? {
                    color: 'var(--brand-primary, #880E4F)',
                    borderTopColor: 'var(--brand-primary, #880E4F)',
                  }
                : undefined
            }
            className={`min-h-[58px] flex flex-col items-center justify-center gap-1 text-[11px] font-bold transition-colors border-t-2 ${
              activeTab === 'add'
                ? 'bg-gray-50'
                : 'text-gray-500 border-transparent hover:text-gray-800'
            }`}
          >
            <PlusCircle className="w-5 h-5" />
            Add Product
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('list')}
            style={
              activeTab === 'list'
                ? {
                    color: 'var(--brand-primary, #880E4F)',
                    borderTopColor: 'var(--brand-primary, #880E4F)',
                  }
                : undefined
            }
            className={`min-h-[58px] flex flex-col items-center justify-center gap-1 text-[11px] font-bold transition-colors border-t-2 ${
              activeTab === 'list'
                ? 'bg-gray-50'
                : 'text-gray-500 border-transparent hover:text-gray-800'
            }`}
          >
            <Package className="w-5 h-5" />
            My Products ({products.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            style={
              activeTab === 'settings'
                ? {
                    color: 'var(--brand-primary, #880E4F)',
                    borderTopColor: 'var(--brand-primary, #880E4F)',
                  }
                : undefined
            }
            className={`min-h-[58px] flex flex-col items-center justify-center gap-1 text-[11px] font-bold transition-colors border-t-2 ${
              activeTab === 'settings'
                ? 'bg-gray-50'
                : 'text-gray-500 border-transparent hover:text-gray-800'
            }`}
          >
            <Settings className="w-5 h-5" />
            Store Settings
          </button>
        </div>
      </nav>
    </div>
  );
}
