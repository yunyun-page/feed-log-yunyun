import type { Context, MiddlewareHandler } from 'hono';
import type { Env } from '../env.d.ts';

/** Cloudflare Cache API는 로컬/테스트(Node) 환경에 없을 수 있어 안전하게 감싼다. */
interface CacheLike {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
  delete(request: Request): Promise<boolean>;
}

function getDefaultCache(): CacheLike | null {
  const globalCaches = (globalThis as { caches?: { default?: CacheLike } }).caches;
  return globalCaches?.default ?? null;
}

export function scheduleWait(c: Context, promise: Promise<unknown>): void {
  const safe = promise.catch(() => undefined);
  try {
    c.executionCtx.waitUntil(safe);
  } catch {
    // 테스트/비Worker 환경에는 executionCtx가 없을 수 있다.
    void safe;
  }
}

/**
 * 읽기 전용 공개 응답을 Cache API에 저장/조회한다.
 * SWR은 Cache API가 지원하지 않으므로 Cache-Control(max-age)에 맡기고, 발행/수정 시 purgePublicCache로 삭제한다.
 */
export function edgeCache(): MiddlewareHandler<{ Bindings: Env }> {
  return async (c, next) => {
    const cache = getDefaultCache();
    if (!cache || c.req.method !== 'GET') {
      await next();
      return;
    }
    const key = new Request(c.req.url, { method: 'GET' });
    try {
      const hit = await cache.match(key);
      if (hit) {
        // Cache API 응답 헤더는 immutable일 수 있어 복사본으로 교체한다 (뒤 미들웨어가 헤더 수정).
        c.res = new Response(hit.body, hit);
        return;
      }
    } catch {
      // 캐시 조회 실패는 무시하고 원본 응답을 처리한다.
    }
    await next();
    if (c.res.ok) {
      const clone = c.res.clone();
      scheduleWait(c, cache.put(key, clone));
    }
  };
}

export const PUBLIC_CACHE_PATHS = [
  '/api/tags',
  '/rss.xml',
  '/sitemap.xml',
  '/export.json',
  '/export.opml',
];

/** 발행/수정/삭제 후 공개 캐시 키를 삭제한다 (Cache-Tag 무효화의 로컬 대응). */
export function purgePublicCache(c: Context<{ Bindings: Env }>, extraPaths: string[] = []): void {
  const cache = getDefaultCache();
  if (!cache) return;
  const origin = new URL(c.req.url).origin;
  const paths = [...new Set([...PUBLIC_CACHE_PATHS, ...extraPaths])];
  const tasks = paths.map((path) => {
    try {
      return cache.delete(new Request(new URL(path, origin).toString(), { method: 'GET' }));
    } catch {
      return Promise.resolve(false);
    }
  });
  scheduleWait(c, Promise.allSettled(tasks));
}
