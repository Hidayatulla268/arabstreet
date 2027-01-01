import {
  getSavedRenderSessionToken,
  sanitizePublicTheme,
  saveRenderSessionToken,
} from './security';
import type {
  BillingSettings,
  CustomerRecord,
  ManagedMenuItem,
  OrderStatus,
  PaymentSettings,
  PaymentStatus,
  ReservationStatus,
  StoreOrder,
  StoredReservation,
  ThemeSettings,
} from '../types/store';

export type DatabaseProvider = 'supabase' | 'render-api';

export interface RenderApiConfig {
  apiBaseUrl: string;
  apiKey?: string;
}

const PROVIDER_KEY = 'arab-street-db-provider-v1';
const RENDER_CFG_KEY = 'arab-street-render-api-v1';

export function getEnvDbProvider(): DatabaseProvider | null {
  const raw = (import.meta.env.VITE_DB_PROVIDER as string | undefined)?.trim().toLowerCase();
  if (raw === 'render-api' || raw === 'render') return 'render-api';
  if (raw === 'supabase') return 'supabase';
  if (import.meta.env.VITE_API_BASE_URL) return 'render-api';
  return null;
}

export function getSavedProvider(): DatabaseProvider {
  const envP = getEnvDbProvider();
  if (envP) return envP;
  try {
    const saved = localStorage.getItem(PROVIDER_KEY);
    if (saved === 'render-api' || saved === 'supabase') return saved;
  } catch {
    /* ignore */
  }
  return 'supabase';
}

export function saveProvider(provider: DatabaseProvider) {
  try {
    localStorage.setItem(PROVIDER_KEY, provider);
  } catch {
    /* ignore */
  }
}

export function getSavedRenderConfig(): RenderApiConfig | null {
  const envUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;
  const envKey = import.meta.env.VITE_API_KEY as string | undefined;
  if (envUrl) {
    return { apiBaseUrl: envUrl.trim().replace(/\/+$/, ''), apiKey: envKey?.trim() };
  }
  try {
    const raw = localStorage.getItem(RENDER_CFG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RenderApiConfig;
    if (parsed.apiBaseUrl) return parsed;
  } catch {
    /* ignore */
  }
  return null;
}

export function saveRenderConfig(config: RenderApiConfig | null) {
  try {
    if (!config) localStorage.removeItem(RENDER_CFG_KEY);
    else localStorage.setItem(RENDER_CFG_KEY, JSON.stringify(config));
  } catch {
    /* ignore */
  }
}

export function isRenderEnvConfigured(): boolean {
  return Boolean(import.meta.env.VITE_API_BASE_URL);
}

function buildHeaders(config: RenderApiConfig, includeAuth = true): HeadersInit {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (config.apiKey) headers['x-api-key'] = config.apiKey;
  if (includeAuth) {
    const token = getSavedRenderSessionToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

export async function renderLoginOwner(
  config: RenderApiConfig,
  password: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(apiUrl(config, '/api/auth/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.token) {
      return { ok: false, error: data.error || `Login failed (HTTP ${res.status})` };
    }
    saveRenderSessionToken(String(data.token));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Cannot reach Render API' };
  }
}

export async function renderLogoutOwner(config: RenderApiConfig | null) {
  const token = getSavedRenderSessionToken();
  saveRenderSessionToken(null);
  if (!config || !token) return;
  try {
    await fetch(apiUrl(config, '/api/auth/logout'), {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    /* ignore */
  }
}

export async function renderCheckOwnerSession(config: RenderApiConfig): Promise<boolean> {
  if (!getSavedRenderSessionToken() && !config.apiKey) return false;
  try {
    const res = await fetch(apiUrl(config, '/api/auth/me'), {
      headers: buildHeaders(config),
    });
    if (!res.ok) {
      saveRenderSessionToken(null);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function renderPullPublicCatalog(config: RenderApiConfig) {
  const res = await fetch(apiUrl(config, '/api/public'), { headers: buildHeaders(config, false) });
  if (!res.ok) {
    return {
      menuOverrides: [] as ManagedMenuItem[],
      settingsMap: {} as {
        theme?: Partial<ThemeSettings>;
        billing?: Partial<BillingSettings>;
        payments?: Partial<PaymentSettings>;
      },
      error: `HTTP ${res.status} from Render API`,
    };
  }
  const data = await res.json();
  const menuOverrides: ManagedMenuItem[] = (data.menuItems || []).map(
    (row: Record<string, unknown>) => ({
      id: String(row.id),
      name: String(row.name),
      category: row.category as ManagedMenuItem['category'],
      subCategory: (row.sub_category as string) || undefined,
      dietary: row.dietary as ManagedMenuItem['dietary'],
      description: String(row.description || ''),
      price: row.price !== null && row.price !== undefined ? Number(row.price) : undefined,
      variants: (row.variants as ManagedMenuItem['variants']) || undefined,
      image: (row.image as string) || undefined,
      unitLabel: (row.unit_label as string) || undefined,
      inStock: row.in_stock !== false,
      isCustom: Boolean(row.is_custom),
      isChefSpecial: Boolean(row.is_chef_special),
      isBestseller: Boolean(row.is_bestseller),
      isSpicy: Boolean(row.is_spicy),
      isShareable: Boolean(row.is_shareable),
    })
  );
  const settingsMap: {
    theme?: Partial<ThemeSettings>;
    billing?: Partial<BillingSettings>;
    payments?: Partial<PaymentSettings>;
  } = {};
  for (const row of (data.settings || []) as { key: string; value: unknown }[]) {
    if (row.key === 'theme') settingsMap.theme = row.value as Partial<ThemeSettings>;
    else if (row.key === 'billing') settingsMap.billing = row.value as Partial<BillingSettings>;
    else if (row.key === 'payments') settingsMap.payments = row.value as Partial<PaymentSettings>;
  }
  return { menuOverrides, settingsMap, error: null };
}

export async function renderPullLiveDelta(config: RenderApiConfig) {
  const res = await fetch(apiUrl(config, '/api/delta'), { headers: buildHeaders(config) });
  if (!res.ok) {
    return {
      orders: [] as StoreOrder[],
      reservations: [] as StoredReservation[],
      customers: [] as CustomerRecord[],
      error: `HTTP ${res.status}`,
    };
  }
  const data = await res.json();
  const customers: CustomerRecord[] = (data.customers || []).map((row: Record<string, unknown>) => ({
    id: String(row.id),
    phone: String(row.phone),
    name: String(row.name),
    email: String(row.email || ''),
    lastAddress: String(row.last_address || ''),
    totalOrders: Number(row.total_orders || 0),
    totalSpent: Number(row.total_spent || 0),
    totalReservations: Number(row.total_reservations || 0),
    notes: String(row.notes || ''),
    lastSeenAt: String(row.last_seen_at),
    createdAt: String(row.created_at),
  }));
  const orders: StoreOrder[] = (data.orders || []).map((row: Record<string, unknown>) => ({
    orderId: String(row.order_id),
    createdAtIso: String(row.created_at),
    placedAt: String(row.placed_at),
    mode: row.mode as StoreOrder['mode'],
    status: row.status as OrderStatus,
    paymentStatus: row.payment_status as PaymentStatus,
    paymentMethod: row.payment_method as StoreOrder['paymentMethod'],
    transactionRef: String(row.transaction_ref || ''),
    customerName: String(row.customer_name),
    customerPhone: String(row.customer_phone),
    addressOrTable: String(row.address_or_table || ''),
    spiceLevel: (row.spice_level || 'Medium') as StoreOrder['spiceLevel'],
    notes: String(row.notes || ''),
    items: Array.isArray(row.items) ? (row.items as StoreOrder['items']) : [],
    subtotal: Number(row.subtotal || 0),
    discount: Number(row.discount || 0),
    promoCode: (row.promo_code as string) || null,
    serviceCharge: Number(row.service_charge || 0),
    deliveryFee: Number(row.delivery_fee || 0),
    packagingFee: Number(row.packaging_fee || 0),
    gst: Number(row.gst || 0),
    total: Number(row.total || 0),
    estimatedMinutes: Number(row.estimated_minutes || 30),
  }));
  const reservations: StoredReservation[] = (data.reservations || []).map(
    (row: Record<string, unknown>) => ({
      refId: String(row.ref_id),
      spaceName: String(row.space_name),
      date: String(row.reservation_date),
      timeSlot: String(row.time_slot),
      guests: Number(row.guests || 4),
      occasion: String(row.occasion || 'Family Dinner'),
      name: String(row.customer_name),
      phone: String(row.customer_phone),
      requests: String(row.requests || ''),
      status: (row.status || 'confirmed') as ReservationStatus,
      createdAtIso: String(row.created_at),
    })
  );
  return { customers, orders, reservations, error: null };
}

function apiUrl(config: RenderApiConfig, path: string): string {
  return `${config.apiBaseUrl.replace(/\/+$/, '')}${path}`;
}

export async function testRenderApiConnection(
  config: RenderApiConfig
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(apiUrl(config, '/api/health'), { headers: buildHeaders(config) });
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    const data = await res.json();
    return data.ok ? { ok: true } : { ok: false, error: data.error || 'Health check failed' };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Cannot reach Render API' };
  }
}

export async function renderPullAll(config: RenderApiConfig) {
  const res = await fetch(apiUrl(config, '/api/sync'), { headers: buildHeaders(config) });
  if (!res.ok) {
    return {
      customers: [] as CustomerRecord[],
      orders: [] as StoreOrder[],
      reservations: [] as StoredReservation[],
      menuOverrides: [] as ManagedMenuItem[],
      settingsMap: {} as {
        theme?: Partial<ThemeSettings>;
        billing?: Partial<BillingSettings>;
        payments?: Partial<PaymentSettings>;
      },
      error: `HTTP ${res.status} from Render API`,
    };
  }
  const data = await res.json();

  const customers: CustomerRecord[] = (data.customers || []).map((row: Record<string, unknown>) => ({
    id: String(row.id),
    phone: String(row.phone),
    name: String(row.name),
    email: String(row.email || ''),
    lastAddress: String(row.last_address || ''),
    totalOrders: Number(row.total_orders || 0),
    totalSpent: Number(row.total_spent || 0),
    totalReservations: Number(row.total_reservations || 0),
    notes: String(row.notes || ''),
    lastSeenAt: String(row.last_seen_at),
    createdAt: String(row.created_at),
  }));

  const orders: StoreOrder[] = (data.orders || []).map((row: Record<string, unknown>) => ({
    orderId: String(row.order_id),
    createdAtIso: String(row.created_at),
    placedAt: String(row.placed_at),
    mode: row.mode as StoreOrder['mode'],
    status: row.status as OrderStatus,
    paymentStatus: row.payment_status as PaymentStatus,
    paymentMethod: row.payment_method as StoreOrder['paymentMethod'],
    transactionRef: String(row.transaction_ref || ''),
    customerName: String(row.customer_name),
    customerPhone: String(row.customer_phone),
    addressOrTable: String(row.address_or_table || ''),
    spiceLevel: (row.spice_level || 'Medium') as StoreOrder['spiceLevel'],
    notes: String(row.notes || ''),
    items: Array.isArray(row.items) ? (row.items as StoreOrder['items']) : [],
    subtotal: Number(row.subtotal || 0),
    discount: Number(row.discount || 0),
    promoCode: (row.promo_code as string) || null,
    serviceCharge: Number(row.service_charge || 0),
    deliveryFee: Number(row.delivery_fee || 0),
    packagingFee: Number(row.packaging_fee || 0),
    gst: Number(row.gst || 0),
    total: Number(row.total || 0),
    estimatedMinutes: Number(row.estimated_minutes || 30),
  }));

  const reservations: StoredReservation[] = (data.reservations || []).map(
    (row: Record<string, unknown>) => ({
      refId: String(row.ref_id),
      spaceName: String(row.space_name),
      date: String(row.reservation_date),
      timeSlot: String(row.time_slot),
      guests: Number(row.guests || 4),
      occasion: String(row.occasion || 'Family Dinner'),
      name: String(row.customer_name),
      phone: String(row.customer_phone),
      requests: String(row.requests || ''),
      status: (row.status || 'confirmed') as ReservationStatus,
      createdAtIso: String(row.created_at),
    })
  );

  const menuOverrides: ManagedMenuItem[] = (data.menuItems || []).map(
    (row: Record<string, unknown>) => ({
      id: String(row.id),
      name: String(row.name),
      category: row.category as ManagedMenuItem['category'],
      subCategory: (row.sub_category as string) || undefined,
      dietary: row.dietary as ManagedMenuItem['dietary'],
      description: String(row.description || ''),
      price: row.price !== null && row.price !== undefined ? Number(row.price) : undefined,
      variants: (row.variants as ManagedMenuItem['variants']) || undefined,
      image: (row.image as string) || undefined,
      unitLabel: (row.unit_label as string) || undefined,
      inStock: row.in_stock !== false,
      isCustom: Boolean(row.is_custom),
      isChefSpecial: Boolean(row.is_chef_special),
      isBestseller: Boolean(row.is_bestseller),
      isSpicy: Boolean(row.is_spicy),
      isShareable: Boolean(row.is_shareable),
    })
  );

  const settingsMap: {
    theme?: Partial<ThemeSettings>;
    billing?: Partial<BillingSettings>;
    payments?: Partial<PaymentSettings>;
  } = {};
  for (const row of (data.settings || []) as { key: string; value: unknown }[]) {
    if (row.key === 'theme') settingsMap.theme = row.value as Partial<ThemeSettings>;
    else if (row.key === 'billing') settingsMap.billing = row.value as Partial<BillingSettings>;
    else if (row.key === 'payments') settingsMap.payments = row.value as Partial<PaymentSettings>;
  }

  return { customers, orders, reservations, menuOverrides, settingsMap, error: null };
}

export const renderUpsertCustomer = (config: RenderApiConfig, c: CustomerRecord) =>
  fetch(apiUrl(config, '/api/customers'), {
    method: 'POST',
    headers: buildHeaders(config),
    body: JSON.stringify(c),
  });

export const renderUpsertOrder = (config: RenderApiConfig, o: StoreOrder) =>
  fetch(apiUrl(config, '/api/orders'), {
    method: 'POST',
    headers: buildHeaders(config),
    body: JSON.stringify(o),
  });

export const renderUpdateOrderField = (
  config: RenderApiConfig,
  orderId: string,
  patch: { status?: OrderStatus; payment_status?: PaymentStatus }
) =>
  fetch(apiUrl(config, `/api/orders/${encodeURIComponent(orderId)}`), {
    method: 'PATCH',
    headers: buildHeaders(config),
    body: JSON.stringify(patch),
  });

export const renderUpsertReservation = (config: RenderApiConfig, r: StoredReservation) =>
  fetch(apiUrl(config, '/api/reservations'), {
    method: 'POST',
    headers: buildHeaders(config),
    body: JSON.stringify(r),
  });

export const renderUpdateReservationStatus = (
  config: RenderApiConfig,
  refId: string,
  status: ReservationStatus
) =>
  fetch(apiUrl(config, `/api/reservations/${encodeURIComponent(refId)}`), {
    method: 'PATCH',
    headers: buildHeaders(config),
    body: JSON.stringify({ status }),
  });

export const renderUpsertMenuItem = (config: RenderApiConfig, item: ManagedMenuItem) =>
  fetch(apiUrl(config, '/api/menu'), {
    method: 'POST',
    headers: buildHeaders(config),
    body: JSON.stringify(item),
  });

export const renderDeleteMenuItem = (config: RenderApiConfig, id: string) =>
  fetch(apiUrl(config, `/api/menu/${encodeURIComponent(id)}`), {
    method: 'DELETE',
    headers: buildHeaders(config),
  });

export const renderSaveSetting = <T,>(
  config: RenderApiConfig,
  key: 'theme' | 'billing' | 'payments',
  value: T
) => {
  const safeValue =
    key === 'theme' && value && typeof value === 'object'
      ? sanitizePublicTheme(value as unknown as ThemeSettings)
      : value;
  return fetch(apiUrl(config, `/api/settings/${key}`), {
    method: 'POST',
    headers: buildHeaders(config),
    body: JSON.stringify(safeValue),
  });
};
