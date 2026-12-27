import { afterEach, describe, expect, it, vi } from 'vitest';
import { mirrorOgImage } from '../worker/lib/mediaMirror.ts';

afterEach(() => {
  vi.restoreAllMocks();
});

function createFakeBucket() {
  const puts: { key: string; bytes: ArrayBuffer; contentType?: string }[] = [];
  const bucket = {
    async put(key: string, value: ArrayBuffer, opts?: R2PutOptions) {
      puts.push({
        key,
        bytes: value,
        contentType: (opts?.httpMetadata as R2HTTPMetadata | undefined)?.contentType,
      });
    },
  } as unknown as R2Bucket;
  return { bucket, puts };
}

const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);

describe('mirrorOgImage', () => {
  it('blocks localhost and private IPs without calling fetch', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const { bucket, puts } = createFakeBucket();

    const localUrl = 'http://localhost:8787/og.png';
    const privateUrl = 'http://127.0.0.1/og.png';
    expect(await mirrorOgImage(bucket, 'p1', localUrl)).toBe(localUrl);
    expect(await mirrorOgImage(bucket, 'p1', privateUrl)).toBe(privateUrl);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(puts).toHaveLength(0);
  });

  it('blocks redirects targeting private IPs', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: { location: 'http://169.254.169.254/latest/meta-data/' },
      })
    );
    const { bucket, puts } = createFakeBucket();
    const src = 'https://example.com/cover.png';

    expect(await mirrorOgImage(bucket, 'p1', src)).toBe(src);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(puts).toHaveLength(0);
  });

  it('cancels streams exceeding 5MB without storing in R2', async () => {
    let cancelled = false;
    const chunk = new Uint8Array(1024 * 1024);
    let sent = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (sent >= 8) {
          controller.close();
          return;
        }
        sent += 1;
        controller.enqueue(chunk);
      },
      cancel() {
        cancelled = true;
      },
    });
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(stream, { status: 200, headers: { 'content-type': 'image/png' } })
    );
    const { bucket, puts } = createFakeBucket();
    const src = 'https://example.com/huge.png';

    expect(await mirrorOgImage(bucket, 'p1', src)).toBe(src);
    expect(cancelled).toBe(true);
    expect(puts).toHaveLength(0);
  });

  it('rejects spoofed content-type when magic bytes do not match', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(new TextEncoder().encode('<html>not an image</html>'), {
        status: 200,
        headers: { 'content-type': 'image/png' },
      })
    );
    const { bucket, puts } = createFakeBucket();
    const src = 'https://example.com/spoof.png';

    expect(await mirrorOgImage(bucket, 'p1', src)).toBe(src);
    expect(puts).toHaveLength(0);
  });

  it('mirrors a valid PNG image into R2 and returns r2:og key', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(PNG_BYTES, {
        status: 200,
        headers: { 'content-type': 'image/png' },
      })
    );
    const { bucket, puts } = createFakeBucket();

    const result = await mirrorOgImage(bucket, 'post42', 'https://example.com/cover.png');
    expect(result).toMatch(/^r2:og\/\d{4}\/\d{2}\/post42\.png$/);
    expect(puts).toHaveLength(1);
    expect(puts[0].contentType).toBe('image/png');
    expect(puts[0].bytes.byteLength).toBe(PNG_BYTES.byteLength);
  });
});
