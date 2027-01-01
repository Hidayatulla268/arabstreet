import crypto from 'node:crypto';

const ENC_PREFIX = 'enc:v1:';
const IV_BYTES = 12; // Standard 96-bit GCM nonce
const TAG_BYTES = 16; // 128-bit GCM auth tag

/**
 * Derive a 32-byte AES-256 key from DATA_ENCRYPTION_KEY (hex, base64, or passphrase).
 * Returns null if no key is configured.
 */
export function resolveEncryptionKey(rawKey) {
  const trimmed = String(rawKey || '').trim();
  if (!trimmed) return null;
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, 'hex');
  }
  const b64 = Buffer.from(trimmed, 'base64');
  if (b64.length === 32 && trimmed.length >= 43) {
    return b64;
  }
  // Fallback: derive deterministic 256-bit key with SHA-256 (prefer 32-byte random hex in prod)
  return crypto.createHash('sha256').update(trimmed, 'utf8').digest();
}

/**
 * Encrypt sensitive text using AES-256-GCM (authenticated encryption).
 * Output format: enc:v1:<iv_b64>:<tag_b64>:<ciphertext_b64>
 */
export function encryptField(plaintext, key) {
  if (plaintext === null || plaintext === undefined) return '';
  const str = String(plaintext);
  if (!str) return '';
  if (!key) return str;
  if (str.startsWith(ENC_PREFIX)) return str; // Avoid double-encryption

  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(str, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `${ENC_PREFIX}${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

/**
 * Decrypt an AES-256-GCM field value produced by encryptField().
 * Passes through legacy plaintext values seamlessly for zero-downtime migration.
 */
export function decryptField(value, key) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (!str || !str.startsWith(ENC_PREFIX)) return str;
  if (!key) return '[encrypted]';

  const parts = str.slice(ENC_PREFIX.length).split(':');
  if (parts.length !== 3) return '[corrupted]';

  try {
    const iv = Buffer.from(parts[0], 'base64');
    const tag = Buffer.from(parts[1], 'base64');
    const ciphertext = Buffer.from(parts[2], 'base64');
    if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES) return '[corrupted]';

    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    return '[decryption-failed]';
  }
}

/**
 * Normalize phone number to last 10 digits (or full digits) for consistent indexing.
 */
export function normalizePhoneForIndex(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

/**
 * Blind index using HMAC-SHA256 so encrypted phone numbers can still be
 * uniquely constrained and looked up without storing raw numbers in plaintext.
 */
export function phoneBlindIndex(phone, hmacKey) {
  const normalized = normalizePhoneForIndex(phone);
  if (!normalized) return '';
  if (!hmacKey) {
    return crypto.createHash('sha256').update(normalized, 'utf8').digest('hex');
  }
  return crypto.createHmac('sha256', hmacKey).update(`phone:${normalized}`, 'utf8').digest('hex');
}

/**
 * Constant-time string comparison to prevent timing side-channel attacks.
 */
export function safeEqual(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Hash a password with Node's salted scrypt KDF.
 * Format: scrypt:<salt_hex>:<hash_hex>
 */
export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(String(password), salt, 64);
  return `scrypt:${salt.toString('hex')}:${derived.toString('hex')}`;
}

/**
 * Verify a password against a stored scrypt hash in constant time.
 */
export function verifyPassword(password, storedHash) {
  if (!storedHash || !String(storedHash).startsWith('scrypt:')) return false;
  const parts = String(storedHash).split(':');
  if (parts.length !== 3) return false;
  try {
    const salt = Buffer.from(parts[1], 'hex');
    const expected = Buffer.from(parts[2], 'hex');
    const derived = crypto.scryptSync(String(password), salt, expected.length);
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

/**
 * Create a signed HMAC-SHA256 owner session token with expiration (default 12 hours).
 */
export function createSessionToken(payload, secret, ttlMs = 12 * 60 * 60 * 1000) {
  const body = {
    sub: payload.sub || 'owner',
    role: payload.role || 'owner',
    iat: Date.now(),
    exp: Date.now() + ttlMs,
    jti: crypto.randomBytes(12).toString('hex'),
  };
  const data = Buffer.from(JSON.stringify(body), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(data, 'utf8').digest('base64url');
  return `${data}.${sig}`;
}

/**
 * Verify signature and expiration of a session token created by createSessionToken().
 */
export function verifySessionToken(token, secret) {
  if (!token || !secret || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', secret).update(data, 'utf8').digest('base64url');
  if (!safeEqual(sig, expectedSig)) return null;
  try {
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!payload || typeof payload.exp !== 'number' || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}
