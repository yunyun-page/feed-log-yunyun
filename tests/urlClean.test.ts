import { describe, expect, it } from 'vitest';
import { normalizeExternalUrl, sha256Hex } from '../worker/lib/urlClean.ts';

describe('normalizeExternalUrl', () => {
  it('strips tracking params, hash, trailing slash and sorts query keys', () => {
    expect(
      normalizeExternalUrl('https://example.com/news/1/?utm_source=x&b=2&fbclid=abc&a=1#section')
    ).toBe('https://example.com/news/1?a=1&b=2');
    expect(
      normalizeExternalUrl('https://example.com/post?ref=hn&source=rss&gclid=1&keep=yes')
    ).toBe('https://example.com/post?keep=yes');
  });

  it('keeps the origin and meaningful params, removes root trailing slash only for paths', () => {
    expect(normalizeExternalUrl('https://example.com/')).toBe('https://example.com/');
    expect(normalizeExternalUrl('https://example.com/path/?z=1&a=2')).toBe(
      'https://example.com/path?a=2&z=1'
    );
  });

  it('returns trimmed input for invalid or non-http urls', () => {
    expect(normalizeExternalUrl('  not a url  ')).toBe('not a url');
    expect(normalizeExternalUrl('ftp://example.com/file')).toBe('ftp://example.com/file');
    expect(normalizeExternalUrl('javascript:alert(1)')).toBe('javascript:alert(1)');
  });
});

describe('sha256Hex', () => {
  it('matches the known SHA-256 vector for "abc"', async () => {
    await expect(sha256Hex('abc')).resolves.toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );
  });
});
