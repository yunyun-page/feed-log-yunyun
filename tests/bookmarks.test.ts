import { describe, expect, it } from 'vitest';
import {
  addBookmark,
  buildDeviceCookie,
  DEVICE_COOKIE_NAME,
  generateDeviceId,
  getDeviceId,
  importBookmarks,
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
  interface RecordedCall {
    sql: string;
    args: unknown[];
  }

  function makeDb(
    handler: (sql: string, args: unknown[]) => { first?: unknown; all?: unknown; changes?: number }
  ) {
    const calls: RecordedCall[] = [];
    const batchSizes: number[] = [];
    const db = {
      prepare(sql: string) {
        let bound: unknown[] = [];
        const stmt = {
          sql,
          get args() {
            return bound;
          },
          bind(...args: unknown[]) {
            bound = args;
            return stmt;
          },
          async first() {
            calls.push({ sql, args: bound });
            return handler(sql, bound).first ?? null;
          },
          async all() {
            calls.push({ sql, args: bound });
            return handler(sql, bound).all ?? { results: [] };
          },
          async run() {
            calls.push({ sql, args: bound });
            return { success: true, meta: { changes: handler(sql, bound).changes ?? 1 } };
          },
        };
        return stmt;
      },
      async batch(stmts: { sql: string; args: unknown[] }[]) {
        batchSizes.push(stmts.length);
        return stmts.map((stmt) => {
          calls.push({ sql: stmt.sql, args: stmt.args });
          return { success: true, meta: { changes: handler(stmt.sql, stmt.args).changes ?? 1 } };
        });
      },
    };
    return { db: db as unknown as D1Database, calls, batchSizes };
  }

  it('lists bookmarks bound by deviceId with boolean isRead', async () => {
    const { db, calls } = makeDb((sql) => {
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
    expect(calls).toHaveLength(1);
    expect(calls[0].args).toEqual([DEVICE]);
  });

  it('adds via 1-RTT INSERT OR IGNORE and distinguishes exists vs missing-post', async () => {
    const added = makeDb((sql) =>
      sql.includes('INSERT OR IGNORE INTO bookmarks') ? { changes: 1 } : {}
    );
    await expect(addBookmark(added.db, DEVICE, 'p1')).resolves.toBe('added');
    expect(added.calls).toHaveLength(1);
    expect(added.calls[0].sql).toContain('INSERT OR IGNORE INTO bookmarks');
    expect(added.calls[0].args).toEqual([DEVICE, 'p1']);

    const exists = makeDb((sql) => {
      if (sql.includes('INSERT OR IGNORE INTO bookmarks')) return { changes: 0 };
      if (sql.includes('SELECT id FROM posts')) return { first: { id: 'p1' } };
      return {};
    });
    await expect(addBookmark(exists.db, DEVICE, 'p1')).resolves.toBe('exists');
    expect(exists.calls).toHaveLength(2);
    expect(exists.calls[1].args).toEqual(['p1']);

    const missing = makeDb((sql) =>
      sql.includes('INSERT OR IGNORE INTO bookmarks') ? { changes: 0 } : {}
    );
    await expect(addBookmark(missing.db, DEVICE, 'missing')).resolves.toBe('missing-post');
    expect(missing.calls).toHaveLength(2);
  });

  it('binds exact args for removeBookmark and setBookmarkRead', async () => {
    const changed = makeDb(() => ({ changes: 1 }));
    await expect(removeBookmark(changed.db, DEVICE, 'p1')).resolves.toBe(true);
    expect(changed.calls[0].sql).toContain('DELETE FROM bookmarks');
    expect(changed.calls[0].args).toEqual([DEVICE, 'p1']);

    await expect(setBookmarkRead(changed.db, DEVICE, 'p1', true)).resolves.toBe(true);
    expect(changed.calls[1].sql).toContain('UPDATE bookmarks SET is_read = ?');
    expect(changed.calls[1].args).toEqual([1, DEVICE, 'p1']);

    const unchanged = makeDb(() => ({ changes: 0 }));
    await expect(removeBookmark(unchanged.db, DEVICE, 'p1')).resolves.toBe(false);
    await expect(setBookmarkRead(unchanged.db, DEVICE, 'p1', false)).resolves.toBe(false);
    expect(unchanged.calls[1].args).toEqual([0, DEVICE, 'p1']);
  });

  it('batches importBookmarks in chunks of 50 ids', async () => {
    const ids = Array.from({ length: 120 }, (_, i) => `post-${i}`);
    const { db, calls, batchSizes } = makeDb(() => ({ changes: 10 }));
    const imported = await importBookmarks(db, DEVICE, ids);
    expect(imported).toBe(30);
    expect(batchSizes).toEqual([3]);
    expect(calls[0].args).toHaveLength(51);
    expect(calls[1].args).toHaveLength(51);
    expect(calls[2].args).toHaveLength(21);
    expect(calls[0].args[0]).toBe(DEVICE);
  });
});
