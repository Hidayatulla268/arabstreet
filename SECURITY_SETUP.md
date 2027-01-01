# Arab Street — Security, Payments & Google Search Setup Guide

All security layers, encryption modules, Razorpay webhook handler, and SEO files are ready in this repository. Follow the one-time checklist below to activate each piece in your live cloud accounts.

---

## 1. Supabase Security Migrations (Required)

Your project is linked to **ArabStreet** (`nahxjnqtgpeyfvugqkkd`). Because the Supabase CLI needs your login token, choose either option:

### Option A: CLI (fastest)
```bash
npx supabase login
npx supabase db push --remote
```
This applies:
- `supabase/migrations/20270101155500_security_rls_hardening.sql` (strict RLS, `owner_users`, `is_owner()`, safe guest customer RPC, strips legacy `ownerPin`)
- `supabase/migrations/20270101161000_strict_payment_status.sql` (locks public order inserts to `payment_status = 'pending'`)

### Option B: Supabase Dashboard SQL Editor
Paste and run both migration files in order (or run `supabase/schema.sql`) inside **Supabase Dashboard → SQL Editor**.

### Create & Authorize the Owner Login Account
1. Go to **Supabase Dashboard → Authentication → Users → Add user**.
2. Create an email/password account (e.g. `owner@arabstreetrestaurant.com` with a strong unique password).
3. Copy that user's **UUID** and run in **SQL Editor**:
   ```sql
   insert into public.owner_users (user_id, role)
   values ('PASTE-AUTH-USER-UUID-HERE', 'owner')
   on conflict (user_id) do nothing;
   ```
4. Once done, opening **Owner Dashboard** on the live site will prompt for that email & password.

---

## 2. Razorpay Webhook Edge Function (Verified Payments)

`supabase/functions/razorpay-webhook/index.ts` verifies every webhook with **HMAC-SHA256** (`x-razorpay-signature`) against the raw body, checks INR currency + order total, and only then updates `payment_status` to `'paid'` (or `'refunded'` on refunds).

### Deploy steps
```bash
npx supabase secrets set RAZORPAY_WEBHOOK_SECRET="YOUR_RAZORPAY_WEBHOOK_SECRET"
npx supabase functions deploy razorpay-webhook --no-verify-jwt
```
1. In **Razorpay Dashboard → Settings → Webhooks**, add:
   - **Webhook URL:** `https://nahxjnqtgpeyfvugqkkd.supabase.co/functions/v1/razorpay-webhook`
   - **Secret:** Same value as `RAZORPAY_WEBHOOK_SECRET`
   - **Active Events:** `payment.captured`, `payment.failed`, `refund.processed`
2. When creating a Razorpay order/payment, pass `notes: { order_id: "<Arab Street orderId>" }` so the webhook matches the right row in `public.orders`.

---

## 3. Render API Encryption Keys (Only if switching from Supabase)

Fresh random 256-bit keys were generated locally in **`server/.env.render.local`** (automatically ignored by `.gitignore` — **never commit or share it**).

1. Generate your salted `scrypt` owner password hash:
   ```bash
   node server/index.js --hash-password "YourStrongUniquePassword"
   ```
2. Open **Render Dashboard → `arab-street-api` → Environment** and set:
   - `DATA_ENCRYPTION_KEY` — copy from `server/.env.render.local` (AES-256-GCM field encryption)
   - `SESSION_SECRET` — copy from `server/.env.render.local` (HMAC-SHA256 signed owner sessions)
   - `OWNER_PASSWORD_HASH` — output from step 1
   - `ALLOWED_ORIGIN` — your exact live domain (e.g., `https://arabstreetrestaurant.in`)
   - `STRICT_PAYMENT_VERIFICATION` — `true`
3. **Never** put encryption keys, session secrets, or passwords inside `VITE_*` variables.
4. Once copied into Render, you may delete `server/.env.render.local`.

---

## 4. Google Search & Rich Results Setup (SEO)

Before submitting to Google, replace the placeholders with your real details:

1. Replace `YOUR_DOMAIN` with your live domain (e.g. `arabstreetrestaurant.in`) in:
   - `index.html` (canonical, Open Graph, Twitter Card, JSON-LD `Restaurant` schema)
   - `public/robots.txt`
   - `public/sitemap.xml`
2. Update your real **phone number** and **street address/city/PIN** inside:
   - `index.html` (JSON-LD `Restaurant` block)
   - `src/data/restaurant.ts`
3. Rebuild and deploy (`npm run build`).
4. In **[Google Search Console](https://search.google.com/search-console)**:
   - Add your live domain property and verify ownership.
   - Submit `https://YOUR_DOMAIN/sitemap.xml` under **Sitemaps**.
   - Use **URL Inspection → Request Indexing** for your homepage.
5. Create/claim your **[Google Business Profile](https://www.google.com/business/)** and link your Website URL so customers find you on Google Maps & *"Mandi near me"*.
