import { describe, expect, it } from 'vitest';
import { buildVisitorHash, getViewDay } from '../worker/lib/views.ts';

const SECRET = 'test-session-secret-0123456789';

describe('일일 솔트 방문자 해시 (C3)', () => {
  it('returns UTC day keys', () => {
    expect(getViewDay(Date.parse('2026-12-26T23:59:59.000Z'))).toBe('2026-12-26');
    expect(getViewDay(Date.parse('2026-12-27T00:00:00.000Z'))).toBe('2026-12-27');
  });

  it('is deterministic per day/ip/ua and rotates with the day or secret', async () => {
    const h1 = await buildVisitorHash(SECRET, '203.0.113.10', 'UA/1', '2026-12-26');
    const h2 = await buildVisitorHash(SECRET, '203.0.113.10', 'UA/1', '2026-12-26');
    const hNextDay = await buildVisitorHash(SECRET, '203.0.113.10', 'UA/1', '2026-12-27');
    const hOtherIp = await buildVisitorHash(SECRET, '203.0.113.11', 'UA/1', '2026-12-26');
    const hOtherUa = await buildVisitorHash(SECRET, '203.0.113.10', 'UA/2', '2026-12-26');
    const hOtherSecret = await buildVisitorHash('other', '203.0.113.10', 'UA/1', '2026-12-26');

    expect(h1).toBe(h2);
    expect(h1).toHaveLength(32);
    expect(h1).not.toBe(hNextDay);
    expect(h1).not.toBe(hOtherIp);
    expect(h1).not.toBe(hOtherUa);
    expect(h1).not.toBe(hOtherSecret);
  });
});
