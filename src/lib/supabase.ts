import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { sanitizePublicTheme } from './security';
import type {
  BillingSettings,
  CustomerRecord,
  DbConfig,
  ManagedMenuItem,
  OrderStatus,
  PaymentSettings,
  PaymentStatus,
  ReservationStatus,
  StoreOrder,
  StoredReservation,
  ThemeSettings,
} from '../types/store';

const DB_CONFIG_KEY = 'arab-street-db-config-v1';

export function getSavedDbConfig(): DbConfig | null {
  const envUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const envKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined;
  if (envUrl && envKey && !envUrl.includes('YOUR_PROJECT_REF')) {
    return { supabaseUrl: envUrl.trim(), supabaseAnonKey: envKey.trim() };
  }
  try {
    const raw = localStorage.getItem(DB_CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DbConfig;
    if (parsed.supabaseUrl && parsed.supabaseAnonKey) return parsed;
  } catch {
    /* ignore */
  }
  return null;
}

export function saveDbConfig(config: DbConfig | null) {
  try {
    if (!config) {
      localStorage.removeItem(DB_CONFIG_KEY);
    } else {
      localStorage.setItem(DB_CONFIG_KEY, JSON.stringify(config));
    }
  } catch {
    /* ignore */
  }
}

export function isEnvConfigured(): boolean {
  const envUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const envKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined;
  return Boolean(envUrl && envKey && !envUrl.includes('YOUR_PROJECT_REF'));
}

let cachedClient: SupabaseClient | null = null;
let cachedKey = '';

export function getSupabaseClient(config?: DbConfig | null): SupabaseClient | null {
  const effective = config ?? getSavedDbConfig();
  if (!effective?.supabaseUrl || !effective?.supabaseAnonKey) return null;
  const fingerprint = `${effective.supabaseUrl}::${effective.supabaseAnonKey.slice(0, 12)}`;
  if (cachedClient && cachedKey === fingerprint) return cachedClient;
  cachedClient = createClient(effective.supabaseUrl, effective.supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  cachedKey = fingerprint;
  return cachedClient;
}

export function resetSupabaseClient() {
  cachedClient = null;
  cachedKey = '';
}

export async function testSupabaseConnection(config: DbConfig): Promise<{ ok: boolean; error?: string }> {
  try {
    const client = createClient(config.supabaseUrl.trim(), config.supabaseAnonKey.trim(), {
      auth: { persistSession: false },
    });
    // Query publicly readable menu_items so strict RLS on orders never breaks connection test
    const { error } = await client.from('menu_items').select('id').limit(1);
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Connection failed' };
  }
}

export async function supabaseSignInOwner(
  config: DbConfig | null,
  email: string,
  password: string
): Promise<{ ok: boolean; email?: string; error?: string }> {
  const client = getSupabaseClient(config);
  if (!client) return { ok: false, error: 'Supabase is not configured.' };
  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error || !data.session) {
    return { ok: false, error: error?.message || 'Sign-in failed.' };
  }
  // Verify the signed-in account is authorized inside public.owner_users
  const { data: ownerRow, error: ownerErr } = await client
    .from('owner_users')
    .select('role')
    .eq('user_id', data.user.id)
    .maybeSingle();
  if (ownerErr || !ownerRow) {
    await client.auth.signOut();
    return {
      ok: false,
      error: 'Account signed in, but is not authorized in public.owner_users. Add its UUID in Supabase SQL Editor.',
    };
  }
  return { ok: true, email: data.user.email };
}

export async function supabaseSignOutOwner(config: DbConfig | null) {
  const client = getSupabaseClient(config);
  if (client) await client.auth.signOut();
}

export async function supabaseGetActiveOwner(
  config: DbConfig | null
): Promise<{ authenticated: boolean; email?: string }> {
  const client = getSupabaseClient(config);
  if (!client) return { authenticated: false };
  const { data } = await client.auth.getSession();
  const user = data.session?.user;
  if (!user) return { authenticated: false };
  const { data: ownerRow } = await client
    .from('owner_users')
    .select('role')
    .eq('user_id', user.id)
    .maybeSingle();
  if (!ownerRow) return { authenticated: false };
  return { authenticated: true, email: user.email };
}

/**
 * Safe anonymous customer upsert via SECURITY DEFINER RPC.
 * Never grants SELECT/read access to other customers' data.
 */
export async function dbSubmitGuestCustomerRpc(
  client: SupabaseClient,
  payload: {
    phone: string;
    name: string;
    address?: string;
    orderTotal?: number;
    isOrder?: boolean;
    isReservation?: boolean;
  }
) {
  return client.rpc('upsert_customer_from_guest', {
    p_phone: payload.phone,
    p_name: payload.name,
    p_address: payload.address || '',
    p_order_total: payload.orderTotal ?? 0,
    p_is_order: Boolean(payload.isOrder),
    p_is_reservation: Boolean(payload.isReservation),
  });
}

// ============================================================================
// Mapping helpers (camelCase app <-> snake_case PostgreSQL)
// ============================================================================

export async function dbUpsertCustomer(client: SupabaseClient, c: CustomerRecord) {
  return client.from('customers').upsert(
    {
      phone: c.phone,
      name: c.name,
      email: c.email || '',
      last_address: c.lastAddress || '',
      total_orders: c.totalOrders,
      total_spent: c.totalSpent,
      total_reservations: c.totalReservations,
      notes: c.notes || '',
      last_seen_at: c.lastSeenAt,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'phone' }
  );
}

export async function dbUpsertOrder(client: SupabaseClient, o: StoreOrder) {
  return client.from('orders').insert({
    order_id: o.orderId,
    customer_phone: o.customerPhone,
    customer_name: o.customerName,
    customer_email: o.customerEmail || '',
    address_or_table: o.addressOrTable,
    mode: o.mode,
    status: o.status,
    payment_status: o.paymentStatus,
    payment_method: o.paymentMethod,
    transaction_ref: o.transactionRef,
    spice_level: o.spiceLevel,
    notes: o.notes,
    items: o.items,
    subtotal: o.subtotal,
    discount: o.discount,
    promo_code: o.promoCode || null,
    service_charge: o.serviceCharge,
    delivery_fee: o.deliveryFee,
    packaging_fee: o.packagingFee,
    gst: o.gst,
    total: o.total,
    estimated_minutes: o.estimatedMinutes,
    placed_at: o.placedAt,
    created_at: o.createdAtIso,
  });
}

export async function dbUpdateOrderField(
  client: SupabaseClient,
  orderId: string,
  patch: { status?: OrderStatus; payment_status?: PaymentStatus }
) {
  return client.from('orders').update(patch).eq('order_id', orderId);
}

/**
 * Safe public order status check: returns ONLY status/payment_status/transaction_ref
 * when both order_id and customer phone match.
 */
export async function dbCheckPublicOrderStatus(
  client: SupabaseClient,
  orderId: string,
  phone: string
): Promise<{ status?: OrderStatus; paymentStatus?: PaymentStatus; transactionRef?: string } | null> {
  const { data, error } = await client.rpc('get_public_order_status', {
    p_order_id: orderId,
    p_phone: phone,
  });
  if (error || !Array.isArray(data) || data.length === 0) return null;
  const row = data[0] as Record<string, unknown>;
  return {
    status: row.status as OrderStatus,
    paymentStatus: row.payment_status as PaymentStatus,
    transactionRef: String(row.transaction_ref || ''),
  };
}

/**
 * Calls the send-order-email Edge Function (safe server-side email sender).
 */
export async function dbTriggerOrderEmail(
  client: SupabaseClient,
  orderId: string,
  kind: 'order_placed' | 'payment_confirmed',
  phone?: string
) {
  try {
    const res = await client.functions.invoke('send-order-email', {
      body: { orderId, kind, phone },
    });
    if (res.error) {
      console.error('[Arab Street] Order email error:', res.error.message || res.error);
    } else if (res.data?.ok === false) {
      console.warn('[Arab Street] Order email skipped:', res.data.skipped || res.data);
    } else {
      console.info('[Arab Street] Order email sent:', res.data);
    }
    return res;
  } catch (err) {
    console.warn('[Arab Street] Order email trigger skipped:', err);
    return null;
  }
}

/**
 * Optional passwordless Customer Email login (Supabase Auth Email OTP / Magic Link).
 * Lets customers view ONLY their own past orders matching their verified email.
 */
export async function dbSendCustomerOtp(
  client: SupabaseClient,
  email: string
): Promise<{ ok: boolean; error?: string }> {
  const clean = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  const { error } = await client.auth.signInWithOtp({
    email: clean,
    options: {
      shouldCreateUser: true,
      emailRedirectTo: window.location.origin,
    },
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function dbVerifyCustomerOtp(
  client: SupabaseClient,
  email: string,
  token: string
): Promise<{ ok: boolean; email?: string; error?: string }> {
  const { data, error } = await client.auth.verifyOtp({
    email: email.trim().toLowerCase(),
    token: token.trim(),
    type: 'email',
  });
  if (error || !data.user) {
    return { ok: false, error: error?.message || 'Invalid or expired code.' };
  }
  return { ok: true, email: data.user.email };
}

export async function dbGetCustomerOrders(
  client: SupabaseClient
): Promise<{ orders: StoreOrder[]; email: string | null; error: string | null }> {
  const { data: sessionData } = await client.auth.getSession();
  const userEmail = sessionData.session?.user?.email ?? null;
  if (!userEmail) return { orders: [], email: null, error: null };

  const { data, error } = await client
    .from('orders')
    .select('*')
    .ilike('customer_email', userEmail)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) return { orders: [], email: userEmail, error: error.message };

  const orders: StoreOrder[] = (data || []).map((row) => ({
    orderId: String(row.order_id),
    createdAtIso: String(row.created_at),
    placedAt: String(row.placed_at),
    mode: row.mode,
    status: row.status,
    paymentStatus: row.payment_status,
    paymentMethod: row.payment_method,
    transactionRef: String(row.transaction_ref || ''),
    customerName: String(row.customer_name),
    customerPhone: String(row.customer_phone),
    customerEmail: String(row.customer_email || ''),
    addressOrTable: String(row.address_or_table || ''),
    spiceLevel: row.spice_level || 'Medium',
    notes: String(row.notes || ''),
    items: parseOrderItems(row.items),
    subtotal: Number(row.subtotal || 0),
    discount: Number(row.discount || 0),
    promoCode: row.promo_code || null,
    serviceCharge: Number(row.service_charge || 0),
    deliveryFee: Number(row.delivery_fee || 0),
    packagingFee: Number(row.packaging_fee || 0),
    gst: Number(row.gst || 0),
    total: Number(row.total || 0),
    estimatedMinutes: Number(row.estimated_minutes || 30),
  }));

  return { orders, email: userEmail, error: null };
}

/**
 * Requests a server-verified Razorpay Order ID from the razorpay-create-order Edge Function.
 */
export async function dbCreateRazorpayOrder(
  client: SupabaseClient,
  orderId: string,
  phone: string
): Promise<{
  ok: boolean;
  keyId?: string;
  razorpayOrderId?: string;
  amount?: number;
  currency?: string;
  name?: string;
  description?: string;
  prefill?: { name?: string; contact?: string; email?: string };
  error?: string;
}> {
  try {
    const { data, error } = await client.functions.invoke('razorpay-create-order', {
      body: { orderId, phone },
    });
    if (error || !data?.ok) {
      return { ok: false, error: error?.message || data?.error || 'Razorpay checkout unavailable.' };
    }
    return data;
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Razorpay unavailable.' };
  }
}

export async function dbUpsertReservation(client: SupabaseClient, r: StoredReservation) {
  return client.from('reservations').insert({
    ref_id: r.refId,
    customer_phone: r.phone,
    customer_name: r.name,
    space_name: r.spaceName,
    reservation_date: r.date,
    time_slot: r.timeSlot,
    guests: r.guests,
    occasion: r.occasion,
    requests: r.requests,
    status: r.status,
    created_at: r.createdAtIso,
  });
}

export async function dbUpdateReservationStatus(
  client: SupabaseClient,
  refId: string,
  status: ReservationStatus
) {
  return client.from('reservations').update({ status }).eq('ref_id', refId);
}

export async function dbUpsertMenuItem(client: SupabaseClient, item: ManagedMenuItem) {
  return client.from('menu_items').upsert(
    {
      id: item.id,
      name: item.name,
      category: item.category,
      sub_category: item.subCategory || null,
      dietary: item.dietary,
      description: item.description,
      price: item.price ?? null,
      variants: item.variants || null,
      image: item.image || null,
      unit_label: item.unitLabel || null,
      in_stock: item.inStock !== false,
      is_custom: Boolean(item.isCustom),
      is_chef_special: Boolean(item.isChefSpecial),
      is_bestseller: Boolean(item.isBestseller),
      is_spicy: Boolean(item.isSpicy),
      is_shareable: Boolean(item.isShareable),
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );
}

export async function dbDeleteMenuItem(client: SupabaseClient, id: string) {
  return client.from('menu_items').delete().eq('id', id);
}

export async function dbSaveSetting<T>(
  client: SupabaseClient,
  key: 'theme' | 'billing' | 'payments',
  value: T
) {
  const safeValue =
    key === 'theme' && value && typeof value === 'object'
      ? sanitizePublicTheme(value as unknown as ThemeSettings)
      : value;
  return client.from('site_settings').upsert(
    { key, value: safeValue, updated_at: new Date().toISOString() },
    { onConflict: 'key' }
  );
}

/**
 * Public catalog sync for anonymous visitors: ONLY menu_items & non-secret site_settings.
 * Zero customer PII is ever queried before owner authentication.
 */
export async function dbPullPublicCatalog(client: SupabaseClient) {
  const [menuRes, settingsRes] = await Promise.all([
    client.from('menu_items').select('*'),
    client.from('site_settings').select('key, value'),
  ]);

  const menuOverrides: ManagedMenuItem[] = (menuRes.data || []).map((row) => ({
    id: String(row.id),
    name: String(row.name),
    category: row.category,
    subCategory: row.sub_category || undefined,
    dietary: row.dietary,
    description: String(row.description || ''),
    price: row.price !== null && row.price !== undefined ? Number(row.price) : undefined,
    variants: row.variants || undefined,
    image: row.image || undefined,
    unitLabel: row.unit_label || undefined,
    inStock: row.in_stock !== false,
    isCustom: Boolean(row.is_custom),
    isChefSpecial: Boolean(row.is_chef_special),
    isBestseller: Boolean(row.is_bestseller),
    isSpicy: Boolean(row.is_spicy),
    isShareable: Boolean(row.is_shareable),
  }));

  const settingsMap: {
    theme?: Partial<ThemeSettings>;
    billing?: Partial<BillingSettings>;
    payments?: Partial<PaymentSettings>;
  } = {};
  for (const row of settingsRes.data || []) {
    if (row.key === 'theme') {
      const clean = { ...(row.value as Record<string, unknown>) };
      delete clean.ownerPin;
      settingsMap.theme = clean as Partial<ThemeSettings>;
    } else if (row.key === 'billing') {
      settingsMap.billing = row.value as Partial<BillingSettings>;
    } else if (row.key === 'payments') {
      settingsMap.payments = row.value as Partial<PaymentSettings>;
    }
  }

  const firstError = menuRes.error || settingsRes.error;
  return {
    menuOverrides,
    settingsMap,
    error: firstError ? firstError.message : null,
  };
}

function parseOrderItems(raw: unknown): StoreOrder['items'] {
  if (Array.isArray(raw)) return raw as StoreOrder['items'];
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as StoreOrder['items']) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export async function dbPullAll(client: SupabaseClient) {
  const [customersRes, ordersRes, reservationsRes, menuRes, settingsRes] = await Promise.all([
    client.from('customers').select('*').order('last_seen_at', { ascending: false }),
    client.from('orders').select('*').order('created_at', { ascending: false }),
    client.from('reservations').select('*').order('created_at', { ascending: false }),
    client.from('menu_items').select('*'),
    client.from('site_settings').select('*'),
  ]);

  const customers: CustomerRecord[] = (customersRes.data || []).map((row) => ({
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

  const orders: StoreOrder[] = (ordersRes.data || []).map((row) => ({
    orderId: String(row.order_id),
    createdAtIso: String(row.created_at),
    placedAt: String(row.placed_at),
    mode: row.mode,
    status: row.status,
    paymentStatus: row.payment_status,
    paymentMethod: row.payment_method,
    transactionRef: String(row.transaction_ref || ''),
    customerName: String(row.customer_name),
    customerPhone: String(row.customer_phone),
    customerEmail: String(row.customer_email || ''),
    addressOrTable: String(row.address_or_table || ''),
    spiceLevel: row.spice_level || 'Medium',
    notes: String(row.notes || ''),
    items: parseOrderItems(row.items),
    subtotal: Number(row.subtotal || 0),
    discount: Number(row.discount || 0),
    promoCode: row.promo_code || null,
    serviceCharge: Number(row.service_charge || 0),
    deliveryFee: Number(row.delivery_fee || 0),
    packagingFee: Number(row.packaging_fee || 0),
    gst: Number(row.gst || 0),
    total: Number(row.total || 0),
    estimatedMinutes: Number(row.estimated_minutes || 30),
  }));

  const reservations: StoredReservation[] = (reservationsRes.data || []).map((row) => ({
    refId: String(row.ref_id),
    spaceName: String(row.space_name),
    date: String(row.reservation_date),
    timeSlot: String(row.time_slot),
    guests: Number(row.guests || 4),
    occasion: String(row.occasion || 'Family Dinner'),
    name: String(row.customer_name),
    phone: String(row.customer_phone),
    requests: String(row.requests || ''),
    status: row.status || 'confirmed',
    createdAtIso: String(row.created_at),
  }));

  const menuOverrides: ManagedMenuItem[] = (menuRes.data || []).map((row) => ({
    id: String(row.id),
    name: String(row.name),
    category: row.category,
    subCategory: row.sub_category || undefined,
    dietary: row.dietary,
    description: String(row.description || ''),
    price: row.price !== null && row.price !== undefined ? Number(row.price) : undefined,
    variants: row.variants || undefined,
    image: row.image || undefined,
    unitLabel: row.unit_label || undefined,
    inStock: row.in_stock !== false,
    isCustom: Boolean(row.is_custom),
    isChefSpecial: Boolean(row.is_chef_special),
    isBestseller: Boolean(row.is_bestseller),
    isSpicy: Boolean(row.is_spicy),
    isShareable: Boolean(row.is_shareable),
  }));

  const settingsMap: {
    theme?: Partial<ThemeSettings>;
    billing?: Partial<BillingSettings>;
    payments?: Partial<PaymentSettings>;
  } = {};
  for (const row of settingsRes.data || []) {
    if (row.key === 'theme') {
      settingsMap.theme = row.value as Partial<ThemeSettings>;
    } else if (row.key === 'billing') {
      settingsMap.billing = row.value as Partial<BillingSettings>;
    } else if (row.key === 'payments') {
      settingsMap.payments = row.value as Partial<PaymentSettings>;
    }
  }

  const firstError =
    customersRes.error || ordersRes.error || reservationsRes.error || menuRes.error || settingsRes.error;

  return {
    customers,
    orders,
    reservations,
    menuOverrides,
    settingsMap,
    error: firstError ? firstError.message : null,
  };
}

/**
 * Ultra-fast lightweight delta poll for live background order alerts.
 * Skips the heavy menu_items (base64 photos) & site_settings tables.
 */
export async function dbPullLiveDelta(client: SupabaseClient) {
  const [ordersRes, reservationsRes, customersRes] = await Promise.all([
    client.from('orders').select('*').order('created_at', { ascending: false }).limit(80),
    client.from('reservations').select('*').order('created_at', { ascending: false }).limit(60),
    client.from('customers').select('*').order('last_seen_at', { ascending: false }).limit(120),
  ]);
  const orders: StoreOrder[] = (ordersRes.data || []).map((row) => ({
    orderId: String(row.order_id),
    createdAtIso: String(row.created_at),
    placedAt: String(row.placed_at),
    mode: row.mode,
    status: row.status,
    paymentStatus: row.payment_status,
    paymentMethod: row.payment_method,
    transactionRef: String(row.transaction_ref || ''),
    customerName: String(row.customer_name),
    customerPhone: String(row.customer_phone),
    customerEmail: String(row.customer_email || ''),
    addressOrTable: String(row.address_or_table || ''),
    spiceLevel: row.spice_level || 'Medium',
    notes: String(row.notes || ''),
    items: parseOrderItems(row.items),
    subtotal: Number(row.subtotal || 0),
    discount: Number(row.discount || 0),
    promoCode: row.promo_code || null,
    serviceCharge: Number(row.service_charge || 0),
    deliveryFee: Number(row.delivery_fee || 0),
    packagingFee: Number(row.packaging_fee || 0),
    gst: Number(row.gst || 0),
    total: Number(row.total || 0),
    estimatedMinutes: Number(row.estimated_minutes || 30),
  }));
  const reservations: StoredReservation[] = (reservationsRes.data || []).map((row) => ({
    refId: String(row.ref_id),
    spaceName: String(row.space_name),
    date: String(row.reservation_date),
    timeSlot: String(row.time_slot),
    guests: Number(row.guests || 4),
    occasion: String(row.occasion || 'Family Dinner'),
    name: String(row.customer_name),
    phone: String(row.customer_phone),
    requests: String(row.requests || ''),
    status: row.status || 'confirmed',
    createdAtIso: String(row.created_at),
  }));
  const customers: CustomerRecord[] = (customersRes.data || []).map((row) => ({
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
  return {
    orders,
    reservations,
    customers,
    error: (ordersRes.error || reservationsRes.error || customersRes.error)?.message || null,
  };
}
