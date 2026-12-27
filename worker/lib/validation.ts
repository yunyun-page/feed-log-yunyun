import { isMirroredImage } from '../../shared/media.ts';
import type { PostType } from '../../shared/types.ts';
import { savePostPayloadSchema } from '../../shared/schemas.ts';
import { normalizeExternalUrl } from './urlClean.ts';

export interface ParsedSaveData {
  type: PostType;
  title: string | null;
  body: string;
  linkUrl: string | null;
  linkTitle: string | null;
  linkDescription: string | null;
  linkImage: string | null;
  linkDomain: string | null;
  isPinned: boolean;
  allowDuplicate: boolean;
  tags: string[];
  media: { id: string; alt?: string }[];
}

export type ParseSaveResult =
  | { ok: true; data: ParsedSaveData }
  | { ok: false; error: string };

/** 기존 클라이언트 호환: 비정상 원소를 제거하고 상한을 적용해 Zod에 넘긴다. */
function preprocessRawPayload(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw;
  const source = raw as Record<string, unknown>;
  const next: Record<string, unknown> = { ...source };

  if (Array.isArray(source.tags)) {
    next.tags = source.tags.filter((tag): tag is string => typeof tag === 'string').slice(0, 50);
  }
  if (Array.isArray(source.media)) {
    next.media = source.media
      .filter(
        (item): item is { id: string; alt?: unknown } =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as { id?: unknown }).id === 'string' &&
          (item as { id: string }).id.length > 0
      )
      .map((item) => ({
        id: item.id,
        alt: typeof item.alt === 'string' ? item.alt.slice(0, 180) : undefined,
      }))
      .slice(0, 4);
  }
  return next;
}

export function parseSavePayload(raw: unknown): ParseSaveResult {
  const parsed = savePostPayloadSchema.safeParse(preprocessRawPayload(raw));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: issue?.message || '잘못된 요청 본문입니다.' };
  }
  const data = parsed.data;

  const linkUrl = data.linkUrl ? normalizeExternalUrl(data.linkUrl) : null;
  const linkImage = data.linkImage
    ? isMirroredImage(data.linkImage)
      ? data.linkImage
      : normalizeExternalUrl(data.linkImage)
    : null;
  const body = data.body ?? '';

  // linkDomain은 클라이언트 값을 신뢰하지 않고 linkUrl에서 서버가 직접 도출한다 (표시 위조 방지).
  let linkDomain: string | null = null;
  if (linkUrl) {
    try {
      linkDomain = new URL(linkUrl).hostname.replace(/^www\./, '') || null;
    } catch {
      linkDomain = null;
    }
  }

  const seenMediaIds = new Set<string>();
  const media: { id: string; alt?: string }[] = [];
  for (const item of data.media ?? []) {
    if (seenMediaIds.has(item.id)) continue;
    seenMediaIds.add(item.id);
    media.push({ id: item.id, alt: item.alt });
  }

  return {
    ok: true,
    data: {
      type: data.type,
      title: data.title ?? null,
      body: body || linkUrl || '',
      linkUrl,
      linkTitle: data.linkTitle ?? null,
      linkDescription: data.linkDescription ?? null,
      linkImage,
      linkDomain,
      isPinned: Boolean(data.isPinned),
      allowDuplicate: Boolean(data.allowDuplicate),
      tags: data.tags ?? [],
      media,
    },
  };
}

function ascii(bytes: Uint8Array, start: number, length: number): string {
  return String.fromCharCode(...bytes.subarray(start, start + length));
}

/** 업로드 바이트의 매직 시그니처로 실제 이미지 MIME을 판정한다 (클라이언트 선언값 위조 방지). */
export function detectImageMime(bytes: ArrayBuffer): string | null {
  const b = new Uint8Array(bytes);
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (
    b.length >= 8 &&
    b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 &&
    b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (b.length >= 12 && ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') return 'image/webp';
  if (b.length >= 6 && (ascii(b, 0, 6) === 'GIF87a' || ascii(b, 0, 6) === 'GIF89a')) return 'image/gif';
  if (b.length >= 16 && ascii(b, 4, 4) === 'ftyp') {
    const brand = ascii(b, 8, 4);
    if (brand === 'avif' || brand === 'avis') return 'image/avif';
  }
  return null;
}
