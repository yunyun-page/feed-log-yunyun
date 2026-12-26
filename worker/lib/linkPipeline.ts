import type { LinkPreview } from '../../shared/types.ts';
import { fetchLinkPreview, validateExternalUrl } from './linkPreview.ts';
import { normalizeExternalUrl, sha256Hex } from './urlClean.ts';

const PREVIEW_TTL_SECONDS = 60 * 60 * 24; // 24시간
const inflight = new Map<string, Promise<LinkPreview>>();

function cacheKey(hash: string): string {
  return `preview:v1:${hash}`;
}

/**
 * 링크 프리뷰 파이프라인: 정규화 → SSRF 검증 → KV 캐시 조회 → 인플라이트 병합 → fetch → 캐시 저장.
 */
export async function getCachedLinkPreview(
  rawUrl: string,
  kv?: KVNamespace,
  waitUntil?: (promise: Promise<unknown>) => void
): Promise<LinkPreview> {
  const normalized = normalizeExternalUrl(rawUrl);
  validateExternalUrl(normalized);
  const hash = await sha256Hex(normalized);
  const key = cacheKey(hash);

  if (kv) {
    try {
      const cached = await kv.get<LinkPreview>(key, 'json');
      if (cached && typeof cached.url === 'string' && typeof cached.title === 'string') {
        return cached;
      }
    } catch {
      // 캐시 장애 시 원본 fetch로 폴백
    }
  }

  const pending = inflight.get(key);
  if (pending) return pending;

  const task = (async () => {
    const preview = await fetchLinkPreview(normalized);
    if (kv) {
      const put = kv
        .put(key, JSON.stringify(preview), { expirationTtl: PREVIEW_TTL_SECONDS })
        .catch(() => undefined);
      if (waitUntil) waitUntil(put);
      else await put;
    }
    return preview;
  })();

  inflight.set(key, task);
  try {
    return await task;
  } finally {
    inflight.delete(key);
  }
}
