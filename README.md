# Arab Street — The Family Restaurant

A luxury digital dining, online ordering, Majlis reservation, and owner management web application built for **Arab Street — The Family Restaurant** using React, TypeScript, Vite, and Tailwind CSS.

Inspired by the royal emerald-green, antique-gold, and warm ivory parchment aesthetic of the printed restaurant menu, the site includes **all 198 dishes across all 12 menu pages**, real food photography, interactive portion selectors, live checkout with scannable UPI QR payments, customizable receipts, and a PIN-protected **Owner Dashboard**.

---

## Features

### Customer Experience
- **Luxury Royal Aesthetic:** Deep emerald, antique gold, and ivory parchment theme with arabesque lattice patterns, hanging brass lanterns, and bespoke typography (`Cinzel`, `Cormorant Garamond`, `Plus Jakarta Sans`).
- **Complete 198-Item Menu:** Every category and INR (`₹`) price from the printed menu PDF:
  - **Soups** (8) · **Veg Starters** (15) · **Non-Veg Starters** (22) · **Coastal Sea Food** (14) · **Charcoal Kebabs** (19)
  - **Veg Curries** (11) · **Chicken Curries** (14) · **Mutton Curries** (9) · **Sea Food Curries** (4)
  - **Royal Biryani & Mutton Biryani** (24) · **Arab Street Special Thalis** (6) · **Chinese / Fried Rice** (15)
  - **Royal Arabian Mandi** (21) · **Indian Breads** (6) · **Add-Ons & Extras** (10)
- **Interactive Portion Selectors:** Choose **Single / Couple / Half / Full** directly on Mandi & Thali cards (and **Half / Full** on Tandoori Chicken).
- **Real Food Photography:** Every menu card includes a high-resolution local food photograph (9 bespoke editorial images + 11 authentic dish photographs bundled in `public/images/`).
- **Smart Search & Filters:** Live search, sticky category tabs, sorting, and dietary/tag pills (`Pure Veg`, `Non-Veg`, `Chef Special`, `Bestsellers`, `Spicy`, `Family Share`).
- **Slide-Over Order Bag & Cart Persistence:**
  - Supports **Home Delivery**, **Dine-In**, and **Self-Pickup**
  - Spice preference (`Mild`, `Medium`, `Royal Spicy`) & chef notes
  - Quick-add breads & extras (`Mayonnaise`, `Fried Onion`, `Nuts`, `Rice`, `Butter Naan`, `Garlic Naan`, `BBQ / Tangdi`)
  - Live promo codes (`ROYAL10`, `MAJLIS150`), free-delivery progress meter (`₹799+`), GST, service charge, and packaging breakdown
  - One-click **WhatsApp Order Summary**
- **Integrated Payment Options & Styled Bills:**
  - **UPI / QR Pay** with dynamically generated scannable QR code (`qrcode.react`), copyable UPI ID, direct UPI app link, and optional UTR reference input
  - **Credit / Debit Card**, **Net Banking**, **Cash on Delivery / Pickup**, and **Pay at Table** (dine-in)
  - Instant Order Confirmation receipt rendered in the Owner's selected billing template with print support and live kitchen progress tracker
- **Table & Private Family Majlis Reservations:** Choose dining setting (*Grand Lantern Hall*, *Private Family Majlis*, *Royal Courtyard Terrace*, or *Chef's Tandoor Table*), party size, date, time slot, and occasion for an instant **Golden Guest Pass**.

### Owner Dashboard (`/#owner` or click **Owner** in the navbar/footer)
- **Default Demo PIN:** `1234` (changeable inside *Website Style & Pay*)
- **Overview & KPIs:** Total revenue, paid collections, pending cash/table payments, active kitchen orders, average order value, and payment method breakdown bars.
- **Orders & Payments Ledger:** Update live order status (`New → Preparing → Ready → Out for Delivery → Completed / Cancelled`), update payment status (`Paid / Pending / Refunded`), view/print styled invoices, clear demo orders, and **Export CSV**.
- **Menu Manager:** Add brand-new dishes (single price or multi-portion variants), edit prices inline, toggle **In Stock / Sold Out**, delete dishes, or restore the original 198 PDF dishes.
- **Real Food Photo Capture & Upload:** Snap real photos directly using your phone/laptop camera (`capture="environment"`), upload from gallery/computer (auto-resized & JPEG-compressed), or paste an image URL for both new and existing dishes.
- **Billing Style & Tax Settings:** Switch between 3 live invoice designs (*Royal Luxury*, *Ivory Classic*, *Thermal 80mm POS*) with instant preview. Edit GST %, Service Charge %, Delivery Fee, Free Delivery Threshold, Packaging Fee, GSTIN, Invoice Prefix, Currency Symbol, Footer Note, and Promo Codes.
- **Website Style & Payment Config:** Switch between 4 luxury color palettes (*Royal Emerald & Gold*, *Midnight Sapphire & Rose Gold*, *Burgundy Velvet & Brass*, *Obsidian Noir & Champagne*), fine-tune colors, font pairings, button corner style, announcement banner, restaurant contact details, Owner PIN, UPI ID, and toggle payment methods on/off.

---

## Tech Stack
- **React 19** + **TypeScript**
- **Vite 6**
- **Tailwind CSS v4**
- **lucide-react** (icons)
- **qrcode.react** (dynamic scannable UPI QR codes)

---

## Local Development

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

---

## Deploy on Render (Static Site)

This repository includes a ready-to-use [`render.yaml`](./render.yaml) Blueprint.

### Option A — Deploy via Blueprint (Recommended)
1. Sign in to [Render](https://dashboard.render.com/).
2. Click **New + → Blueprint**.
3. Connect the GitHub repository: `https://github.com/Hidayatulla268/arabstreet`.
4. Render automatically reads `render.yaml` and deploys the site with:
   - **Build Command:** `npm ci && npm run build`
   - **Publish Directory:** `dist`
   - **SPA Rewrite Rule:** `/* → /index.html`
   - Long-term cache headers for `/images/*`

### Option B — Manual Static Site Setup
1. Click **New + → Static Site** on Render and select `Hidayatulla268/arabstreet`.
2. Set:
   - **Build Command:** `npm ci && npm run build`
   - **Publish Directory:** `dist`
3. Under **Redirects/Rewrites**, add a rule:
   - Source: `/*` · Destination: `/index.html` · Action: **Rewrite**
4. Click **Create Static Site**.

---

## Production Database Setup (Supabase PostgreSQL — Free & Always Online)

Because the app deploys as a **Render Static Site** (`runtime: static`), it **never sleeps after 15 minutes** and loads instantly 24/7. Connecting a free **Supabase PostgreSQL** database adds permanent cross-device storage for:
- **Past orders & payment history** (`orders` table)
- **Customer CRM directory** (`customers` table — auto-populated from every order & reservation with lifetime spend, order count, VIP status, notes & CSV export)
- **Table & Majlis reservations** (`reservations` table)
- **Menu edits, new dishes, stock toggles & uploaded photos** (`menu_items` table)
- **Website theme, billing style & payment settings** (`site_settings` table)

### 3-Step Setup
1. Create a free project at [supabase.com](https://supabase.com/).
2. In **SQL Editor**, paste and run [`supabase/schema.sql`](./supabase/schema.sql).
3. Either:
   - Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in **Render → Static Site → Environment** (or local `.env` copied from `.env.example`) and redeploy, **or**
   - Paste them directly inside **Owner Dashboard → Database & Backup** and click **Test & Connect Database**.

> Until a cloud database is connected, the site automatically persists data in local browser storage and provides one-click **JSON Backup / Restore** plus **Sync Local Data to Cloud** once connected.

### Future Option — Switch to Render Managed PostgreSQL (Zero Rewrite!)
The app includes a **Database Provider Switcher** (`Supabase PostgreSQL` ↔ `Render Managed PostgreSQL`) and a ready-to-deploy Express + `pg` API backend inside [`server/`](./server) using the exact same 5-table schema (`server/schema.sql`).

To migrate from Supabase to Render PostgreSQL later:
1. Open **Owner Dashboard → Database & Backup** and click **Download JSON** to save a full snapshot of your orders, customers, reservations, menu, and settings.
2. Uncomment the `arab-street-api` and `arab-street-db` blocks in [`render.yaml`](./render.yaml) and apply the Blueprint on Render. The server automatically creates all 5 PostgreSQL tables on startup.
3. On your Render Static Site, set:
   - `VITE_DB_PROVIDER=render-api`
   - `VITE_API_BASE_URL=https://<your-api>.onrender.com`
   *(Or select **Render Managed PostgreSQL** right inside the Owner Dashboard → Database & Backup tab.)*
4. Click **Sync Local Data to Cloud** (or **Restore JSON**) — zero data loss, zero frontend code changes!

---

## Important Note About Payments & Security
- Online card/UPI payment authorization runs in demo mode (no real money is charged). For live production payments, plug in a payment gateway such as Razorpay/Stripe with server-side webhook verification.
- The included `supabase/schema.sql` enables anonymous read/write RLS policies so the static storefront can work without forcing customer logins. For strict production security, add **Supabase Auth** policies restricting owner reads/writes (`customers`, `orders`, `menu_items`, `site_settings`) to authenticated admin accounts.
- Restaurant contact placeholders can be edited either inside the **Owner Dashboard → Website Style & Pay** or directly in `src/data/defaults.ts` and `src/data/restaurant.ts`.

---

## Project Structure

```text
├── public/
│   └── images/            # Bespoke luxury food photography & dish images
├── src/
│   ├── components/        # Navbar, Hero, Menu, Cart, Checkout, OwnerDashboard, InvoiceReceipt, etc.
│   ├── context/           # StoreContext (live menu, orders, theme, billing & payment state)
│   ├── data/              # Full 198-item menu, dish photo mapping, theme & billing defaults
│   ├── types/             # TypeScript interfaces for menu, orders, themes, billing & payments
│   ├── utils/             # Client-side camera/gallery photo compression utility
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── index.html
├── render.yaml            # Render Static Site Blueprint
├── vite.config.ts
└── README.md
```
