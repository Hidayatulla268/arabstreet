import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { MENU_ITEMS } from '../data/menu';
import {
  DEFAULT_BILLING_SETTINGS,
  DEFAULT_PAYMENT_SETTINGS,
  DEFAULT_THEME_SETTINGS,
  SAMPLE_CUSTOMERS,
  SAMPLE_ORDERS,
  SAMPLE_RESERVATIONS,
  THEME_PRESETS,
} from '../data/defaults';
import {
  getSavedDbConfig,
  isEnvConfigured,
  resetSupabaseClient,
  saveDbConfig,
  testSupabaseConnection,
} from '../lib/supabase';
import {
  getSavedProvider,
  getSavedRenderConfig,
  isRenderEnvConfigured,
  saveProvider,
  saveRenderConfig,
  testRenderApiConnection,
  type DatabaseProvider,
  type RenderApiConfig,
} from '../lib/renderApi';
import {
  unifiedDeleteMenuItem,
  unifiedPullAll,
  unifiedSaveSetting,
  unifiedUpdateOrderField,
  unifiedUpdateReservationStatus,
  unifiedUpsertCustomer,
  unifiedUpsertMenuItem,
  unifiedUpsertOrder,
  unifiedUpsertReservation,
  type ActiveBackendContext,
} from '../lib/database';
import type {
  BillingSettings,
  CustomerRecord,
  DbConfig,
  DbConnectionState,
  ManagedMenuItem,
  NewMenuItemInput,
  OrderStatus,
  PaymentSettings,
  PaymentStatus,
  ReservationStatus,
  StoreOrder,
  StoredReservation,
  ThemePresetId,
  ThemeSettings,
} from '../types/store';

const STORAGE_KEYS = {
  menu: 'arab-street-menu-v2',
  orders: 'arab-street-orders-v2',
  customers: 'arab-street-customers-v2',
  reservations: 'arab-street-reservations-v2',
  theme: 'arab-street-theme-v2',
  billing: 'arab-street-billing-v2',
  payments: 'arab-street-payments-v2',
};

interface StoreContextValue {
  menuItems: ManagedMenuItem[];
  orders: StoreOrder[];
  customers: CustomerRecord[];
  reservations: StoredReservation[];
  theme: ThemeSettings;
  billing: BillingSettings;
  payments: PaymentSettings;
  dbProvider: DatabaseProvider;
  dbState: DbConnectionState;
  dbError: string | null;
  dbConfig: DbConfig | null;
  renderConfig: RenderApiConfig | null;
  dbUsingEnv: boolean;
  lastSyncedAt: string | null;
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
  // Customer CRM actions
  updateCustomerNote: (phone: string, notes: string) => void;
  clearSampleCustomers: () => void;
  // Reservation actions
  recordReservation: (reservation: StoredReservation) => void;
  updateReservationStatus: (refId: string, status: ReservationStatus) => void;
  // Settings actions
  updateTheme: (patch: Partial<ThemeSettings>) => void;
  applyThemePreset: (presetId: ThemePresetId) => void;
  updateBilling: (patch: Partial<BillingSettings>) => void;
  updatePayments: (patch: Partial<PaymentSettings>) => void;
  // Database / Cloud Sync actions
  connectDatabase: (config: DbConfig) => Promise<{ ok: boolean; error?: string }>;
  connectRenderDatabase: (config: RenderApiConfig) => Promise<{ ok: boolean; error?: string }>;
  switchDbProvider: (provider: DatabaseProvider) => void;
  disconnectDatabase: () => void;
  pullAllFromCloud: () => Promise<{ ok: boolean; message: string }>;
  pushAllLocalToCloud: () => Promise<{ ok: boolean; message: string }>;
  exportFullBackupJson: () => string;
  importFullBackupJson: (jsonText: string) => { ok: boolean; message: string };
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

function normalizePhone(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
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
  const [customers, setCustomers] = useState<CustomerRecord[]>(() =>
    loadJson<CustomerRecord[]>(STORAGE_KEYS.customers, SAMPLE_CUSTOMERS)
  );
  const [reservations, setReservations] = useState<StoredReservation[]>(() =>
    loadJson<StoredReservation[]>(STORAGE_KEYS.reservations, SAMPLE_RESERVATIONS)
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

  const [dbProvider, setDbProvider] = useState<DatabaseProvider>(() => getSavedProvider());
  const [dbConfig, setDbConfig] = useState<DbConfig | null>(() => getSavedDbConfig());
  const [renderConfig, setRenderConfig] = useState<RenderApiConfig | null>(() =>
    getSavedRenderConfig()
  );
  const [dbState, setDbState] = useState<DbConnectionState>(() => {
    const p = getSavedProvider();
    if (p === 'render-api') return getSavedRenderConfig() ? 'connecting' : 'local';
    return getSavedDbConfig() ? 'connecting' : 'local';
  });
  const [dbError, setDbError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const backendCtx: ActiveBackendContext = {
    provider: dbProvider,
    supabaseConfig: dbConfig,
    renderConfig,
  };

  // Persist local cache continuously (offline-safe & zero-latency)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.menu, JSON.stringify(menuItems));
    } catch {
      // Browser quota reached; keep changes in memory and/or sync to cloud DB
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
      localStorage.setItem(STORAGE_KEYS.customers, JSON.stringify(customers));
    } catch {
      /* ignore */
    }
  }, [customers]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.reservations, JSON.stringify(reservations));
    } catch {
      /* ignore */
    }
  }, [reservations]);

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

  const pullAllFromCloud = useCallback(
    async (explicitCtx?: ActiveBackendContext): Promise<{ ok: boolean; message: string }> => {
      const ctx = explicitCtx ?? backendCtx;
      const res = await unifiedPullAll(ctx);
      if (!res) {
        setDbState('local');
        return { ok: false, message: 'No cloud database configured.' };
      }
      setDbState('connecting');
      try {
        if (res.error) {
          setDbState('error');
          setDbError(res.error);
          return { ok: false, message: res.error };
        }
        if (res.orders.length > 0) setOrders(res.orders);
        if (res.customers.length > 0) setCustomers(res.customers);
        if (res.reservations.length > 0) setReservations(res.reservations);
        if (res.menuOverrides.length > 0) {
          setMenuItems((prev) => {
            const byId = new Map<string, ManagedMenuItem>(prev.map((m) => [m.id, m]));
            for (const row of res.menuOverrides) {
              byId.set(row.id, row);
            }
            return Array.from(byId.values());
          });
        }
        if (res.settingsMap.theme) {
          setTheme((prev) => ({ ...prev, ...res.settingsMap.theme }));
        } else {
          void unifiedSaveSetting(ctx, 'theme', theme);
        }
        if (res.settingsMap.billing) {
          setBilling((prev) => ({ ...prev, ...res.settingsMap.billing }));
        } else {
          void unifiedSaveSetting(ctx, 'billing', billing);
        }
        if (res.settingsMap.payments) {
          setPayments((prev) => ({ ...prev, ...res.settingsMap.payments }));
        } else {
          void unifiedSaveSetting(ctx, 'payments', payments);
        }
        setDbState('connected');
        setDbError(null);
        setLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        return {
          ok: true,
          message: `Synced ${res.orders.length} orders, ${res.customers.length} customers & ${res.reservations.length} reservations.`,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Cloud sync failed';
        setDbState('error');
        setDbError(msg);
        return { ok: false, message: msg };
      }
    },
    [dbProvider, dbConfig, renderConfig, theme, billing, payments]
  );

  // Auto-connect on startup if env vars or saved config exist
  useEffect(() => {
    if (
      (dbProvider === 'supabase' && dbConfig) ||
      (dbProvider === 'render-api' && renderConfig)
    ) {
      void pullAllFromCloud({
        provider: dbProvider,
        supabaseConfig: dbConfig,
        renderConfig,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const connectDatabase = useCallback(
    async (config: DbConfig): Promise<{ ok: boolean; error?: string }> => {
      const cleaned = {
        supabaseUrl: config.supabaseUrl.trim().replace(/\/+$/, ''),
        supabaseAnonKey: config.supabaseAnonKey.trim(),
      };
      setDbState('connecting');
      const test = await testSupabaseConnection(cleaned);
      if (!test.ok) {
        setDbState('error');
        setDbError(test.error || 'Could not reach Supabase database.');
        return test;
      }
      resetSupabaseClient();
      saveDbConfig(cleaned);
      saveProvider('supabase');
      setDbProvider('supabase');
      setDbConfig(cleaned);
      setDbError(null);
      await pullAllFromCloud({
        provider: 'supabase',
        supabaseConfig: cleaned,
        renderConfig,
      });
      return { ok: true };
    },
    [pullAllFromCloud, renderConfig]
  );

  const connectRenderDatabase = useCallback(
    async (config: RenderApiConfig): Promise<{ ok: boolean; error?: string }> => {
      const cleaned: RenderApiConfig = {
        apiBaseUrl: config.apiBaseUrl.trim().replace(/\/+$/, ''),
        apiKey: config.apiKey?.trim() || undefined,
      };
      setDbState('connecting');
      const test = await testRenderApiConnection(cleaned);
      if (!test.ok) {
        setDbState('error');
        setDbError(test.error || 'Could not reach Render PostgreSQL API.');
        return test;
      }
      saveRenderConfig(cleaned);
      saveProvider('render-api');
      setDbProvider('render-api');
      setRenderConfig(cleaned);
      setDbError(null);
      await pullAllFromCloud({
        provider: 'render-api',
        supabaseConfig: dbConfig,
        renderConfig: cleaned,
      });
      return { ok: true };
    },
    [pullAllFromCloud, dbConfig]
  );

  const switchDbProvider = useCallback(
    (provider: DatabaseProvider) => {
      saveProvider(provider);
      setDbProvider(provider);
      const hasConfig = provider === 'render-api' ? Boolean(renderConfig) : Boolean(dbConfig);
      if (hasConfig) {
        void pullAllFromCloud({
          provider,
          supabaseConfig: dbConfig,
          renderConfig,
        });
      } else {
        setDbState('local');
        setDbError(null);
      }
    },
    [dbConfig, renderConfig, pullAllFromCloud]
  );

  const disconnectDatabase = useCallback(() => {
    if (dbProvider === 'render-api') {
      saveRenderConfig(null);
      setRenderConfig(null);
    } else {
      resetSupabaseClient();
      saveDbConfig(null);
      setDbConfig(null);
    }
    setDbState('local');
    setDbError(null);
  }, [dbProvider]);

  const pushAllLocalToCloud = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    const activeReady =
      (dbProvider === 'supabase' && Boolean(dbConfig)) ||
      (dbProvider === 'render-api' && Boolean(renderConfig));
    if (!activeReady) {
      return { ok: false, message: 'Connect a cloud database first.' };
    }
    try {
      const ctx: ActiveBackendContext = {
        provider: dbProvider,
        supabaseConfig: dbConfig,
        renderConfig,
      };
      const realCustomers = customers.filter((c) => !c.isSample);
      const realOrders = orders.filter((o) => !o.isSample);
      const realReservations = reservations.filter((r) => !r.isSample);
      const changedMenu = menuItems.filter((m) => m.isCustom || m.image || m.inStock === false);

      for (const c of realCustomers) await unifiedUpsertCustomer(ctx, c);
      for (const o of realOrders) await unifiedUpsertOrder(ctx, o);
      for (const r of realReservations) await unifiedUpsertReservation(ctx, r);
      for (const m of changedMenu) await unifiedUpsertMenuItem(ctx, m);
      await Promise.all([
        unifiedSaveSetting(ctx, 'theme', theme),
        unifiedSaveSetting(ctx, 'billing', billing),
        unifiedSaveSetting(ctx, 'payments', payments),
      ]);

      setLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      return {
        ok: true,
        message: `Backed up ${realOrders.length} orders, ${realCustomers.length} customers, ${realReservations.length} reservations & settings to ${
          dbProvider === 'render-api' ? 'Render PostgreSQL' : 'Supabase PostgreSQL'
        }.`,
      };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Push to cloud failed.',
      };
    }
  }, [dbProvider, dbConfig, renderConfig, customers, orders, reservations, menuItems, theme, billing, payments]);

  const formatPrice = useCallback(
    (amount: number) => `${billing.currencySymbol}${Math.round(amount).toLocaleString('en-IN')}`,
    [billing.currencySymbol]
  );

  // Upsert customer record helper (shared by Orders & Reservations)
  const upsertCustomerLocally = useCallback(
    (payload: {
      phone: string;
      name: string;
      address?: string;
      addOrderTotal?: number;
      addReservation?: boolean;
    }): CustomerRecord => {
      const normalized = normalizePhone(payload.phone);
      const nowIso = new Date().toISOString();
      let resulting!: CustomerRecord;

      setCustomers((prev) => {
        const existing = prev.find((c) => normalizePhone(c.phone) === normalized);
        if (existing) {
          resulting = {
            ...existing,
            name: payload.name || existing.name,
            lastAddress: payload.address || existing.lastAddress,
            totalOrders: existing.totalOrders + (payload.addOrderTotal !== undefined ? 1 : 0),
            totalSpent: existing.totalSpent + (payload.addOrderTotal ?? 0),
            totalReservations: existing.totalReservations + (payload.addReservation ? 1 : 0),
            lastSeenAt: nowIso,
            isSample: false,
          };
          return [resulting, ...prev.filter((c) => normalizePhone(c.phone) !== normalized)];
        }
        resulting = {
          id: `cust-${Date.now()}-${Math.floor(Math.random() * 999)}`,
          phone: normalized,
          name: payload.name,
          email: '',
          lastAddress: payload.address || '',
          totalOrders: payload.addOrderTotal !== undefined ? 1 : 0,
          totalSpent: payload.addOrderTotal ?? 0,
          totalReservations: payload.addReservation ? 1 : 0,
          notes: '',
          lastSeenAt: nowIso,
          createdAt: nowIso,
        };
        return [resulting, ...prev];
      });

      return resulting;
    },
    []
  );

  // ---- Menu actions ----
  const addMenuItem = useCallback(
    (input: NewMenuItemInput): ManagedMenuItem => {
      const id = `custom-${input.category}-${Date.now()}`;
      const newItem: ManagedMenuItem = {
        id,
        ...input,
        inStock: input.inStock ?? true,
        isCustom: true,
      };
      setMenuItems((prev) => [newItem, ...prev]);
      void unifiedUpsertMenuItem(backendCtx, newItem);
      return newItem;
    },
    [dbProvider, dbConfig, renderConfig]
  );

  const updateMenuItem = useCallback(
    (id: string, patch: Partial<ManagedMenuItem>) => {
      setMenuItems((prev) => {
        const next = prev.map((it) => (it.id === id ? { ...it, ...patch } : it));
        const updated = next.find((it) => it.id === id);
        if (updated) void unifiedUpsertMenuItem(backendCtx, updated);
        return next;
      });
    },
    [dbProvider, dbConfig, renderConfig]
  );

  const deleteMenuItem = useCallback(
    (id: string) => {
      setMenuItems((prev) => prev.filter((it) => it.id !== id));
      void unifiedDeleteMenuItem(backendCtx, id);
    },
    [dbProvider, dbConfig, renderConfig]
  );

  const toggleMenuStock = useCallback(
    (id: string) => {
      setMenuItems((prev) => {
        const next = prev.map((it) =>
          it.id === id ? { ...it, inStock: it.inStock === false ? true : false } : it
        );
        const updated = next.find((it) => it.id === id);
        if (updated) void unifiedUpsertMenuItem(backendCtx, updated);
        return next;
      });
    },
    [dbProvider, dbConfig, renderConfig]
  );

  const resetMenuToDefault = useCallback(() => {
    setMenuItems(MENU_ITEMS.map((item) => ({ ...item, inStock: true })));
  }, []);

  // ---- Order actions ----
  const recordOrder = useCallback(
    (order: StoreOrder) => {
      setOrders((prev) => [order, ...prev]);
      const cust = upsertCustomerLocally({
        phone: order.customerPhone,
        name: order.customerName,
        address: order.addressOrTable,
        addOrderTotal: order.total,
      });
      void unifiedUpsertOrder(backendCtx, order);
      void unifiedUpsertCustomer(backendCtx, cust);
    },
    [dbProvider, dbConfig, renderConfig, upsertCustomerLocally]
  );

  const updateOrderStatus = useCallback(
    (orderId: string, status: OrderStatus) => {
      setOrders((prev) => prev.map((o) => (o.orderId === orderId ? { ...o, status } : o)));
      void unifiedUpdateOrderField(backendCtx, orderId, { status });
    },
    [dbProvider, dbConfig, renderConfig]
  );

  const updateOrderPaymentStatus = useCallback(
    (orderId: string, paymentStatus: PaymentStatus) => {
      setOrders((prev) =>
        prev.map((o) => (o.orderId === orderId ? { ...o, paymentStatus } : o))
      );
      void unifiedUpdateOrderField(backendCtx, orderId, { payment_status: paymentStatus });
    },
    [dbProvider, dbConfig, renderConfig]
  );

  const clearSampleOrders = useCallback(() => {
    setOrders((prev) => prev.filter((o) => !o.isSample));
  }, []);

  // ---- Customer CRM actions ----
  const updateCustomerNote = useCallback(
    (phone: string, notes: string) => {
      const normalized = normalizePhone(phone);
      setCustomers((prev) => {
        const next = prev.map((c) => (normalizePhone(c.phone) === normalized ? { ...c, notes } : c));
        const updated = next.find((c) => normalizePhone(c.phone) === normalized);
        if (updated) void unifiedUpsertCustomer(backendCtx, updated);
        return next;
      });
    },
    [dbProvider, dbConfig, renderConfig]
  );

  const clearSampleCustomers = useCallback(() => {
    setCustomers((prev) => prev.filter((c) => !c.isSample));
    setReservations((prev) => prev.filter((r) => !r.isSample));
  }, []);

  // ---- Reservation actions ----
  const recordReservation = useCallback(
    (reservation: StoredReservation) => {
      setReservations((prev) => [reservation, ...prev]);
      const cust = upsertCustomerLocally({
        phone: reservation.phone,
        name: reservation.name,
        addReservation: true,
      });
      void unifiedUpsertReservation(backendCtx, reservation);
      void unifiedUpsertCustomer(backendCtx, cust);
    },
    [dbProvider, dbConfig, renderConfig, upsertCustomerLocally]
  );

  const updateReservationStatus = useCallback(
    (refId: string, status: ReservationStatus) => {
      setReservations((prev) =>
        prev.map((r) => (r.refId === refId ? { ...r, status } : r))
      );
      void unifiedUpdateReservationStatus(backendCtx, refId, status);
    },
    [dbProvider, dbConfig, renderConfig]
  );

  // ---- Settings actions ----
  const updateTheme = useCallback(
    (patch: Partial<ThemeSettings>) => {
      setTheme((prev) => {
        const next = { ...prev, ...patch };
        void unifiedSaveSetting(backendCtx, 'theme', next);
        return next;
      });
    },
    [dbProvider, dbConfig, renderConfig]
  );

  const applyThemePreset = useCallback(
    (presetId: ThemePresetId) => {
      const preset = THEME_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      updateTheme({ presetId, ...preset.colors });
    },
    [updateTheme]
  );

  const updateBilling = useCallback(
    (patch: Partial<BillingSettings>) => {
      setBilling((prev) => {
        const next = { ...prev, ...patch };
        void unifiedSaveSetting(backendCtx, 'billing', next);
        return next;
      });
    },
    [dbProvider, dbConfig, renderConfig]
  );

  const updatePayments = useCallback(
    (patch: Partial<PaymentSettings>) => {
      setPayments((prev) => {
        const next = { ...prev, ...patch };
        void unifiedSaveSetting(backendCtx, 'payments', next);
        return next;
      });
    },
    [dbProvider, dbConfig, renderConfig]
  );

  // ---- Backup / Restore ----
  const exportFullBackupJson = useCallback(() => {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        app: 'Arab Street — The Family Restaurant',
        version: 2,
        orders,
        customers,
        reservations,
        menuItems,
        theme,
        billing,
        payments,
      },
      null,
      2
    );
  }, [orders, customers, reservations, menuItems, theme, billing, payments]);

  const importFullBackupJson = useCallback((jsonText: string) => {
    try {
      const data = JSON.parse(jsonText);
      if (Array.isArray(data.orders)) setOrders(data.orders);
      if (Array.isArray(data.customers)) setCustomers(data.customers);
      if (Array.isArray(data.reservations)) setReservations(data.reservations);
      if (Array.isArray(data.menuItems)) setMenuItems(data.menuItems);
      if (data.theme) setTheme((prev) => ({ ...prev, ...data.theme }));
      if (data.billing) setBilling((prev) => ({ ...prev, ...data.billing }));
      if (data.payments) setPayments((prev) => ({ ...prev, ...data.payments }));
      return { ok: true, message: 'Backup restored successfully!' };
    } catch {
      return { ok: false, message: 'Invalid backup JSON file.' };
    }
  }, []);

  return (
    <StoreContext.Provider
      value={{
        menuItems,
        orders,
        customers,
        reservations,
        theme,
        billing,
        payments,
        dbProvider,
        dbState,
        dbError,
        dbConfig,
        renderConfig,
        dbUsingEnv: dbProvider === 'render-api' ? isRenderEnvConfigured() : isEnvConfigured(),
        lastSyncedAt,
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
        updateCustomerNote,
        clearSampleCustomers,
        recordReservation,
        updateReservationStatus,
        updateTheme,
        applyThemePreset,
        updateBilling,
        updatePayments,
        connectDatabase,
        connectRenderDatabase,
        switchDbProvider,
        disconnectDatabase,
        pullAllFromCloud,
        pushAllLocalToCloud,
        exportFullBackupJson,
        importFullBackupJson,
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
