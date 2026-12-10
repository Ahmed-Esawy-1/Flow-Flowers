'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { testFirestoreConnection } from '../lib/firebase';
import {
  DEFAULT_LOGO_URL,
  DEFAULT_SITE_SETTINGS,
  fetchPublicCatalog,
  subscribeUnreadOrdersForAdmin,
} from '../services/firestoreService';
import type {
  BouquetPackage,
  CartItem,
  Category,
  Governorate,
  InternalOffer,
  Order,
  Product,
  Review,
  SiteSettings,
  StoreColor,
} from '../types';
import { useAuth } from './AuthContext';

export const MAX_PRODUCT_CART_QTY = 5;

export interface CartToastItem {
  id: string;
  type: 'success' | 'error';
  message: string;
  showWhatsApp?: boolean;
  showCartLink?: boolean;
}

export interface FlyingCartAnimation {
  id: string;
  image: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

interface StoreContextValue {
  products: Product[];
  categories: Category[];
  colors: StoreColor[];
  packages: BouquetPackage[];
  governorates: Governorate[];
  internalOffers: InternalOffer[];
  reviews: Review[];
  settings: SiteSettings;
  catalogLoading: boolean;
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  unreadOrders: Order[];
  unreadOrdersCount: number;
  toasts: CartToastItem[];
  flyingAnimations: FlyingCartAnimation[];
  dismissToast: (id: string) => void;
  notifySuccess: (message: string) => void;
  notifyError: (message: string) => void;
  addToCart: (
    item: Omit<CartItem, 'quantity'>,
    quantity?: number,
    sourceEl?: HTMLElement | null
  ) => boolean;
  updateCartQuantity: (id: string, quantity: number, selectedColor?: string) => void;
  removeFromCart: (id: string, selectedColor?: string) => void;
  clearCart: () => void;
  refreshCatalog: () => Promise<void>;
}

const CART_STORAGE_KEY = 'flow_cart_items_v1';

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const { isAdmin } = useAuth();

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [colors, setColors] = useState<StoreColor[]>([]);
  const [packages, setPackages] = useState<BouquetPackage[]>([]);
  const [governorates, setGovernorates] = useState<Governorate[]>([]);
  const [internalOffers, setInternalOffers] = useState<InternalOffer[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [unreadOrders, setUnreadOrders] = useState<Order[]>([]);
  const [toasts, setToasts] = useState<CartToastItem[]>([]);
  const [flyingAnimations, setFlyingAnimations] = useState<FlyingCartAnimation[]>([]);

  const seenUnreadOrderIdsRef = useRef<Set<string> | null>(null);
  const cartHydratedRef = useRef(false);

  const [cart, setCart] = useState<CartItem[]>([]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as CartItem[];
        if (Array.isArray(parsed)) {
          setCart(
            parsed.map((it) => ({
              ...it,
              quantity: Math.min(MAX_PRODUCT_CART_QTY, Math.max(1, Number(it.quantity) || 1)),
            }))
          );
        }
      }
    } catch {
      // Ignore storage read errors
    } finally {
      cartHydratedRef.current = true;
    }
  }, []);

  useEffect(() => {
    if (!cartHydratedRef.current) return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage write errors
    }
  }, [cart]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (
      type: 'success' | 'error',
      message: string,
      options?: { showWhatsApp?: boolean; showCartLink?: boolean }
    ) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [
        ...prev.slice(-2),
        {
          id,
          type,
          message,
          showWhatsApp: options?.showWhatsApp,
          showCartLink: options?.showCartLink,
        },
      ]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const notifySuccess = useCallback(
    (message: string) => pushToast('success', message, { showCartLink: false }),
    [pushToast]
  );

  const notifyError = useCallback(
    (message: string) => pushToast('error', message, { showCartLink: false }),
    [pushToast]
  );

  const triggerFlyAnimation = useCallback((image: string, sourceEl?: HTMLElement | null) => {
    const targetEl = document.querySelector('[data-cart-target="true"]') as HTMLElement | null;
    if (!sourceEl || !targetEl) return;

    const srcRect = sourceEl.getBoundingClientRect();
    const dstRect = targetEl.getBoundingClientRect();

    const id = `fly_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setFlyingAnimations((prev) => [
      ...prev,
      {
        id,
        image,
        startX: srcRect.left + srcRect.width / 2,
        startY: srcRect.top + srcRect.height / 2,
        endX: dstRect.left + dstRect.width / 2,
        endY: dstRect.top + dstRect.height / 2,
      },
    ]);

    setTimeout(() => {
      setFlyingAnimations((prev) => prev.filter((item) => item.id !== id));
    }, 750);
  }, []);

  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    try {
      const data = await fetchPublicCatalog();
      setProducts(data.products);
      setCategories(data.categories);
      setColors(data.colors);
      setPackages(data.packages);
      setGovernorates(data.governorates);
      setInternalOffers(data.internalOffers);
      setReviews(data.reviews);
      if (data.settings) setSettings(data.settings);
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    testFirestoreConnection();
    refreshCatalog();
  }, [refreshCatalog]);

  // Subscribe to real-time unread order notifications strictly for Admin/Owner
  useEffect(() => {
    if (!isAdmin) {
      setUnreadOrders([]);
      seenUnreadOrderIdsRef.current = null;
      return;
    }

    const unsub = subscribeUnreadOrdersForAdmin((ordersList) => {
      setUnreadOrders(ordersList);

      if (seenUnreadOrderIdsRef.current === null) {
        seenUnreadOrderIdsRef.current = new Set(ordersList.map((o) => o.id));
        return;
      }

      for (const ord of ordersList) {
        if (!seenUnreadOrderIdsRef.current.has(ord.id)) {
          seenUnreadOrderIdsRef.current.add(ord.id);
          pushToast(
            'success',
            `طلب جديد ${ord.orderCode} من ${ord.customerName} (${ord.total.toLocaleString('en-US')} ج.م)`
          );
        }
      }
    });
    return () => unsub();
  }, [isAdmin, pushToast]);

  // Sync dynamic SEO meta tags & Schema.org JSON-LD from settings
  useEffect(() => {
    if (settings.seoTitle) {
      document.title = settings.seoTitle;
    }
    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta && settings.seoDescription) {
      descMeta.setAttribute('content', settings.seoDescription);
    }
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle && settings.seoTitle) {
      ogTitle.setAttribute('content', settings.seoTitle);
    }
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc && settings.seoDescription) {
      ogDesc.setAttribute('content', settings.seoDescription);
    }

    const activeLogo = settings.logoUrl || DEFAULT_LOGO_URL;
    const activeOgImage = settings.ogImageUrl || activeLogo;

    const iconLink = document.querySelector('link[rel="icon"]');
    if (iconLink) {
      iconLink.setAttribute('href', activeLogo);
    }
    const appleIcon = document.querySelector('link[rel="apple-touch-icon"]');
    if (appleIcon) {
      appleIcon.setAttribute('href', activeLogo);
    }
    const ogImg = document.querySelector('meta[property="og:image"]');
    if (ogImg) {
      ogImg.setAttribute('content', activeOgImage);
    }
    const twitterImg = document.querySelector('meta[name="twitter:image"]');
    if (twitterImg) {
      twitterImg.setAttribute('content', activeOgImage);
    }

    const scriptId = 'flow-schema-org-ld';
    let scriptEl = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = scriptId;
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    const schemaData = {
      '@context': 'https://schema.org',
      '@type': 'Florist',
      name: settings.siteName || 'Flow',
      description: settings.seoDescription,
      url: window.location.origin,
      logo: activeLogo,
      image: activeOgImage,
      telephone: settings.whatsappNumber,
      priceRange: 'EGP 380 - 7500',
    };
    scriptEl.textContent = JSON.stringify(schemaData);
  }, [settings]);

  const addToCart = (
    item: Omit<CartItem, 'quantity'>,
    quantity = 1,
    sourceEl?: HTMLElement | null
  ): boolean => {
    const safeAddQty = Math.max(1, Math.min(MAX_PRODUCT_CART_QTY, quantity));
    const currentForProduct = cart
      .filter((c) => c.id === item.id)
      .reduce((sum, c) => sum + c.quantity, 0);

    if (currentForProduct >= MAX_PRODUCT_CART_QTY || currentForProduct + safeAddQty > MAX_PRODUCT_CART_QTY) {
      pushToast(
        'error',
        'خطأ: لا تستطيع إضافة أكثر من 5 قطع من هذا المنتج. تواصل معنا لطلب الكمية المطلوبة.',
        { showWhatsApp: true }
      );
      return false;
    }

    setCart((prev) => {
      const idx = prev.findIndex(
        (c) => c.id === item.id && (c.selectedColor || '') === (item.selectedColor || '')
      );
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = { ...updated[idx], quantity: updated[idx].quantity + safeAddQty };
        return updated;
      }
      return [...prev, { ...item, quantity: safeAddQty }];
    });

    triggerFlyAnimation(item.image, sourceEl);
    pushToast('success', `تمت إضافة «${item.title}» إلى السلة بنجاح`, { showCartLink: true });
    return true;
  };

  const updateCartQuantity = (id: string, quantity: number, selectedColor = '') => {
    if (quantity > 0) {
      const otherColorsQty = cart
        .filter((c) => c.id === id && (c.selectedColor || '') !== selectedColor)
        .reduce((sum, c) => sum + c.quantity, 0);

      if (otherColorsQty + quantity > MAX_PRODUCT_CART_QTY) {
        pushToast(
          'error',
          'خطأ: لا تستطيع إضافة أكثر من 5 قطع من هذا المنتج. تواصل معنا لطلب الكمية المطلوبة.',
          { showWhatsApp: true }
        );
        return;
      }
    }

    setCart((prev) =>
      prev
        .map((c) =>
          c.id === id && (c.selectedColor || '') === selectedColor
            ? { ...c, quantity: Math.max(0, Math.min(MAX_PRODUCT_CART_QTY, quantity)) }
            : c
        )
        .filter((c) => c.quantity > 0)
    );
  };

  const removeFromCart = (id: string, selectedColor = '') => {
    setCart((prev) =>
      prev.filter((c) => !(c.id === id && (c.selectedColor || '') === selectedColor))
    );
  };

  const clearCart = () => setCart([]);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <StoreContext.Provider
      value={{
        products,
        categories,
        colors,
        packages,
        governorates,
        internalOffers,
        reviews,
        settings,
        catalogLoading,
        cart,
        cartCount,
        cartSubtotal,
        unreadOrders,
        unreadOrdersCount: unreadOrders.length,
        toasts,
        flyingAnimations,
        dismissToast,
        notifySuccess,
        notifyError,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        refreshCatalog,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
