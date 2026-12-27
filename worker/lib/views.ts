import { toBase64Url } from './auth.ts';

// --- C3: 일일 솔트 해시 기반 조회수 중복 방지 (원본 IP/UA 미저장, 쿠키 미발급) ---

/** UTC 기준 일자 키 (YYYY-MM-DD) — 24시간마다 솔트가 회전한다. */
export function getViewDay(nowMs = Date.now()): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

/**
 * 일일 솔트(날짜) + 사이트 + IP + User-Agent를 HMAC-SHA256으로 해시한다.
 * 원본 값은 저장하지 않으며 같은 날 동일 방문자는 같은 해시를 갖는다.
 */
export async function buildVisitorHash(
  secret: string,
  ip: string,
  userAgent: string,
  day: string
): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(`${secret}:feedlog-view-daily`),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(`${day}|${ip}|${userAgent}`)
  );
  return toBase64Url(new Uint8Array(sig)).slice(0, 32);
}
