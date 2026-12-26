import type { MediaPreset } from './types.ts';

const PRESET_PARAMS: Record<MediaPreset, string> = {
  feed: 'width=960,fit=scale-down,quality=80,format=auto,onerror=redirect',
  full: 'width=1600,fit=scale-down,quality=85,format=auto,onerror=redirect',
};

const PASSTHROUGH_MIME_TYPES = new Set(['image/gif', 'image/svg+xml']);

const EXT_MIME_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
  svg: 'image/svg+xml',
};

/**
 * Builds an image delivery URL.
 * - Production (`mediaOrigin` configured): serves through R2 custom domain + Cloudflare Image Transformations
 *   with strictly 2 fixed presets (`feed`, `full`) and GIF passthrough to stay within the $0/month 5,000-transformation limit.
 * - Local dev (`mediaOrigin` empty): falls back to the Worker `/api/media/*` proxy reading local Miniflare R2.
 */
export function buildMediaUrl(
  r2Key: string,
  mimeType: string,
  preset: MediaPreset,
  mediaOrigin?: string
): string {
  const cleanKey = r2Key.replace(/^\/+/, '');
  const cleanOrigin = (mediaOrigin ?? '').trim().replace(/\/+$/, '');

  if (!cleanOrigin) {
    return `/api/media/${cleanKey}`;
  }

  if (PASSTHROUGH_MIME_TYPES.has(mimeType.toLowerCase())) {
    return `${cleanOrigin}/${cleanKey}`;
  }

  return `${cleanOrigin}/cdn-cgi/image/${PRESET_PARAMS[preset]}/${cleanKey}`;
}

/** R2에 미러링된 OG 이미지는 `r2:<key>` 형태로 link_image에 저장된다. */
export const MIRRORED_IMAGE_PREFIX = 'r2:';

export function isMirroredImage(linkImage: string | null | undefined): boolean {
  return Boolean(linkImage && linkImage.startsWith(MIRRORED_IMAGE_PREFIX));
}

export function mimeTypeFromKey(key: string): string {
  const ext = key.split('.').pop()?.toLowerCase() ?? '';
  return EXT_MIME_TYPES[ext] ?? 'image/jpeg';
}

/** link_image 값이 `r2:` 키면 미디어 URL로 변환하고, 외부 URL이면 그대로 돌려준다. */
export function resolveLinkImageUrl(
  linkImage: string | null | undefined,
  mediaOrigin?: string,
  preset: MediaPreset = 'feed'
): string | null {
  if (!linkImage) return null;
  if (linkImage.startsWith(MIRRORED_IMAGE_PREFIX)) {
    const key = linkImage.slice(MIRRORED_IMAGE_PREFIX.length);
    if (!key) return null;
    return buildMediaUrl(key, mimeTypeFromKey(key), preset, mediaOrigin);
  }
  return linkImage;
}
