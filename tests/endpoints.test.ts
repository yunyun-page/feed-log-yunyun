import { describe, expect, it } from 'vitest';
import app from '../worker/index.ts';
import { createSessionToken } from '../worker/lib/auth.ts';
import type { Env } from '../worker/env.d.ts';

interface FakeResult {
  first?: unknown;
  all?: unknown;
  changes?: number;
}

type DbHandler = (sql: string, args: unknown[]) => FakeResult;

function createMockDb(handler: DbHandler) {
  const calls: { sql: string; args: unknown[] }[] = [];
  function makeStmt(sql: string) {
    let bound: unknown[] = [];
    const stmt = {
      bind(...args: unknown[]) {
        bound = args;
        return stmt;
      },
      async first() {
        calls.push({ sql, args: bound });
        return handler(sql, bound).first ?? null;
      },
      async all() {
        calls.push({ sql, args: bound });
        return handler(sql, bound).all ?? { results: [] };
      },
      async run() {
        calls.push({ sql, args: bound });
        const result = handler(sql, bound);
        return { success: true, meta: { changes: result.changes ?? 1 } };
      },
      async raw() {
        return [];
      },
    };
    return stmt;
  }
  const db = {
    prepare: (sql: string) => makeStmt(sql),
    batch: async (stmts: unknown[]) => stmts.map(() => ({ success: true, results: [], meta: {} })),
    exec: async () => ({ success: true }),
    dump: async () => new ArrayBuffer(0),
  };
  return { db: db as unknown as D1Database, calls };
}

const POST_ROW = {
  id: 'post001',
  type: 'note',
  title: '테스트 노트',
  body: '본문',
  linkUrl: null,
  linkTitle: null,
  linkDescription: null,
  linkImage: null,
  linkDomain: null,
  isPinned: 0,
  viewCount: 3,
  createdAt: '2026-11-25T00:00:00.000Z',
  updatedAt: '2026-11-25T00:00:00.000Z',
};

function defaultHandler(sql: string): FakeResult {
  if (sql.includes('COUNT(*) AS totalCount')) {
    return { first: { totalCount: 1, noteCount: 1, newsCount: 0, totalViews: 7 } };
  }
  if (sql.includes('COUNT(DISTINCT tag_id)')) {
    return { first: { tagCount: 2 } };
  }
  if (sql.includes('FROM posts p')) {
    return { all: { results: [POST_ROW] } };
  }
  if (sql.includes('FROM posts WHERE id IN')) {
    return { all: { results: [POST_ROW] } };
  }
  if (sql.includes('FROM posts WHERE id = ?')) {
    return { first: POST_ROW };
  }
  if (sql.includes('FROM tags t')) {
    return {
      all: {
        results: [
          {
            id: 1,
            name: 'AI',
            slug: 'ai',
            postCount: 2,
            totalViews: 10,
            createdAt: '2026-11-20T00:00:00.000Z',
            lastUsedAt: '2026-11-24T00:00:00.000Z',
          },
        ],
      },
    };
  }
  if (sql.includes('FROM post_tags pt') || sql.includes('FROM post_media')) {
    return { all: { results: [] } };
  }
  return {};
}

function makeEnv(handler: DbHandler = defaultHandler, overrides: Partial<Env> = {}) {
  const { db, calls } = createMockDb(handler);
  const env = {
    DB: db,
    ASSETS: {
      fetch: async () =>
        new Response('<!doctype html><html><head><title>FeedLog</title></head><body></body></html>', {
          headers: { 'content-type': 'text/html; charset=utf-8' },
        }),
    },
    MEDIA: {
      get: async (key: string) =>
        key === 'uploads/2026/11/pic.png'
          ? {
              body: 'fake-png-bytes',
              httpEtag: '"etag1"',
              writeHttpMetadata(headers: Headers) {
                headers.set('content-type', 'image/png');
              },
            }
          : null,
      put: async () => ({}),
      delete: async () => {},
    },
    ADMIN_PASSWORD: 'correct-password',
    SESSION_SECRET: 'test-session-secret-0123456789',
    SITE_ORIGIN: 'https://feedlog.yunyun.page',
    MEDIA_PUBLIC_ORIGIN: 'https://feedlog-media.yunyun.page',
    ...overrides,
  } as unknown as Env;
  return { env, calls };
}

describe('security headers middleware', () => {
  it('applies CSP and related headers to API responses', async () => {
    const { env } = makeEnv();
    const res = await app.request('http://localhost/api/config', {}, env);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-security-policy')).toContain("default-src 'self'");
    // 플로팅 허브 스크립트 제거: 외부 스크립트/fetch 허용 없이 인라인 테마 해시만 허용
    expect(res.headers.get('content-security-policy')).toContain("script-src 'self' 'sha256-");
    expect(res.headers.get('content-security-policy')).toContain("connect-src 'self';");
    expect(res.headers.get('content-security-policy')).not.toContain('https://yunyun.page');
    // 윤윤 허브 로고 이미지는 img-src https 허용 범위에서 로드된다
    expect(res.headers.get('content-security-policy')).toContain("img-src 'self' https:");
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('x-frame-options')).toBe('DENY');
    expect(res.headers.get('strict-transport-security')).toContain('max-age=');
  });
});

describe('GET /api/config', () => {
  it('returns site config with empty mediaOrigin on localhost', async () => {
    const { env } = makeEnv();
    const res = await app.request('http://localhost/api/config', {}, env);
    const body = (await res.json()) as { siteOrigin: string; mediaOrigin: string; profile: { name: string } };
    expect(body.profile.name).toBe('FeedLog');
    expect(body.siteOrigin).toBe('https://feedlog.yunyun.page');
    expect(body.mediaOrigin).toBe('');
  });
});

describe('GET /api/health', () => {
  it('sanitizes DB error details', async () => {
    const { env } = makeEnv(() => {
      throw new Error('sensitive-connection-string-detail');
    });
    const res = await app.request('http://localhost/api/health', {}, env);
    expect(res.status).toBe(500);
    const body = (await res.json()) as { ok: boolean; error: string };
    expect(body.ok).toBe(false);
    expect(body.error).not.toContain('sensitive-connection-string-detail');
  });
});

describe('auth endpoints', () => {
  it('reports isAdmin from a valid session cookie only', async () => {
    const { env } = makeEnv();
    const anon = await app.request('http://localhost/api/auth/me', {}, env);
    expect((await anon.json()) as { isAdmin: boolean }).toEqual({ isAdmin: false });

    const bad = await app.request(
      'http://localhost/api/auth/me',
      { headers: { cookie: 'feedlog_session=bad' } },
      env
    );
    expect((await bad.json()) as { isAdmin: boolean }).toEqual({ isAdmin: false });

    const token = await createSessionToken('test-session-secret-0123456789');
    const noSecretEnv = makeEnv(defaultHandler, { SESSION_SECRET: undefined }).env;
    const noSecret = await app.request(
      'http://localhost/api/auth/me',
      { headers: { cookie: `feedlog_session=${token}` } },
      noSecretEnv
    );
    expect((await noSecret.json()) as { isAdmin: boolean }).toEqual({ isAdmin: false });

    const authed = await app.request(
      'http://localhost/api/auth/me',
      { headers: { cookie: `feedlog_session=${token}` } },
      env
    );
    expect((await authed.json()) as { isAdmin: boolean }).toEqual({ isAdmin: true });
  });

  it('rejects wrong password with 401 and accepts correct with a session cookie', async () => {
    const { env } = makeEnv();
    const wrong = await app.request(
      'http://localhost/api/auth/login',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.201' },
        body: JSON.stringify({ password: 'nope' }),
      },
      env
    );
    expect(wrong.status).toBe(401);

    const right = await app.request(
      'http://localhost/api/auth/login',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.202' },
        body: JSON.stringify({ password: 'correct-password' }),
      },
      env
    );
    expect(right.status).toBe(200);
    expect(right.headers.get('set-cookie')).toContain('feedlog_session=');
    expect((await right.json()) as { isAdmin: boolean }).toEqual({ isAdmin: true });
  });

  it('returns 503 when server secrets are not configured', async () => {
    const { env } = makeEnv(defaultHandler, { ADMIN_PASSWORD: undefined, SESSION_SECRET: undefined });
    const res = await app.request(
      'http://localhost/api/auth/login',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.203' },
        body: JSON.stringify({ password: 'whatever' }),
      },
      env
    );
    expect(res.status).toBe(503);
  });
});

describe('admin guard middleware', () => {
  it('blocks unauthenticated admin routes with 401 JSON', async () => {
    const { env } = makeEnv();
    const preview = await app.request(
      'http://localhost/api/admin/link-preview',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url: 'https://example.com' }),
      },
      env
    );
    expect(preview.status).toBe(401);

    const del = await app.request('http://localhost/api/admin/media/xyz', { method: 'DELETE' }, env);
    expect(del.status).toBe(401);
  });
});

describe('GET /api/posts', () => {
  it('returns hydrated items with stats by default', async () => {
    const { env } = makeEnv();
    const res = await app.request('http://localhost/api/posts', {}, env);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { items: { id: string }[]; stats: { totalCount: number } };
    expect(body.items).toHaveLength(1);
    expect(body.items[0].id).toBe('post001');
    expect(body.stats.totalCount).toBe(1);
  });

  it('skips stats queries when stats=0', async () => {
    const { env, calls } = makeEnv();
    const res = await app.request('http://localhost/api/posts?stats=0', {}, env);
    expect(res.status).toBe(200);
    expect(calls.some((c) => c.sql.includes('COUNT(*) AS totalCount'))).toBe(false);
    const body = (await res.json()) as { stats: { totalCount: number } };
    expect(body.stats.totalCount).toBe(0);
  });

  it('returns 404 JSON for a missing post detail', async () => {
    const { env } = makeEnv(() => ({}));
    const res = await app.request('http://localhost/api/posts/missing-id', {}, env);
    expect(res.status).toBe(404);
    expect((await res.json()) as { error: string }).toEqual({ error: '포스트를 찾을 수 없습니다.' });
  });
});

describe('GET /api/tags', () => {
  it('returns ranked tags with stats', async () => {
    const { env } = makeEnv();
    const res = await app.request('http://localhost/api/tags', {}, env);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { tags: { slug: string }[]; stats: { totalCount: number } };
    expect(body.tags[0].slug).toBe('ai');
    expect(body.stats.totalCount).toBe(1);
  });
});

describe('GET /api/media/*', () => {
  it('serves stored media with immutable cache headers', async () => {
    const { env } = makeEnv();
    const res = await app.request('http://localhost/api/media/uploads/2026/11/pic.png', {}, env);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('image/png');
    expect(res.headers.get('cache-control')).toContain('immutable');
    await expect(res.text()).resolves.toBe('fake-png-bytes');
  });

  it('returns 404 JSON for missing media', async () => {
    const { env } = makeEnv();
    const res = await app.request('http://localhost/api/media/uploads/2026/11/none.png', {}, env);
    expect(res.status).toBe(404);
    expect(res.headers.get('content-type')).toContain('application/json');
  });
});

describe('POST /api/posts/:id/view', () => {
  it('counts once per daily visitor hash without issuing a Set-Cookie', async () => {
    let currentViewCount = 3;
    const seenVisitors = new Set<string>();
    const { env } = makeEnv((sql, args) => {
      if (sql.includes('INSERT OR IGNORE INTO post_view_dedupe')) {
        const key = `${String(args[0])}|${String(args[1])}|${String(args[2])}`;
        if (seenVisitors.has(key)) return { changes: 0 };
        seenVisitors.add(key);
        return { changes: 1 };
      }
      if (sql.includes('UPDATE posts SET view_count')) {
        currentViewCount += 1;
        return { first: { viewCount: currentViewCount } };
      }
      if (sql.includes('SELECT view_count AS viewCount FROM posts')) {
        return { first: { viewCount: currentViewCount } };
      }
      if (sql.includes('FROM posts') && sql.includes('WHERE id')) {
        return { first: { ...POST_ROW, viewCount: currentViewCount } };
      }
      return defaultHandler(sql);
    });

    const first = await app.request(
      'http://localhost/api/posts/post001/view',
      { method: 'POST', headers: { 'cf-connecting-ip': '203.0.113.10', 'user-agent': 'agent-a' } },
      env
    );
    expect(first.status).toBe(200);
    expect((await first.json()) as { viewCount: number; counted: boolean }).toEqual({
      viewCount: 4,
      counted: true,
    });
    expect(first.headers.get('set-cookie')).toBeNull();

    const repeat = await app.request(
      'http://localhost/api/posts/post001/view',
      { method: 'POST', headers: { 'cf-connecting-ip': '203.0.113.10', 'user-agent': 'agent-a' } },
      env
    );
    expect(repeat.status).toBe(200);
    expect((await repeat.json()) as { viewCount: number; counted: boolean }).toEqual({
      viewCount: 4,
      counted: false,
    });

    const otherVisitor = await app.request(
      'http://localhost/api/posts/post001/view',
      { method: 'POST', headers: { 'cf-connecting-ip': '203.0.113.11', 'user-agent': 'agent-b' } },
      env
    );
    expect((await otherVisitor.json()) as { viewCount: number; counted: boolean }).toEqual({
      viewCount: 5,
      counted: true,
    });
    expect(currentViewCount).toBe(5);
  });

  it('returns 404 JSON for a missing post', async () => {
    const { env } = makeEnv(() => ({}));
    const res = await app.request('http://localhost/api/posts/missing/view', { method: 'POST' }, env);
    expect(res.status).toBe(404);
    expect(((await res.json()) as { error: string }).error).toBeTruthy();
  });
});

describe('admin post validation', () => {
  it('rejects invalid payloads with 400 before touching the DB', async () => {
    const { env, calls } = makeEnv();
    const token = await createSessionToken('test-session-secret-0123456789');
    const res = await app.request(
      'http://localhost/api/admin/posts',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: `feedlog_session=${token}` },
        body: JSON.stringify({ type: 'news', body: '', linkUrl: 'javascript:alert(1)' }),
      },
      env
    );
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toBeTruthy();
    expect(calls).toHaveLength(0);
  });

  it('allows updating a post that already holds a mirrored r2:og image', async () => {
    const { env } = makeEnv((sql) => {
      if (sql.includes('SELECT id, link_image AS linkImage FROM posts')) {
        return { first: { id: 'post001', linkImage: 'r2:og/2026/12/post001.webp' } };
      }
      if (sql.includes('FROM posts WHERE id = ?')) {
        return { first: { ...POST_ROW, linkImage: 'r2:og/2026/12/post001.webp' } };
      }
      return defaultHandler(sql);
    });
    const token = await createSessionToken('test-session-secret-0123456789');
    const res = await app.request(
      'http://localhost/api/admin/posts/post001',
      {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', cookie: `feedlog_session=${token}` },
        body: JSON.stringify({
          type: 'news',
          body: '미러 이미지 유지 수정',
          linkUrl: 'https://example.com/news',
          linkImage: 'r2:og/2026/12/post001.webp',
          tags: [],
          media: [],
        }),
      },
      env
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { item: { linkImage: string } };
    expect(body.item.linkImage).toBe('r2:og/2026/12/post001.webp');
  });
});

describe('login rate limiting', () => {
  it('returns 429 after repeated failures from the same IP', async () => {
    const { env } = makeEnv();
    const ip = '203.0.113.250';
    for (let i = 0; i < 10; i++) {
      const res = await app.request(
        'http://localhost/api/auth/login',
        {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip },
          body: JSON.stringify({ password: `wrong-${i}` }),
        },
        env
      );
      expect(res.status).toBe(401);
    }
    const limited = await app.request(
      'http://localhost/api/auth/login',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip },
        body: JSON.stringify({ password: 'correct-password' }),
      },
      env
    );
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get('retry-after'))).toBeGreaterThan(0);
  });
});

describe('unknown API routes', () => {
  it('returns JSON 404 instead of the SPA HTML fallback', async () => {
    const { env } = makeEnv();
    const res = await app.request('http://localhost/api/does-not-exist', {}, env);
    expect(res.status).toBe(404);
    expect(res.headers.get('content-type')).toContain('application/json');
    expect(((await res.json()) as { error: string }).error).toBeTruthy();
  });
});

describe('POST /api/posts/batch (A4)', () => {
  it('returns hydrated posts for requested ids and validates input', async () => {
    const { env } = makeEnv();
    const ok = await app.request(
      'http://localhost/api/posts/batch',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ids: ['post001'] }),
      },
      env
    );
    expect(ok.status).toBe(200);
    const body = (await ok.json()) as { items: { id: string }[] };
    expect(body.items[0].id).toBe('post001');

    const tooMany = await app.request(
      'http://localhost/api/posts/batch',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ids: Array.from({ length: 51 }, (_, i) => `p${i}`) }),
      },
      env
    );
    expect(tooMany.status).toBe(400);

    const invalid = await app.request(
      'http://localhost/api/posts/batch',
      { method: 'POST', headers: { 'content-type': 'application/json' }, body: 'not-json' },
      env
    );
    expect(invalid.status).toBe(400);
  });
});

describe('GET / (C2 bootstrap 주입)', () => {
  it('injects bootstrap template data into the SPA shell', async () => {
    const { env } = makeEnv();
    const res = await app.request('https://feedlog.yunyun.page/', {}, env);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('<template id="bootstrap-data">');
    expect(html).toContain('"profile":{"name":"FeedLog"');
    expect(html).toContain('"items":[{"id":"post001"');
  });

  it('falls back to the raw asset response when DB fails', async () => {
    const { env } = makeEnv(() => {
      throw new Error('db down');
    });
    const res = await app.request('https://feedlog.yunyun.page/', {}, env);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('<html>');
    expect(html).not.toContain('bootstrap-data');
  });
});

describe('export and per-tag RSS (B1)', () => {
  function exportHandler(sql: string): FakeResult {
    if (sql.includes('FROM posts ORDER BY created_at') || sql.includes('WHERE link_url IS NOT NULL')) {
      return { all: { results: [{ ...POST_ROW, linkUrl: 'https://example.com/a' }] } };
    }
    return defaultHandler(sql);
  }

  it('serves full JSON export as an attachment', async () => {
    const { env } = makeEnv(exportHandler);
    const res = await app.request('https://feedlog.yunyun.page/export.json', {}, env);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-disposition')).toContain('attachment');
    const body = (await res.json()) as {
      version: number;
      posts: { id: string }[];
      tags: unknown[];
      stats: { totalCount: number };
    };
    expect(body.version).toBe(1);
    expect(body.posts[0].id).toBe('post001');
    expect(body.tags).toHaveLength(1);
    expect(body.stats.totalCount).toBe(1);
  });

  it('serves OPML export', async () => {
    const { env } = makeEnv(exportHandler);
    const res = await app.request('https://feedlog.yunyun.page/export.opml', {}, env);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/x-opml');
    const xml = await res.text();
    expect(xml).toContain('<opml version="2.0">');
    expect(xml).toContain('https://example.com/a');
  });
});

describe('RSS feeds', () => {
  it('serves default RSS with the post permalink', async () => {
    const { env } = makeEnv();
    const res = await app.request('http://localhost/rss.xml', {}, env);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/rss+xml');
    const xml = await res.text();
    expect(xml).toContain('https://feedlog.yunyun.page/p/post001');
    expect(xml).toContain('테스트 노트');
  });

  it('serves per-tag RSS and typed RSS', async () => {
    const { env } = makeEnv();
    const tagRes = await app.request('https://feedlog.yunyun.page/tags/ai/rss.xml', {}, env);
    expect(tagRes.status).toBe(200);
    expect(tagRes.headers.get('content-type')).toContain('application/rss+xml');
    const tagXml = await tagRes.text();
    expect(tagXml).toContain('#ai');
    expect(tagXml).toContain('/tags/ai/rss.xml');

    const typedRes = await app.request(
      'https://feedlog.yunyun.page/rss.xml?type=news&limit=5',
      {},
      env
    );
    expect(typedRes.status).toBe(200);
    const typedXml = await typedRes.text();
    expect(typedXml).toContain('FeedLog (@yunyun) — News');
    expect(typedXml).toContain('type=news');
  });
});

describe('/api/bookmarks endpoints', () => {
  const deviceId = 'b'.repeat(32);

  it('handles GET, POST, PATCH, and DELETE flows with device cookie', async () => {
    const { env } = makeEnv((sql) => {
      if (sql.includes('FROM bookmarks') && sql.includes('ORDER BY')) {
        return { all: { results: [{ postId: 'post001', isRead: 0, createdAt: POST_ROW.createdAt }] } };
      }
      if (sql.includes('INSERT OR IGNORE INTO bookmarks')) return { run: { changes: 1 } };
      if (sql.includes('UPDATE bookmarks SET is_read = ?')) return { run: { changes: 1 } };
      if (sql.includes('DELETE FROM bookmarks')) return { run: { changes: 1 } };
      return defaultHandler(sql);
    });

    const empty = await app.request('http://localhost/api/bookmarks', {}, env);
    expect(empty.status).toBe(200);
    expect(await empty.json()).toEqual({ bookmarks: [], items: [] });

    const created = await app.request(
      'http://localhost/api/bookmarks/post001',
      { method: 'POST' },
      env
    );
    expect(created.status).toBe(200);
    expect(created.headers.get('set-cookie')).toContain('feedlog_device=');
    expect(await created.json()).toEqual({ bookmarked: true, created: true });

    const list = await app.request(
      'http://localhost/api/bookmarks',
      { headers: { cookie: `feedlog_device=${deviceId}` } },
      env
    );
    expect(list.status).toBe(200);
    const listBody = (await list.json()) as { bookmarks: { postId: string }[]; items: { id: string }[] };
    expect(listBody.bookmarks[0].postId).toBe('post001');
    expect(listBody.items[0].id).toBe('post001');

    const badPatch = await app.request(
      'http://localhost/api/bookmarks/post001',
      {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', cookie: `feedlog_device=${deviceId}` },
        body: JSON.stringify({ isRead: 'yes' }),
      },
      env
    );
    expect(badPatch.status).toBe(400);

    const patch = await app.request(
      'http://localhost/api/bookmarks/post001',
      {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', cookie: `feedlog_device=${deviceId}` },
        body: JSON.stringify({ isRead: true }),
      },
      env
    );
    expect(patch.status).toBe(200);
    expect(await patch.json()).toEqual({ postId: 'post001', isRead: true, updated: true });

    const removed = await app.request(
      'http://localhost/api/bookmarks/post001',
      { method: 'DELETE', headers: { cookie: `feedlog_device=${deviceId}` } },
      env
    );
    expect(removed.status).toBe(200);
    expect(await removed.json()).toEqual({ bookmarked: false });
  });
});

describe('duplicate link guard (A5)', () => {
  it('returns 409 with the existing post id unless allowDuplicate is set', async () => {
    const { env } = makeEnv((sql) => {
      if (sql.includes('OR link_url = ?')) {
        return { first: { id: 'existing123' } };
      }
      if (sql.includes('FROM posts WHERE id = ?')) {
        return { first: { ...POST_ROW, id: 'newpost001', body: '중복 링크 테스트' } };
      }
      return defaultHandler(sql);
    });
    const token = await createSessionToken('test-session-secret-0123456789');
    const headers = { 'content-type': 'application/json', cookie: `feedlog_session=${token}` };
    const payload = {
      type: 'news',
      body: '중복 링크 테스트',
      linkUrl: 'https://example.com/dup',
      tags: [],
      media: [],
    };

    const conflict = await app.request(
      'http://localhost/api/admin/posts',
      { method: 'POST', headers, body: JSON.stringify(payload) },
      env
    );
    expect(conflict.status).toBe(409);
    expect(await conflict.json()).toMatchObject({ duplicatePostId: 'existing123' });

    const forced = await app.request(
      'http://localhost/api/admin/posts',
      { method: 'POST', headers, body: JSON.stringify({ ...payload, allowDuplicate: true }) },
      env
    );
    expect(forced.status).toBe(201);
  });
});

describe('GET /og/:id.svg (B5 동적 공유 카드)', () => {
  it('returns an SVG card for an existing post', async () => {
    const seenIds: unknown[] = [];
    const { env } = makeEnv((sql, args) => {
      if (sql.includes('FROM posts WHERE id = ?')) {
        seenIds.push(args[0]);
        return { first: args[0] === 'post001' ? POST_ROW : null };
      }
      return defaultHandler(sql);
    });
    const res = await app.request('https://feedlog.yunyun.page/og/post001.svg', {}, env);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('image/svg+xml');
    const svg = await res.text();
    expect(svg).toContain('<svg');
    expect(svg).toContain('테스트 노트');
    expect(svg).toContain('NOTE');
    expect(seenIds).toEqual(['post001']);
  });

  it('returns 404 for a missing post', async () => {
    const { env } = makeEnv((sql) => {
      if (sql.includes('FROM posts WHERE id = ?')) return { first: null };
      return defaultHandler(sql);
    });
    const res = await app.request('https://feedlog.yunyun.page/og/missing.svg', {}, env);
    expect(res.status).toBe(404);
  });
});
