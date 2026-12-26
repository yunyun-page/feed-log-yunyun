import { afterEach, describe, expect, it } from 'vitest';
import app from '../worker/index.ts';
import type { Env } from '../worker/env.d.ts';

interface CacheLike {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
  delete(request: Request): Promise<boolean>;
}

class FakeCache implements CacheLike {
  store = new Map<string, Response>();
  async match(request: Request) {
    const hit = this.store.get(request.url);
    return hit ? hit.clone() : undefined;
  }
  async put(request: Request, response: Response) {
    this.store.set(request.url, response.clone());
  }
  async delete(request: Request) {
    return this.store.delete(request.url);
  }
}

function makeEnv(): Env {
  const stmt = {
    bind() {
      return stmt;
    },
    async first() {
      return { totalCount: 1, noteCount: 1, newsCount: 0, totalViews: 3 };
    },
    async all() {
      return { results: [] };
    },
    async run() {
      return { success: true, meta: { changes: 0 } };
    },
    async raw() {
      return [];
    },
  };
  const db = {
    prepare: () => stmt,
    batch: async () => [],
    exec: async () => ({ success: true }),
    dump: async () => new ArrayBuffer(0),
  };
  return {
    DB: db,
    ASSETS: { fetch: async () => new Response('ok') },
    MEDIA: { get: async () => null, put: async () => ({}), delete: async () => {} },
    ADMIN_PASSWORD: 'pw',
    SESSION_SECRET: 'test-session-secret-0123456789',
    SITE_ORIGIN: 'https://feedlog.yunyun.page',
    MEDIA_PUBLIC_ORIGIN: 'https://feedlog-media.yunyun.page',
  } as unknown as Env;
}

const originalCaches = (globalThis as { caches?: unknown }).caches;

afterEach(() => {
  if (originalCaches === undefined) {
    delete (globalThis as { caches?: unknown }).caches;
  } else {
    (globalThis as { caches?: unknown }).caches = originalCaches;
  }
});

describe('public cache middleware (A2)', () => {
  it('stores an uncompressed response and serves it to clients without gzip', async () => {
    const cache = new FakeCache();
    (globalThis as { caches?: unknown }).caches = { default: cache };
    const env = makeEnv();
    const url = 'https://feedlog.yunyun.page/api/tags';

    const gzipRes = await app.request(url, { headers: { 'accept-encoding': 'gzip' } }, env);
    expect(gzipRes.status).toBe(200);
    expect(gzipRes.headers.get('content-encoding')).toBe('gzip');
    const gzipBytes = new Uint8Array(await gzipRes.arrayBuffer());
    expect(gzipBytes[0]).toBe(0x1f);
    expect(gzipBytes[1]).toBe(0x8b);

    const stored = cache.store.get(url);
    expect(stored).toBeTruthy();
    expect(stored!.headers.get('content-encoding')).toBeNull();

    // 두 번째 요청은 캐시 히트: 비압축 본문이 그대로 내려와야 한다.
    const plainRes = await app.request(url, {}, env);
    expect(plainRes.status).toBe(200);
    expect(plainRes.headers.get('content-encoding')).toBeNull();
    const json = await plainRes.json();
    expect(json).toHaveProperty('tags');
    expect(json).toHaveProperty('stats');
  });

  it('handles cache hits whose headers are immutable', async () => {
    const cache = new FakeCache();
    (globalThis as { caches?: unknown }).caches = { default: cache };
    const env = makeEnv();
    const url = 'https://feedlog.yunyun.page/api/tags';

    const first = await app.request(url, {}, env);
    expect(first.status).toBe(200);
    const stored = cache.store.get(url)!;

    // Cloudflare Cache API 응답처럼 헤더 수정이 불가능한 히트를 재현한다.
    const immutable = new Response(stored.body, stored);
    const realHeaders = immutable.headers;
    Object.defineProperty(immutable, 'headers', {
      value: new Proxy(realHeaders, {
        get(target, prop) {
          if (prop === 'set' || prop === 'append' || prop === 'delete') {
            return () => {
              throw new TypeError('immutable headers');
            };
          }
          const value = Reflect.get(target, prop, target);
          return typeof value === 'function' ? value.bind(target) : value;
        },
      }),
    });
    cache.match = async () => immutable;

    const hit = await app.request(url, {}, env);
    expect(hit.status).toBe(200);
    expect(hit.headers.get('etag')).toBeTruthy();
    expect(hit.headers.get('content-security-policy')).toContain("default-src 'self'");
    expect(await hit.json()).toHaveProperty('tags');
  });

  it('returns 304 for a matching If-None-Match on a cached response', async () => {
    const cache = new FakeCache();
    (globalThis as { caches?: unknown }).caches = { default: cache };
    const env = makeEnv();
    const url = 'https://feedlog.yunyun.page/api/tags';

    const first = await app.request(url, {}, env);
    const etag = first.headers.get('etag');
    expect(etag).toBeTruthy();

    const second = await app.request(url, { headers: { 'if-none-match': etag! } }, env);
    expect(second.status).toBe(304);
    expect(await second.text()).toBe('');
  });
});
