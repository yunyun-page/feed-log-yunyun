import { Hono, type Context } from 'hono';
import { linkPreviewSchema } from '../../shared/schemas.ts';
import type { Env } from '../env.d.ts';
import {
  buildClearSessionCookie,
  buildSessionCookie,
  checkLoginRateLimitDistributed,
  clearLoginFailuresDistributed,
  createSessionToken,
  isAdminAuthenticated,
  recordLoginFailureDistributed,
  timingSafeEqualString,
} from '../lib/auth.ts';
import { scheduleWait, purgePublicCache } from '../lib/cache.ts';
import { getCachedLinkPreview } from '../lib/linkPipeline.ts';
import {
  deletePost,
  DuplicateLinkError,
  generateId,
  NotFoundError,
  savePost,
  togglePostPin,
} from '../lib/posts.ts';
import { invalidateTagsAndStatsCache } from '../lib/tags.ts';
import { detectImageMime, parseSavePayload } from '../lib/validation.ts';

function invalidatePostCaches(c: Context<{ Bindings: Env }>, postId: string): void {
  purgePublicCache(c, [`/api/posts/${postId}`, `/p/${postId}`, `/og/${postId}.svg`]);
  invalidateTagsAndStatsCache(c.env.CACHE, (p) => scheduleWait(c, p));
}

async function parseJsonBody(
  c: Context<{ Bindings: Env }>,
  errorMessage = 'JSON 본문 파싱에 실패했습니다.'
): Promise<{ ok: true; data: unknown } | { ok: false; response: Response }> {
  try {
    return { ok: true, data: await c.req.json() };
  } catch {
    return { ok: false, response: c.json({ error: errorMessage }, 400) };
  }
}

const ALLOWED_IMAGE_MIME_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
};

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10MB

export const adminRoutes = new Hono<{ Bindings: Env }>();

adminRoutes.get('/api/auth/me', async (c) => {
  const isAdmin = await isAdminAuthenticated(c);
  c.header('Cache-Control', 'private, no-store');
  return c.json({ isAdmin });
});

adminRoutes.post('/api/auth/login', async (c) => {
  const ip = c.req.header('cf-connecting-ip') || 'local';
  const limit = await checkLoginRateLimitDistributed(ip, c.env.CACHE);
  if (!limit.allowed) {
    const retryAfter = limit.retryAfterSec ?? 60;
    c.header('Retry-After', String(retryAfter));
    return c.json(
      { error: `로그인 시도가 너무 많습니다. ${retryAfter}초 후 다시 시도하세요.` },
      429
    );
  }

  const adminPassword = c.env.ADMIN_PASSWORD;
  const sessionSecret = c.env.SESSION_SECRET;
  if (!adminPassword || !sessionSecret) {
    return c.json({ error: '서버에 어드민 비밀번호 또는 세션 시크릿이 설정되지 않았습니다.' }, 503);
  }

  const json = await parseJsonBody(c, '잘못된 요청 형식입니다.');
  if (!json.ok) return json.response;
  const body = (json.data && typeof json.data === 'object' ? json.data : {}) as { password?: string };

  const password = typeof body.password === 'string' ? body.password : '';
  if (!password) {
    return c.json({ error: '비밀번호를 입력해 주세요.' }, 400);
  }
  if (password.length > 256) {
    return c.json({ error: '비밀번호가 너무 깁니다.' }, 400);
  }

  const matches = await timingSafeEqualString(password, adminPassword);
  if (!matches) {
    await recordLoginFailureDistributed(ip, c.env.CACHE);
    return c.json({ error: '비밀번호가 일치하지 않습니다.' }, 401);
  }

  await clearLoginFailuresDistributed(ip, c.env.CACHE, Boolean(limit.hasRecord));
  const token = await createSessionToken(sessionSecret);
  c.header('Set-Cookie', buildSessionCookie(token, c.req.url));
  c.header('Cache-Control', 'private, no-store');
  return c.json({ isAdmin: true });
});

adminRoutes.post('/api/auth/logout', (c) => {
  c.header('Set-Cookie', buildClearSessionCookie(c.req.url));
  c.header('Cache-Control', 'private, no-store');
  return c.json({ isAdmin: false });
});

adminRoutes.use('/api/admin/*', async (c, next) => {
  const authed = await isAdminAuthenticated(c);
  if (!authed) {
    return c.json({ error: '어드민 인증이 필요합니다.' }, 401);
  }
  await next();
});

adminRoutes.post('/api/admin/link-preview', async (c) => {
  const json = await parseJsonBody(c, '잘못된 요청 형식입니다.');
  if (!json.ok) return json.response;
  const parsed = linkPreviewSchema.safeParse(json.data);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message || 'URL을 입력해 주세요.' }, 400);
  }

  try {
    const preview = await getCachedLinkPreview(parsed.data.url, c.env.CACHE, (promise) =>
      scheduleWait(c, promise)
    );
    return c.json({ preview });
  } catch (err) {
    return c.json(
      { error: err instanceof Error ? err.message : '링크 메타데이터를 가져오지 못했습니다.' },
      400
    );
  }
});

adminRoutes.post('/api/admin/media', async (c) => {
  let formData: FormData;
  try {
    formData = await c.req.formData();
  } catch {
    return c.json({ error: '잘못된 업로드 형식입니다.' }, 400);
  }
  const file = formData.get('file');
  if (!(file instanceof File)) {
    return c.json({ error: '업로드할 이미지 파일이 필요합니다.' }, 400);
  }

  const mimeType = file.type.toLowerCase();
  const ext = ALLOWED_IMAGE_MIME_TYPES[mimeType];
  if (!ext) {
    return c.json({ error: 'JPEG, PNG, WebP, GIF, AVIF 이미지 형식만 업로드할 수 있습니다.' }, 400);
  }

  if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
    return c.json({ error: '이미지 크기는 10MB 이하여야 합니다.' }, 400);
  }

  const now = new Date();
  const yyyy = String(now.getUTCFullYear());
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const id = generateId(16);
  const r2Key = `uploads/${yyyy}/${mm}/${id}.${ext}`;
  const alt = typeof formData.get('alt') === 'string' ? String(formData.get('alt')).slice(0, 180) : '';

  const bytes = await file.arrayBuffer();
  if (detectImageMime(bytes) !== mimeType) {
    return c.json({ error: '파일 내용이 선언된 이미지 형식과 일치하지 않습니다.' }, 400);
  }

  await c.env.MEDIA.put(r2Key, bytes, {
    httpMetadata: {
      contentType: mimeType,
      cacheControl: 'public, max-age=31536000, immutable',
    },
  });

  try {
    await c.env.DB.prepare(
      `INSERT INTO post_media (id, post_id, r2_key, mime_type, size_bytes, alt, sort_order)
       VALUES (?, NULL, ?, ?, ?, ?, 0)`
    )
      .bind(id, r2Key, mimeType, file.size, alt)
      .run();
  } catch (err) {
    console.error(err);
    await c.env.MEDIA.delete(r2Key).catch(() => {});
    return c.json({ error: '이미지 메타데이터 저장에 실패했습니다.' }, 500);
  }

  return c.json(
    {
      media: {
        id,
        r2Key,
        mimeType,
        sizeBytes: file.size,
        alt,
        sortOrder: 0,
      },
    },
    201
  );
});

adminRoutes.delete('/api/admin/media/:id', async (c) => {
  const id = c.req.param('id');
  const row = await c.env.DB.prepare(`SELECT id, r2_key AS r2Key FROM post_media WHERE id = ?`)
    .bind(id)
    .first<{ id: string; r2Key: string }>();
  if (!row) {
    return c.json({ error: '미디어를 찾을 수 없습니다.' }, 404);
  }

  await c.env.MEDIA.delete(row.r2Key);
  await c.env.DB.prepare(`DELETE FROM post_media WHERE id = ?`).bind(id).run();
  return c.json({ deleted: true });
});

adminRoutes.post('/api/admin/posts', async (c) => {
  const json = await parseJsonBody(c);
  if (!json.ok) return json.response;

  const parsed = parseSavePayload(json.data);
  if (!parsed.ok) {
    return c.json({ error: parsed.error }, 400);
  }

  try {
    const item = await savePost(c.env.DB, c.env.MEDIA, parsed.data, undefined, {
      allowDuplicate: parsed.data.allowDuplicate,
      mirrorOgImage: true,
    });
    invalidatePostCaches(c, item.id);
    return c.json({ item }, 201);
  } catch (err) {
    if (err instanceof DuplicateLinkError) {
      return c.json(
        { error: err.message, duplicatePostId: err.duplicatePostId },
        409
      );
    }
    console.error(err);
    return c.json({ error: '포스트 저장에 실패했습니다.' }, 500);
  }
});

adminRoutes.patch('/api/admin/posts/:id', async (c) => {
  const json = await parseJsonBody(c);
  if (!json.ok) return json.response;

  const parsed = parseSavePayload(json.data);
  if (!parsed.ok) {
    return c.json({ error: parsed.error }, 400);
  }

  try {
    const item = await savePost(c.env.DB, c.env.MEDIA, parsed.data, c.req.param('id'), {
      allowDuplicate: parsed.data.allowDuplicate,
      mirrorOgImage: true,
    });
    invalidatePostCaches(c, item.id);
    return c.json({ item });
  } catch (err) {
    if (err instanceof DuplicateLinkError) {
      return c.json({ error: err.message, duplicatePostId: err.duplicatePostId }, 409);
    }
    if (err instanceof NotFoundError) {
      return c.json({ error: '포스트를 찾을 수 없습니다.' }, 404);
    }
    console.error(err);
    return c.json({ error: '포스트 수정에 실패했습니다.' }, 500);
  }
});

adminRoutes.post('/api/admin/posts/:id/pin', async (c) => {
  const item = await togglePostPin(c.env.DB, c.req.param('id'));
  if (!item) {
    return c.json({ error: '포스트를 찾을 수 없습니다.' }, 404);
  }
  invalidatePostCaches(c, item.id);
  return c.json({ item });
});

adminRoutes.delete('/api/admin/posts/:id', async (c) => {
  const postId = c.req.param('id');
  const deleted = await deletePost(c.env.DB, c.env.MEDIA, postId);
  if (!deleted) {
    return c.json({ error: '포스트를 찾을 수 없습니다.' }, 404);
  }
  invalidatePostCaches(c, postId);
  return c.json({ deleted: true });
});
