import type { Context } from 'hono';
import type { Env } from '../env.d.ts';

const COOKIE_NAME = 'feedlog_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

const failedAttempts = new Map<string, { count: number; resetAt: number }>();
const MAX_FAILED_ATTEMPTS = 10;
const LOCK_WINDOW_MS = 10 * 60 * 1000;

export function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(value: string): Uint8Array | null {
  try {
    const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (value.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function sha256(value: string): Promise<Uint8Array> {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return new Uint8Array(digest);
}

export async function timingSafeEqualString(a: string, b: string): Promise<boolean> {
  const [ha, hb] = await Promise.all([sha256(a), sha256(b)]);
  let diff = 0;
  for (let i = 0; i < ha.length; i++) {
    diff |= ha[i] ^ hb[i];
  }
  return diff === 0;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

export async function createSessionToken(secret: string): Promise<string> {
  const payload = {
    sub: 'admin',
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const payloadB64 = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await importHmacKey(secret);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payloadB64));
  return `${payloadB64}.${toBase64Url(new Uint8Array(sig))}`;
}

export async function verifySessionToken(token: string, secret: string): Promise<boolean> {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  const sigBytes = fromBase64Url(sigB64);
  const payloadBytes = fromBase64Url(payloadB64);
  if (!sigBytes || !payloadBytes) return false;

  const key = await importHmacKey(secret);
  const valid = await crypto.subtle.verify(
    'HMAC',
    key,
    sigBytes,
    new TextEncoder().encode(payloadB64)
  );
  if (!valid) return false;

  try {
    const payload = JSON.parse(new TextDecoder().decode(payloadBytes)) as { sub?: string; exp?: number };
    return payload.sub === 'admin' && typeof payload.exp === 'number' && payload.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

export function parseCookieHeader(header: string | undefined): Record<string, string> {
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    if (k) result[k] = v;
  }
  return result;
}

export async function isAdminAuthenticated(c: Context<{ Bindings: Env }>): Promise<boolean> {
  const secret = c.env.SESSION_SECRET;
  if (!secret) return false;
  const cookies = parseCookieHeader(c.req.header('cookie'));
  const token = cookies[COOKIE_NAME];
  if (!token) return false;
  return verifySessionToken(token, secret);
}

export function buildCookie(options: {
  name: string;
  value: string;
  maxAge: number;
  requestUrl: string;
}): string {
  const isHttps = new URL(options.requestUrl).protocol === 'https:';
  const parts = [
    `${options.name}=${options.value}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${options.maxAge}`,
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

export function buildSessionCookie(token: string, requestUrl: string): string {
  return buildCookie({
    name: COOKIE_NAME,
    value: token,
    maxAge: SESSION_TTL_SECONDS,
    requestUrl,
  });
}

export function buildClearSessionCookie(requestUrl: string): string {
  return buildCookie({
    name: COOKIE_NAME,
    value: '',
    maxAge: 0,
    requestUrl,
  });
}

export function checkLoginRateLimit(ip: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const entry = failedAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    return { allowed: true };
  }
  if (entry.count >= MAX_FAILED_ATTEMPTS) {
    return { allowed: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  }
  return { allowed: true };
}

function pruneExpiredAttempts(now: number): void {
  if (failedAttempts.size < 1000) return;
  for (const [key, value] of failedAttempts) {
    if (now > value.resetAt) failedAttempts.delete(key);
  }
}

export function recordLoginFailure(ip: string): void {
  const now = Date.now();
  pruneExpiredAttempts(now);
  const entry = failedAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    failedAttempts.set(ip, { count: 1, resetAt: now + LOCK_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export function clearLoginFailures(ip: string): void {
  failedAttempts.delete(ip);
}

// --- 분산 레이트리밋 (KV CACHE 바인딩, 미설정 시 인메모리 폴백) ---
const KV_RATE_PREFIX = 'login_fail:';

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

async function readKvEntry(
  kv: KVNamespace,
  key: string
): Promise<{ ok: true; entry: RateLimitEntry | null } | { ok: false }> {
  try {
    return { ok: true, entry: await kv.get<RateLimitEntry>(key, 'json') };
  } catch (err) {
    console.error('login rate limit KV read failed:', err);
    return { ok: false };
  }
}

export async function checkLoginRateLimitDistributed(
  ip: string,
  kv?: KVNamespace
): Promise<{ allowed: boolean; retryAfterSec?: number; hasRecord?: boolean }> {
  if (!kv) return checkLoginRateLimit(ip);
  const res = await readKvEntry(kv, `${KV_RATE_PREFIX}${ip}`);
  if (!res.ok) return checkLoginRateLimit(ip);
  const entry = res.entry;
  if (!entry) return { allowed: true, hasRecord: false };
  const now = Date.now();
  if (now > entry.resetAt) return { allowed: true, hasRecord: true };
  if (entry.count >= MAX_FAILED_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((entry.resetAt - now) / 1000),
      hasRecord: true,
    };
  }
  return { allowed: true, hasRecord: true };
}

export async function recordLoginFailureDistributed(ip: string, kv?: KVNamespace): Promise<void> {
  if (!kv) {
    recordLoginFailure(ip);
    return;
  }
  const key = `${KV_RATE_PREFIX}${ip}`;
  const now = Date.now();
  const res = await readKvEntry(kv, key);
  if (!res.ok) {
    recordLoginFailure(ip);
    return;
  }
  const existing = res.entry;
  const next: RateLimitEntry =
    !existing || now > existing.resetAt
      ? { count: 1, resetAt: now + LOCK_WINDOW_MS }
      : { count: existing.count + 1, resetAt: existing.resetAt };
  // Cloudflare KV는 expirationTtl 최소 60초를 요구한다.
  const ttlSeconds = Math.max(60, Math.ceil((next.resetAt - now) / 1000));
  try {
    await kv.put(key, JSON.stringify(next), { expirationTtl: ttlSeconds });
  } catch (err) {
    console.error('login rate limit KV write failed:', err);
    recordLoginFailure(ip);
  }
}

export async function clearLoginFailuresDistributed(
  ip: string,
  kv?: KVNamespace,
  hadFailures = true
): Promise<void> {
  clearLoginFailures(ip);
  if (!kv || !hadFailures) return;
  try {
    await kv.delete(`${KV_RATE_PREFIX}${ip}`);
  } catch (err) {
    console.error('login rate limit KV delete failed:', err);
  }
}
