import { Hono, type Context } from 'hono';
import { batchPostsSchema, bookmarkImportSchema, bookmarkPatchSchema } from '../../shared/schemas.ts';
import type { Env } from '../env.d.ts';
import {
  addBookmark,
  buildDeviceCookie,
  generateDeviceId,
  getDeviceId,
  importBookmarks,
  listBookmarkItems,
  listBookmarks,
  removeBookmark,
  setBookmarkRead,
} from '../lib/bookmarks.ts';
import { scheduleWait } from '../lib/cache.ts';
import {
  getPostsByIds,
  getPostById,
  listPosts,
  pruneOldViewDedupe,
  recordDailyView,
} from '../lib/posts.ts';
import { getCachedTagsAndStats } from '../lib/tags.ts';
import { buildVisitorHash, getViewDay } from '../lib/views.ts';
import type { AppConfig } from '../../shared/types.ts';

export function getAppConfig(env: Env, requestUrl: string): AppConfig {
  const url = new URL(requestUrl);
  const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  const siteOrigin = (env.SITE_ORIGIN || url.origin).replace(/\/+$/, '');
  const mediaOrigin = isLocal ? '' : (env.MEDIA_PUBLIC_ORIGIN || '').trim().replace(/\/+$/, '');

  return {
    siteOrigin,
    mediaOrigin,
    profile: {
      name: 'FeedLog',
      handle: '@yunyun',
      bio: '기술 노트(Note)와 업계 소식(News)을 실시간 타임라인으로 정리하는 퍼블릭 지식 아카이브',
    },
  };
}

export const publicRoutes = new Hono<{ Bindings: Env }>();

publicRoutes.get('/api/health', async (c) => {
  try {
    await c.env.DB.prepare('SELECT 1').first();
    return c.json({ ok: true, d1: true, r2: Boolean(c.env.MEDIA) });
  } catch (err) {
    console.error(err);
    return c.json({ ok: false, error: '데이터베이스 연결 오류' }, 500);
  }
});

publicRoutes.get('/api/config', (c) => {
  c.header('Cache-Control', 'public, max-age=300');
  return c.json(getAppConfig(c.env, c.req.url));
});

publicRoutes.get('/api/posts', async (c) => {
  const typeParam = c.req.query('type');
  const type = typeParam === 'note' || typeParam === 'news' ? typeParam : 'all';
  const tag = c.req.query('tag');
  const q = c.req.query('q');
  const cursor = c.req.query('cursor');
  const limitRaw = Number(c.req.query('limit') ?? 20);
  const limit = Number.isFinite(limitRaw) ? limitRaw : 20;
  const includeStats = c.req.query('stats') !== '0';
  const sortParam = c.req.query('sort');
  const sort = sortParam === 'views' || sortParam === 'relevance' ? sortParam : 'latest';

  const data = await listPosts(c.env.DB, { type, tag, q, sort, cursor, limit, includeStats });
  c.header('Cache-Control', 'public, max-age=15, stale-while-revalidate=30');
  return c.json(data);
});

// /api/posts/:id 보다 먼저 등록해야 'batch'가 id로 잡히지 않는다.
publicRoutes.post('/api/posts/batch', async (c) => {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    return c.json({ error: 'JSON 본문 파싱에 실패했습니다.' }, 400);
  }
  const parsed = batchPostsSchema.safeParse(raw);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message || '잘못된 요청입니다.' }, 400);
  }
  const items = await getPostsByIds(c.env.DB, parsed.data.ids);
  c.header('Cache-Control', 'private, no-store');
  return c.json({ items });
});

publicRoutes.get('/api/posts/:id', async (c) => {
  const post = await getPostById(c.env.DB, c.req.param('id'));
  if (!post) {
    return c.json({ error: '포스트를 찾을 수 없습니다.' }, 404);
  }
  c.header('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
  return c.json({ item: post });
});

publicRoutes.post('/api/posts/:id/view', async (c) => {
  const id = c.req.param('id');
  const secret = c.env.SESSION_SECRET || new URL(c.req.url).origin;
  const ip = c.req.header('cf-connecting-ip') || 'local';
  const userAgent = c.req.header('user-agent') || '';
  const day = getViewDay();
  const visitorHash = await buildVisitorHash(secret, ip, userAgent, day);

  const result = await recordDailyView(c.env.DB, id, day, visitorHash);
  if (!result) {
    return c.json({ error: '포스트를 찾을 수 없습니다.' }, 404);
  }
  scheduleWait(c, pruneOldViewDedupe(c.env.DB, day));
  // Set-Cookie를 발급하지 않는다 — 일일 해시 중복 집계로 쿠키 없이 동작.
  c.header('Cache-Control', 'private, no-store');
  return c.json(result);
});

publicRoutes.get('/api/tags', async (c) => {
  const data = await getCachedTagsAndStats(c.env.DB, c.env.CACHE, (p) => scheduleWait(c, p));
  c.header('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
  return c.json(data);
});

publicRoutes.get('/api/media/*', async (c) => {
  const key = c.req.path.replace(/^\/api\/media\//, '');
  if (!key) {
    return c.json({ error: '잘못된 미디어 경로입니다.' }, 400);
  }

  const obj = await c.env.MEDIA.get(key);
  if (!obj) {
    return c.json({ error: '이미지를 찾을 수 없습니다.' }, 404);
  }

  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('etag', obj.httpEtag);
  if (!headers.has('cache-control')) {
    headers.set('cache-control', 'public, max-age=31536000, immutable');
  }

  return new Response(obj.body, { headers });
});

function resolveDevice(
  c: Context<{ Bindings: Env }>,
  create: boolean
): { deviceId: string | null; setCookie?: string } {
  const existing = getDeviceId(c.req.header('cookie'));
  if (existing) return { deviceId: existing };
  if (!create) return { deviceId: null };
  const deviceId = generateDeviceId();
  return { deviceId, setCookie: buildDeviceCookie(deviceId, c.req.url) };
}

publicRoutes.get('/api/bookmarks', async (c) => {
  const deviceId = getDeviceId(c.req.header('cookie'));
  c.header('Cache-Control', 'private, no-store');
  if (!deviceId) return c.json({ bookmarks: [], items: [] });
  const data = await listBookmarkItems(c.env.DB, deviceId, getPostsByIds);
  return c.json(data);
});

publicRoutes.post('/api/bookmarks/import', async (c) => {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    return c.json({ error: 'JSON 본문 파싱에 실패했습니다.' }, 400);
  }
  const parsed = bookmarkImportSchema.safeParse(raw);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message || '잘못된 요청입니다.' }, 400);
  }
  const { deviceId, setCookie } = resolveDevice(c, true);
  if (setCookie) c.header('Set-Cookie', setCookie);
  const imported = await importBookmarks(c.env.DB, deviceId!, parsed.data.ids);
  const bookmarks = await listBookmarks(c.env.DB, deviceId!);
  c.header('Cache-Control', 'private, no-store');
  return c.json({ imported, bookmarks });
});

publicRoutes.post('/api/bookmarks/:postId', async (c) => {
  const { deviceId, setCookie } = resolveDevice(c, true);
  if (setCookie) c.header('Set-Cookie', setCookie);
  const result = await addBookmark(c.env.DB, deviceId!, c.req.param('postId'));
  c.header('Cache-Control', 'private, no-store');
  if (result === 'missing-post') {
    return c.json({ error: '포스트를 찾을 수 없습니다.' }, 404);
  }
  return c.json({ bookmarked: true, created: result === 'added' });
});

publicRoutes.delete('/api/bookmarks/:postId', async (c) => {
  const deviceId = getDeviceId(c.req.header('cookie'));
  if (!deviceId) {
    c.header('Cache-Control', 'private, no-store');
    return c.json({ bookmarked: false });
  }
  await removeBookmark(c.env.DB, deviceId, c.req.param('postId'));
  c.header('Cache-Control', 'private, no-store');
  return c.json({ bookmarked: false });
});

publicRoutes.patch('/api/bookmarks/:postId', async (c) => {
  const deviceId = getDeviceId(c.req.header('cookie'));
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    return c.json({ error: 'JSON 본문 파싱에 실패했습니다.' }, 400);
  }
  const parsed = bookmarkPatchSchema.safeParse(raw);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message || '잘못된 요청입니다.' }, 400);
  }
  if (!deviceId) {
    return c.json({ error: '저장함 세션이 없습니다.' }, 404);
  }
  const updated = await setBookmarkRead(c.env.DB, deviceId, c.req.param('postId'), parsed.data.isRead);
  c.header('Cache-Control', 'private, no-store');
  return c.json({ postId: c.req.param('postId'), isRead: parsed.data.isRead, updated });
});
