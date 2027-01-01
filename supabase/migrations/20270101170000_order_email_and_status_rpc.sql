-- ============================================================================
-- Migration: Add customer_email on orders + safe public order status RPC
-- ============================================================================

alter table public.orders add column if not exists customer_email text default '';

-- Safe public status check: ONLY returns non-sensitive status fields when BOTH
-- order_id AND normalized customer phone match. Never exposes other orders or PII.
create or replace function public.get_public_order_status(
  p_order_id text,
  p_phone text
)
returns table (
  order_id text,
  status text,
  payment_status text,
  transaction_ref text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    o.order_id,
    o.status,
    o.payment_status,
    o.transaction_ref
  from public.orders o
  where o.order_id = btrim(coalesce(p_order_id, ''))
    and length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) >= 6
    and right(regexp_replace(o.customer_phone, '\D', '', 'g'), 10)
        = right(regexp_replace(p_phone, '\D', '', 'g'), 10)
  limit 1;
$$;

revoke all on function public.get_public_order_status(text, text) from public;
grant execute on function public.get_public_order_status(text, text) to anon, authenticated;
