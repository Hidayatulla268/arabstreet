import cors from 'cors';
import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import {
  createSessionToken,
  decryptField,
  encryptField,
  hashPassword,
  phoneBlindIndex,
  resolveEncryptionKey,
  safeEqual,
  verifyPassword,
  verifySessionToken,
} from './crypto.js';

// CLI helper: generate a salted scrypt hash for OWNER_PASSWORD_HASH
// Usage: node index.js --hash-password "YourStrongPasswordHere"
if (process.argv[2] === '--hash-password') {
  const pwd = process.argv[3];
  if (!pwd || pwd.length < 10) {
    console.error('Usage: node index.js --hash-password "<min 10 char password>"');
    process.exit(1);
  }
  console.log(hashPassword(pwd));
  process.exit(0);
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

const PORT = Number(process.env.PORT) || 4000;
const DATABASE_URL = process.env.DATABASE_URL;
const ALLOWED_ORIGIN = (process.env.ALLOWED_ORIGIN || '').trim();
const API_KEY = (process.env.API_KEY || '').trim();
const STRICT_PAYMENT_VERIFICATION = process.env.STRICT_PAYMENT_VERIFICATION === 'true';

// Encryption & Auth keys (MUST be set in production environment variables)
const DATA_ENC_KEY = resolveEncryptionKey(process.env.DATA_ENCRYPTION_KEY);
const SESSION_SECRET =
  (process.env.SESSION_SECRET || '').trim() ||
  (DATA_ENC_KEY ? crypto.createHash('sha256').update(DATA_ENC_KEY).update(':session').digest('hex') : '');
const INDEX_KEY = DATA_ENC_KEY
  ? crypto.createHash('sha256').update(DATA_ENC_KEY).update(':phone-index').digest()
  : null;

// Support OWNER_PASSWORD_HASH (recommended: scrypt:salt:hash) or OWNER_PASSWORD (hashed in memory on boot)
const OWNER_PASSWORD_HASH =
  (process.env.OWNER_PASSWORD_HASH || '').trim() ||
  (process.env.OWNER_PASSWORD ? hashPassword(process.env.OWNER_PASSWORD) : '');

if (!DATABASE_URL) {
  console.error('Missing DATABASE_URL environment variable for Render PostgreSQL.');
  process.exit(1);
}
if (!DATA_ENC_KEY) {
  console.warn('[SECURITY WARNING] DATA_ENCRYPTION_KEY is not set. Customer PII will NOT be field-encrypted at rest.');
}
if (!OWNER_PASSWORD_HASH || !SESSION_SECRET) {
  console.warn('[SECURITY WARNING] OWNER_PASSWORD_HASH / SESSION_SECRET not set. Protected owner endpoints will reject logins.');
}

const pool = new pg.Pool({
  connectionString: DATABASE_URL,
  ssl:
    process.env.PGSSLMODE === 'disable'
      ? false
      : { rejectUnauthorized: process.env.PGSSL_REJECT_UNAUTHORIZED !== 'false' },
  max: 15,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
});

// Strict HTTP Security Headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  res.setHeader('Cache-Control', 'no-store');
  next();
});

// Strict CORS allowlist (defaults to same-origin when ALLOWED_ORIGIN is unset in production)
const allowedOrigins = ALLOWED_ORIGIN && ALLOWED_ORIGIN !== '*'
  ? ALLOWED_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean)
  : [];

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (ALLOWED_ORIGIN === '*') return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      if (process.env.NODE_ENV !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by CORS'));
    },
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-api-key'],
    maxAge: 600,
  })
);

app.use(express.json({ limit: '6mb' }));

// Lightweight sliding-window rate limiter (per IP + bucket)
const rateBuckets = new Map();
function createRateLimiter(bucket, maxRequests, windowMs) {
  return (req, res, next) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${bucket}:${ip}`;
    const now = Date.now();
    const entry = rateBuckets.get(key);
    if (!entry || now > entry.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    entry.count += 1;
    if (entry.count > maxRequests) {
      res.setHeader('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
      return res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
    }
    return next();
  };
}
// Periodically prune expired rate-limit entries
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of rateBuckets) {
    if (now > entry.resetAt) rateBuckets.delete(key);
  }
}, 5 * 60_000).unref();

const apiLimiter = createRateLimiter('api', 180, 60_000);
const publicWriteLimiter = createRateLimiter('public-write', 25, 60_000);
const loginLimiter = createRateLimiter('login', 8, 15 * 60_000);
app.use('/api', apiLimiter);

// In-memory revoked token IDs (until natural token expiry)
const revokedTokens = new Set();

function extractBearerToken(req) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return '';
}

// Strict Owner Auth guard: requires valid signed session token OR configured server-to-server API_KEY
function requireOwnerAuth(req, res, next) {
  const token = extractBearerToken(req);
  if (token && SESSION_SECRET) {
    const payload = verifySessionToken(token, SESSION_SECRET);
    if (payload && !revokedTokens.has(payload.jti)) {
      req.owner = payload;
      return next();
    }
  }
  const providedKey = String(req.headers['x-api-key'] || '');
  if (API_KEY && providedKey && safeEqual(providedKey, API_KEY)) {
    req.owner = { sub: 'api-key', role: 'owner' };
    return next();
  }
  return res.status(401).json({ error: 'Unauthorized: owner sign-in required.' });
}

// Field sanitization & decryption helpers
function cleanStr(val, maxLen = 250) {
  return String(val ?? '').trim().slice(0, maxLen);
}

function stripSecretsFromSettings(key, value) {
  if (key === 'theme' && value && typeof value === 'object') {
    const copy = { ...value };
    delete copy.ownerPin;
    return copy;
  }
  return value;
}

function decryptCustomerRow(row) {
  return {
    ...row,
    phone: decryptField(row.phone, DATA_ENC_KEY),
    email: decryptField(row.email, DATA_ENC_KEY),
    last_address: decryptField(row.last_address, DATA_ENC_KEY),
    notes: decryptField(row.notes, DATA_ENC_KEY),
  };
}

function decryptOrderRow(row) {
  return {
    ...row,
    customer_phone: decryptField(row.customer_phone, DATA_ENC_KEY),
    address_or_table: decryptField(row.address_or_table, DATA_ENC_KEY),
  };
}

function decryptReservationRow(row) {
  return {
    ...row,
    customer_phone: decryptField(row.customer_phone, DATA_ENC_KEY),
    requests: decryptField(row.requests, DATA_ENC_KEY),
  };
}

function safeError(res, status, message, err) {
  if (err) console.error(`[API Error] ${message}:`, err.code || err.message);
  return res.status(status).json({ error: message });
}

const VALID_MODES = new Set(['delivery', 'dine-in', 'pickup']);
const VALID_ORDER_STATUS = new Set(['new', 'preparing', 'ready', 'out-for-delivery', 'completed', 'cancelled']);
const VALID_PAYMENT_STATUS = new Set(['paid', 'pending', 'refunded']);
const VALID_PAYMENT_METHODS = new Set(['upi', 'razorpay', 'card', 'netbanking', 'cod', 'table']);
const VALID_RES_STATUS = new Set(['confirmed', 'seated', 'completed', 'cancelled']);

async function upsertCustomerInternal({ phone, name, email, address, orderTotal, isOrder, isReservation, notes }) {
  const hash = phoneBlindIndex(phone, INDEX_KEY);
  const encPhone = encryptField(phone, DATA_ENC_KEY);
  const encEmail = email ? encryptField(email, DATA_ENC_KEY) : '';
  const encAddr = address ? encryptField(address, DATA_ENC_KEY) : '';
  const encNotes = notes ? encryptField(notes, DATA_ENC_KEY) : '';
  const addOrders = isOrder ? 1 : 0;
  const addSpent = isOrder ? Math.max(0, Number(orderTotal || 0)) : 0;
  const addRes = isReservation ? 1 : 0;

  // Match by blind index first so encrypted rows never duplicate
  const existing = hash
    ? await pool.query('SELECT id, total_orders, total_spent, total_reservations FROM customers WHERE phone_hash = $1 LIMIT 1', [hash])
    : { rows: [] };

  if (existing.rows.length > 0) {
    const row = existing.rows[0];
    return pool.query(
      `UPDATE customers
       SET name = $1,
           phone = $2,
           email = CASE WHEN $3 <> '' THEN $3 ELSE email END,
           last_address = CASE WHEN $4 <> '' THEN $4 ELSE last_address END,
           total_orders = $5,
           total_spent = $6,
           total_reservations = $7,
           notes = CASE WHEN $8 <> '' THEN $8 ELSE notes END,
           last_seen_at = NOW(),
           updated_at = NOW()
       WHERE id = $9
       RETURNING *`,
      [
        name,
        encPhone,
        encEmail,
        encAddr,
        Number(row.total_orders || 0) + addOrders,
        Number(row.total_spent || 0) + addSpent,
        Number(row.total_reservations || 0) + addRes,
        encNotes,
        row.id,
      ]
    );
  }

  return pool.query(
    `INSERT INTO customers (phone, phone_hash, name, email, last_address, total_orders, total_spent, total_reservations, notes, last_seen_at, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW(),NOW())
     ON CONFLICT (phone) DO UPDATE SET
       phone_hash = COALESCE(EXCLUDED.phone_hash, customers.phone_hash),
       name = EXCLUDED.name,
       last_address = CASE WHEN EXCLUDED.last_address <> '' THEN EXCLUDED.last_address ELSE customers.last_address END,
       total_orders = customers.total_orders + $6,
       total_spent = customers.total_spent + $7,
       total_reservations = customers.total_reservations + $8,
       last_seen_at = NOW(),
       updated_at = NOW()
     RETURNING *`,
    [encPhone, hash || null, name, encEmail, encAddr, addOrders, addSpent, addRes, encNotes]
  );
}

async function initSchema() {
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(sql);
  console.log('Render PostgreSQL schema ready (encryption enabled:', Boolean(DATA_ENC_KEY), ').');
}

// ============================================================================
// PUBLIC ROUTES (no customer PII ever returned here)
// ============================================================================

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, provider: 'render-postgres', encrypted: Boolean(DATA_ENC_KEY) });
  } catch (err) {
    safeError(res, 500, 'Database health check failed', err);
  }
});

// Public catalog: ONLY menu items + non-secret theme/billing/payment settings
app.get('/api/public', async (_req, res) => {
  try {
    const [menuRes, settingsRes] = await Promise.all([
      pool.query('SELECT * FROM menu_items'),
      pool.query('SELECT key, value FROM site_settings'),
    ]);
    const sanitizedSettings = settingsRes.rows.map((row) => ({
      key: row.key,
      value: stripSecretsFromSettings(row.key, row.value),
    }));
    res.json({ menuItems: menuRes.rows, settings: sanitizedSettings });
  } catch (err) {
    safeError(res, 500, 'Failed to load public catalog', err);
  }
});

// Public order submission (validates input, forces status='new', encrypts PII, returns minimal receipt)
app.post('/api/orders', publicWriteLimiter, async (req, res) => {
  const o = req.body || {};
  const orderId = cleanStr(o.orderId, 48);
  const customerPhone = cleanStr(o.customerPhone, 32);
  const customerName = cleanStr(o.customerName, 120);
  const mode = cleanStr(o.mode, 20);
  const paymentMethod = cleanStr(o.paymentMethod, 20);
  const rawPaymentStatus = cleanStr(o.paymentStatus || 'pending', 20);
  const paymentStatus = STRICT_PAYMENT_VERIFICATION
    ? 'pending'
    : VALID_PAYMENT_STATUS.has(rawPaymentStatus) && rawPaymentStatus !== 'refunded'
      ? rawPaymentStatus
      : 'pending';

  if (
    !orderId ||
    customerName.length < 1 ||
    customerPhone.replace(/\D/g, '').length < 6 ||
    !VALID_MODES.has(mode) ||
    !VALID_PAYMENT_METHODS.has(paymentMethod) ||
    !Array.isArray(o.items) ||
    o.items.length === 0 ||
    o.items.length > 100
  ) {
    return res.status(400).json({ error: 'Invalid order payload.' });
  }

  const total = Math.max(0, Number(o.total || 0));
  const subtotal = Math.max(0, Number(o.subtotal || 0));
  const discount = Math.max(0, Number(o.discount || 0));
  const serviceCharge = Math.max(0, Number(o.serviceCharge || 0));
  const deliveryFee = Math.max(0, Number(o.deliveryFee || 0));
  const packagingFee = Math.max(0, Number(o.packagingFee || 0));
  const gst = Math.max(0, Number(o.gst || 0));
  const addressOrTable = cleanStr(o.addressOrTable, 400);

  try {
    await pool.query(
      `INSERT INTO orders (
         order_id, customer_phone, customer_phone_hash, customer_name, address_or_table, mode, status,
         payment_status, payment_method, transaction_ref, spice_level, notes, items,
         subtotal, discount, promo_code, service_charge, delivery_fee, packaging_fee,
         gst, total, estimated_minutes, placed_at, created_at
       ) VALUES ($1,$2,$3,$4,$5,$6,'new',$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)
       ON CONFLICT (order_id) DO NOTHING`,
      [
        orderId,
        encryptField(customerPhone, DATA_ENC_KEY),
        phoneBlindIndex(customerPhone, INDEX_KEY) || null,
        customerName,
        encryptField(addressOrTable, DATA_ENC_KEY),
        mode,
        paymentStatus,
        paymentMethod,
        cleanStr(o.transactionRef, 80),
        cleanStr(o.spiceLevel || 'Medium', 24),
        cleanStr(o.notes, 500),
        JSON.stringify(o.items),
        subtotal,
        discount,
        o.promoCode ? cleanStr(o.promoCode, 32) : null,
        serviceCharge,
        deliveryFee,
        packagingFee,
        gst,
        total,
        Math.min(360, Math.max(5, Number(o.estimatedMinutes || 30))),
        cleanStr(o.placedAt, 32),
        o.createdAtIso || new Date().toISOString(),
      ]
    );

    // Update CRM customer safely using encrypted columns & blind index
    await upsertCustomerInternal({
      phone: customerPhone,
      name: customerName,
      address: addressOrTable,
      orderTotal: total,
      isOrder: true,
    });

    res.status(201).json({ ok: true, orderId });
  } catch (err) {
    safeError(res, 500, 'Failed to save order', err);
  }
});

// Public reservation submission (forces status='confirmed', encrypts PII, returns minimal receipt)
app.post('/api/reservations', publicWriteLimiter, async (req, res) => {
  const r = req.body || {};
  const refId = cleanStr(r.refId, 48);
  const phone = cleanStr(r.phone, 32);
  const name = cleanStr(r.name, 120);
  const guests = Math.min(100, Math.max(1, Number(r.guests || 4)));

  if (!refId || name.length < 1 || phone.replace(/\D/g, '').length < 6) {
    return res.status(400).json({ error: 'Invalid reservation payload.' });
  }

  try {
    await pool.query(
      `INSERT INTO reservations (
         ref_id, customer_phone, customer_phone_hash, customer_name, space_name, reservation_date,
         time_slot, guests, occasion, requests, status, created_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'confirmed',$11)
       ON CONFLICT (ref_id) DO NOTHING`,
      [
        refId,
        encryptField(phone, DATA_ENC_KEY),
        phoneBlindIndex(phone, INDEX_KEY) || null,
        name,
        cleanStr(r.spaceName, 120),
        cleanStr(r.date, 32),
        cleanStr(r.timeSlot, 32),
        guests,
        cleanStr(r.occasion || 'Family Dinner', 80),
        encryptField(cleanStr(r.requests, 500), DATA_ENC_KEY),
        r.createdAtIso || new Date().toISOString(),
      ]
    );

    await upsertCustomerInternal({
      phone,
      name,
      isReservation: true,
    });

    res.status(201).json({ ok: true, refId });
  } catch (err) {
    safeError(res, 500, 'Failed to save reservation', err);
  }
});

// ============================================================================
// OWNER AUTH ROUTES
// ============================================================================

app.post('/api/auth/login', loginLimiter, (req, res) => {
  if (!OWNER_PASSWORD_HASH || !SESSION_SECRET) {
    return res.status(503).json({
      error: 'Owner authentication is not configured on the server. Set OWNER_PASSWORD_HASH and SESSION_SECRET.',
    });
  }
  const password = String(req.body?.password || '');
  if (!password || !verifyPassword(password, OWNER_PASSWORD_HASH)) {
    return res.status(401).json({ error: 'Invalid owner password.' });
  }
  const token = createSessionToken({ sub: 'owner', role: 'owner' }, SESSION_SECRET);
  return res.json({ ok: true, token, expiresInMs: 12 * 60 * 60 * 1000 });
});

app.post('/api/auth/logout', (req, res) => {
  const token = extractBearerToken(req);
  if (token && SESSION_SECRET) {
    const payload = verifySessionToken(token, SESSION_SECRET);
    if (payload?.jti) revokedTokens.add(payload.jti);
  }
  return res.json({ ok: true });
});

app.get('/api/auth/me', requireOwnerAuth, (req, res) => {
  res.json({ ok: true, role: req.owner?.role || 'owner' });
});

// ============================================================================
// PROTECTED OWNER-ONLY ROUTES (decrypts PII only after owner auth succeeds)
// ============================================================================

app.get('/api/sync', requireOwnerAuth, async (_req, res) => {
  try {
    const [customersRes, ordersRes, reservationsRes, menuRes, settingsRes] = await Promise.all([
      pool.query('SELECT * FROM customers ORDER BY last_seen_at DESC'),
      pool.query('SELECT * FROM orders ORDER BY created_at DESC'),
      pool.query('SELECT * FROM reservations ORDER BY created_at DESC'),
      pool.query('SELECT * FROM menu_items'),
      pool.query('SELECT * FROM site_settings'),
    ]);
    res.json({
      customers: customersRes.rows.map(decryptCustomerRow),
      orders: ordersRes.rows.map(decryptOrderRow),
      reservations: reservationsRes.rows.map(decryptReservationRow),
      menuItems: menuRes.rows,
      settings: settingsRes.rows.map((row) => ({
        key: row.key,
        value: stripSecretsFromSettings(row.key, row.value),
      })),
    });
  } catch (err) {
    safeError(res, 500, 'Sync failed', err);
  }
});

// Lightweight live delta endpoint for owner dashboard (skips heavy menu photos)
app.get('/api/delta', requireOwnerAuth, async (_req, res) => {
  try {
    const [ordersRes, reservationsRes, customersRes] = await Promise.all([
      pool.query('SELECT * FROM orders ORDER BY created_at DESC LIMIT 80'),
      pool.query('SELECT * FROM reservations ORDER BY created_at DESC LIMIT 60'),
      pool.query('SELECT * FROM customers ORDER BY last_seen_at DESC LIMIT 120'),
    ]);
    res.json({
      orders: ordersRes.rows.map(decryptOrderRow),
      reservations: reservationsRes.rows.map(decryptReservationRow),
      customers: customersRes.rows.map(decryptCustomerRow),
    });
  } catch (err) {
    safeError(res, 500, 'Delta sync failed', err);
  }
});

// Owner CRM update
app.post('/api/customers', requireOwnerAuth, async (req, res) => {
  const c = req.body || {};
  const phone = cleanStr(c.phone, 32);
  const name = cleanStr(c.name, 120);
  if (!phone || !name) return res.status(400).json({ error: 'Phone and name are required.' });
  try {
    const result = await upsertCustomerInternal({
      phone,
      name,
      email: cleanStr(c.email, 160),
      address: cleanStr(c.lastAddress, 400),
      notes: cleanStr(c.notes, 1000),
      orderTotal: 0,
      isOrder: false,
      isReservation: false,
    });
    res.json(decryptCustomerRow(result.rows[0]));
  } catch (err) {
    safeError(res, 500, 'Failed to update customer', err);
  }
});

app.patch('/api/orders/:orderId', requireOwnerAuth, async (req, res) => {
  const orderId = cleanStr(req.params.orderId, 48);
  const { status, payment_status } = req.body || {};
  try {
    const fields = [];
    const values = [];
    if (status) {
      if (!VALID_ORDER_STATUS.has(status)) return res.status(400).json({ error: 'Invalid order status' });
      values.push(status);
      fields.push(`status = $${values.length}`);
    }
    if (payment_status) {
      if (!VALID_PAYMENT_STATUS.has(payment_status)) return res.status(400).json({ error: 'Invalid payment status' });
      values.push(payment_status);
      fields.push(`payment_status = $${values.length}`);
    }
    if (fields.length === 0) return res.json({ ok: true });
    values.push(orderId);
    await pool.query(
      `UPDATE orders SET ${fields.join(', ')} WHERE order_id = $${values.length}`,
      values
    );
    res.json({ ok: true });
  } catch (err) {
    safeError(res, 500, 'Failed to update order', err);
  }
});

app.patch('/api/reservations/:refId', requireOwnerAuth, async (req, res) => {
  const status = cleanStr(req.body?.status, 24);
  if (!VALID_RES_STATUS.has(status)) return res.status(400).json({ error: 'Invalid reservation status' });
  try {
    await pool.query('UPDATE reservations SET status = $1 WHERE ref_id = $2', [
      status,
      cleanStr(req.params.refId, 48),
    ]);
    res.json({ ok: true });
  } catch (err) {
    safeError(res, 500, 'Failed to update reservation', err);
  }
});

// Menu Items (owner-only write)
app.post('/api/menu', requireOwnerAuth, async (req, res) => {
  const m = req.body || {};
  if (!m.id || !m.name || !m.category || !['veg', 'non-veg'].includes(m.dietary)) {
    return res.status(400).json({ error: 'Invalid menu item payload.' });
  }
  try {
    const result = await pool.query(
      `INSERT INTO menu_items (
         id, name, category, sub_category, dietary, description, price, variants,
         image, unit_label, in_stock, is_custom, is_chef_special, is_bestseller,
         is_spicy, is_shareable, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,NOW())
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name,
         category = EXCLUDED.category,
         sub_category = EXCLUDED.sub_category,
         dietary = EXCLUDED.dietary,
         description = EXCLUDED.description,
         price = EXCLUDED.price,
         variants = EXCLUDED.variants,
         image = EXCLUDED.image,
         unit_label = EXCLUDED.unit_label,
         in_stock = EXCLUDED.in_stock,
         is_custom = EXCLUDED.is_custom,
         is_chef_special = EXCLUDED.is_chef_special,
         is_bestseller = EXCLUDED.is_bestseller,
         is_spicy = EXCLUDED.is_spicy,
         is_shareable = EXCLUDED.is_shareable,
         updated_at = NOW()
       RETURNING *`,
      [
        cleanStr(m.id, 100),
        cleanStr(m.name, 160),
        cleanStr(m.category, 60),
        m.subCategory ? cleanStr(m.subCategory, 80) : null,
        m.dietary,
        cleanStr(m.description, 1000),
        m.price !== undefined && m.price !== null ? Math.max(0, Number(m.price)) : null,
        m.variants ? JSON.stringify(m.variants) : null,
        m.image || null,
        m.unitLabel ? cleanStr(m.unitLabel, 40) : null,
        m.inStock !== false,
        Boolean(m.isCustom),
        Boolean(m.isChefSpecial),
        Boolean(m.isBestseller),
        Boolean(m.isSpicy),
        Boolean(m.isShareable),
      ]
    );
    res.json(result.rows[0]);
  } catch (err) {
    safeError(res, 500, 'Failed to save menu item', err);
  }
});

app.delete('/api/menu/:id', requireOwnerAuth, async (req, res) => {
  try {
    await pool.query('DELETE FROM menu_items WHERE id = $1', [cleanStr(req.params.id, 100)]);
    res.json({ ok: true });
  } catch (err) {
    safeError(res, 500, 'Failed to delete menu item', err);
  }
});

// Site Settings (owner-only write; always strips secret fields like ownerPin)
app.post('/api/settings/:key', requireOwnerAuth, async (req, res) => {
  const { key } = req.params;
  if (!['theme', 'billing', 'payments'].includes(key)) {
    return res.status(400).json({ error: 'Invalid settings key' });
  }
  const cleanValue = stripSecretsFromSettings(key, req.body);
  try {
    await pool.query(
      `INSERT INTO site_settings (key, value, updated_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      [key, JSON.stringify(cleanValue)]
    );
    res.json({ ok: true });
  } catch (err) {
    safeError(res, 500, 'Failed to save settings', err);
  }
});

initSchema()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Arab Street encrypted API listening on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to initialize PostgreSQL schema:', err.code || err.message);
    process.exit(1);
  });
