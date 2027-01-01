// Supabase Edge Function: Create a Server-Verified Razorpay Order
// Keeps RAZORPAY_KEY_SECRET strictly on the server and uses the authoritative
// order total stored in public.orders (never trusts client-supplied amounts).
//
// Deploy:
//   npx supabase secrets set RAZORPAY_KEY_ID="rzp_live_..." RAZORPAY_KEY_SECRET="..."
//   npx supabase functions deploy razorpay-create-order --no-verify-jwt

import { createClient } from 'jsr:@supabase/supabase-js@2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function normalizePhone(phone: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  }

  const keyId = Deno.env.get('RAZORPAY_KEY_ID');
  const keySecret = Deno.env.get('RAZORPAY_KEY_SECRET');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!keyId || !keySecret || !supabaseUrl || !serviceRoleKey) {
    return new Response(
      JSON.stringify({ error: 'Razorpay live keys are not configured on the server yet.' }),
      { status: 503, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
    );
  }

  let body: { orderId?: string; phone?: string };
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
      status: 400,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  }

  const orderId = String(body.orderId || '').trim();
  const phone = String(body.phone || '').trim();
  if (!orderId || !phone) {
    return new Response(JSON.stringify({ error: 'orderId and phone are required' }), {
      status: 400,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  const { data: order, error } = await admin
    .from('orders')
    .select('order_id, total, customer_phone, customer_name, customer_email, payment_status')
    .eq('order_id', orderId)
    .maybeSingle();

  if (error || !order) {
    return new Response(JSON.stringify({ error: 'Order not found' }), {
      status: 404,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  }

  if (normalizePhone(phone) !== normalizePhone(String(order.customer_phone || ''))) {
    return new Response(JSON.stringify({ error: 'Phone verification failed' }), {
      status: 403,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  }

  if (order.payment_status === 'paid') {
    return new Response(JSON.stringify({ error: 'Order is already paid' }), {
      status: 409,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  }

  const amountPaise = Math.max(100, Math.round(Number(order.total || 0) * 100));
  const basicAuth = btoa(`${keyId}:${keySecret}`);

  const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: 'INR',
      receipt: order.order_id,
      notes: { order_id: order.order_id },
    }),
  });

  const rzpData = await rzpRes.json().catch(() => ({}));
  if (!rzpRes.ok || !rzpData.id) {
    console.error('Razorpay order creation failed:', rzpRes.status, rzpData);
    return new Response(JSON.stringify({ error: 'Failed to create Razorpay order' }), {
      status: 502,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  }

  return new Response(
    JSON.stringify({
      ok: true,
      keyId,
      razorpayOrderId: rzpData.id,
      amount: amountPaise,
      currency: 'INR',
      name: 'Arab Street — The Family Restaurant',
      description: `Order ${order.order_id}`,
      prefill: {
        name: order.customer_name,
        contact: order.customer_phone,
        email: order.customer_email || undefined,
      },
    }),
    { status: 200, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
  );
});
