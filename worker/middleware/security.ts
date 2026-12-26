import type { MiddlewareHandler } from 'hono';
import type { Env } from '../env.d.ts';

// 전역 보안 헤더: 정적 자산은 public/_headers, 워커 경유 응답(API·SSR·RSS·폴백)은 여기서 적용한다.
// script-src 해시는 index.html 인라인 테마 스크립트의 SHA-256 (내용 변경 시 재계산 필요).
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  // Cloudflare Web Analytics 비콘(자동 주입) 허용
  "script-src 'self' 'sha256-wzE9AatsE/m2PPLKWT8TJFBR55PncnEGh/xltblKdV4=' https://static.cloudflareinsights.com",
  // Google Fonts(웹폰트·Material Symbols) 스타일시트와 폰트 파일 허용
  "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://fonts.googleapis.com",
  "font-src 'self' https://cdn.jsdelivr.net https://fonts.gstatic.com data:",
  // 윤윤 허브는 헤더 로고 링크와 이미지로만 연결한다 (외부 스크립트·fetch 없음, 이미지는 img-src https 허용).
  "img-src 'self' https: data: blob:",
  "connect-src 'self'",
  "media-src 'self' https:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "worker-src 'self'",
  "manifest-src 'self'",
].join('; ');

export const SECURITY_HEADERS: Record<string, string> = {
  'Content-Security-Policy': CONTENT_SECURITY_POLICY,
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  // HSTS 기준값은 1년(31536000). Cloudflare 존(Zone) HSTS 설정도 동일 값이어야 하며,
  // 존 설정이 다르면 엣지에서 덮어쓸 수 있다 (public/_headers와 동기화 유지).
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
};

export function securityHeaders(): MiddlewareHandler<{ Bindings: Env }> {
  return async (c, next) => {
    await next();
    const missing = Object.entries(SECURITY_HEADERS).filter(([name]) => !c.res.headers.has(name));
    if (missing.length === 0) return;

    // ASSETS.fetch 응답은 헤더가 immutable이라 직접 수정할 수 없다 → 복사본으로 교체한다.
    const headers = new Headers(c.res.headers);
    for (const [name, value] of missing) headers.set(name, value);
    const status = c.res.status;
    const body = c.req.method === 'HEAD' || status === 204 || status === 304 ? null : c.res.body;
    c.res = new Response(body, { status, statusText: c.res.statusText, headers });
  };
}
