# [feed-log-yunyun] Step 6 검수 리포트: 오픈 직후 운영(Production) 검증

- **운영 상태 판정:** Degraded (부분 이상 - 핫픽스 필요)
- **검증 시각:** `2026-12-18 10:09 KST`
- **대상 도메인:** `https://feedlog.yunyun.page`
- **저장 파일:** `reports/feed-log-yunyun_step6_report.md`
- **요약:** Blocker 0건, Major 3건, Minor 2건, 확인 불가 2건. HTTPS 강제·SSL·핵심 페이지·RSS·robots·sitemap·퍼머링크 메타는 정상이며 5xx는 관측되지 않았다. 다만 일반 미존재 경로가 200으로 응답하고, CSP가 Google Fonts를 차단해 아이콘이 텍스트로 노출되며 Analytics 비콘도 차단되어 Degraded로 판정한다 (즉시 롤백 사유는 아님).

## 1. 엔드포인트 및 리다이렉트 점검 결과

| URL | 기대 결과 | 실제 HTTP 상태 / 최종 URL | 응답 시간 | 판정 |
| :--- | :--- | :--- | :--- | :--- |
| `http://feedlog.yunyun.page/` | 301 → https | 301, `Location: https://feedlog.yunyun.page/` | 807ms | Pass |
| `/` | 200 OK | 200 (`text/html`) | 166ms | Pass |
| `/robots.txt` | 200 | 200 (`text/plain`) | 213ms | Pass |
| `/sitemap.xml` | 200 | 200 (`application/xml`, home + 1 post) | 535ms | Pass |
| `/rss.xml` | 200 | 200 (`application/rss+xml`) | 474ms | Pass |
| `/api/health` | 200 | 200 `{ok…}` | 298ms | Pass |
| `/api/config` | 200 | 200 | 189ms | Pass |
| `/p/facef350ff57` | 200 + 올바른 canonical | 200, canonical=`https://feedlog.yunyun.page/p/facef350ff57` | - | Pass |
| `/p/zzzznonexistent` | 404 | 404 | - | Pass |
| `/does-not-exist-xyz` | 404 | **200** (SPA HTML) | 157ms | Fail |
| `/admin` | 200 (SPA) | 200 | 152ms | Pass |
| SSL 인증서 | 유효 | `ssl_verify_result=0` (체인 검증 성공) | - | Pass |
| `noindex` 헤더/메타 | 없음 | 없음 (전 페이지) | - | Pass |

## 2. 발견된 운영 이상 및 결함

| ID | 심각도 | 영역 | 관측 근거 (상태코드·로그·타임스탬프) | 즉시 조치 / 롤백 권고 |
| :--- | :--- | :--- | :--- | :--- |
| S6-01 | Major | 도메인/SEO | `GET /does-not-exist-xyz` → 200 (2026-12-18 10:05 KST). `wrangler.jsonc:21`의 `run_worker_first` 제한으로 워커 404 로직 미실행. | 핫픽스: 워커 우선 라우팅 또는 404 처리. 롤백 불필요. |
| S6-02 | Major | 기능/UI | 운영 콘솔: `fonts.googleapis.com` 스타일시트 2건 CSP 차단. `.material-symbols-outlined` 실측 폭: `lock` 31.2px@16px, `rss_feed` 70.5px@18px → 아이콘이 아닌 텍스트 렌더. | 핫픽스: CSP에 fonts.googleapis.com/style, fonts.gstatic.com/font 허용 후 재배포. |
| S6-03 | Major | 분석 | 운영 콘솔: `static.cloudflareinsights.com/beacon.min.js` CSP 차단 → Web Analytics 수집 불가. | 분석 사용 시 CSP 허용, 미사용이면 Cloudflare Web Analytics 비활성화. |
| S6-04 | Minor | 보안/호환 | 운영 콘솔: Cloudflare 주입 인라인 스크립트(`window.__CF$cv$params…`, sha256-24Bz5d…) CSP 차단. 테마 스크립트 해시(`sha256-wzE9Aats…`)는 정상 일치 확인. | Cloudflare 주입 스크립트 용도 확인 후 필요 시 nonce/해시 정책 정리. |
| S6-05 | Minor | 설정 | 운영 HSTS `max-age=15552000` vs 코드 `31536000` (`worker/index.ts:68`, `public/_headers:9`). | Cloudflare 존 HSTS 설정과 코드 값 중 하나로 일원화. |

## 3. 후속 모니터링 항목 (오픈 후 24시간~1주)

- Search Console 인덱싱·404(soft 404 포함) 추이.
- CSP 수정 배포 후 콘솔 오류 0건 및 아이콘 렌더 회복 여부.
- Workers observability 로그/트레이스의 5xx·예외 추이 (`wrangler.jsonc:37-47`).
- Analytics 실시간 페이지뷰·전환 이벤트 수집 정상화 여부.
- SSL 인증서 만료일과 HSTS 설정 확정 (이번 검수에서는 만료일 미확인).
