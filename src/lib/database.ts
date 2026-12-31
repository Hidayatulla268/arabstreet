import {
  dbDeleteMenuItem,
  dbPullAll,
  dbSaveSetting,
  dbUpdateOrderField,
  dbUpdateReservationStatus,
  dbUpsertCustomer,
  dbUpsertMenuItem,
  dbUpsertOrder,
  dbUpsertReservation,
  getSupabaseClient,
} from './supabase';
import {
  renderDeleteMenuItem,
  renderPullAll,
  renderSaveSetting,
  renderUpdateOrderField,
  renderUpdateReservationStatus,
  renderUpsertCustomer,
  renderUpsertMenuItem,
  renderUpsertOrder,
  renderUpsertReservation,
  type DatabaseProvider,
  type RenderApiConfig,
} from './renderApi';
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

export interface ActiveBackendContext {
  provider: DatabaseProvider;
  supabaseConfig: DbConfig | null;
  renderConfig: RenderApiConfig | null;
}

export async function unifiedPullAll(ctx: ActiveBackendContext) {
  if (ctx.provider === 'render-api' && ctx.renderConfig) {
    return renderPullAll(ctx.renderConfig);
  }
  const client = getSupabaseClient(ctx.supabaseConfig);
  if (!client) return null;
  return dbPullAll(client);
}

export function unifiedUpsertCustomer(ctx: ActiveBackendContext, c: CustomerRecord) {
  if (ctx.provider === 'render-api' && ctx.renderConfig) {
    return renderUpsertCustomer(ctx.renderConfig, c);
  }
  const client = getSupabaseClient(ctx.supabaseConfig);
  return client ? dbUpsertCustomer(client, c) : Promise.resolve();
}

export function unifiedUpsertOrder(ctx: ActiveBackendContext, o: StoreOrder) {
  if (ctx.provider === 'render-api' && ctx.renderConfig) {
    return renderUpsertOrder(ctx.renderConfig, o);
  }
  const client = getSupabaseClient(ctx.supabaseConfig);
  return client ? dbUpsertOrder(client, o) : Promise.resolve();
}

export function unifiedUpdateOrderField(
  ctx: ActiveBackendContext,
  orderId: string,
  patch: { status?: OrderStatus; payment_status?: PaymentStatus }
) {
  if (ctx.provider === 'render-api' && ctx.renderConfig) {
    return renderUpdateOrderField(ctx.renderConfig, orderId, patch);
  }
  const client = getSupabaseClient(ctx.supabaseConfig);
  return client ? dbUpdateOrderField(client, orderId, patch) : Promise.resolve();
}

export function unifiedUpsertReservation(ctx: ActiveBackendContext, r: StoredReservation) {
  if (ctx.provider === 'render-api' && ctx.renderConfig) {
    return renderUpsertReservation(ctx.renderConfig, r);
  }
  const client = getSupabaseClient(ctx.supabaseConfig);
  return client ? dbUpsertReservation(client, r) : Promise.resolve();
}

export function unifiedUpdateReservationStatus(
  ctx: ActiveBackendContext,
  refId: string,
  status: ReservationStatus
) {
  if (ctx.provider === 'render-api' && ctx.renderConfig) {
    return renderUpdateReservationStatus(ctx.renderConfig, refId, status);
  }
  const client = getSupabaseClient(ctx.supabaseConfig);
  return client ? dbUpdateReservationStatus(client, refId, status) : Promise.resolve();
}

export function unifiedUpsertMenuItem(ctx: ActiveBackendContext, item: ManagedMenuItem) {
  if (ctx.provider === 'render-api' && ctx.renderConfig) {
    return renderUpsertMenuItem(ctx.renderConfig, item);
  }
  const client = getSupabaseClient(ctx.supabaseConfig);
  return client ? dbUpsertMenuItem(client, item) : Promise.resolve();
}

export function unifiedDeleteMenuItem(ctx: ActiveBackendContext, id: string) {
  if (ctx.provider === 'render-api' && ctx.renderConfig) {
    return renderDeleteMenuItem(ctx.renderConfig, id);
  }
  const client = getSupabaseClient(ctx.supabaseConfig);
  return client ? dbDeleteMenuItem(client, id) : Promise.resolve();
}

export function unifiedSaveSetting(
  ctx: ActiveBackendContext,
  key: 'theme' | 'billing' | 'payments',
  value: ThemeSettings | BillingSettings | PaymentSettings
) {
  if (ctx.provider === 'render-api' && ctx.renderConfig) {
    return renderSaveSetting(ctx.renderConfig, key, value);
  }
  const client = getSupabaseClient(ctx.supabaseConfig);
  return client ? dbSaveSetting(client, key, value) : Promise.resolve();
}
