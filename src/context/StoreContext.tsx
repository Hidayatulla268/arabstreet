import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { MENU_ITEMS } from '../data/menu';
import {
  DEFAULT_BILLING_SETTINGS,
  DEFAULT_PAYMENT_SETTINGS,
  DEFAULT_THEME_SETTINGS,
  SAMPLE_ORDERS,
  THEME_PRESETS,
} from '../data/defaults';
import type {
  BillingSettings,
  ManagedMenuItem,
  NewMenuItemInput,
  OrderStatus,
  PaymentSettings,
  PaymentStatus,
  StoreOrder,
  ThemePresetId,
  ThemeSettings,
} from '../types/store';

const STORAGE_KEYS = {
  menu: 'arab-street-menu-v2',
  orders: 'arab-street-orders-v2',
  theme: 'arab-street-theme-v2',
  billing: 'arab-street-billing-v2',
  payments: 'arab-street-payments-v2',
};

interface StoreContextValue {
  menuItems: ManagedMenuItem[];
  orders: StoreOrder[];
  theme: ThemeSettings;
  billing: BillingSettings;
  payments: PaymentSettings;
  formatPrice: (amount: number) => string;
  // Menu actions
  addMenuItem: (input: NewMenuItemInput) => ManagedMenuItem;
  updateMenuItem: (id: string, patch: Partial<ManagedMenuItem>) => void;
  deleteMenuItem: (id: string) => void;
  toggleMenuStock: (id: string) => void;
  resetMenuToDefault: () => void;
  // Order actions
  recordOrder: (order: StoreOrder) => void;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  updateOrderPaymentStatus: (orderId: string, paymentStatus: PaymentStatus) => void;
  clearSampleOrders: () => void;
  // Settings actions
  updateTheme: (patch: Partial<ThemeSettings>) => void;
  applyThemePreset: (presetId: ThemePresetId) => void;
  updateBilling: (patch: Partial<BillingSettings>) => void;
  updatePayments: (patch: Partial<PaymentSettings>) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [menuItems, setMenuItems] = useState<ManagedMenuItem[]>(() =>
    loadJson<ManagedMenuItem[]>(
      STORAGE_KEYS.menu,
      MENU_ITEMS.map((item) => ({ ...item, inStock: true }))
    )
  );
  const [orders, setOrders] = useState<StoreOrder[]>(() =>
    loadJson<StoreOrder[]>(STORAGE_KEYS.orders, SAMPLE_ORDERS)
  );
  const [theme, setTheme] = useState<ThemeSettings>(() => ({
    ...DEFAULT_THEME_SETTINGS,
    ...loadJson<Partial<ThemeSettings>>(STORAGE_KEYS.theme, {}),
  }));
  const [billing, setBilling] = useState<BillingSettings>(() => ({
    ...DEFAULT_BILLING_SETTINGS,
    ...loadJson<Partial<BillingSettings>>(STORAGE_KEYS.billing, {}),
  }));
  const [payments, setPayments] = useState<PaymentSettings>(() => ({
    ...DEFAULT_PAYMENT_SETTINGS,
    ...loadJson<Partial<PaymentSettings>>(STORAGE_KEYS.payments, {}),
  }));

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.menu, JSON.stringify(menuItems));
    } catch {
      // Browser localStorage quota reached; in-memory photos stay active for this session
    }
  }, [menuItems]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.orders, JSON.stringify(orders));
    } catch {
      /* ignore */
    }
  }, [orders]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.theme, JSON.stringify(theme));
    } catch {
      /* ignore */
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.billing, JSON.stringify(billing));
    } catch {
      /* ignore */
    }
  }, [billing]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.payments, JSON.stringify(payments));
    } catch {
      /* ignore */
    }
  }, [payments]);

  // Apply live Theme CSS variables to document root
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--theme-bg-deep', theme.bgDeep);
    root.style.setProperty('--theme-bg-primary', theme.bgPrimary);
    root.style.setProperty('--theme-bg-mid', theme.bgMid);
    root.style.setProperty('--theme-bg-card', theme.bgCard);
    root.style.setProperty('--theme-accent', theme.accent);
    root.style.setProperty('--theme-accent-bright', theme.accentBright);
    root.style.setProperty('--theme-surface-light', theme.surfaceLight);
    root.style.setProperty('--theme-surface-text', theme.surfaceText);

    const radius =
      theme.buttonShape === 'sharp' ? '4px' : theme.buttonShape === 'rounded' ? '14px' : '9999px';
    root.style.setProperty('--theme-btn-radius', radius);

    if (theme.fontPairing === 'playfair-lora') {
      root.style.setProperty('--font-display', '"Playfair Display", Georgia, serif');
      root.style.setProperty('--font-serif', '"Lora", Georgia, serif');
    } else if (theme.fontPairing === 'royal-modern') {
      root.style.setProperty('--font-display', '"Bodoni Moda", Georgia, serif');
      root.style.setProperty('--font-serif', '"Cormorant Garamond", Georgia, serif');
    } else {
      root.style.setProperty('--font-display', '"Cinzel", Georgia, serif');
      root.style.setProperty('--font-serif', '"Cormorant Garamond", Georgia, serif');
    }
  }, [theme]);

  const formatPrice = useCallback(
    (amount: number) => `${billing.currencySymbol}${Math.round(amount).toLocaleString('en-IN')}`,
    [billing.currencySymbol]
  );

  const addMenuItem = useCallback((input: NewMenuItemInput): ManagedMenuItem => {
    const id = `custom-${input.category}-${Date.now()}`;
    const newItem: ManagedMenuItem = {
      id,
      ...input,
      inStock: input.inStock ?? true,
      isCustom: true,
    };
    setMenuItems((prev) => [newItem, ...prev]);
    return newItem;
  }, []);

  const updateMenuItem = useCallback((id: string, patch: Partial<ManagedMenuItem>) => {
    setMenuItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  }, []);

  const deleteMenuItem = useCallback((id: string) => {
    setMenuItems((prev) => prev.filter((it) => it.id !== id));
  }, []);

  const toggleMenuStock = useCallback((id: string) => {
    setMenuItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, inStock: it.inStock === false ? true : false } : it))
    );
  }, []);

  const resetMenuToDefault = useCallback(() => {
    setMenuItems(MENU_ITEMS.map((item) => ({ ...item, inStock: true })));
  }, []);

  const recordOrder = useCallback((order: StoreOrder) => {
    setOrders((prev) => [order, ...prev]);
  }, []);

  const updateOrderStatus = useCallback((orderId: string, status: OrderStatus) => {
    setOrders((prev) => prev.map((o) => (o.orderId === orderId ? { ...o, status } : o)));
  }, []);

  const updateOrderPaymentStatus = useCallback(
    (orderId: string, paymentStatus: PaymentStatus) => {
      setOrders((prev) =>
        prev.map((o) => (o.orderId === orderId ? { ...o, paymentStatus } : o))
      );
    },
    []
  );

  const clearSampleOrders = useCallback(() => {
    setOrders((prev) => prev.filter((o) => !o.isSample));
  }, []);

  const updateTheme = useCallback((patch: Partial<ThemeSettings>) => {
    setTheme((prev) => ({ ...prev, ...patch }));
  }, []);

  const applyThemePreset = useCallback((presetId: ThemePresetId) => {
    const preset = THEME_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setTheme((prev) => ({ ...prev, presetId, ...preset.colors }));
  }, []);

  const updateBilling = useCallback((patch: Partial<BillingSettings>) => {
    setBilling((prev) => ({ ...prev, ...patch }));
  }, []);

  const updatePayments = useCallback((patch: Partial<PaymentSettings>) => {
    setPayments((prev) => ({ ...prev, ...patch }));
  }, []);

  return (
    <StoreContext.Provider
      value={{
        menuItems,
        orders,
        theme,
        billing,
        payments,
        formatPrice,
        addMenuItem,
        updateMenuItem,
        deleteMenuItem,
        toggleMenuStock,
        resetMenuToDefault,
        recordOrder,
        updateOrderStatus,
        updateOrderPaymentStatus,
        clearSampleOrders,
        updateTheme,
        applyThemePreset,
        updateBilling,
        updatePayments,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
