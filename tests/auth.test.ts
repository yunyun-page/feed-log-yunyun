import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildClearSessionCookie,
  buildSessionCookie,
  checkLoginRateLimit,
  checkLoginRateLimitDistributed,
  clearLoginFailures,
  clearLoginFailuresDistributed,
  createSessionToken,
  recordLoginFailure,
  recordLoginFailureDistributed,
  timingSafeEqualString,
  verifySessionToken,
} from '../worker/lib/auth.ts';

const SECRET = 'test-session-secret-0123456789';

afterEach(() => {
  vi.restoreAllMocks();
});

function createFakeKv() {
  const store = new Map<string, string>();
  const putOptions: { key: string; options?: KVNamespacePutOptions }[] = [];
  const deletedKeys: string[] = [];
  const kv = {
    async get(key: string, type?: string) {
      const value = store.get(key);
      if (value === undefined) return null;
      return type === 'json' ? JSON.parse(value) : value;
    },
    async put(key: string, value: string, options?: KVNamespacePutOptions) {
      store.set(key, value);
      putOptions.push({ key, options });
    },
    async delete(key: string) {
      deletedKeys.push(key);
      store.delete(key);
    },
  } as unknown as KVNamespace;
  return { kv, store, putOptions, deletedKeys };
}

describe('session token', () => {
  it('round-trips a valid token', async () => {
    const token = await createSessionToken(SECRET);
    expect(token.split('.')).toHaveLength(2);
    await expect(verifySessionToken(token, SECRET)).resolves.toBe(true);
  });

  it('rejects tampered payload, signature, and wrong secret', async () => {
    const token = await createSessionToken(SECRET);
    const [payload, sig] = token.split('.');
    await expect(verifySessionToken(`tampered.${sig}`, SECRET)).resolves.toBe(false);
    await expect(verifySessionToken(`${payload}.invalidsig`, SECRET)).resolves.toBe(false);
    await expect(verifySessionToken(token, 'another-secret')).resolves.toBe(false);
    await expect(verifySessionToken('no-dot', SECRET)).resolves.toBe(false);
    await expect(verifySessionToken('', SECRET)).resolves.toBe(false);
  });

  it('rejects expired tokens', async () => {
    const t0 = Date.parse('2026-11-25T00:00:00.000Z');
    vi.spyOn(Date, 'now').mockReturnValue(t0);
    const token = await createSessionToken(SECRET);
    vi.spyOn(Date, 'now').mockReturnValue(t0 + 8 * 24 * 60 * 60 * 1000);
    await expect(verifySessionToken(token, SECRET)).resolves.toBe(false);
  });
});

describe('timingSafeEqualString', () => {
  it('matches equal strings only', async () => {
    await expect(timingSafeEqualString('pw', 'pw')).resolves.toBe(true);
    await expect(timingSafeEqualString('pw', 'px')).resolves.toBe(false);
    await expect(timingSafeEqualString('pw', 'pwx')).resolves.toBe(false);
    await expect(timingSafeEqualString('', '')).resolves.toBe(true);
  });
});

describe('session cookies', () => {
  it('adds Secure only on https and clears with Max-Age=0', () => {
    expect(buildSessionCookie('tok', 'https://feedlog.yunyun.page/api/auth/login')).toContain('Secure');
    expect(buildSessionCookie('tok', 'http://localhost:5173/api/auth/login')).not.toContain('Secure');
    expect(buildSessionCookie('tok', 'https://feedlog.yunyun.page/')).toContain('HttpOnly');
    expect(buildClearSessionCookie('https://feedlog.yunyun.page/api/auth/logout')).toContain('Max-Age=0');
  });
});

describe('login rate limit', () => {
  it('blocks after 10 failures, expires after 10m window, and resets on clear', () => {
    const ip = '198.51.100.10';
    const t0 = Date.parse('2026-12-27T00:00:00.000Z');
    vi.spyOn(Date, 'now').mockReturnValue(t0);
    clearLoginFailures(ip);

    expect(checkLoginRateLimit(ip).allowed).toBe(true);
    for (let i = 0; i < 10; i++) recordLoginFailure(ip);
    const blocked = checkLoginRateLimit(ip);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBe(600);

    vi.spyOn(Date, 'now').mockReturnValue(t0 + 10 * 60 * 1000 + 1);
    expect(checkLoginRateLimit(ip).allowed).toBe(true);

    recordLoginFailure(ip);
    clearLoginFailures(ip);
    expect(checkLoginRateLimit(ip).allowed).toBe(true);
  });

  it('enforces KV expirationTtl >= 60 and skips kv.delete when no prior failures exist', async () => {
    const { kv, putOptions, deletedKeys } = createFakeKv();
    const ip = '198.51.100.20';
    const t0 = Date.parse('2026-12-27T01:00:00.000Z');
    vi.spyOn(Date, 'now').mockReturnValue(t0);

    const initial = await checkLoginRateLimitDistributed(ip, kv);
    expect(initial).toEqual({ allowed: true, hasRecord: false });

    await clearLoginFailuresDistributed(ip, kv, false);
    expect(deletedKeys).toHaveLength(0);

    await recordLoginFailureDistributed(ip, kv);
    expect(putOptions[0].options?.expirationTtl).toBe(600);

    // 잠금 윈도우 마지막 10초 내 추가 실패에도 KV 최소 TTL(60초)을 보장한다.
    vi.spyOn(Date, 'now').mockReturnValue(t0 + 9 * 60 * 1000 + 50_000);
    await recordLoginFailureDistributed(ip, kv);
    expect(putOptions[1].options?.expirationTtl).toBe(60);

    const existing = await checkLoginRateLimitDistributed(ip, kv);
    expect(existing.hasRecord).toBe(true);
    await clearLoginFailuresDistributed(ip, kv, true);
    expect(deletedKeys).toEqual([`login_fail:${ip}`]);
  });
});
