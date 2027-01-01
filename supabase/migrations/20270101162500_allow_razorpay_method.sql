-- ============================================================================
-- Migration: Allow 'razorpay' payment method in orders table
-- ============================================================================

alter table public.orders drop constraint if exists orders_payment_method_check;
alter table public.orders
  add constraint orders_payment_method_check
  check (payment_method in ('upi', 'razorpay', 'card', 'netbanking', 'cod', 'table'));
