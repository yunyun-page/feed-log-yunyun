import { describe, expect, it } from 'vitest';
import {
  addBookmark,
  buildDeviceCookie,
  DEVICE_COOKIE_NAME,
  generateDeviceId,
  getDeviceId,
  isValidDeviceId,
  listBookmarks,
  removeBookmark,
  setBookmarkRead,
} from '../worker/lib/bookmarks.ts';

const DEVICE = 'a'.repeat(32);

describe('device cookie helpers', () => {
  it('generates and validates 32-hex device ids', () => {
    const id = generateDeviceId();
    expect(id).toMatch(/^[a-f0-9]{32}$/);
    expect(isValidDeviceId(id)).toBe(true);
    expect(isValidDeviceId('short')).toBe(false);
    expect(isValidDeviceId(undefined)).toBe(false);
  });

  it('parses the device cookie and ignores invalid values', () => {
    expect(getDeviceId(`foo=bar; ${DEVICE_COOKIE_NAME}=${DEVICE}; baz=1`)).toBe(DEVICE);
    expect(getDeviceId(`${DEVICE_COOKIE_NAME}=invalid`)).toBeNull();
    expect(getDeviceId(undefined)).toBeNull();
  });

  it('builds HttpOnly SameSite=Lax cookie with Secure only on https', () => {
    const https = buildDeviceCookie(DEVICE, 'https://feedlog.yunyun.page/api/bookmarks');
    expect(https).toContain(`${DEVICE_COOKIE_NAME}=${DEVICE}`);
    expect(https).toContain('HttpOnly');
    expect(https).toContain('SameSite=Lax');
    expect(https).toContain('Max-Age=31536000');
    expect(https).toContain('Secure');
    const local = buildDeviceCookie(DEVICE, 'http://localhost:5173/api/bookmarks');
    expect(local).not.toContain('Secure');
  });
});

describe('bookmark queries', () => {
  function makeDb(handler: (sql: string, args: unknown[]) => { first?: unknown; all?: unknown; changes?: number }) {
    const db = {
      prepare(sql: string) {
        let bound: unknown[] = [];
        const stmt = {
          bind(...args: unknown[]) {
            bound = args;
            return stmt;
          },
          async first() {
            return handler(sql, bound).first ?? null;
          },
          async all() {
            return handler(sql, bound).all ?? { results: [] };
          },
          async run() {
            return { success: true, meta: { changes: handler(sql, bound).changes ?? 1 } };
          },
        };
        return stmt;
      },
      async batch(stmts: unknown[]) {
        return stmts.map(() => ({ success: true, meta: { changes: 1 } }));
      },
    };
    return db as unknown as D1Database;
  }

  it('maps bookmark rows to camelCase records with boolean isRead', async () => {
    const db = makeDb((sql) => {
      if (sql.includes('FROM bookmarks')) {
        return {
          all: {
            results: [
              { postId: 'p1', isRead: 1, createdAt: '2026-12-01T00:00:00.000Z' },
              { postId: 'p2', isRead: 0, createdAt: '2026-12-02T00:00:00.000Z' },
            ],
          },
        };
      }
      return {};
    });
    await expect(listBookmarks(db, DEVICE)).resolves.toEqual([
      { postId: 'p1', isRead: true, createdAt: '2026-12-01T00:00:00.000Z' },
      { postId: 'p2', isRead: false, createdAt: '2026-12-02T00:00:00.000Z' },
    ]);
  });

  it('adds only when post exists and bookmark is new', async () => {
    const missing = makeDb((sql) => {
      if (sql.includes('INSERT OR IGNORE INTO bookmarks')) return { changes: 0 };
      return {};
    });
    await expect(addBookmark(missing, DEVICE, 'missing')).resolves.toBe('missing-post');

    const added = makeDb((sql) => {
      if (sql.includes('INSERT OR IGNORE INTO bookmarks')) return { changes: 1 };
      return {};
    });
    await expect(addBookmark(added, DEVICE, 'p1')).resolves.toBe('added');

    const exists = makeDb((sql) => {
      if (sql.includes('INSERT OR IGNORE INTO bookmarks')) return { changes: 0 };
      if (sql.includes('SELECT id FROM posts')) return { first: { id: 'p1' } };
      return {};
    });
    await expect(addBookmark(exists, DEVICE, 'p1')).resolves.toBe('exists');
  });

  it('reports whether remove/read updated a row', async () => {
    const changed = makeDb(() => ({ changes: 1 }));
    const unchanged = makeDb(() => ({ changes: 0 }));
    await expect(removeBookmark(changed, DEVICE, 'p1')).resolves.toBe(true);
    await expect(removeBookmark(unchanged, DEVICE, 'p1')).resolves.toBe(false);
    await expect(setBookmarkRead(changed, DEVICE, 'p1', true)).resolves.toBe(true);
    await expect(setBookmarkRead(unchanged, DEVICE, 'p1', false)).resolves.toBe(false);
  });
});
