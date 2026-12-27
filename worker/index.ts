import { Hono } from 'hono';
import { etag } from 'hono/etag';
import type { Env } from './env.d.ts';
import { edgeCache } from './lib/cache.ts';
import { securityHeaders } from './middleware/security.ts';
import { adminRoutes } from './routes/admin.ts';
import { feedRoutes } from './routes/feed.ts';
import { publicRoutes } from './routes/public.ts';
import { seoRoutes } from './routes/seo.ts';

const app = new Hono<{ Bindings: Env }>();

app.onError((err, c) => {
  console.error(err);
  if (c.req.path.startsWith('/api/')) {
    return c.json({ error: '서버 내부 오류가 발생했습니다.' }, 500);
  }
  return c.text('Internal Server Error', 500);
});

app.use('*', securityHeaders());

// 읽기 전용 공개 응답: Cache API(히트 시 바디 재해싱 없이 즉시 304) → ETag(미스 시 생성) 순으로 감싼다.
// 압축은 Worker에서 하지 않는다 — Cloudflare 엣지가 클라이언트 Accept-Encoding에 맞춰 자동 압축한다.
for (const path of ['/api/tags', '/api/posts/:id', '/rss.xml', '/sitemap.xml', '/export.json', '/export.opml', '/tags/*', '/og/*']) {
  app.use(path, edgeCache());
  app.use(path, etag());
}

const sessionBypassCache = edgeCache({ bypassCookieNames: ['feedlog_session', 'feedlog_device'] });
for (const path of ['/', '/p/:id']) {
  app.use(path, sessionBypassCache);
  app.use(path, etag());
}

app.route('/', publicRoutes);
app.route('/', adminRoutes);
app.route('/', feedRoutes);
app.route('/', seoRoutes);

app.all('/api/*', (c) => {
  return c.json({ error: '요청한 API를 찾을 수 없습니다.' }, 404);
});

// SPA 셸을 200으로 서빙해야 하는 앱 라우트 (wrangler.jsonc의 run_worker_first와 함께 유지)
// '/'와 '/p/:id'는 상위 seoRoutes가 직접 처리하므로 중첩 '/p/a/b' 등은 404로 내려간다.
const APP_ROUTE_PATHS = new Set(['/admin', '/privacy', '/terms']);
const APP_ROUTE_PREFIXES = ['/admin/'];

function isAppRoutePath(path: string): boolean {
  const normalized = path.length > 1 ? path.replace(/\/+$/, '') : path;
  return (
    APP_ROUTE_PATHS.has(normalized) ||
    APP_ROUTE_PREFIXES.some((prefix) => normalized.startsWith(prefix))
  );
}

app.all('*', async (c) => {
  const path = c.req.path;
  const isNavigation = c.req.method === 'GET' || c.req.method === 'HEAD';

  // 앱 라우트는 항상 SPA 셸(index.html)을 200으로 서빙한다.
  // not_found_handling이 404-page이므로 딥링크는 셸을 직접 가져와야 한다.
  if (isNavigation && isAppRoutePath(path)) {
    return c.env.ASSETS.fetch(new Request(new URL('/', c.req.url).toString(), c.req.raw));
  }

  const res = await c.env.ASSETS.fetch(c.req.raw);
  const isHtml = (res.headers.get('content-type') ?? '').includes('text/html');
  // 방어적 처리: 정적 404.html이 아닌 SPA 폴백 HTML이 200으로 오면 404 상태를 부여한다.
  if (isHtml && res.status === 200) {
    if (c.req.method === 'GET') {
      return new Response(res.body, { status: 404, headers: res.headers });
    }
    return new Response(null, { status: 404, headers: res.headers });
  }
  return res;
});

export default app;
