import { normalizeExternalUrl } from './urlClean.ts';
import { detectImageMime } from './validation.ts';

const MAX_OG_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
};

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
  const normalized = normalizeExternalUrl(linkImage);
  try {
    const res = await fetch(normalized, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(5000),
      headers: {
        'User-Agent': 'FeedLogBot/1.0 (+https://feedlog.yunyun.page)',
        Accept: 'image/avif,image/webp,image/png,image/jpeg,image/gif,*/*;q=0.1',
      },
    });
    if (!res.ok) return linkImage;
    const contentType = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    const ext = ALLOWED_IMAGE_TYPES[contentType];
    if (!ext) return linkImage;
    const lengthHeader = Number(res.headers.get('content-length') || '0');
    if (lengthHeader > MAX_OG_IMAGE_BYTES) return linkImage;
    const bytes = await res.arrayBuffer();
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_OG_IMAGE_BYTES) return linkImage;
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
  } catch {
    return linkImage;
  }
}
