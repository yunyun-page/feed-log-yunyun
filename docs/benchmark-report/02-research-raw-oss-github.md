# [원문 산출물 보관] GitHub API + Context7 1차 검증 로그 (2026-12-26)

Phase 2 카테고리2·3용 직접 1차 검증. GitHub MCP `search_repositories` / `get_latest_release` / `get_file_contents` / `search_issues`, Context7 `resolve-library-id` / `query-docs`로 확인.

## 1. 저장소 메타데이터 (2026-12-26 실측)

| 저장소 | Stars | Lang | License | last push | 최신 릴리스 | Open issues | Site |
|---|---:|---|---|---|---|---|
| miniflux/v2 | 10,078 | Go | Apache-2.0 | 2026-12-26T05:34:24Z | 2.3.7 (2026-12-24) https://github.com/miniflux/v2/releases/tag/2.3.7 | 294 | https://miniflux.app |
| FreshRSS/FreshRSS | 16,878 | PHP | AGPL-3.0 | 2026-12-26T08:27:10Z | 1.31.1 (2026-12-24) | 717 | https://freshrss.org |
| DIYgod/RSSHub | 47,806 | TypeScript | AGPL-3.0 | 2026-12-26T00:36:07Z | v2026.12.26-9025.g8384bad (2026-12-26) | 17 | https://docs.rsshub.app |
| wallabag/wallabag | 13,114 | PHP | MIT | 2026-12-23T15:09:22Z | 2.6.19 (2026-11-24) | 759 | https://wallabag.org |
| karakeep-app/karakeep | 31,509 | TypeScript | AGPL-3.0 | 2026-12-25T09:58:10Z | v0.36.0 (2026-12-06) | 766 | https://karakeep.com |
| linkwarden/linkwarden | 20,850 | TypeScript | AGPL-3.0 | 2026-12-25T09:44:44Z | v2.18.0 (2026-12-22) | 367 | https://linkwarden.app |
| sissbruecker/linkding | 11,562 | Python | MIT | 2026-12-23T02:10:20Z | v1.47.0 (2026-09-13) | 294 | https://linkding.link/ |
| TryGhost/Ghost | 56,101 | TypeScript | MIT | 2026-12-26T08:22:26Z | v6.85.1 (2026-12-22) | 385 | https://ghost.org |
| honojs/hono | 33,651 | TypeScript | MIT | 2026-12-26T04:09:35Z | (미확인, 계속 커밋) | 407 | https://hono.dev |
| cloudflare/workers-sdk | 4,849 | TypeScript | Apache-2.0 | 2026-12-25T11:45:02Z | (미확인) | 413 | https://developers.cloudflare.com/workers/ |
| RSSNext/Folo | 39,572 | TypeScript | AGPL-3.0 | 2026-12-25T14:36:08Z | (미확인) | 113 | https://app.folo.is |
| withastro/astro | 64,905 | TypeScript | NOASSERTION | 2026-12-24T13:07:17Z | (미확인) | - | https://astro.build |
| gohugoio/hugo | 91,055 | Go | Apache-2.0 | 2026-12-24T13:26:10Z | (미확인) | - | https://gohugo.io |
| honojs/create-hono | 112 | TypeScript | MIT | 2026-12-24T12:31:45Z | (미확인) | - | - |

## 2. 실제 디렉토리/코드 구조 (get_file_contents)

- **miniflux/v2**: 루트 `client/`, `internal/`, `contrib/`, `docs/`, `main.go`. `internal/` = api, cli, config, crypto, database(database.go·migrations.go·postgresql.go), fever, googlereader, http, integration, locale, mediaproxy, metric, model, oauth2, proxyrotator, reader, storage, systemd, template, timezone, ui(화면별 Go 핸들러: category_entries.go, category_entries_starred.go, csrf_middleware.go 등), urllib, validator, version, worker. README 기능: RSS/Atom/JSON Feed, OPML import/export, pixel tracker·추적 파라미터 제거, 외부 JS 차단, 커스텀 scraper/rewrite 규칙으로 본문 전문 수집, regex 필터, 키보드 단축키·터치 제스처·반응형(모바일 앱 불필요), 25+ 연동+REST API, Fever/Google Reader API 호환, password/passkeys/OAuth2/OIDC/reverse-proxy 인증, 단일 Go 바이너리+PostgreSQL, 24개 언어.
- **karakeep-app/karakeep** (구 Hoarder): `apps/{browser-extension,cli,landing,mcp,mobile,web,workers}`, `packages/`, `docs/`, `charts/`, `kubernetes/`. `apps/web` = app, components, lib, server, next.config.mjs, tailwind.config.ts, vitest.config.ts, instrumentation.ts. `apps/workers` = workers/, trpc.ts, server.ts, network.ts(+test), workerTracing.ts, metrics.ts. README: 링크·노트·이미지/PDF 북마크, 자동 title/description/image 수집, 리스트+협업, 전문+시맨틱 검색, LLM 자동 태깅/요약(ollama 로컬 지원), 규칙 엔진, 이미지 OCR, Chrome/Firefox/Safari 확장, CLI/MCP 서버.
- **linkwarden/linkwarden**: `apps/{extension,mobile,web,worker}`, `packages/`. `apps/web` = components, e2e/, playwright.config.ts, hooks, layouts, lib, pages, store, styles, tailwind.config.js. README: Link Rot 대응(웹페이지 Screenshot+PDF 보존), 하이라이트·주석, read-it-later+웹 아카이브, 협업.
- **DIYgod/RSSHub**: `lib/{api,assets,errors,middleware,routes,shims}`, `lib/app.ts`, `lib/app.worker.tsx`, `lib/server.ts`, `lib/container.ts`, `lib/config.ts`, `cloudflare.config.ts`, `wrangler.config.ts`. `cloudflare.config.ts` 원문: `compatibilityFlags: ['global_fetch_strictly_public']`, `compatibilityDate: '2026-12-01'`, `CACHE: bindings.kv()` (자동 프로비저닝 캐시 네임스페이스), `BROWSER: bindings.browser()`, `BrowserSession: exports.durableObject({ storage: 'sqlite' })`, `observability.enabled: true`, 주석 "Workers Paid plan recommended; Free plan 10ms CPU time limit per request, Paid plan 30s CPU time limit per request".
- **TryGhost/Ghost**: `core/` (Nx 모노레포), README 100M+ downloads badge, Digital Public Goods verified.
- **honojs/hono**: `src/{client,helper,middleware,preset,request,router,utils,validator}`, `adapters/`, `benchmarks/`, `runtime-tests/`, `vitest.config.ts`.
- **RSSNext/Folo**: `apps/`, `api/`, `locales/`, `docs/`, `icons/`.

## 3. 실제 이슈(사용자 불만/요구) — search_issues reactions desc

| 저장소 | 이슈 | 제목 | 반응 |
|---|---|---|---:|
| miniflux/v2 | #1925 | Pure-go Sqlite | 96 |
| miniflux/v2 | #797 | Deduplicate Feature | 62 |
| miniflux/v2 | #412 | Fresh frequency setting for single feed | 52 |
| miniflux/v2 | #253 | Implement tags for entries | 31 |
| miniflux/v2 | #2575 | Allow multiple categories for a feed | 26 |
| FreshRSS/FreshRSS | #3833 | [Feature] Subcategories | 24 |
| FreshRSS/FreshRSS | #1053 | LDAP/Active Directory | 19 |
| FreshRSS/FreshRSS | #8362 | [Feature] Run Docker rootless to improve security | 19 |
| FreshRSS/FreshRSS | #5794 | [Feature] Save any article given its URL | 18 |
| FreshRSS/FreshRSS | #948 | Clear duplicates | 15 |
| DIYgod/RSSHub | #14706 | Proposal for user system and user configuration | 3 |
| DIYgod/RSSHub | #3193 | 请求添加vk.com 支持 | 2 |
| karakeep-app/karakeep | #1782 | Support for external databases (like Postgres) | 39 |
| karakeep-app/karakeep | #2189 | Enhanced Prompt Customization for Advanced Tagging Workflows | 33 |
| karakeep-app/karakeep | #1652 | Option to enable archive.org as a middle-man | 19 |
| karakeep-app/karakeep | #295 | Allow Epub generation from multiple bookmarks | 19 |
| karakeep-app/karakeep | #705 | "Remind me of this" feature | 18 |
| linkwarden/linkwarden | #587 | [Feature Request] Export links to HTML | 57 |
| linkwarden/linkwarden | #499 | Mark as Read | 36 |
| linkwarden/linkwarden | #690 | sqlite as db in docker version | 30 |
| linkwarden/linkwarden | #138 | Avoid to capture message box about cookies | 27 |
| linkwarden/linkwarden | #1138 | Ability to archive pages that require login to view | 26 |
| RSSNext/Folo | #4782 | custom llm | 8 |
| RSSNext/Folo | #4663 | Add a custom AI large model API interface to support translation and summarization | 5 |
| RSSNext/Folo | #2678 | Customize Obsidian Properties | 4 |
| RSSNext/Folo | #780 | Automatic Removal of Duplicate Titles/Content | 2 |

## 4. Context7 공식 문서 검증 (원문 인용)

- **Workers Cache** https://developers.cloudflare.com/workers/cache/ : Worker 실행 전 캐시, Tiered default, request collapsing default, `Cache-Tag`+`ctx.cache.purge({tags})`, Set-Cookie/Authorization 자동 bypass, 예시 `public, max-age=3600, stale-while-revalidate=300`. **Cache API** https://developers.cloudflare.com/workers/runtime-apis/cache/ : `stale-while-revalidate`·`stale-if-error` 미지원, Set-Cookie 포함 응답 절대 미캐시, `cache.delete`는 해당 DC만.
- **Cache-Control** https://developers.cloudflare.com/cache/concepts/cache-control/ : SWR 완전 비동기(즉시 stale+UPDATING), `s-maxage`는 proxy-revalidate 함의해 SWR 비활성화, 정수 필수, Set-Cookie 미캐시.
- **HTMLRewriter** https://developers.cloudflare.com/workers/runtime-apis/html-rewriter/ : zero-copy streaming, 스크립트당 1회 생성, 핸들러 Promise 반환 가능, 텍스트 청크 누적, 핸들러 예외 시 잘린 응답 위험(try/catch). SPA shell 예시 https://developers.cloudflare.com/workers/examples/spa-shell/ : head OG meta·body bootstrap·per-request CSP nonce 주입.
- **D1** https://developers.cloudflare.com/d1/best-practices/use-indexes/ : 읽은 행 수 과금, EXPLAIN QUERY PLAN, 좌측 prefix, Partial index, PRAGMA optimize, 선행 `%` LIKE 무력화. https://developers.cloudflare.com/d1/platform/limits/ : 단일 스레드 순차, 1ms→~1000 qps, 100ms→~10 qps, 인덱스 PK SELECT <1ms, 바인드 100, SQL 100KB, 결과 50MB, 30초. FTS5 https://developers.cloudflare.com/d1/best-practices/use-indexes/ : trigram 3자 이상, unicode61 전체 토큰(한국어 형태소 미확인), external-content 동기화 권고.
- **React** https://react.dev/reference/react/lazy , memo, useOptimistic, useDeferredValue, useTransition (원문 상세는 02-research-raw-best-practices.md 참조).
- **Hono** https://github.com/honojs/hono : `cache` middleware(Cache API, private/no-store/no-cache·Set-Cookie·Authorization 우회, `keyGenerator`, `vary`), `etag` middleware(If-None-Match→304, RETAINED_304_HEADERS), `compress` middleware(gzip/deflate, threshold 기본 1024바이트, no-transform 스킵).
