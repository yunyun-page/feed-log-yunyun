import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONTENT_SECURITY_POLICY, SECURITY_HEADERS } from '../worker/middleware/security.ts';

function parseHeadersBlock(content: string): Map<string, string> {
  const map = new Map<string, string>();
  let inGlobal = false;
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    if (line === '/*') {
      inGlobal = true;
      continue;
    }
    if (!rawLine.startsWith(' ') && !rawLine.startsWith('\t')) {
      inGlobal = false;
      continue;
    }
    if (!inGlobal) continue;
    const colon = line.indexOf(':');
    if (colon === -1) continue;
    map.set(line.slice(0, colon).trim(), line.slice(colon + 1).trim());
  }
  return map;
}

describe('CSP / 보안 헤더 동기화', () => {
  const indexHtml = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const headersFile = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8');
  const staticHeaders = parseHeadersBlock(headersFile);

  it('worker 보안 헤더와 _headers의 모든 키·값이 완전히 일치한다', () => {
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      expect(staticHeaders.get(name)).toBe(value);
    }
    expect(staticHeaders.get('Content-Security-Policy')).toBe(CONTENT_SECURITY_POLICY);
  });

  it('인라인 테마 스크립트의 SHA-256 해시가 양쪽 CSP에 포함된다', () => {
    const match = indexHtml.match(/<script>([\s\S]*?)<\/script>/);
    expect(match).not.toBeNull();
    const hash = `sha256-${createHash('sha256').update(match![1], 'utf8').digest('base64')}`;
    expect(CONTENT_SECURITY_POLICY).toContain(`'${hash}'`);
    expect(staticHeaders.get('Content-Security-Policy')).toContain(`'${hash}'`);
  });

  it('외부 스크립트/허브 허용이 없고 핵심 CSP 불변식을 유지한다', () => {
    expect(indexHtml).not.toContain('https://yunyun.page/nav.js');
    expect(CONTENT_SECURITY_POLICY).not.toContain('https://yunyun.page');
    expect(CONTENT_SECURITY_POLICY).toContain("connect-src 'self'");
    expect(CONTENT_SECURITY_POLICY).toContain("object-src 'none'");
    expect(CONTENT_SECURITY_POLICY).toContain("frame-ancestors 'none'");
  });
});

describe('소스맵 비노출 설정', () => {
  it('vite 프로덕션 빌드와 wrangler 업로드 모두 소스맵을 끈다', () => {
    const viteConfig = readFileSync(new URL('../vite.config.ts', import.meta.url), 'utf8');
    const wrangler = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
    expect(viteConfig).toContain('sourcemap: false');
    expect(wrangler).toContain('"upload_source_maps": false');
  });
});
