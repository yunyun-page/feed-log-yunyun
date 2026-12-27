import { validateExternalUrl } from './linkPreview.ts';
import { normalizeExternalUrl } from './urlClean.ts';
import { detectImageMime } from './validation.ts';

const MAX_OG_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
};

async function readLimitedBytes(response: Response, maxBytes: number): Promise<ArrayBuffer | null> {
  if (!response.body) return null;
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }

  if (total === 0) return null;
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged.buffer;
}

/**
 * 외부 OG 이미지를 R2에 미러링해 링크가 죽어도 썸네일이 남도록 보존한다.
 * 실패하면 원본 URL을 그대로 사용한다 (저장 흐름을 막지 않음).
 */
export async function mirrorOgImage(
  bucket: R2Bucket,
  postId: string,
  linkImage: string
): Promise<string> {
  if (!linkImage.startsWith('http://') && !linkImage.startsWith('https://')) return linkImage;
  try {
    let currentUrl = validateExternalUrl(normalizeExternalUrl(linkImage));
    let res: Response | null = null;

    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const attempt = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(5000),
        headers: {
          'User-Agent': 'FeedLogBot/1.0 (+https://feedlog.yunyun.page)',
          Accept: 'image/avif,image/webp,image/png,image/jpeg,image/gif,*/*;q=0.1',
        },
      });
      if (attempt.status >= 300 && attempt.status < 400) {
        const location = attempt.headers.get('location');
        await attempt.body?.cancel().catch(() => undefined);
        if (!location || hop === MAX_REDIRECTS) return linkImage;
        currentUrl = validateExternalUrl(new URL(location, currentUrl).toString());
        continue;
      }
      res = attempt;
      break;
    }

    if (!res || !res.ok) return linkImage;
    const contentType = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    const ext = ALLOWED_IMAGE_TYPES[contentType];
    if (!ext) {
      await res.body?.cancel().catch(() => undefined);
      return linkImage;
    }
    const lengthHeader = Number(res.headers.get('content-length') || '0');
    if (lengthHeader > MAX_OG_IMAGE_BYTES) {
      await res.body?.cancel().catch(() => undefined);
      return linkImage;
    }
    const bytes = await readLimitedBytes(res, MAX_OG_IMAGE_BYTES);
    if (!bytes) return linkImage;
    if (detectImageMime(bytes) !== contentType) return linkImage;

    const now = new Date();
    const yyyy = String(now.getUTCFullYear());
    const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
    const key = `og/${yyyy}/${mm}/${postId}.${ext}`;
    await bucket.put(key, bytes, {
      httpMetadata: {
        contentType,
        cacheControl: 'public, max-age=31536000, immutable',
      },
    });
    return `r2:${key}`;
  } catch (err) {
    console.warn('mirrorOgImage failed:', err);
    return linkImage;
  }
}
