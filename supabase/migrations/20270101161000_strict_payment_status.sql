-- ============================================================================
-- Migration: Lock public order inserts to payment_status = 'pending'
-- Only a verified payment webhook (Edge Function / server using service_role)
-- or an authenticated Owner can mark an order as 'paid' or 'refunded'.
-- ============================================================================

drop policy if exists "orders_public_insert" on public.orders;
create policy "orders_public_insert" on public.orders
  for insert
  with check (
    status = 'new'
    and payment_status = 'pending'
    and length(btrim(customer_name)) >= 1
    and length(btrim(customer_phone)) >= 6
    and total >= 0
    and jsonb_typeof(items) = 'array'
    and jsonb_array_length(items) > 0
  );
