# 릴리즈 런북 (배포 전 점검 · 백업 · 롤백)

대상: `feedlog.yunyun.page` (Cloudflare Worker `feedlog-yunyun`, D1 `feedlog-db`, R2 `feedlog-media`)

## 1. 배포 전 체크리스트

- [ ] `npm run lint && npm run typecheck && npm test && npm run build` 로컬 통과
- [ ] `npm run deploy:dry-run` 통과 (업로드 크기·바인딩 확인: `CACHE` KV, `DB`, `MEDIA`, `ASSETS`)
- [ ] 마이그레이션 추가 시: `migrations/*.sql` 리뷰 (파괴적 변경 여부)
- [ ] 운영 Worker secrets(`ADMIN_PASSWORD`, `SESSION_SECRET`) 유효 기간 확인
- [ ] 아래 D1 백업 완료
- [ ] 온콜 담당자 대기 및 롤백 권한 확인

## 2. D1 백업 (마이그레이션 전 필수)

D1은 Time Travel(최근 30일, 유료 플랜은 30일)로 시점 복구가 가능하다. 배포 직전 북마크를 기록한다.

```bash
# 현재 북마크 확인 및 기록
npx wrangler d1 time-travel info feedlog-db

# (선택) 논리 덤프 백업
npx wrangler d1 export feedlog-db --remote --output backup-$(date +%Y%m%d-%H%M).sql

# (선택) R2 미디어 목록 백업
npx wrangler r2 object list feedlog-media > r2-objects.json
```

북마크/덤프 파일은 저장소에 커밋하지 않는다.

## 3. 배포

`master` push 또는 GitHub Actions 수동 실행(`workflow_dispatch`)으로 진행한다.
`.github/workflows/deploy.yml` 순서: lint → typecheck → test → build → 자격 증명 확인 → D1 마이그레이션 → `wrangler deploy` → (선택) secrets 동기화.

## 4. 롤백

1. **즉시 판단 기준**: 핵심 페이지 5xx/404, 로그인·결제 등 핵심 여정 장애, 에러율 급증 시 롤백한다.
2. **Worker 롤백** (직전 버전으로):
   ```bash
   npx wrangler deployments list
   npx wrangler rollback [--message "rollback: 사유"]
   # 특정 버전 지정 시
   npx wrangler rollback <version-id>
   ```
3. **D1 복구** (마이그레이션으로 데이터가 손상된 경우): Time Travel로 배포 전 시점 복원.
   ```bash
   npx wrangler d1 time-travel restore feedlog-db --bookmark <배포 전 북마크>
   ```
   복원은 파괴적이므로 온콜 담당자 승인 후 실행한다.
4. **R2**: 객체는 삭제 시 복구되지 않으므로 업로드 삭제 전 신중히 판단한다.
5. 롤백 후 `/api/health`, `/`, `/p/:id`, `/rss.xml`을 재확인하고 결과를 기록한다.

## 5. 배포 후 점검 (스모크)

| 항목 | 기대 결과 |
| :--- | :--- |
| `http://feedlog.yunyun.page/` | 301 → https |
| `/`, `/admin`, `/privacy`, `/terms` | 200 |
| `/p/<존재 ID>` | 200 + 올바른 canonical |
| `/p/없는 ID`, `/does-not-exist-xyz` | 404 |
| `/robots.txt`, `/sitemap.xml`, `/rss.xml`, `/rss.xml?type=note&limit=5`, `/tags/<slug>/rss.xml` | 200, 유효한 XML |
| `/export.json`, `/export.opml` | 200, `Content-Disposition: attachment` |
| `/og/<존재 ID>.svg` | 200, `image/svg+xml` |
| `/api/health` | 200 `{ok:true}` |
| `/api/posts?sort=views` | 200, 조회수 내림차순 |
| `POST /api/posts/<ID>/view` | 200, `Set-Cookie` 미발급(일일 해시 중복 방지), `Cache-Control: private, no-store` |
| `/` HTML 소스 | `<template id="bootstrap-data">` 존재 |
| 브라우저 콘솔 | 자체 CSP 오류 0건(Cloudflare 자동 주입 스크립트 1건 제외), 아이콘 글리프 정상 |

## 6. 알려진 운영 메모

- Cloudflare 존 HSTS 설정(`max_age=31536000`, `include_subdomains=true`, `preload=false`)과 코드·`public/_headers`의 `Strict-Transport-Security` 값(1년)을 일치시킨다. 존 설정이 다르면 엣지에서 덮어쓴다. (2026-12-26 존 설정 1년으로 정렬 완료)
- KV 네임스페이스 `feedlog-cache`(바인딩 `CACHE`)는 로그인 레이트 리밋·링크 프리뷰 캐시에 사용한다. KV 미바인딩 환경에서도 기능은 동작하지만 캐시/레이트 리밋이 생략된다.
- `global_fetch_strictly_public` 플래그로 Workers의 `fetch`가 공개 인터넷만 대상으로 하도록 강제한다(SSRF 방어 보강).
- D1 마이그레이션 0002~0004(인덱스, `bookmarks`, `post_view_dedupe`)는 `deploy.yml`에서 원격 적용된다. 배포 전 §2 백업을 수행한다.
- 조회수는 일일 솔트(`SESSION_SECRET` + 날짜) 기반 방문자 해시로 IP·UA당 1일 1회만 증가한다. 쿠키를 발급하지 않으므로 방문자 식별 정보는 저장되지 않는다.
- `index.html` 인라인 테마 스크립트의 CSP 해시(`worker/middleware/security.ts`와 `public/_headers`)는 함께 유지해야 한다. 현재 스크립트는 저장된 테마가 없으면 시스템 테마를 따르며, `src/hooks/useTheme.ts`가 라이트→다크→시스템 순환을 담당한다.
- Cloudflare가 HTML 응답에 자동 주입하는 `window.__CF$cv$params` + `/cdn-cgi/challenge-platform/scripts/precursor/main.js` 인라인 스크립트는 요청마다 값이 달라 CSP 해시로 허용할 수 없다. `script-src`에서 차단되는 것이 의도된 상태이며 사이트 기능에는 영향이 없다(존 전체 공통 주입).
- `dist/feedlog_yunyun/.dev.vars`는 `vite preview`용으로 플러그인이 생성하는 파일이며, `.gitignore`·Wrangler 기본 무시 규칙으로 배포되지 않는다.
- Workers observability 로그/트레이스는 `wrangler.jsonc`에서 활성화되어 있다. 대시보드 Uptime 알람은 별도 설정한다.
