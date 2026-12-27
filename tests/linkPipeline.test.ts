import { afterEach, describe, expect, it, vi } from 'vitest';
import { getCachedLinkPreview } from '../worker/lib/linkPipeline.ts';

afterEach(() => {
  vi.restoreAllMocks();
});

function createFakeKv() {
  const store = new Map<string, string>();
  const puts: string[] = [];
  const kv = {
    async get(key: string, type?: string) {
      const raw = store.get(key);
      if (raw === undefined) return null;
      return type === 'json' ? JSON.parse(raw) : raw;
    },
    async put(key: string, value: string) {
      store.set(key, value);
      puts.push(key);
    },
  } as unknown as KVNamespace;
  return { kv, store, puts };
}

describe('getCachedLinkPreview', () => {
  it('stores successful metadata in KV and serves subsequent calls from cache', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('<html><head><title>Cached Title</title></head></html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      })
    );
    const { kv, puts } = createFakeKv();

    const first = await getCachedLinkPreview('https://example.com/post?utm_source=x', kv);
    const second = await getCachedLinkPreview('https://example.com/post', kv);

    expect(first.title).toBe('Cached Title');
    expect(second).toEqual(first);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(puts).toHaveLength(1);
  });

  it('coalesces concurrent inflight requests for the same normalized url', async () => {
    let resolveFetch!: (res: Response) => void;
    let markStarted!: () => void;
    const started = new Promise<void>((resolve) => {
      markStarted = resolve;
    });
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
          markStarted();
        })
    );
    const { kv } = createFakeKv();

    const p1 = getCachedLinkPreview('https://example.com/coalesce', kv);
    const p2 = getCachedLinkPreview('https://example.com/coalesce?utm_medium=social', kv);
    await started;
    resolveFetch(
      new Response('<html><head><title>Single Fetch</title></head></html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      })
    );

    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1.title).toBe('Single Fetch');
    expect(r2).toEqual(r1);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('does not cache empty fallback previews returned on upstream error', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('oops', { status: 500 }));
    const { kv, puts } = createFakeKv();

    const preview = await getCachedLinkPreview('https://example.com/down', kv);
    expect(preview.title).toBe('example.com');
    expect(preview.description).toBe('');
    expect(puts).toHaveLength(0);
  });
});
