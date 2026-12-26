import { describe, expect, it } from 'vitest';
import {
  batchPostsSchema,
  bookmarkImportSchema,
  bookmarkPatchSchema,
  linkPreviewSchema,
  savePostPayloadSchema,
} from '../shared/schemas.ts';

describe('savePostPayloadSchema', () => {
  it('accepts a valid note payload and trims strings', () => {
    const parsed = savePostPayloadSchema.safeParse({
      type: 'note',
      title: '  제목  ',
      body: '  본문  ',
      tags: ['ai'],
      media: [{ id: 'm1', alt: '설명' }],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.title).toBe('제목');
      expect(parsed.data.body).toBe('본문');
    }
  });

  it('requires body or linkUrl and rejects invalid types/urls', () => {
    expect(savePostPayloadSchema.safeParse({ type: 'news', body: '   ' }).success).toBe(false);
    expect(savePostPayloadSchema.safeParse({ type: 'diary', body: 'x' }).success).toBe(false);
    expect(
      savePostPayloadSchema.safeParse({ type: 'news', body: 'x', linkUrl: 'javascript:alert(1)' }).success
    ).toBe(false);
    expect(
      savePostPayloadSchema.safeParse({ type: 'news', body: 'x', linkUrl: 'https://example.com' }).success
    ).toBe(true);
  });

  it('enforces body/tag/media limits', () => {
    expect(
      savePostPayloadSchema.safeParse({ type: 'note', title: 't', body: '가'.repeat(50_001) }).success
    ).toBe(false);
    expect(
      savePostPayloadSchema.safeParse({
        type: 'news',
        body: 'x',
        tags: Array.from({ length: 51 }, (_, i) => `t${i}`),
      }).success
    ).toBe(false);
    expect(
      savePostPayloadSchema.safeParse({
        type: 'news',
        body: 'x',
        media: Array.from({ length: 5 }, (_, i) => ({ id: `m${i}` })),
      }).success
    ).toBe(false);
  });
});

describe('bookmark and batch schemas', () => {
  it('validates bookmark patch/import and batch limits', () => {
    expect(bookmarkPatchSchema.safeParse({ isRead: true }).success).toBe(true);
    expect(bookmarkPatchSchema.safeParse({ isRead: 'yes' }).success).toBe(false);
    expect(bookmarkImportSchema.safeParse({ ids: ['a', 'b'] }).success).toBe(true);
    expect(bookmarkImportSchema.safeParse({ ids: [''] }).success).toBe(false);

    expect(batchPostsSchema.safeParse({ ids: ['a'] }).success).toBe(true);
    expect(
      batchPostsSchema.safeParse({ ids: Array.from({ length: 51 }, (_, i) => `p${i}`) }).success
    ).toBe(false);
  });

  it('validates link preview url input', () => {
    expect(linkPreviewSchema.safeParse({ url: '  https://example.com  ' }).success).toBe(true);
    expect(linkPreviewSchema.safeParse({ url: '' }).success).toBe(false);
    expect(linkPreviewSchema.safeParse({ url: `https://example.com/${'a'.repeat(2000)}` }).success).toBe(false);
  });
});
