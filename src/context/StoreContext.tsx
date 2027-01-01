import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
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
  dbPullLiveDelta,
  dbTriggerOrderEmail,
  getSavedDbConfig,
  getSupabaseClient,
  isEnvConfigured,
  resetSupabaseClient,
  saveDbConfig,
  supabaseGetActiveOwner,
  supabaseSignInOwner,
  supabaseSignOutOwner,
  testSupabaseConnection,
} from '../lib/supabase';
import {
  getSavedProvider,
  getSavedRenderConfig,
  isRenderEnvConfigured,
  renderCheckOwnerSession,
  renderLoginOwner,
  renderLogoutOwner,
  renderPullLiveDelta,
  saveProvider,
  saveRenderConfig,
  testRenderApiConnection,
  type DatabaseProvider,
  type RenderApiConfig,
} from '../lib/renderApi';
import {
  unifiedDeleteMenuItem,
  unifiedPullAll,
  unifiedPullPublicCatalog,
  unifiedSaveSetting,
  unifiedSubmitGuestCustomer,
  unifiedUpdateOrderField,
  unifiedUpdateReservationStatus,
  unifiedUpsertCustomer,
  unifiedUpsertMenuItem,
  unifiedUpsertOrder,
  unifiedUpsertReservation,
  type ActiveBackendContext,
} from '../lib/database';
import { sanitizePublicTheme } from '../lib/security';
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
  latestIncomingOrder: StoreOrder | null;
  dismissIncomingOrder: () => void;
  isOwnerAuthenticated: boolean;
  ownerEmail: string | null;
  loginOwnerSupabase: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  loginOwnerRender: (password: string) => Promise<{ ok: boolean; error?: string }>;
  logoutOwner: () => Promise<void>;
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
  pullAllFromCloud: (explicitCtx?: ActiveBackendContext, silent?: boolean) => Promise<{ ok: boolean; message: string }>;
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

function normalizePhoneKey(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 8 ? digits.slice(-10) : raw.replace(/\s+/g, '').toLowerCase();
}

function reconcileCustomers(
  existingCustomers: CustomerRecord[],
  ordersList: StoreOrder[],
  reservationsList: StoredReservation[]
): CustomerRecord[] {
  const map = new Map<string, CustomerRecord>();

  for (const c of existingCustomers) {
    if (!c?.phone) continue;
    map.set(normalizePhoneKey(c.phone), { ...c });
  }

  // Group real orders by normalized phone
  const orderStats = new Map<
    string,
    { name: string; phone: string; address: string; count: number; spent: number; lastSeen: string }
  >();
  for (const o of ordersList) {
    if (o.isSample || !o.customerPhone) continue;
    const key = normalizePhoneKey(o.customerPhone);
    const prev = orderStats.get(key);
    if (!prev) {
      orderStats.set(key, {
        name: o.customerName,
        phone: o.customerPhone,
        address: o.addressOrTable,
        count: o.status === 'cancelled' ? 0 : 1,
        spent: o.status === 'cancelled' ? 0 : Number(o.total || 0),
        lastSeen: o.createdAtIso,
      });
    } else {
      if (o.status !== 'cancelled') {
        prev.count += 1;
        prev.spent += Number(o.total || 0);
      }
      if (o.createdAtIso > prev.lastSeen) {
        prev.lastSeen = o.createdAtIso;
        prev.name = o.customerName || prev.name;
        prev.address = o.addressOrTable || prev.address;
      }
    }
  }

  // Group real reservations by normalized phone
  const resStats = new Map<string, { name: string; phone: string; count: number; lastSeen: string }>();
  for (const r of reservationsList) {
    if (r.isSample || !r.phone) continue;
    const key = normalizePhoneKey(r.phone);
    const prev = resStats.get(key);
    if (!prev) {
      resStats.set(key, {
        name: r.name,
        phone: r.phone,
        count: r.status === 'cancelled' ? 0 : 1,
        lastSeen: r.createdAtIso,
      });
    } else {
      if (r.status !== 'cancelled') prev.count += 1;
      if (r.createdAtIso > prev.lastSeen) {
        prev.lastSeen = r.createdAtIso;
        prev.name = r.name || prev.name;
      }
    }
  }

  for (const [key, st] of orderStats.entries()) {
    const existing = map.get(key);
    if (existing) {
      map.set(key, {
        ...existing,
        name: st.name || existing.name,
        lastAddress: st.address || existing.lastAddress,
        totalOrders: Math.max(existing.totalOrders, st.count),
        totalSpent: Math.max(existing.totalSpent, st.spent),
        lastSeenAt: st.lastSeen > existing.lastSeenAt ? st.lastSeen : existing.lastSeenAt,
        isSample: false,
      });
    } else {
      map.set(key, {
        id: `cust-auto-${key}`,
        phone: st.phone,
        name: st.name,
        email: '',
        lastAddress: st.address || '',
        totalOrders: st.count,
        totalSpent: st.spent,
        totalReservations: resStats.get(key)?.count || 0,
        notes: '',
        lastSeenAt: st.lastSeen,
        createdAt: st.lastSeen,
      });
    }
  }

  for (const [key, rs] of resStats.entries()) {
    const existing = map.get(key);
    if (existing) {
      map.set(key, {
        ...existing,
        totalReservations: Math.max(existing.totalReservations, rs.count),
        lastSeenAt: rs.lastSeen > existing.lastSeenAt ? rs.lastSeen : existing.lastSeenAt,
        isSample: false,
      });
    } else {
      map.set(key, {
        id: `cust-res-${key}`,
        phone: rs.phone,
        name: rs.name,
        email: '',
        lastAddress: '',
        totalOrders: 0,
        totalSpent: 0,
        totalReservations: rs.count,
        notes: '',
        lastSeenAt: rs.lastSeen,
        createdAt: rs.lastSeen,
      });
    }
  }

  return Array.from(map.values()).sort((a, b) =>
    (b.lastSeenAt || '').localeCompare(a.lastSeenAt || '')
  );
}

function playNewOrderChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [659.25, 880]; // E5 -> A5 gentle brass bell
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.14);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.16, ctx.currentTime + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.14 + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.14);
      osc.stop(ctx.currentTime + idx * 0.14 + 0.6);
    });
  } catch {
    /* ignore autoplay restrictions */
  }
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [menuItems, setMenuItems] = useState<ManagedMenuItem[]>(() =>
    loadJson<ManagedMenuItem[]>(
      STORAGE_KEYS.menu,
      MENU_ITEMS.map((item) => ({ ...item, inStock: true }))
    )
  );
  const [orders, setOrders] = useState<StoreOrder[]>(() => {
    const p = getSavedProvider();
    const hasCloud = p === 'render-api' ? Boolean(getSavedRenderConfig()) : Boolean(getSavedDbConfig());
    return hasCloud ? [] : loadJson<StoreOrder[]>(STORAGE_KEYS.orders, SAMPLE_ORDERS);
  });
  const [customers, setCustomers] = useState<CustomerRecord[]>(() => {
    const p = getSavedProvider();
    const hasCloud = p === 'render-api' ? Boolean(getSavedRenderConfig()) : Boolean(getSavedDbConfig());
    return hasCloud ? [] : loadJson<CustomerRecord[]>(STORAGE_KEYS.customers, SAMPLE_CUSTOMERS);
  });
  const [reservations, setReservations] = useState<StoredReservation[]>(() => {
    const p = getSavedProvider();
    const hasCloud = p === 'render-api' ? Boolean(getSavedRenderConfig()) : Boolean(getSavedDbConfig());
    return hasCloud ? [] : loadJson<StoredReservation[]>(STORAGE_KEYS.reservations, SAMPLE_RESERVATIONS);
  });
  const [theme, setTheme] = useState<ThemeSettings>(() => {
    const saved = loadJson<Partial<ThemeSettings>>(STORAGE_KEYS.theme, {});
    return {
      ...DEFAULT_THEME_SETTINGS,
      ...saved,
      content: {
        ...DEFAULT_THEME_SETTINGS.content,
        ...(saved.content || {}),
      },
      seatingSpaces: saved.seatingSpaces?.length
        ? saved.seatingSpaces
        : DEFAULT_THEME_SETTINGS.seatingSpaces,
      reservationTimeSlots: saved.reservationTimeSlots?.length
        ? saved.reservationTimeSlots
        : DEFAULT_THEME_SETTINGS.reservationTimeSlots,
      reservationOccasions: saved.reservationOccasions?.length
        ? saved.reservationOccasions
        : DEFAULT_THEME_SETTINGS.reservationOccasions,
      quickAddExtraIds: saved.quickAddExtraIds?.length
        ? saved.quickAddExtraIds
        : DEFAULT_THEME_SETTINGS.quickAddExtraIds,
    };
  });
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
  const [latestIncomingOrder, setLatestIncomingOrder] = useState<StoreOrder | null>(null);
  const [isOwnerAuthenticated, setIsOwnerAuthenticated] = useState(false);
  const [ownerEmail, setOwnerEmail] = useState<string | null>(null);

  const hasCloudBackend =
    (dbProvider === 'supabase' && Boolean(dbConfig)) ||
    (dbProvider === 'render-api' && Boolean(renderConfig));

  const knownOrderIdsRef = useRef<Set<string>>(new Set());
  const hasSyncedOnceRef = useRef(false);
  const isPullingRef = useRef(false);
  const customersRef = useRef<CustomerRecord[]>(customers);
  useEffect(() => {
    customersRef.current = customers;
  }, [customers]);
  const dismissIncomingOrder = useCallback(() => setLatestIncomingOrder(null), []);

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

  // Persist customer PII locally ONLY in offline demo mode; NEVER cache cloud customer PII in browser localStorage
  useEffect(() => {
    try {
      if (hasCloudBackend) {
        localStorage.removeItem(STORAGE_KEYS.orders);
        return;
      }
      localStorage.setItem(STORAGE_KEYS.orders, JSON.stringify(orders));
    } catch {
      /* ignore */
    }
  }, [orders, hasCloudBackend]);

  useEffect(() => {
    try {
      if (hasCloudBackend) {
        localStorage.removeItem(STORAGE_KEYS.customers);
        return;
      }
      localStorage.setItem(STORAGE_KEYS.customers, JSON.stringify(customers));
    } catch {
      /* ignore */
    }
  }, [customers, hasCloudBackend]);

  useEffect(() => {
    try {
      if (hasCloudBackend) {
        localStorage.removeItem(STORAGE_KEYS.reservations);
        return;
      }
      localStorage.setItem(STORAGE_KEYS.reservations, JSON.stringify(reservations));
    } catch {
      /* ignore */
    }
  }, [reservations, hasCloudBackend]);

  useEffect(() => {
    try {
      const safeTheme = hasCloudBackend ? sanitizePublicTheme(theme) : theme;
      localStorage.setItem(STORAGE_KEYS.theme, JSON.stringify(safeTheme));
    } catch {
      /* ignore */
    }
  }, [theme, hasCloudBackend]);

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
      theme.buttonShape === 'sharp' ? '4px' : theme.buttonShape === 'rounded' ? '12px' : '9999px';
    root.style.setProperty('--theme-btn-radius', radius);
    root.dataset.btnShape = theme.buttonShape || 'pill';
    root.dataset.surface = theme.surfaceStyle || 'glassy';
    root.dataset.cardStyle = theme.cardStyle || 'elevated';
    root.dataset.cardRadius = theme.cardRadius || 'balanced';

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
    async (
      explicitCtx?: ActiveBackendContext,
      silent = false
    ): Promise<{ ok: boolean; message: string }> => {
      const ctx = explicitCtx ?? backendCtx;
      if (isPullingRef.current) {
        return { ok: true, message: 'Sync already in progress.' };
      }
      isPullingRef.current = true;
      if (!silent) setDbState('connecting');
      try {
        const res = await unifiedPullAll(ctx);
        if (!res) {
          setDbState('local');
          return { ok: false, message: 'No cloud database configured.' };
        }
        if (res.error) {
          if (!silent) {
            setDbState('error');
            setDbError(res.error);
          }
          return { ok: false, message: res.error };
        }

        // Detect brand-new live orders placed from another device
        if (hasSyncedOnceRef.current) {
          const brandNew = res.orders.find((o) => !knownOrderIdsRef.current.has(o.orderId));
          if (brandNew) {
            setLatestIncomingOrder(brandNew);
            playNewOrderChime();
          }
        }
        for (const o of res.orders) {
          knownOrderIdsRef.current.add(o.orderId);
        }
        hasSyncedOnceRef.current = true;

        if (res.orders.length > 0) {
          setOrders((prev) => {
            if (JSON.stringify(prev) === JSON.stringify(res.orders)) return prev;
            return res.orders;
          });
        }
        if (res.reservations.length > 0) {
          setReservations((prev) => {
            if (JSON.stringify(prev) === JSON.stringify(res.reservations)) return prev;
            return res.reservations;
          });
        }
        // Always reconcile customers from cloud customers + past orders + reservations
        // so the directory NEVER gets stuck even for older orders missing a customer row!
        const reconciledCustomers = reconcileCustomers(
          res.customers,
          res.orders,
          res.reservations
        );
        if (reconciledCustomers.length > 0) {
          setCustomers((prev) => {
            if (JSON.stringify(prev) === JSON.stringify(reconciledCustomers)) return prev;
            return reconciledCustomers;
          });
          // Backfill missing customers into the cloud DB once on initial sync
          if (!silent) {
            const existingKeys = new Set(res.customers.map((c) => normalizePhoneKey(c.phone)));
            for (const c of reconciledCustomers) {
              if (!c.isSample && !existingKeys.has(normalizePhoneKey(c.phone))) {
                void unifiedUpsertCustomer(ctx, c);
              }
            }
          }
        }
        if (res.menuOverrides.length > 0) {
          setMenuItems((prev) => {
            const byId = new Map<string, ManagedMenuItem>(prev.map((m) => [m.id, m]));
            let changed = false;
            for (const row of res.menuOverrides) {
              const existing = byId.get(row.id);
              if (JSON.stringify(existing) !== JSON.stringify(row)) {
                byId.set(row.id, row);
                changed = true;
              }
            }
            return changed ? Array.from(byId.values()) : prev;
          });
        }
        if (res.settingsMap.theme) {
          setTheme((prev) => {
            const merged = { ...prev, ...res.settingsMap.theme };
            return JSON.stringify(prev) === JSON.stringify(merged) ? prev : merged;
          });
        } else if (!silent) {
          void unifiedSaveSetting(ctx, 'theme', theme);
        }
        if (res.settingsMap.billing) {
          setBilling((prev) => {
            const merged = { ...prev, ...res.settingsMap.billing };
            return JSON.stringify(prev) === JSON.stringify(merged) ? prev : merged;
          });
        } else if (!silent) {
          void unifiedSaveSetting(ctx, 'billing', billing);
        }
        if (res.settingsMap.payments) {
          setPayments((prev) => {
            const merged = { ...prev, ...res.settingsMap.payments };
            return JSON.stringify(prev) === JSON.stringify(merged) ? prev : merged;
          });
        } else if (!silent) {
          void unifiedSaveSetting(ctx, 'payments', payments);
        }
        setDbState('connected');
        setDbError(null);
        setLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
        return {
          ok: true,
          message: `Synced ${res.orders.length} orders, ${res.customers.length} customers & ${res.reservations.length} reservations.`,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Cloud sync failed';
        if (!silent) {
          setDbState('error');
          setDbError(msg);
        }
        return { ok: false, message: msg };
      } finally {
        isPullingRef.current = false;
      }
    },
    [dbProvider, dbConfig, renderConfig, theme, billing, payments]
  );

  // Keep pullAllFromCloud ref fresh for Realtime & polling intervals
  const pullRef = useRef(pullAllFromCloud);
  useEffect(() => {
    pullRef.current = pullAllFromCloud;
  }, [pullAllFromCloud]);

  // 1. Check existing owner session + load ONLY public catalog (menu + non-secret settings) for visitors
  useEffect(() => {
    const hasSupabase = dbProvider === 'supabase' && Boolean(dbConfig);
    const hasRender = dbProvider === 'render-api' && Boolean(renderConfig);
    if (!hasSupabase && !hasRender) {
      setIsOwnerAuthenticated(false);
      setOwnerEmail(null);
      return;
    }

    let cancelled = false;
    const ctx: ActiveBackendContext = {
      provider: dbProvider,
      supabaseConfig: dbConfig,
      renderConfig,
    };

    (async () => {
      try {
        const pub = await unifiedPullPublicCatalog(ctx);
        if (!cancelled && pub && !pub.error) {
          if (pub.menuOverrides.length > 0) {
            setMenuItems((prev) => {
              const byId = new Map<string, ManagedMenuItem>(prev.map((m) => [m.id, m]));
              let changed = false;
              for (const row of pub.menuOverrides) {
                if (JSON.stringify(byId.get(row.id)) !== JSON.stringify(row)) {
                  byId.set(row.id, row);
                  changed = true;
                }
              }
              return changed ? Array.from(byId.values()) : prev;
            });
          }
          if (pub.settingsMap.theme) {
            setTheme((prev) => ({ ...prev, ...pub.settingsMap.theme }));
          }
          if (pub.settingsMap.billing) {
            setBilling((prev) => ({ ...prev, ...pub.settingsMap.billing }));
          }
          if (pub.settingsMap.payments) {
            setPayments((prev) => ({ ...prev, ...pub.settingsMap.payments }));
          }
          setDbState('connected');
          setDbError(null);
        } else if (!cancelled && pub?.error) {
          setDbState('error');
          setDbError(pub.error);
        }
      } catch {
        /* ignore transient catalog error */
      }

      // Restore owner session if already signed in
      if (hasSupabase) {
        const session = await supabaseGetActiveOwner(dbConfig);
        if (!cancelled && session.authenticated) {
          setIsOwnerAuthenticated(true);
          setOwnerEmail(session.email || null);
        }
      } else if (hasRender && renderConfig) {
        const ok = await renderCheckOwnerSession(renderConfig);
        if (!cancelled && ok) {
          setIsOwnerAuthenticated(true);
          setOwnerEmail('Owner');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [dbProvider, dbConfig, renderConfig]);

  // 2. Owner-only live sync: orders/customers/reservations & Realtime ONLY run AFTER owner auth!
  useEffect(() => {
    const hasSupabase = dbProvider === 'supabase' && Boolean(dbConfig);
    const hasRender = dbProvider === 'render-api' && Boolean(renderConfig);
    if ((!hasSupabase && !hasRender) || !isOwnerAuthenticated) return;

    const ctx: ActiveBackendContext = {
      provider: dbProvider,
      supabaseConfig: dbConfig,
      renderConfig,
    };

    // Initial full authenticated sync
    void pullRef.current(ctx, false);

    // Lightweight 2.5s delta poll (skips heavy menu photos on BOTH Supabase & Render!)
    const fastTick = async () => {
      if (document.visibilityState !== 'visible' || isPullingRef.current) return;
      isPullingRef.current = true;
      try {
        const delta = hasSupabase
          ? (() => {
              const client = getSupabaseClient(dbConfig);
              return client ? dbPullLiveDelta(client) : null;
            })()
          : renderConfig
            ? renderPullLiveDelta(renderConfig)
            : null;
        if (!delta) return;
        const resolved = await delta;
        if (!resolved.error) {
          if (hasSyncedOnceRef.current) {
            const brandNew = resolved.orders.find((o) => !knownOrderIdsRef.current.has(o.orderId));
            if (brandNew) {
              setLatestIncomingOrder(brandNew);
              playNewOrderChime();
            }
          }
          for (const o of resolved.orders) knownOrderIdsRef.current.add(o.orderId);
          hasSyncedOnceRef.current = true;

      // Check if an order is new or changed (status, paymentStatus, total, or items)
          if (resolved.orders.length > 0) {
            setOrders((prev) =>
              prev.length === resolved.orders.length &&
              prev.every(
                (p, i) =>
                  p.orderId === resolved.orders[i]?.orderId &&
                  p.status === resolved.orders[i]?.status &&
                  p.paymentStatus === resolved.orders[i]?.paymentStatus &&
                  p.total === resolved.orders[i]?.total &&
                  p.items.length === resolved.orders[i]?.items.length
              )
                ? prev
                : resolved.orders
            );
          }
          if (resolved.reservations.length > 0) {
            setReservations((prev) =>
              prev.length === resolved.reservations.length &&
              prev.every(
                (p, i) =>
                  p.refId === resolved.reservations[i]?.refId &&
                  p.status === resolved.reservations[i]?.status
              )
                ? prev
                : resolved.reservations
            );
          }
          const reconciled = reconcileCustomers(
            resolved.customers,
            resolved.orders,
            resolved.reservations
          );
          if (reconciled.length > 0) {
            setCustomers((prev) =>
              prev.length === reconciled.length && prev[0]?.lastSeenAt === reconciled[0]?.lastSeenAt
                ? prev
                : reconciled
            );
          }
          setLastSyncedAt(
            new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
          );
        }
      } catch {
        /* ignore transient background tick error */
      } finally {
        isPullingRef.current = false;
      }
    };

    const fastIntervalId = window.setInterval(() => {
      void fastTick();
    }, 2500);

    // 30s full sync for menu/theme/billing changes
    const fullIntervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void pullRef.current(ctx, true);
      }
    }, 30000);

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void fastTick();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);

    // Instant Supabase Realtime push (authenticated owner session only)
    let cleanupChannel: (() => void) | undefined;
    if (hasSupabase) {
      const client = getSupabaseClient(dbConfig);
      if (client) {
        const channel = client
          .channel('arab-street-owner-live-sync')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'orders' },
            () => void fastTick()
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'reservations' },
            () => void fastTick()
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'customers' },
            () => void fastTick()
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'menu_items' },
            () => void pullRef.current(ctx, true)
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'site_settings' },
            () => void pullRef.current(ctx, true)
          )
          .subscribe();
        cleanupChannel = () => {
          void client.removeChannel(channel);
        };
      }
    }

    return () => {
      window.clearInterval(fastIntervalId);
      window.clearInterval(fullIntervalId);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
      cleanupChannel?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dbProvider, dbConfig, renderConfig, isOwnerAuthenticated]);

  const loginOwnerSupabase = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      const res = await supabaseSignInOwner(dbConfig, email, password);
      if (res.ok) {
        setIsOwnerAuthenticated(true);
        setOwnerEmail(res.email || email.trim());
      }
      return res;
    },
    [dbConfig]
  );

  const loginOwnerRender = useCallback(
    async (password: string): Promise<{ ok: boolean; error?: string }> => {
      if (!renderConfig) return { ok: false, error: 'Render API is not configured.' };
      const res = await renderLoginOwner(renderConfig, password);
      if (res.ok) {
        setIsOwnerAuthenticated(true);
        setOwnerEmail('Owner');
      }
      return res;
    },
    [renderConfig]
  );

  const logoutOwner = useCallback(async () => {
    if (dbProvider === 'supabase') {
      await supabaseSignOutOwner(dbConfig);
    } else if (dbProvider === 'render-api') {
      await renderLogoutOwner(renderConfig);
    }
    setIsOwnerAuthenticated(false);
    setOwnerEmail(null);
    hasSyncedOnceRef.current = false;
    knownOrderIdsRef.current.clear();
    if (hasCloudBackend) {
      // Wipe customer PII from browser memory immediately on sign-out
      setOrders([]);
      setCustomers([]);
      setReservations([]);
    }
  }, [dbProvider, dbConfig, renderConfig, hasCloudBackend]);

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
      setIsOwnerAuthenticated(false);
      setOwnerEmail(null);
      setDbState('connected');
      return { ok: true };
    },
    []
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
      setIsOwnerAuthenticated(false);
      setOwnerEmail(null);
      setDbState('connected');
      return { ok: true };
    },
    []
  );

  const switchDbProvider = useCallback(
    (provider: DatabaseProvider) => {
      saveProvider(provider);
      setDbProvider(provider);
      setIsOwnerAuthenticated(false);
      setOwnerEmail(null);
      const hasConfig = provider === 'render-api' ? Boolean(renderConfig) : Boolean(dbConfig);
      if (hasConfig) {
        setDbState('connected');
        setDbError(null);
      } else {
        setDbState('local');
        setDbError(null);
      }
    },
    [dbConfig, renderConfig]
  );

  const disconnectDatabase = useCallback(() => {
    setIsOwnerAuthenticated(false);
    setOwnerEmail(null);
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

  // Upsert customer record synchronously using customersRef so cloud DB always receives a real row
  const upsertCustomerLocally = useCallback(
    (payload: {
      phone: string;
      name: string;
      address?: string;
      addOrderTotal?: number;
      addReservation?: boolean;
    }): CustomerRecord => {
      const displayPhone = payload.phone.replace(/\s+/g, ' ').trim();
      const key = normalizePhoneKey(displayPhone);
      const nowIso = new Date().toISOString();
      const prev = customersRef.current;
      const existing = prev.find((c) => normalizePhoneKey(c.phone) === key);

      const resulting: CustomerRecord = existing
        ? {
            ...existing,
            phone: displayPhone || existing.phone,
            name: payload.name || existing.name,
            lastAddress: payload.address || existing.lastAddress,
            totalOrders: existing.totalOrders + (payload.addOrderTotal !== undefined ? 1 : 0),
            totalSpent: existing.totalSpent + (payload.addOrderTotal ?? 0),
            totalReservations: existing.totalReservations + (payload.addReservation ? 1 : 0),
            lastSeenAt: nowIso,
            isSample: false,
          }
        : {
            id: `cust-${Date.now()}-${Math.floor(Math.random() * 999)}`,
            phone: displayPhone,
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

      const nextList = [
        resulting,
        ...prev.filter((c) => normalizePhoneKey(c.phone) !== key),
      ];
      customersRef.current = nextList;
      setCustomers(nextList);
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
      // Under strict cloud RLS, new orders MUST start as 'new' / 'pending'
      // until verified by the Razorpay webhook or an authenticated owner.
      const safeOrder: StoreOrder = hasCloudBackend
        ? { ...order, status: 'new', paymentStatus: 'pending' }
        : order;
      knownOrderIdsRef.current.add(safeOrder.orderId);
      if (!hasCloudBackend || isOwnerAuthenticated) {
        setOrders((prev) => [safeOrder, ...prev]);
        upsertCustomerLocally({
          phone: safeOrder.customerPhone,
          name: safeOrder.customerName,
          address: safeOrder.addressOrTable,
          addOrderTotal: safeOrder.total,
        });
      }
      Promise.resolve(unifiedUpsertOrder(backendCtx, safeOrder))
        .then((res) => {
          const maybeErr = (res as { error?: { message?: string } } | undefined)?.error;
          if (maybeErr) {
            console.error('[Arab Street] Order save failed:', maybeErr.message || maybeErr);
            setDbError(`Order save failed: ${maybeErr.message || 'Check Supabase RLS policies.'}`);
          } else if (res instanceof Response && !res.ok) {
            console.error('[Arab Street] Render API order save failed:', res.status);
            setDbError(`Order save failed (HTTP ${res.status}).`);
          } else if (dbProvider === 'supabase' && safeOrder.customerEmail) {
            const client = getSupabaseClient(dbConfig);
            if (client) {
              void dbTriggerOrderEmail(client, safeOrder.orderId, 'order_placed', safeOrder.customerPhone);
            }
          }
        })
        .catch((err) => {
          console.error('[Arab Street] Order save exception:', err);
          setDbError(err instanceof Error ? err.message : 'Order save failed.');
        });
      Promise.resolve(
        unifiedSubmitGuestCustomer(backendCtx, {
          phone: safeOrder.customerPhone,
          name: safeOrder.customerName,
          address: safeOrder.addressOrTable,
          orderTotal: safeOrder.total,
          isOrder: true,
        })
      ).catch((err) => {
        console.error('[Arab Street] Customer sync failed:', err);
      });
    },
    [dbProvider, dbConfig, renderConfig, hasCloudBackend, isOwnerAuthenticated, upsertCustomerLocally]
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
      Promise.resolve(unifiedUpdateOrderField(backendCtx, orderId, { payment_status: paymentStatus }))
        .then(() => {
          // When Owner confirms payment (Direct UPI / Cash), send confirmation email to customer
          if (paymentStatus === 'paid' && dbProvider === 'supabase') {
            const client = getSupabaseClient(dbConfig);
            if (client) void dbTriggerOrderEmail(client, orderId, 'payment_confirmed');
          }
        })
        .catch((err) => console.error('[Arab Street] Payment status update failed:', err));
    },
    [dbProvider, dbConfig, renderConfig]
  );

  const clearSampleOrders = useCallback(() => {
    setOrders((prev) => prev.filter((o) => !o.isSample));
  }, []);

  // ---- Customer CRM actions ----
  const updateCustomerNote = useCallback(
    (phone: string, notes: string) => {
      const key = normalizePhoneKey(phone);
      const next = customersRef.current.map((c) =>
        normalizePhoneKey(c.phone) === key ? { ...c, notes } : c
      );
      customersRef.current = next;
      setCustomers(next);
      const updated = next.find((c) => normalizePhoneKey(c.phone) === key);
      if (updated) void unifiedUpsertCustomer(backendCtx, updated);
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
      if (!hasCloudBackend || isOwnerAuthenticated) {
        setReservations((prev) => [reservation, ...prev]);
        upsertCustomerLocally({
          phone: reservation.phone,
          name: reservation.name,
          addReservation: true,
        });
      }
      void unifiedUpsertReservation(backendCtx, reservation);
      void unifiedSubmitGuestCustomer(backendCtx, {
        phone: reservation.phone,
        name: reservation.name,
        isReservation: true,
      });
    },
    [dbProvider, dbConfig, renderConfig, hasCloudBackend, isOwnerAuthenticated, upsertCustomerLocally]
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
        latestIncomingOrder,
        dismissIncomingOrder,
        isOwnerAuthenticated,
        ownerEmail,
        loginOwnerSupabase,
        loginOwnerRender,
        logoutOwner,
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
