import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  extractMetadataFromHtml,
  fetchLinkPreview,
  validateExternalUrl,
} from '../worker/lib/linkPreview.ts';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('validateExternalUrl', () => {
  it('accepts valid public https URLs', () => {
    const parsed = validateExternalUrl('https://developers.cloudflare.com/workers/');
    expect(parsed.hostname).toBe('developers.cloudflare.com');
  });

  it('blocks localhost, private IPs, and non-http protocols', () => {
    expect(() => validateExternalUrl('http://localhost:8787/test')).toThrow();
    expect(() => validateExternalUrl('http://127.0.0.1/secret')).toThrow();
    expect(() => validateExternalUrl('http://169.254.169.254/latest/meta-data/')).toThrow();
    expect(() => validateExternalUrl('http://192.168.1.1/')).toThrow();
    expect(() => validateExternalUrl('file:///etc/passwd')).toThrow();
  });
});

describe('extractMetadataFromHtml', () => {
  it('extracts OG tags and resolves relative image URLs', () => {
    const html = `
      <html><head>
        <title>Fallback Title</title>
        <meta property="og:title" content="Cloudflare &amp; D1" />
        <meta name="description" content="Edge SQLite guide" />
        <meta property="og:image" content="/images/cover.png" />
      </head></html>
    `;
    const preview = extractMetadataFromHtml(html, new URL('https://example.com/posts/1'));
    expect(preview).toEqual({
      url: 'https://example.com/posts/1',
      title: 'Cloudflare & D1',
      description: 'Edge SQLite guide',
      image: 'https://example.com/images/cover.png',
      domain: 'example.com',
    });
  });
});

describe('fetchLinkPreview', () => {
  it('blocks redirects targeting private IPs', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(null, { status: 302, headers: { location: 'http://127.0.0.1/admin' } })
    );
    await expect(fetchLinkPreview('https://example.com/redirect')).rejects.toThrow();
  });

  it('cancels the HTML stream early once </head> is read', async () => {
    let pulled = 0;
    let cancelled = false;
    const chunks = [
      '<html><head><title>Fast</title><meta property="og:description" content="Early stop" /></head>',
      '<body>' + 'x'.repeat(1024),
      'x'.repeat(1024),
      'x'.repeat(1024),
      'x'.repeat(1024) + '</body></html>',
    ];
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (pulled >= chunks.length) {
          controller.close();
          return;
        }
        controller.enqueue(encoder.encode(chunks[pulled]));
        pulled += 1;
      },
      cancel() {
        cancelled = true;
      },
    });
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(stream, {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      })
    );

    const preview = await fetchLinkPreview('https://example.com/article');
    expect(preview.title).toBe('Fast');
    expect(preview.description).toBe('Early stop');
    expect(cancelled).toBe(true);
    expect(pulled).toBeLessThan(chunks.length);
  });
});
