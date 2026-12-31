import { createClient, type SupabaseClient } from '@supabase/supabase-js';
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
    auth: { persistSession: false },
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
    const { error } = await client.from('orders').select('order_id').limit(1);
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Connection failed' };
  }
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
  return client.from('orders').upsert(
    {
      order_id: o.orderId,
      customer_phone: o.customerPhone,
      customer_name: o.customerName,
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
    },
    { onConflict: 'order_id' }
  );
}

export async function dbUpdateOrderField(
  client: SupabaseClient,
  orderId: string,
  patch: { status?: OrderStatus; payment_status?: PaymentStatus }
) {
  return client.from('orders').update(patch).eq('order_id', orderId);
}

export async function dbUpsertReservation(client: SupabaseClient, r: StoredReservation) {
  return client.from('reservations').upsert(
    {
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
    },
    { onConflict: 'ref_id' }
  );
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
  return client.from('site_settings').upsert(
    { key, value, updated_at: new Date().toISOString() },
    { onConflict: 'key' }
  );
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
    addressOrTable: String(row.address_or_table || ''),
    spiceLevel: row.spice_level || 'Medium',
    notes: String(row.notes || ''),
    items: Array.isArray(row.items) ? row.items : [],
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
    addressOrTable: String(row.address_or_table || ''),
    spiceLevel: row.spice_level || 'Medium',
    notes: String(row.notes || ''),
    items: Array.isArray(row.items) ? row.items : [],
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
