// Supabase Edge Function: Verified Razorpay Webhook Handler
// Deploy with: supabase functions deploy razorpay-webhook --no-verify-jwt
//
// Required Edge Function Secrets (set in Supabase Dashboard → Edge Functions → Secrets):
//   RAZORPAY_WEBHOOK_SECRET  -> Same secret configured in Razorpay Dashboard → Webhooks
//   SUPABASE_URL             -> Provided automatically by Supabase runtime
//   SUPABASE_SERVICE_ROLE_KEY -> Provided automatically by Supabase runtime
//
// Expected note field on Razorpay payment/order entity:
//   notes.order_id = "<Arab Street order_id e.g. AS-4821>"

import { createClient } from 'jsr:@supabase/supabase-js@2';

function hexFromBytes(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function computeHmacSha256Hex(secret: string, body: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(body));
  return hexFromBytes(new Uint8Array(sig));
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const webhookSecret = Deno.env.get('RAZORPAY_WEBHOOK_SECRET');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!webhookSecret || !supabaseUrl || !serviceRoleKey) {
    console.error('Missing required Edge Function environment variables.');
    return new Response(JSON.stringify({ error: 'Webhook not configured' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const signature = req.headers.get('x-razorpay-signature') || '';
  if (!signature) {
    return new Response(JSON.stringify({ error: 'Missing signature' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Always verify signature against the exact raw request body
  const rawBody = await req.text();
  const expectedSig = await computeHmacSha256Hex(webhookSecret, rawBody);
  if (!timingSafeEqual(signature.toLowerCase(), expectedSig.toLowerCase())) {
    return new Response(JSON.stringify({ error: 'Invalid webhook signature' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let event: {
    event?: string;
    payload?: {
      payment?: {
        entity?: {
          id?: string;
          amount?: number;
          currency?: string;
          status?: string;
          notes?: { order_id?: string };
        };
      };
      refund?: {
        entity?: {
          payment_id?: string;
          notes?: { order_id?: string };
        };
      };
    };
  };

  try {
    event = JSON.parse(rawBody);
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  try {
    if (event.event === 'payment.captured') {
      const payment = event.payload?.payment?.entity;
      const orderId = payment?.notes?.order_id?.trim();
      const paymentId = payment?.id?.trim();
      const paidRupees = typeof payment?.amount === 'number' ? payment.amount / 100 : null;

      if (!orderId || !paymentId) {
        return new Response(JSON.stringify({ ok: true, ignored: 'missing order_id or payment_id' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      // Fetch order to verify amount matches before marking paid
      const { data: order, error: fetchErr } = await supabase
        .from('orders')
        .select('order_id, total, payment_status')
        .eq('order_id', orderId)
        .maybeSingle();

      if (fetchErr || !order) {
        console.error('Order lookup failed:', orderId, fetchErr?.message);
        return new Response(JSON.stringify({ error: 'Order not found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      // Verify currency & amount (allow ₹1 rounding tolerance)
      if (payment?.currency && payment.currency !== 'INR') {
        return new Response(JSON.stringify({ error: 'Currency mismatch' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (paidRupees !== null && Math.abs(paidRupees - Number(order.total)) > 1) {
        console.error('Amount mismatch for order', orderId, { paidRupees, expected: order.total });
        return new Response(JSON.stringify({ error: 'Amount mismatch' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (order.payment_status !== 'paid') {
        const { error: updateErr } = await supabase
          .from('orders')
          .update({
            payment_status: 'paid',
            transaction_ref: paymentId,
          })
          .eq('order_id', orderId);

        if (updateErr) throw updateErr;
      }

      // Automatically send Payment Verified & Order Confirmed email to customer
      try {
        await fetch(`${supabaseUrl}/functions/v1/send-order-email`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${serviceRoleKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ orderId, kind: 'payment_confirmed' }),
        });
      } catch (emailErr) {
        console.error('Confirmation email trigger failed:', emailErr);
      }

      return new Response(JSON.stringify({ ok: true, orderId, paymentStatus: 'paid' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (event.event === 'payment.failed') {
      const orderId = event.payload?.payment?.entity?.notes?.order_id?.trim();
      if (orderId) {
        await supabase
          .from('orders')
          .update({ payment_status: 'pending' })
          .eq('order_id', orderId)
          .neq('payment_status', 'paid');
      }
      return new Response(JSON.stringify({ ok: true, handled: 'payment.failed' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (event.event === 'refund.processed') {
      const orderId = event.payload?.refund?.entity?.notes?.order_id?.trim();
      if (orderId) {
        await supabase
          .from('orders')
          .update({ payment_status: 'refunded' })
          .eq('order_id', orderId);
      }
      return new Response(JSON.stringify({ ok: true, handled: 'refund.processed' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ ok: true, ignored: event.event || 'unknown' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('Webhook processing error:', err);
    return new Response(JSON.stringify({ error: 'Webhook processing failed' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
});
