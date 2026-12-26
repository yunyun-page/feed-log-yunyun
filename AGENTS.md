Last updated: 2026-12-27 | Base commit: 76d5da8

# FeedLog 프로젝트 에이전트 지도

## Project Overview
Note(심층 노트)와 News(업계 소식)를 타임라인으로 쌓는 퍼블릭 지식 아카이브.
단일 Cloudflare Worker(React 19 + Vite + Hono)로 프론트엔드와 API를 함께 배포하며, Cloudflare D1/R2를 데이터 저장소로 사용한다.
GitHub 저장소는 Public 상태이며, 시크릿(ADMIN_PASSWORD, SESSION_SECRET, Cloudflare 토큰)은 절대 커밋하지 않는다.

## Directory Map
- `src/` — React 프론트엔드 (App.tsx, components/, hooks/, services/, styles/, utils/, i18n.tsx)
- `worker/` — Hono 백엔드 워커 (index.ts, middleware/security.ts, routes/{public,admin,feed,seo}.ts, lib/)
- `shared/` — 프론트·워커 공용 타입·Zod 스키마(`schemas.ts`)·미디어 URL 유틸
- `migrations/` — D1 마이그레이션 SQL (0001_init ~ 0004_view_dedupe)
- `tests/` — Vitest 단위·통합 테스트 (`tests/**/*.test.ts`)
- `public/` — 정적 자산 (_headers, robots.txt, 404.html, favicon)
- `docs/` — 설계 문서(`docs/superpowers/specs/`), 릴리즈 런북(`docs/release-runbook.md`)
- `reports/` — 단계별 검수 리포트
- `design/` — Stitch UI 목업·디자인 시스템 원본
- `.github/workflows/` — CI / 배포 워크플로우

## Core Entry Points
- 프론트엔드 진입: `src/main.tsx` → `src/App.tsx` (TanStack Query Provider, 훅 오케스트레이션; 라우팅은 `src/utils/router.ts`의 `readInitialRoute` 기반 SPA)
- 백엔드 진입: `worker/index.ts` (Hono 앱 조립, 미들웨어 `etag`/`edgeCache`/`compress`, D1/R2/KV 바인딩)
- 빌드/배포 진입: `package.json` scripts → `vite.config.ts`, `wrangler.jsonc`

## Commands
- 설치: `npm ci`
- 개발: `npm run dev` (Vite + Cloudflare 플러그인)
- 타입체크: `npm run typecheck` (`tsc -b`)
- 린트: `npm run lint` (`eslint .`)
- 테스트: `npm test` (`vitest run`, 대상 `tests/**/*.test.ts`)
- 빌드: `npm run build` (`tsc -b && vite build`, 프로덕션 소스맵 비활성)
- 배포: `npm run deploy` / `npm run deploy:dry-run` (`wrangler deploy`)
- D1 마이그레이션: `npm run db:migrate:local` / `db:migrate:remote`
- Cloudflare 타입 생성: `npm run cf:types` (`wrangler types`)

## Do Not Scan / Do Not Edit
- `node_modules/`, `dist/`, `.wrangler/`, `coverage/`, `.vite*` — 대용량/자동 생성, 탐색 금지
- `.dev.vars`, `.env*` — 로컬 시크릿, 절대 읽거나 커밋하지 않음 (GitHub Public 저장소)
- `package-lock.json` — lockfile, 편집 금지
- `worker-configuration.d.ts` — 자동 생성(`npm run cf:types`), 편집 금지
- `public/*.png`, `public/*.svg` 등 바이너리/미디어 — 순회 금지
- 시크릿 이름(`ADMIN_PASSWORD`, `SESSION_SECRET`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`) 실제 값 조회·출력 금지

## Key Conventions & Gotchas
- 관리자 인증은 비밀번호 전용(`worker/routes/admin.ts` `/api/admin/*` 미들웨어, 401 반환). 이메일 입력 필드는 UI 목업 표시용이며 제출값으로 사용하지 않음.
- 입력 검증은 `shared/schemas.ts`의 Zod 스키마를 사용(레거시 페이로드 전처리는 `worker/lib/validation.ts`).
- `worker/middleware/security.ts`의 CSP 해시는 `public/_headers`·`index.html` 인라인 테마 스크립트와 동기화 유지.
- KV 바인딩 `CACHE`(`feedlog-cache`)는 로그인 레이트 리밋·링크 프리뷰 캐시용이며 미바인딩 시에도 동작한다.
- 조회수는 일일 솔트 방문자 해시(`post_view_dedupe`)로 중복 방지하며 쿠키를 발급하지 않는다. 북마크는 `feedlog_device` 쿠키 기반 서버 저장.
- 어드민 UI는 초기 번들에서 분리해 지연 로딩(lazy import) — `/admin`, `/admin/compose`만 접근 시 로드.
- 테스트 환경변수 더미(`ADMIN_PASSWORD: 'pw'` 등)는 테스트 파일에 국한되며 Worker secret과 무관.
- SSRF 방어: `worker/lib/linkPreview.ts`는 localhost/private IP/non-http URL을 차단.
- 배포 전 런북 체크리스트(`docs/release-runbook.md`) 준수: lint·typecheck·test·build·dry-run 순서.
- GitHub Actions는 Public 저장소 무료 표준 러너(`ubuntu-latest`) 사용 중. 시크릿 참조는 `${{ secrets.* }}`로만.
