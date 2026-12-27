import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildFeedSearchParams, readInitialRoute } from '../src/utils/router.ts';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('buildFeedSearchParams', () => {
  it('includes type only for note/news tabs', () => {
    expect(buildFeedSearchParams('all', null, '').toString()).toBe('');
    expect(buildFeedSearchParams('bookmarks', null, '').toString()).toBe('');
    expect(buildFeedSearchParams('note', null, '').toString()).toBe('type=note');
    expect(buildFeedSearchParams('news', 'ai', ' 검색어 ').toString()).toBe(
      'type=news&tag=ai&q=%EA%B2%80%EC%83%89%EC%96%B4'
    );
  });

  it('includes sort for views and relevance', () => {
    expect(buildFeedSearchParams('all', null, '', 'latest').toString()).toBe('');
    expect(buildFeedSearchParams('all', null, '', 'views').toString()).toBe('sort=views');
    expect(buildFeedSearchParams('news', null, '', 'views').toString()).toBe('type=news&sort=views');
    expect(buildFeedSearchParams('all', null, 'd1', 'relevance').toString()).toBe(
      'sort=relevance&q=d1'
    );
  });
});

describe('readInitialRoute', () => {
  it('returns defaults when window is unavailable', () => {
    expect(readInitialRoute()).toEqual({
      tab: 'all',
      tag: null,
      q: '',
      sort: 'latest',
      detailId: null,
      openAdmin: false,
      compose: false,
      legal: null,
    });
  });

  it('parses detail, admin, compose, legal routes and safeDecode edge cases', () => {
    vi.stubGlobal('window', { location: { href: 'https://feedlog.yunyun.page/p/post%201/' } });
    expect(readInitialRoute().detailId).toBe('post 1');

    vi.stubGlobal('window', { location: { href: 'https://feedlog.yunyun.page/p/%E0%A4%A' } });
    expect(readInitialRoute().detailId).toBe('%E0%A4%A');

    vi.stubGlobal('window', { location: { href: 'https://feedlog.yunyun.page/admin' } });
    expect(readInitialRoute().openAdmin).toBe(true);

    vi.stubGlobal('window', { location: { href: 'https://feedlog.yunyun.page/admin/compose' } });
    expect(readInitialRoute().compose).toBe(true);

    vi.stubGlobal('window', { location: { href: 'https://feedlog.yunyun.page/privacy' } });
    expect(readInitialRoute().legal).toBe('privacy');

    vi.stubGlobal('window', { location: { href: 'https://feedlog.yunyun.page/terms' } });
    expect(readInitialRoute().legal).toBe('terms');
  });

  it('round-trips buildFeedSearchParams back through readInitialRoute', () => {
    const params = buildFeedSearchParams('note', 'cloud-flare', 'd1', 'views');
    vi.stubGlobal('window', {
      location: { href: `https://feedlog.yunyun.page/?${params.toString()}` },
    });
    expect(readInitialRoute()).toEqual({
      tab: 'note',
      tag: 'cloud-flare',
      q: 'd1',
      sort: 'views',
      detailId: null,
      openAdmin: false,
      compose: false,
      legal: null,
    });
  });
});
