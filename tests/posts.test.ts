import { describe, expect, it } from 'vitest';
import {
  buildFtsMatchQuery,
  buildFtsQuery,
  decodeCursor,
  encodeCursor,
  parseSearchQuery,
} from '../worker/lib/posts.ts';

describe('cursor codec', () => {
  it('round-trips pinned/createdAt/id/viewCount', () => {
    const row = { isPinned: 1, createdAt: '2026-11-25T00:00:00.000Z', id: 'abc123', viewCount: 42 };
    expect(decodeCursor(encodeCursor(row))).toEqual(row);
  });

  it('accepts legacy 3-field cursors with viewCount 0', () => {
    expect(decodeCursor('1|2026-11-25T00:00:00.000Z|abc123')).toEqual({
      isPinned: 1,
      createdAt: '2026-11-25T00:00:00.000Z',
      id: 'abc123',
      viewCount: 0,
    });
  });

  it('rejects malformed cursors', () => {
    expect(decodeCursor(undefined)).toBeNull();
    expect(decodeCursor('')).toBeNull();
    expect(decodeCursor('1|only-two')).toBeNull();
    expect(decodeCursor('2|2026-11-25T00:00:00.000Z|abc')).toBeNull();
    expect(decodeCursor('1||abc')).toBeNull();
    expect(decodeCursor('1|2026-11-25T00:00:00.000Z|')).toBeNull();
    expect(decodeCursor('1|2026-11-25T00:00:00.000Z|abc|-1')).toBeNull();
    expect(decodeCursor('1|2026-11-25T00:00:00.000Z|abc|many')).toBeNull();
  });
});

describe('buildFtsMatchQuery', () => {
  it('builds quoted prefix AND query from tokens', () => {
    expect(buildFtsMatchQuery('cloudflare workers')).toBe('"cloudflare"* AND "workers"*');
  });

  it('strips FTS operators and quotes from user input', () => {
    expect(buildFtsMatchQuery('"title" OR body*')).toBe('"title"* AND "OR"* AND "body"*');
    expect(buildFtsMatchQuery('a(b)c^d')).toBe('"abcd"*');
  });

  it('returns null for empty or operator-only input and caps tokens at 6', () => {
    expect(buildFtsMatchQuery('   ')).toBeNull();
    expect(buildFtsMatchQuery('"*^()')).toBeNull();
    const many = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].join(' ');
    expect(buildFtsMatchQuery(many)?.split(' AND ')).toHaveLength(6);
  });
});

describe('parseSearchQuery / buildFtsQuery (B4 연산자)', () => {
  it('parses OR groups, tag: and type: operators', () => {
    const parsed = parseSearchQuery('cloudflare OR workers tag:infra type:note');
    expect(parsed.groups).toEqual([['cloudflare'], ['workers']]);
    expect(parsed.tags).toEqual(['infra']);
    expect(parsed.type).toBe('note');
  });

  it('keeps quoted operators as plain search terms and ignores leading OR', () => {
    const quoted = parseSearchQuery('"tag:infra" OR "type:news"');
    expect(quoted.groups).toEqual([['tag:infra'], ['type:news']]);
    expect(quoted.tags).toEqual([]);
    expect(quoted.type).toBeNull();

    const leading = parseSearchQuery('OR cloudflare');
    expect(leading.groups).toEqual([['cloudflare']]);
  });

  it('builds grouped prefix FTS queries joined with OR', () => {
    expect(buildFtsQuery([['cloudflare'], ['workers']])).toBe(
      '("cloudflare"*) OR ("workers"*)'
    );
    expect(buildFtsQuery([['cloudflare', 'd1']])).toBe('"cloudflare"* AND "d1"*');
    expect(buildFtsQuery([])).toBeNull();
  });
});
