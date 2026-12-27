import type { Context, MiddlewareHandler } from 'hono';
import type { Env } from '../env.d.ts';
import { parseCookieHeader } from './auth.ts';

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

function normalizeEtag(value: string): string {
  return value.trim().replace(/^W\//i, '');
}

function etagMatches(ifNoneMatch: string | undefined, etagValue: string | null): boolean {
  if (!ifNoneMatch || !etagValue) return false;
  const trimmed = ifNoneMatch.trim();
  if (trimmed === '*') return true;
  const target = normalizeEtag(etagValue);
  return trimmed.split(',').some((candidate) => normalizeEtag(candidate) === target);
}

function isCacheableResponse(res: Response): boolean {
  if (!res.ok) return false;
  const cc = res.headers.get('cache-control') ?? '';
  return !/(?:^|,)\s*(?:private|no-store)\b/i.test(cc);
}

export interface EdgeCacheOptions {
  /** 지정한 쿠키가 요청에 포함되면 캐시 조회·저장을 건너뛴다 (세션/개인화 격리). */
  bypassCookieNames?: string[];
}

/**
 * 읽기 전용 공개 응답을 Cache API에 저장/조회한다.
 * - ETag 미들웨어보다 바깥에 배치해 캐시 저장본에 ETag가 포함되게 하고,
 *   히트 시 If-None-Match가 일치하면 바디 재해싱 없이 즉시 304를 반환한다.
 */
export function edgeCache(options: EdgeCacheOptions = {}): MiddlewareHandler<{ Bindings: Env }> {
  const bypass = options.bypassCookieNames ?? [];
  return async (c, next) => {
    const cache = getDefaultCache();
    if (!cache || c.req.method !== 'GET') {
      await next();
      return;
    }
    if (bypass.length > 0) {
      const cookies = parseCookieHeader(c.req.header('cookie'));
      if (bypass.some((name) => name in cookies)) {
        await next();
        return;
      }
    }
    const key = new Request(c.req.url, { method: 'GET' });
    try {
      const hit = await cache.match(key);
      if (hit) {
        if (etagMatches(c.req.header('if-none-match'), hit.headers.get('etag'))) {
          void hit.body?.cancel().catch(() => undefined);
          const headers = new Headers(hit.headers);
          headers.delete('content-length');
          c.res = new Response(null, { status: 304, headers });
          return;
        }
        // Cache API 응답 헤더는 immutable일 수 있어 복사본으로 교체한다 (뒤 미들웨어가 헤더 수정).
        c.res = new Response(hit.body, hit);
        return;
      }
    } catch (err) {
      console.warn('edgeCache match failed:', err);
    }
    await next();
    if (isCacheableResponse(c.res)) {
      const clone = c.res.clone();
      scheduleWait(c, cache.put(key, clone));
    }
  };
}

export const PUBLIC_CACHE_PATHS = [
  '/',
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
