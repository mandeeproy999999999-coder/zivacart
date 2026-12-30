'use client';

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useCallback,
} from 'react';

const CART_STORAGE_KEY = 'zivacart_cart_v2';
const WISHLIST_STORAGE_KEY = 'zivacart_wishlist_v1';

const CartContext = createContext(null);

export function makeCartKey(productId, size = 'Standard') {
  return `${String(productId)}::${String(size || 'Standard').trim() || 'Standard'}`;
}

export function CartProvider({ children }) {
  const [items, setItems] = useState([]);
  const [wishlistIds, setWishlistIds] = useState([]);
  const [hydrated, setHydrated] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);

  // Load persisted cart & wishlist from localStorage on client mount
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const normalized = parsed
            .filter((i) => i && i.productId && i.title)
            .map((i) => {
              const size = String(i.size || 'Standard').trim() || 'Standard';
              return {
                ...i,
                size,
                cartKey: i.cartKey || makeCartKey(i.productId, size),
                quantity: Math.max(1, Math.floor(Number(i.quantity) || 1)),
                maxStock:
                  i.maxStock !== undefined && Number.isFinite(Number(i.maxStock))
                    ? Math.max(0, Number(i.maxStock))
                    : 99,
              };
            });
          setItems(normalized);
        }
      }

      const savedWish = window.localStorage.getItem(WISHLIST_STORAGE_KEY);
      if (savedWish) {
        const parsedWish = JSON.parse(savedWish);
        if (Array.isArray(parsedWish)) {
          setWishlistIds(parsedWish.map(String));
        }
      }
    } catch {
      // Ignore corrupt storage
    } finally {
      setHydrated(true);
    }
  }, []);

  // Persist cart
  useEffect(() => {
    if (!hydrated) return;
    try {
      if (items.length === 0) {
        window.localStorage.removeItem(CART_STORAGE_KEY);
      } else {
        window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [items, hydrated]);

  // Persist wishlist
  useEffect(() => {
    if (!hydrated) return;
    try {
      if (wishlistIds.length === 0) {
        window.localStorage.removeItem(WISHLIST_STORAGE_KEY);
      } else {
        window.localStorage.setItem(
          WISHLIST_STORAGE_KEY,
          JSON.stringify(wishlistIds)
        );
      }
    } catch {
      // Ignore storage errors
    }
  }, [wishlistIds, hydrated]);

  const toggleWishlist = useCallback((productId) => {
    const id = String(productId || '');
    if (!id) return;
    setWishlistIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev]
    );
  }, []);

  const isWishlisted = useCallback(
    (productId) => wishlistIds.includes(String(productId || '')),
    [wishlistIds]
  );

  /**
   * Adds 1 unit of a specific product + size variant, enforcing per-size stock limit.
   * Accepts optional effectivePrice & strikePrice so category-wise discounts apply accurately.
   */
  const addItem = useCallback(
    (
      product,
      size = 'Standard',
      availableStock = 99,
      effectivePriceOverride,
      strikePriceOverride
    ) => {
      if (!product || !product._id) return { ok: false };
      const cleanSize = String(size || 'Standard').trim() || 'Standard';
      const maxStock = Math.max(0, Math.floor(Number(availableStock) || 0));
      if (maxStock <= 0) return { ok: false, reason: 'Out of stock' };

      const finalPrice =
        effectivePriceOverride !== undefined &&
        Number.isFinite(Number(effectivePriceOverride))
          ? Number(effectivePriceOverride)
          : Number(product.price);
      const strikePrice =
        strikePriceOverride !== undefined
          ? strikePriceOverride
          : product.mrp
            ? Number(product.mrp)
            : null;

      const cartKey = makeCartKey(product._id, cleanSize);
      let blocked = false;

      setItems((prev) => {
        const existing = prev.find((i) => i.cartKey === cartKey);
        if (existing) {
          if (existing.quantity >= maxStock) {
            blocked = true;
            return prev;
          }
          return prev.map((i) =>
            i.cartKey === cartKey
              ? {
                  ...i,
                  price: finalPrice,
                  mrp: strikePrice,
                  maxStock,
                  quantity: Math.min(maxStock, i.quantity + 1),
                }
              : i
          );
        }
        return [
          ...prev,
          {
            cartKey,
            productId: product._id,
            size: cleanSize,
            maxStock,
            title: product.title,
            price: finalPrice,
            mrp: strikePrice,
            imageUrl: product.imageUrl,
            category: product.category,
            quantity: 1,
          },
        ];
      });

      return blocked
        ? { ok: false, reason: `Only ${maxStock} left in stock` }
        : { ok: true };
    },
    []
  );

  const incrementItem = useCallback((cartKey, availableStockOverride) => {
    setItems((prev) =>
      prev.map((i) => {
        if (i.cartKey !== cartKey) return i;
        const limit =
          availableStockOverride !== undefined
            ? Math.max(0, Math.floor(Number(availableStockOverride) || 0))
            : i.maxStock ?? 99;
        if (i.quantity >= limit) return i;
        return { ...i, maxStock: limit, quantity: i.quantity + 1 };
      })
    );
  }, []);

  const decrementItem = useCallback((cartKey) => {
    setItems((prev) =>
      prev
        .map((i) =>
          i.cartKey === cartKey ? { ...i, quantity: i.quantity - 1 } : i
        )
        .filter((i) => i.quantity > 0)
    );
  }, []);

  const removeItem = useCallback((cartKey) => {
    setItems((prev) => prev.filter((i) => i.cartKey !== cartKey));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    try {
      window.localStorage.removeItem(CART_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const getItemQuantity = useCallback(
    (productId, size = 'Standard') => {
      const cartKey = makeCartKey(productId, size);
      const found = items.find((i) => i.cartKey === cartKey);
      return found ? found.quantity : 0;
    },
    [items]
  );

  const totalCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const totalAmount = useMemo(
    () => items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [items]
  );

  const totalSavings = useMemo(
    () =>
      items.reduce((sum, item) => {
        if (item.mrp && item.mrp > item.price) {
          return sum + (item.mrp - item.price) * item.quantity;
        }
        return sum;
      }, 0),
    [items]
  );

  const value = useMemo(
    () => ({
      items,
      wishlistIds,
      hydrated,
      totalCount,
      totalAmount,
      totalSavings,
      isCartOpen,
      setIsCartOpen,
      addItem,
      incrementItem,
      decrementItem,
      removeItem,
      clearCart,
      getItemQuantity,
      toggleWishlist,
      isWishlisted,
    }),
    [
      items,
      wishlistIds,
      hydrated,
      totalCount,
      totalAmount,
      totalSavings,
      isCartOpen,
      addItem,
      incrementItem,
      decrementItem,
      removeItem,
      clearCart,
      getItemQuantity,
      toggleWishlist,
      isWishlisted,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}
