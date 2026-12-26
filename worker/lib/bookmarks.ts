import type { BookmarkRecord, PostItem } from '../../shared/types.ts';
import { parseCookieHeader } from './auth.ts';

export const DEVICE_COOKIE_NAME = 'feedlog_device';
export const DEVICE_COOKIE_TTL_SECONDS = 60 * 60 * 24 * 365; // 1년
const DEVICE_ID_RE = /^[a-f0-9]{32}$/;

export function isValidDeviceId(value: string | undefined | null): value is string {
  return Boolean(value && DEVICE_ID_RE.test(value));
}

export function getDeviceId(cookieHeader: string | undefined): string | null {
  const cookies = parseCookieHeader(cookieHeader);
  const value = cookies[DEVICE_COOKIE_NAME];
  return isValidDeviceId(value) ? value : null;
}

export function generateDeviceId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function buildDeviceCookie(deviceId: string, requestUrl: string): string {
  const isHttps = new URL(requestUrl).protocol === 'https:';
  const parts = [
    `${DEVICE_COOKIE_NAME}=${deviceId}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${DEVICE_COOKIE_TTL_SECONDS}`,
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

export async function listBookmarks(db: D1Database, deviceId: string): Promise<BookmarkRecord[]> {
  const { results } = await db
    .prepare(
      `SELECT post_id AS postId, is_read AS isRead, created_at AS createdAt
       FROM bookmarks
       WHERE device_id = ?
       ORDER BY created_at DESC, post_id DESC`
    )
    .bind(deviceId)
    .all<{ postId: string; isRead: number; createdAt: string }>();
  return (results ?? []).map((row) => ({
    postId: row.postId,
    isRead: row.isRead === 1,
    createdAt: row.createdAt,
  }));
}

export async function addBookmark(
  db: D1Database,
  deviceId: string,
  postId: string
): Promise<'added' | 'exists' | 'missing-post'> {
  const post = await db.prepare(`SELECT id FROM posts WHERE id = ?`).bind(postId).first<{ id: string }>();
  if (!post) return 'missing-post';
  const existing = await db
    .prepare(`SELECT post_id FROM bookmarks WHERE device_id = ? AND post_id = ?`)
    .bind(deviceId, postId)
    .first<{ post_id: string }>();
  if (existing) return 'exists';
  await db
    .prepare(`INSERT OR IGNORE INTO bookmarks (device_id, post_id, is_read) VALUES (?, ?, 0)`)
    .bind(deviceId, postId)
    .run();
  return 'added';
}

export async function removeBookmark(db: D1Database, deviceId: string, postId: string): Promise<boolean> {
  const res = await db
    .prepare(`DELETE FROM bookmarks WHERE device_id = ? AND post_id = ?`)
    .bind(deviceId, postId)
    .run();
  return Number(res.meta?.changes ?? 0) > 0;
}

export async function setBookmarkRead(
  db: D1Database,
  deviceId: string,
  postId: string,
  isRead: boolean
): Promise<boolean> {
  const res = await db
    .prepare(`UPDATE bookmarks SET is_read = ? WHERE device_id = ? AND post_id = ?`)
    .bind(isRead ? 1 : 0, deviceId, postId)
    .run();
  return Number(res.meta?.changes ?? 0) > 0;
}

/** localStorage에 남아 있던 기존 북마크 ID 목록을 1회 이전한다. */
export async function importBookmarks(
  db: D1Database,
  deviceId: string,
  ids: string[]
): Promise<number> {
  const unique = [...new Set(ids.filter((id) => typeof id === 'string' && id.length > 0))].slice(0, 200);
  if (unique.length === 0) return 0;
  const statements: D1PreparedStatement[] = [];
  for (const id of unique) {
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO bookmarks (device_id, post_id, is_read)
           SELECT ?, id, 0 FROM posts WHERE id = ?`
        )
        .bind(deviceId, id)
    );
  }
  const results = await db.batch(statements);
  return results.reduce((sum, r) => sum + Number(r.meta?.changes ?? 0), 0);
}

export async function listBookmarkItems(
  db: D1Database,
  deviceId: string,
  hydrate: (db: D1Database, ids: string[]) => Promise<PostItem[]>
): Promise<{ bookmarks: BookmarkRecord[]; items: PostItem[] }> {
  const bookmarks = await listBookmarks(db, deviceId);
  if (bookmarks.length === 0) return { bookmarks, items: [] };
  const ids = bookmarks.map((b) => b.postId);
  const items = await hydrate(db, ids);
  const byId = new Map(items.map((item) => [item.id, item]));
  return {
    bookmarks,
    items: ids.map((id) => byId.get(id)).filter((item): item is PostItem => Boolean(item)),
  };
}
