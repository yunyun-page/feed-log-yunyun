import { describe, expect, it } from 'vitest';
import type { PostItem } from '../shared/types.ts';
import { generateOpmlXml } from '../worker/lib/export.ts';

function makePost(overrides: Partial<PostItem> = {}): PostItem {
  return {
    id: 'p1',
    type: 'news',
    title: null,
    body: '본문',
    linkUrl: 'https://example.com/article?a=1&b=2',
    linkTitle: 'Example "Title" & More',
    linkDescription: null,
    linkImage: null,
    linkDomain: 'example.com',
    isPinned: false,
    viewCount: 0,
    createdAt: '2026-11-25T00:00:00.000Z',
    updatedAt: '2026-11-25T00:00:00.000Z',
    tags: [],
    media: [],
    ...overrides,
  };
}

describe('generateOpmlXml', () => {
  it('exports only posts with linkUrl and escapes attributes', () => {
    const xml = generateOpmlXml(
      [
        makePost(),
        makePost({ id: 'p2', type: 'note', linkUrl: null, title: '링크 없는 노트' }),
      ],
      'https://feedlog.yunyun.page/'
    );
    expect(xml).toContain('<opml version="2.0">');
    expect(xml).toContain('text="Example &quot;Title&quot; &amp; More"');
    expect(xml).toContain('url="https://example.com/article?a=1&amp;b=2"');
    expect(xml).toContain('htmlUrl="https://feedlog.yunyun.page/p/p1"');
    expect(xml).not.toContain('링크 없는 노트');
  });

  it('renders an empty body when there are no link posts', () => {
    const xml = generateOpmlXml([], 'https://feedlog.yunyun.page');
    expect(xml).toContain('<body>');
    expect(xml).not.toContain('<outline');
  });
});
