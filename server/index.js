import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 4000;
const DATABASE_URL = process.env.DATABASE_URL;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || '*';
const API_KEY = process.env.API_KEY || '';

if (!DATABASE_URL) {
  console.error('Missing DATABASE_URL environment variable for Render PostgreSQL.');
  process.exit(1);
}

const pool = new pg.Pool({
  connectionString: DATABASE_URL,
  ssl: process.env.PGSSLMODE === 'disable' ? false : { rejectUnauthorized: false },
});

app.use(
  cors({
    origin: ALLOWED_ORIGIN === '*' ? true : ALLOWED_ORIGIN.split(',').map((s) => s.trim()),
  })
);
app.use(express.json({ limit: '6mb' }));

// Optional lightweight API key guard for future hardening
const requireApiKeyIfConfigured = (req, res, next) => {
  if (!API_KEY) return next();
  if (req.headers['x-api-key'] !== API_KEY) {
    return res.status(401).json({ error: 'Unauthorized: invalid x-api-key' });
  }
  return next();
};

async function initSchema() {
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(sql);
  console.log('Render PostgreSQL schema ready (customers, orders, reservations, menu_items, site_settings).');
}

// Health check
app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, provider: 'render-postgres' });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Unified initial sync endpoint
app.get('/api/sync', requireApiKeyIfConfigured, async (_req, res) => {
  try {
    const [customersRes, ordersRes, reservationsRes, menuRes, settingsRes] = await Promise.all([
      pool.query('SELECT * FROM customers ORDER BY last_seen_at DESC'),
      pool.query('SELECT * FROM orders ORDER BY created_at DESC'),
      pool.query('SELECT * FROM reservations ORDER BY created_at DESC'),
      pool.query('SELECT * FROM menu_items'),
      pool.query('SELECT * FROM site_settings'),
    ]);
    res.json({
      customers: customersRes.rows,
      orders: ordersRes.rows,
      reservations: reservationsRes.rows,
      menuItems: menuRes.rows,
      settings: settingsRes.rows,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Customers CRM
app.post('/api/customers', requireApiKeyIfConfigured, async (req, res) => {
  const c = req.body;
  try {
    const result = await pool.query(
      `INSERT INTO customers (phone, name, email, last_address, total_orders, total_spent, total_reservations, notes, last_seen_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW())
       ON CONFLICT (phone) DO UPDATE SET
         name = EXCLUDED.name,
         email = COALESCE(EXCLUDED.email, customers.email),
         last_address = EXCLUDED.last_address,
         total_orders = EXCLUDED.total_orders,
         total_spent = EXCLUDED.total_spent,
         total_reservations = EXCLUDED.total_reservations,
         notes = EXCLUDED.notes,
         last_seen_at = EXCLUDED.last_seen_at,
         updated_at = NOW()
       RETURNING *`,
      [
        c.phone,
        c.name,
        c.email || '',
        c.lastAddress || '',
        Number(c.totalOrders || 0),
        Number(c.totalSpent || 0),
        Number(c.totalReservations || 0),
        c.notes || '',
        c.lastSeenAt || new Date().toISOString(),
      ]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Orders
app.post('/api/orders', requireApiKeyIfConfigured, async (req, res) => {
  const o = req.body;
  try {
    const result = await pool.query(
      `INSERT INTO orders (
         order_id, customer_phone, customer_name, address_or_table, mode, status,
         payment_status, payment_method, transaction_ref, spice_level, notes, items,
         subtotal, discount, promo_code, service_charge, delivery_fee, packaging_fee,
         gst, total, estimated_minutes, placed_at, created_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)
       ON CONFLICT (order_id) DO UPDATE SET
         status = EXCLUDED.status,
         payment_status = EXCLUDED.payment_status,
         transaction_ref = EXCLUDED.transaction_ref
       RETURNING *`,
      [
        o.orderId,
        o.customerPhone,
        o.customerName,
        o.addressOrTable || '',
        o.mode,
        o.status || 'new',
        o.paymentStatus || 'pending',
        o.paymentMethod,
        o.transactionRef || '',
        o.spiceLevel || 'Medium',
        o.notes || '',
        JSON.stringify(o.items || []),
        Number(o.subtotal || 0),
        Number(o.discount || 0),
        o.promoCode || null,
        Number(o.serviceCharge || 0),
        Number(o.deliveryFee || 0),
        Number(o.packagingFee || 0),
        Number(o.gst || 0),
        Number(o.total || 0),
        Number(o.estimatedMinutes || 30),
        o.placedAt,
        o.createdAtIso || new Date().toISOString(),
      ]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/orders/:orderId', requireApiKeyIfConfigured, async (req, res) => {
  const { orderId } = req.params;
  const { status, payment_status } = req.body;
  try {
    const fields = [];
    const values = [];
    if (status) {
      values.push(status);
      fields.push(`status = $${values.length}`);
    }
    if (payment_status) {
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
    res.status(500).json({ error: err.message });
  }
});

// Reservations
app.post('/api/reservations', requireApiKeyIfConfigured, async (req, res) => {
  const r = req.body;
  try {
    const result = await pool.query(
      `INSERT INTO reservations (
         ref_id, customer_phone, customer_name, space_name, reservation_date,
         time_slot, guests, occasion, requests, status, created_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       ON CONFLICT (ref_id) DO UPDATE SET status = EXCLUDED.status
       RETURNING *`,
      [
        r.refId,
        r.phone,
        r.name,
        r.spaceName,
        r.date,
        r.timeSlot,
        Number(r.guests || 4),
        r.occasion || 'Family Dinner',
        r.requests || '',
        r.status || 'confirmed',
        r.createdAtIso || new Date().toISOString(),
      ]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/reservations/:refId', requireApiKeyIfConfigured, async (req, res) => {
  try {
    await pool.query('UPDATE reservations SET status = $1 WHERE ref_id = $2', [
      req.body.status,
      req.params.refId,
    ]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Menu Items
app.post('/api/menu', requireApiKeyIfConfigured, async (req, res) => {
  const m = req.body;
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
        m.id,
        m.name,
        m.category,
        m.subCategory || null,
        m.dietary,
        m.description || '',
        m.price !== undefined && m.price !== null ? Number(m.price) : null,
        m.variants ? JSON.stringify(m.variants) : null,
        m.image || null,
        m.unitLabel || null,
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
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/menu/:id', requireApiKeyIfConfigured, async (req, res) => {
  try {
    await pool.query('DELETE FROM menu_items WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Site Settings (theme / billing / payments)
app.post('/api/settings/:key', requireApiKeyIfConfigured, async (req, res) => {
  const { key } = req.params;
  if (!['theme', 'billing', 'payments'].includes(key)) {
    return res.status(400).json({ error: 'Invalid settings key' });
  }
  try {
    await pool.query(
      `INSERT INTO site_settings (key, value, updated_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      [key, JSON.stringify(req.body)]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

initSchema()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Arab Street Render PostgreSQL API listening on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to initialize PostgreSQL schema:', err);
    process.exit(1);
  });
