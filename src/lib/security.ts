import type { ThemeSettings } from '../types/store';

/**
 * Neutralize spreadsheet formula injection (CSV/Excel CWE-1236).
 * Prefixes cells beginning with =, +, -, @, tab, or CR with a single quote.
 */
export function escapeCsvCell(value: string | number | undefined | null): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Remove secret/auth fields before writing or exposing theme settings publicly.
 */
export function sanitizePublicTheme(theme: ThemeSettings): Omit<ThemeSettings, 'ownerPin'> {
  const clone = { ...theme };
  delete (clone as Partial<ThemeSettings>).ownerPin;
  return clone;
}

/**
 * Web Crypto SHA-256 hex digest (used for local demo PIN comparison & integrity checks).
 */
export async function sha256Hex(text: string): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    return text;
  }
  const encoded = new TextEncoder().encode(text);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Constant-time equality check for hex/text tokens in the browser.
 */
export function timingSafeEqualText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

const RENDER_SESSION_KEY = 'arab-street-owner-session-v1';

export function getSavedRenderSessionToken(): string | null {
  try {
    return sessionStorage.getItem(RENDER_SESSION_KEY);
  } catch {
    return null;
  }
}

export function saveRenderSessionToken(token: string | null) {
  try {
    if (!token) sessionStorage.removeItem(RENDER_SESSION_KEY);
    else sessionStorage.setItem(RENDER_SESSION_KEY, token);
  } catch {
    /* ignore */
  }
}

const LOCKOUT_KEY = 'arab-street-owner-lockout-v1';

export function getPinLockoutRemainingMs(): number {
  try {
    const raw = sessionStorage.getItem(LOCKOUT_KEY);
    if (!raw) return 0;
    const { lockedUntil } = JSON.parse(raw) as { lockedUntil?: number };
    if (!lockedUntil || Date.now() >= lockedUntil) return 0;
    return lockedUntil - Date.now();
  } catch {
    return 0;
  }
}

export function recordFailedPinAttempt(): { locked: boolean; remainingMs: number; attempts: number } {
  try {
    const raw = sessionStorage.getItem(LOCKOUT_KEY);
    const prev = raw ? (JSON.parse(raw) as { attempts?: number }) : {};
    const attempts = (prev.attempts || 0) + 1;
    if (attempts >= 5) {
      const remainingMs = 30_000;
      sessionStorage.setItem(LOCKOUT_KEY, JSON.stringify({ attempts, lockedUntil: Date.now() + remainingMs }));
      return { locked: true, remainingMs, attempts };
    }
    sessionStorage.setItem(LOCKOUT_KEY, JSON.stringify({ attempts, lockedUntil: 0 }));
    return { locked: false, remainingMs: 0, attempts };
  } catch {
    return { locked: false, remainingMs: 0, attempts: 1 };
  }
}

export function clearPinLockout() {
  try {
    sessionStorage.removeItem(LOCKOUT_KEY);
  } catch {
    /* ignore */
  }
}
