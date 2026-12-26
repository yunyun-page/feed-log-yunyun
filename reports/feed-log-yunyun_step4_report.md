# [feed-log-yunyun] Step 4 검수 리포트: 성능·호환성·SEO·보안

- **최종 판정:** No-Go
- **검수 기준:** `master @ 8891d5f` / `npm audit`, `npm run build`, 정적 분석, 운영 헤더·콘솔
- **저장 파일:** `reports/feed-log-yunyun_step4_report.md`
- **요약:** Blocker 1건, Major 2건, Minor 3건, 확인 불가 2건. SQL 인젝션·XSS·하드코딩 시크릿은 발견되지 않았고 `npm audit` 취약점은 0건이다. 그러나 필수 법적 고지(개인정보처리방침·이용약관)가 없어 Blocker로 판정하며, CSP가 실제 로드 리소스와 불일치하고 소프트 404가 남아 있다.

## 1. 보안 및 비기능 결함 목록

| ID | 심각도 | 분류 | 위치 (`파일:라인`) | 원문 코드 인용 | 영향 / 공격·장애 경로 | 권고 조치 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| S4-01 | Blocker | 법무 | `src/App.tsx:695-701` (푸터), 저장소 전체 | 푸터는 `RSS 2.0 · yunyun.page`만 노출 — `개인정보처리방침`/`이용약관` 링크 없음 (grep 0건) | 공개 서비스의 필수 고지 누락(운영자에게도 법적 리스크). | 두 문서 페이지를 만들고 푸터·`/admin` 하단에 링크. |
| S4-02 | Major | 보안/성능 | `public/_headers:4`, `worker/index.ts:45-60`, `index.html:62-72` | `style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; font-src 'self' https://cdn.jsdelivr.net data:` | Google Fonts 2종 스타일시트 차단 → 타이포그래피 폴백, Material Symbols 미로드로 아이콘이 텍스트로 노출. `static.cloudflareinsights.com` 스크립트도 차단되어 Web Analytics 미수집. | CSP에 `https://fonts.googleapis.com`(style-src), `https://fonts.gstatic.com`(font-src), 분석 사용 시 `https://static.cloudflareinsights.com`(script-src) 추가. |
| S4-03 | Major | SEO | `wrangler.jsonc:21`, `worker/index.ts:506-518` | `run_worker_first` 제한으로 일반 미존재 경로가 SPA 200 응답 | 검색엔진이 중복·가짜 페이지를 인덱싱할 수 있음(soft 404). | 워커 우선 라우팅 또는 404 페이지 처리. |
| S4-04 | Minor | 보안 | `worker/index.ts:68`, `public/_headers:9` vs 운영 응답 | 코드: `max-age=31536000` / 운영 헤더: `max-age=15552000` | HSTS 정책 드리프트(Cloudflare 존 설정 주입인지 배포본 차이인지 불명). | 운영 설정과 코드 값 일치화. |
| S4-05 | Minor | 보안(공급망) | `index.html:56-72` | 외부 CSS(`cdn.jsdelivr.net`, `fonts.googleapis.com`)에 `integrity` 없음 | CDN 변조 시 스타일 주입 위험. | 가능한 경우 SRI 적용, 자체 호스팅 검토. |
| S4-06 | Minor | 성능 | `public/og-default.png` (171 KB), `src/components/FeedCard.tsx:183-192` | `<img width={1200} height={675}>` 고정 | OG 이미지는 1회성이라 영향 적음. 외부 링크 프리뷰 이미지는 원본 크기/비율로 로드되어 CLS·비율 왜곡 가능. | 링크 프리뷰 이미지에 `object-fit: cover`와 실제 비율 사용. |

## 2. 실행한 스캔·측정 결과

| 도구/명령 | 결과 요약 | 비고 |
| :--- | :--- | :--- |
| `npm audit` | 취약점 0건 (prod 107 / dev 208 / total 314 deps) | Pass |
| `npm run build` | worker 109.4 kB(gzip 31.0) · client index 265.4 kB(gzip 82.0) · CSS 59.5 kB(gzip 10.7) · MarkdownBody lazy 164.5 kB(gzip 49.3) | 과대 번들 없음. 무거운 마크다운 파서는 lazy 분리됨. |
| 정적 보안 검토 | SQL 전부 파라미터 바인딩, `react-markdown`(raw HTML 미허용), XML escape, 업로드 매직바이트+10MB 제한, HMAC 세션+timing-safe 비교 | `dangerouslySetInnerHTML`/`eval` 0건 |
| 시크릿 스캔 | 현재 트리·`git log -S`(sk_live, ghp_, RSA key, ADMIN_PASSWORD=) 결과 0건, `.dev.vars` 커밋 이력 없음 | Pass |
| 운영 SEO 헤더 | canonical/OG/Twitter/`<h1>` 존재, `/p/:id` SSR 메타 정상, `noindex` 없음 | Pass (robots.txt·sitemap.xml 200) |
| Lighthouse / Core Web Vitals | 실행 불가 (데스크톱 앱에 Lighthouse 미탑재) | Unverified |

## 3. 확인 불가 항목 (Unverified)

- Core Web Vitals(LCP/INP/CLS) 실측값: Lighthouse 미탑재로 미측정.
- 운영 부하·번들 메모리 프로파일, SSL 인증서 실환경 세부 설정.
