// Supabase Edge Function: Arab Street Order & Payment Confirmation Email Sender
// Uses Resend (https://resend.com) for fast, reliable transactional HTML emails.
//
// Deploy:
//   npx supabase secrets set RESEND_API_KEY="re_xxxxx" EMAIL_FROM="Arab Street <orders@yourdomain.in>"
//   npx supabase functions deploy send-order-email --no-verify-jwt
//
// Security model:
//   - Always loads authoritative order details from DB using service_role.
//   - 'order_placed': allowed when caller supplies matching orderId + customerPhone.
//   - 'payment_confirmed': ONLY allowed when called internally by razorpay-webhook
//     (service_role header) OR by an authenticated owner in public.owner_users.
//   - Escapes all HTML fields to prevent HTML injection in customer emails.

import { createClient } from 'jsr:@supabase/supabase-js@2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizePhone(phone: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

function fmtInr(n: unknown): string {
  return `₹${Math.round(Number(n || 0)).toLocaleString('en-IN')}`;
}

interface OrderItemRow {
  name?: string;
  variantLabel?: string;
  price?: number;
  quantity?: number;
}

function buildOrderEmailHtml(
  order: Record<string, unknown>,
  kind: 'order_placed' | 'payment_confirmed'
): string {
  const isConfirmed = kind === 'payment_confirmed' || order.payment_status === 'paid';
  const items: OrderItemRow[] = Array.isArray(order.items) ? (order.items as OrderItemRow[]) : [];
  const itemRows = items
    .map((it) => {
      const qty = Number(it.quantity || 1);
      const price = Number(it.price || 0);
      return `
        <tr>
          <td style="padding:10px 8px;border-bottom:1px solid #e7dec8;font-size:13px;color:#1f2937;">
            <strong>${esc(it.name)}</strong>${it.variantLabel ? ` <span style="color:#6b7280;">(${esc(it.variantLabel)})</span>` : ''}
          </td>
          <td style="padding:10px 8px;border-bottom:1px solid #e7dec8;text-align:center;font-size:13px;color:#1f2937;">${qty}</td>
          <td style="padding:10px 8px;border-bottom:1px solid #e7dec8;text-align:right;font-size:13px;color:#1f2937;white-space:nowrap;">${fmtInr(price * qty)}</td>
        </tr>`;
    })
    .join('');

  const badgeBg = isConfirmed ? '#d1fae5' : '#fef3c7';
  const badgeColor = isConfirmed ? '#065f46' : '#92400e';
  const badgeBorder = isConfirmed ? '#6ee7b7' : '#fcd34d';
  const heading = isConfirmed
    ? 'Payment Verified · Order Confirmed!'
    : 'Bill Generated · Awaiting Payment Confirmation';
  const subline = isConfirmed
    ? 'Thank you for your payment. Our royal kitchen has received and confirmed your order.'
    : 'Your order bill has been generated. Once payment is verified by the restaurant or Razorpay, you will receive your final confirmation email.';

  return `<!doctype html>
<html>
<body style="margin:0;padding:24px;background:#f4efe3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1.5px solid #c89f45;box-shadow:0 12px 32px rgba(0,0,0,0.08);">
    <div style="background:#042A23;color:#F8F2E4;padding:26px 28px;text-align:center;border-bottom:3px solid #D4AF5A;">
      <div style="font-size:22px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#F0D58C;">Arab Street</div>
      <div style="font-size:11px;letter-spacing:0.25em;text-transform:uppercase;color:#e5dcc8;margin-top:4px;">The Family Restaurant</div>
    </div>

    <div style="padding:26px 28px;">
      <div style="text-align:center;margin-bottom:18px;">
        <span style="display:inline-block;padding:6px 14px;border-radius:999px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;background:${badgeBg};color:${badgeColor};border:1px solid ${badgeBorder};">
          ${isConfirmed ? 'PAID · ORDER CONFIRMED' : 'PENDING CONFIRMATION'}
        </span>
        <h1 style="margin:14px 0 6px;font-size:20px;color:#06352C;">${heading}</h1>
        <p style="margin:0;font-size:13px;color:#4b5563;line-height:1.5;">${subline}</p>
      </div>

      <div style="background:#f9f6ee;border:1px solid #e5dac0;border-radius:12px;padding:14px 16px;margin-bottom:20px;font-size:13px;color:#1f2937;">
        <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
          <span style="color:#6b7280;">Order ID</span>
          <strong style="font-family:monospace;color:#06352C;">${esc(order.order_id)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
          <span style="color:#6b7280;">Customer</span>
          <strong>${esc(order.customer_name)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
          <span style="color:#6b7280;">Mode / Destination</span>
          <span>${esc(String(order.mode || '').toUpperCase())} · ${esc(order.address_or_table)}</span>
        </div>
        <div style="display:flex;justify-content:space-between;">
          <span style="color:#6b7280;">Payment</span>
          <span style="text-transform:uppercase;font-weight:600;">${esc(order.payment_method)} · ${esc(order.payment_status)}${order.transaction_ref ? ` (${esc(order.transaction_ref)})` : ''}</span>
        </div>
      </div>

      <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
        <thead>
          <tr style="background:#f4efe3;">
            <th style="padding:8px;text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#5c503c;">Dish</th>
            <th style="padding:8px;text-align:center;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#5c503c;">Qty</th>
            <th style="padding:8px;text-align:right;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#5c503c;">Amount</th>
          </tr>
        </thead>
        <tbody>${itemRows}</tbody>
      </table>

      <table style="width:100%;max-width:260px;margin-left:auto;border-collapse:collapse;font-size:13px;">
        <tr><td style="padding:4px 0;color:#6b7280;">Subtotal</td><td style="padding:4px 0;text-align:right;">${fmtInr(order.subtotal)}</td></tr>
        ${Number(order.discount || 0) > 0 ? `<tr><td style="padding:4px 0;color:#059669;">Discount</td><td style="padding:4px 0;text-align:right;color:#059669;">-${fmtInr(order.discount)}</td></tr>` : ''}
        ${Number(order.service_charge || 0) > 0 ? `<tr><td style="padding:4px 0;color:#6b7280;">Service Charge</td><td style="padding:4px 0;text-align:right;">${fmtInr(order.service_charge)}</td></tr>` : ''}
        ${Number(order.delivery_fee || 0) > 0 ? `<tr><td style="padding:4px 0;color:#6b7280;">Delivery Fee</td><td style="padding:4px 0;text-align:right;">${fmtInr(order.delivery_fee)}</td></tr>` : ''}
        ${Number(order.packaging_fee || 0) > 0 ? `<tr><td style="padding:4px 0;color:#6b7280;">Packaging</td><td style="padding:4px 0;text-align:right;">${fmtInr(order.packaging_fee)}</td></tr>` : ''}
        ${Number(order.gst || 0) > 0 ? `<tr><td style="padding:4px 0;color:#6b7280;">GST</td><td style="padding:4px 0;text-align:right;">${fmtInr(order.gst)}</td></tr>` : ''}
        <tr>
          <td style="padding:10px 0 0;border-top:2px solid #c89f45;font-weight:700;font-size:16px;color:#06352C;">Grand Total</td>
          <td style="padding:10px 0 0;border-top:2px solid #c89f45;text-align:right;font-weight:700;font-size:16px;color:#06352C;">${fmtInr(order.total)}</td>
        </tr>
      </table>
    </div>

    <div style="background:#f9f6ee;padding:16px 28px;text-align:center;font-size:11px;color:#6b7280;border-top:1px solid #e5dac0;">
      Thank you for dining with Arab Street — The Family Restaurant.
    </div>
  </div>
</body>
</html>`;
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

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const resendApiKey = Deno.env.get('RESEND_API_KEY');
  const emailFrom = Deno.env.get('EMAIL_FROM') || 'Arab Street <onboarding@resend.dev>';

  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: 'Supabase environment not configured' }), {
      status: 503,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  }

  if (!resendApiKey) {
    return new Response(JSON.stringify({ ok: false, skipped: 'RESEND_API_KEY not configured' }), {
      status: 200,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  }

  let body: { orderId?: string; phone?: string; kind?: 'order_placed' | 'payment_confirmed' };
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
      status: 400,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  }

  const orderId = String(body.orderId || '').trim();
  const kind = body.kind === 'payment_confirmed' ? 'payment_confirmed' : 'order_placed';
  if (!orderId) {
    return new Response(JSON.stringify({ error: 'orderId is required' }), {
      status: 400,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  // Authorization check
  const authHeader = req.headers.get('authorization') || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const isServiceCaller = bearer && bearer === serviceRoleKey;

  let isOwnerCaller = false;
  if (!isServiceCaller && bearer) {
    const { data: userRes } = await admin.auth.getUser(bearer);
    if (userRes?.user?.id) {
      const { data: ownerRow } = await admin
        .from('owner_users')
        .select('role')
        .eq('user_id', userRes.user.id)
        .maybeSingle();
      isOwnerCaller = Boolean(ownerRow);
    }
  }

  if (kind === 'payment_confirmed' && !isServiceCaller && !isOwnerCaller) {
    return new Response(JSON.stringify({ error: 'Unauthorized for payment_confirmed email' }), {
      status: 401,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  }

  const { data: order, error } = await admin
    .from('orders')
    .select('*')
    .eq('order_id', orderId)
    .maybeSingle();

  if (error || !order) {
    return new Response(JSON.stringify({ error: 'Order not found' }), {
      status: 404,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  }

  // For anonymous 'order_placed' email triggers, verify matching phone number
  if (!isServiceCaller && !isOwnerCaller) {
    if (normalizePhone(body.phone || '') !== normalizePhone(String(order.customer_phone || ''))) {
      return new Response(JSON.stringify({ error: 'Phone mismatch' }), {
        status: 403,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      });
    }
  }

  const customerEmail = String(order.customer_email || '').trim();
  if (!customerEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
    return new Response(JSON.stringify({ ok: false, skipped: 'No valid customer email on order' }), {
      status: 200,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  }

  const subject =
    kind === 'payment_confirmed'
      ? `Payment Confirmed & Order Confirmed — ${order.order_id} | Arab Street`
      : `Order Bill ${order.order_id} (Awaiting Confirmation) | Arab Street`;

  const html = buildOrderEmailHtml(order as Record<string, unknown>, kind);

  const resendRes = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: emailFrom,
      to: [customerEmail],
      subject,
      html,
    }),
  });

  if (!resendRes.ok) {
    const errText = await resendRes.text();
    console.error('Resend API error:', resendRes.status, errText);
    return new Response(JSON.stringify({ error: 'Email provider error' }), {
      status: 502,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  }

  return new Response(JSON.stringify({ ok: true, sentTo: customerEmail, kind }), {
    status: 200,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
});
