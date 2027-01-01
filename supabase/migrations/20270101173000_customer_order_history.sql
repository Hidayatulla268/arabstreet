-- ============================================================================
-- Migration: Allow customers signed in via Email OTP / Magic Link to read
-- ONLY their own past orders matching their verified email address.
-- Owners still see all orders via orders_owner_select.
-- Anonymous visitors still cannot read ANY orders.
-- ============================================================================

drop policy if exists "orders_customer_read_own" on public.orders;
create policy "orders_customer_read_own" on public.orders
  for select using (
    auth.uid() is not null
    and length(btrim(coalesce(customer_email, ''))) > 0
    and lower(btrim(customer_email)) = lower(btrim(coalesce(auth.jwt() ->> 'email', '')))
  );
