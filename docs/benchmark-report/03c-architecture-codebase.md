# Phase 3 · 축 3 — 아키텍처 및 코드베이스 설계 (1:1 대조)

## 3.1 구조·레이어·결합도 1:1

| 프로젝트 | 구조/레이어 (실제 디렉토리 근거) | 데이터/상태/API 패턴 | FeedLog 도입 가능성 |
|---|---|---|---|
| **FeedLog** | 단일 Worker `worker/index.ts`(576줄) + `worker/lib/{posts,tags,rss,sitemap,auth,views,validation,linkPreview,escape}` 9모듈; 프론트 `src/App.tsx`(871줄 오케스트레이터)+components 26+hooks 5+`services/api.ts`; `shared/{types,media}`; `migrations/0001_init.sql` | React useState props drilling, 수동 `history.pushState`, fetch wrapper, D1 raw SQL, R2 직접, 조회수/로그인 실패 인메모리, localStorage 4종 | 기준점 |
| **miniflux/v2** (Apache-2.0) | `main.go` + `internal/{api,cli,config,crypto,database,fever,googlereader,http,integration,locale,mediaproxy,metric,model,oauth2,proxyrotator,reader,storage,systemd,template,timezone,ui,urllib,validator,version,worker}`; `internal/reader/`에 `parser,processor,scraper,readability,rewrite,sanitizer,urlcleaner,fetcher,filter,opml,rss,atom,json,date,encoding,xml` | 단일 Go 바이너리 + PostgreSQL. **관심사별 패키지 분리**(fetch→parse→sanitize→rewrite→store→UI), `internal/http/{client,request,response,server}`, `internal/mediaproxy` | **높음**: linkPreview를 `fetch→validate→scrape→sanitize→preserve` 파이프라인으로 분리, URL 정제(`urlcleaner`) 차용 가능(Apache-2.0 호환) |
| **karakeep-app/karakeep** (AGPL-3.0) | pnpm/Nx 모노레포 `apps/{web,workers,mobile,cli,mcp,browser-extension,landing}` + `packages/{api,db,shared,shared-react,shared-server,trpc,sdk,mcp}`; `apps/workers/workers/{crawlerWorker,assetPreprocessingWorker,backupWorker,importWorker,inference,searchWorker,embeddingsWorker,ruleEngineWorker,feedWorker,webhookWorker,videoWorker,adminMaintenanceWorker}` | **Next.js 16.5.3 + React 19.3 + tRPC 11.9 + @tanstack/react-query 5.90 + Zustand 5 + Drizzle ORM + better-auth 1.7.30 + Zod 4 + Lexical 에디터 + nuqs(URL 상태)** | **높음(패턴만, 코드 복제 금지)**: 크롤/전처리/백업을 워커 큐로 분리, URL 상태 `nuqs`, 에디터 `Lexical`, `@tanstack/react-query` |
| **linkwarden/linkwarden** (AGPL-3.0) | Yarn 모노레포 `apps/{web,worker,mobile,extension}` + `packages`; `apps/web/{components,hooks,layouts,pages,store,styles,e2e}` + `playwright.config.ts` | Next.js + `@tanstack/react-query 5.51` + **`@tanstack/react-virtual 3.14.13` + `react-window 1.8.10` + `react-intersection-observer 9.13`** + Zod 4 + Radix/Headless + `react-i18next` + `react-masonry-css` | **높음(패턴만)**: E2E Playwright 골격, 가상화/무한스크롤 조합, 보존(Preservation) 서비스 분리 |
| **DIYgod/RSSHub** (AGPL-3.0) | `lib/{app.ts,app.worker.tsx,server.ts,container.ts,config.ts,middleware/...,routes/...}`, `cloudflare.config.ts`, `wrangler.config.ts` | **Cloudflare Workers**: `CACHE: bindings.kv()`, `BROWSER: bindings.browser()`, `BrowserSession: exports.durableObject({storage:'sqlite'})`, `global_fetch_strictly_public`, Hono 미들웨어 `lib/middleware/cache.ts`(`claim` 원자적 인플라이트 + `RSSHub-Cache-Status: HIT`) | **매우 높음(동일 런타임)**: KV 캐시 + DO 세션 + 인플라이트 클레임 패턴 |
| **TryGhost/Ghost** (MIT) | `core/` Nx 모노레포(100M+ 다운로드, DPG 인증), `docs/` | Express/Bookgear 계열, MySQL, Động적 테마 엔진, Content API + Admin API + Members, ActivityPub, 뉴스레터 | **중간**: 태그 컬렉션/자체 RSS/SEO 메타 모델링은 참고, 전체 이식은 과함 |
| **RSSNext/Folo** (AGPL-3.0) | `apps/`, `api/`, `locales/`, `docs/` | 모던 RSS 리더 + AI 요약/번역/커스텀 LLM 이슈(#4782,#4663) | 낮음(UX 트렌드 참고) |
| **honojs/hono** (MIT, FeedLog 의존) | `src/{middleware,router,validator,helper,jsx,client,...}`, `adapters/`, `benchmarks/`, `runtime-tests/` | `hono/cache`(Cache API), `hono/etag`(If-None-Match→304), `hono/compress`(gzip threshold 1024), `hono/secure-headers`, `hono/body-limit`, `hono/timeout` | **즉시 적용 가능(이미 설치됨)** |

## 3.2 데이터 모델링 대조

### FeedLog (`migrations/0001_init.sql`)
- `posts`(id TEXT PK, type CHECK note/news, title, body NOT NULL, link_* 6, is_pinned, view_count, created_at, updated_at) + `tags`/`post_tags`(PK 복합, FK CASCADE) + `post_media`(post_id nullable FK, r2_key UNIQUE) + `posts_fts` FTS5(`unicode61`, **external-content 아님** → `syncPostFts`가 DELETE+INSERT로 수동 동기화, `posts.ts:340-364`).
- 인덱스 4개: `idx_posts_pinned_created(is_pinned DESC, created_at DESC, id DESC)`, `idx_posts_type_created(type, created_at DESC)`, `idx_post_tags_tag(tag_id, post_id)`, `idx_post_media_post(post_id, sort_order)`.
- **확정된 구조적 약점**:
  1. **조회수 정렬 인덱스 부재**: `ORDER BY p.view_count DESC, p.created_at DESC, p.id DESC`(`posts.ts:308`)에 대응하는 `(view_count DESC, created_at DESC, id DESC)` 인덱스 없음 → `sort=views`는 D1에서 `SCAN posts` + `TEMP B-TREE ORDER BY` 가능(EXPLAIN QUERY PLAN 미실행 → **미확인**이나 스키마상 인덱스 부재 확정). D1은 **읽은 행 수 과금**(https://developers.cloudflare.com/d1/best-practices/use-indexes/).
  2. **검색 WHERE 절이 인덱스와 불일치**: `q` 검색 시 `posts_fts MATCH` OR `LIKE '%q%'` 4개(`posts.ts:243-251`), FTS5 MATCH 서브쿼리 결과와 LIKE FULL SCAN이 OR로 결합 → 쿼리 플래너가 FTS 인덱스를 단독 활용하지 못하고 `posts` 스캔 유도 가능. `LIKE '%...%'` 선행 와일드카드는 B-tree 무력화(공식 문서).
  3. **FTS5를 external-content로 전환 안 함**: 현재 매 저장마다 `getPostById` → `DELETE`+`INSERT` 2문 배치(`posts.ts:340-364`), 본문·태그 변경 시 중복 저장·동기화 비용.
  4. **link_url UNIQUE/정규화 부재** → 중복 News 저장 허용(03a §1.2-4).
  5. **북마크가 서버 스키마에 없음** → localStorage ID 배열 + `Promise.allSettled(ids.map(fetchPostDetail))` N+1(`App.tsx:126-148`), 기기 간 동기 불가, ID 유효성 검증 불가.
  6. **버전/낙관적 잠금 컬럼 없음** → 동시 편집시 last-write-wins.

### 외부 대조
- **Miniflux**: PostgreSQL 정규화 + `internal/database/migrations.go` 마이그레이션 관리, `internal/model` 도메인 모델, category/feed/entry 계층(SQLite experimental 이슈 #1925 96 reactions). **교훈**: 인덱스/마이그레이션을 코드와 함께 버전 관리.
- **Karakeep/Linkwarden**: Drizzle ORM + `packages/db` 분리, `packages/trpc`(Karakeep)로 **엔드투엔드 타입 안전 API**, Zod 스키마 검증 공유, URL 상태 `nuqs`.
- **RSSHub**: routes 디렉토리 기반 **플러그인/어댑터 확장 구조**(`lib/routes/` + `lib/registry.ts`), `lib/middleware/`에 cache·access-control·anti-hotlink·trace·sentry·header·parameter를 미들웨어로 조합. FeedLog은 `app.use('*')` 단일 보안 미들웨어 + `/api/admin/*` 인증만 있어 **확장 지점(플러그인 훅) 없음**.

## 3.3 API/이벤트 패턴 및 확장 구조

| 패턴 | FeedLog | 선도 OSS | 전이 가능성 |
|---|---|---|---|
| API 타입 안전성 | `shared/types.ts` 수동 인터페이스, `services/api.ts` fetch 래퍼, `parseSavePayload` 수동 런타임 검증(`validation.ts`) | Karakeep tRPC 11 + Zod 4 + `@trpc/tanstack-react-query`; Linkwarden Zod; Miniflux REST API(`miniflux.app/docs/api.html`) | **높음**: Hono + `zod`(`@hono/zod-validator`)로 요청/응답 스키마 공유, 프론트는 TanStack Query |
| 상태 관리·캐시 | App.tsx 30+ useState, `feedSeqRef`/`loadingMoreRef` 수동 레이스 가드, `scheduleStatsRefresh` 3s 디바운스 | Karakeep/Linkwarden `@tanstack/react-query`(캐시·재검증·낙관적·무한쿼리 표준), Karakeep `zustand` | **높음**: `useInfiniteQuery`+`useMutation`으로 `feedSeqRef`/`loadingMoreRef`/수동 낙관 제거(02-research-raw-best-practices.md §1.4) |
| 백그라운드/이벤트 | `ctx.waitUntil` 미사용, linkPreview 요청 내 동기 | RSSHub 인플라이트 클레임; Karakeep 전용 워커 큐(crawler/assetPreprocessing/backup/import/search); Miniflux `internal/worker` | **중간~높음**: `ctx.waitUntil`로 조회수 통계 갱신/링크 프리뷰 캐시 워밍 분리(30초 제한), 대규모면 Queue/DO |
| 라우팅/SEO | 수동 pushState + `readInitialRoute` + `/p/:id` HTMLRewriter | Cloudflare 공식 SPA shell 예시(https://developers.cloudflare.com/workers/examples/spa-shell/, bootstrap 데이터 + per-request CSP nonce); Karakeep `nuqs` | **높음**: `window.__BOOTSTRAP_DATA__`로 초기 피드/설정 주입 → 초기 API 왕복 2회(`fetchConfig`+`fetchAuthMe`+`loadFeed`) 제거 |
| 확장성 | `worker/index.ts`에 라우트·보안헤더·SEO·정적폴백 집중(576줄) | RSSHub `lib/middleware` 조합 + `lib/routes` 플러그인; Hono `app.route()` 모듈화 | **높음**: `worker/routes/{public,admin,seo}.ts` + `worker/middleware/security.ts` 분리 |

## 3.4 현재 코드베이스 도입 가능 패턴 우선순위 (구체 매핑)

1. **`hono/cache` + `hono/etag` + `hono/compress`** (`honojs/hono` MIT, 이미 의존성 설치): `/api/tags`, `/api/config`, `/rss.xml`, `/sitemap.xml`, `/p/:id`에 ETag/304 및 Cache API 적용. **주의**: `Set-Cookie` 응답(`/api/posts/:id/view`, `/api/auth/*`)은 자동 바이패스됨(공식 문서) → 캐시 대상과 쿠키 발급 경로 분리 설계 필수.
2. **`ctx.waitUntil` + KV 인플라이트 클레임** (`RSSHub lib/middleware/cache.ts` 패턴): 링크 프리뷰 결과를 KV `CACHE`에 캐시(기본 엣지 TTL 60초, `cacheTtl>=30`), 동시 동일 URL 요청 단일화.
3. **TanStack Query + Zod + `@hono/zod-validator`** (`Karakeep/Linkwarden` 패턴): `App.tsx`의 수동 시퀀스 락·낙관적 롤백·재시도 제거, `parseSavePayload`를 공유 Zod 스키마로 승격.
4. **`useDeferredValue`/`useTransition`/`useOptimistic`** (React 19 공식, 새 의존성 0): `App.tsx:114-119` 디바운스 대체, 탭 전환 인터럽트, 삭제/수정/고정 낙관적+자동 롤백.
5. **WAI-ARIA Feed 패턴 + Radix/Headless 대신 최소 ARIA 속성 보강** (새 의존성 0): `FeedCard.tsx:93`, `App.tsx:679`.
6. **FTS5 `trigram` 또는 external-content + `(view_count DESC, created_at DESC, id DESC)` 인덱스** (D1 마이그레이션 1건): `migrations/0001_init.sql`에 `0002` 추가. **주의**: `unicode61` 한국어 조사/어미 품질 **미확인**, trigram은 3자 이상만 매치 → 짧은 검색어는 LIKE 보조 유지.
7. **플러그인/미들웨어 분리**: `worker/index.ts` 576줄 → `worker/middleware/security.ts`, `worker/routes/{public,admin,feed,seo}.ts`, `worker/lib/linkPipeline.ts`(fetch→validate→sanitize).

## 3.5 라이선스 호환성 매트릭스

| 소스 | 라이선스 | FeedLog(Public, 상용 가능성 배제 불가)에서의 차용 경계 |
|---|---|---|
| miniflux/v2, honojs/hono, TryGhost/Ghost, wallabag, linkding | **Apache-2.0 / MIT** | 코드 발췌·수정·배포 허용(저작권/라이선스 고지 유지). **안전한 직접 차용군** |
| karakeep-app/karakeep, linkwarden, RSSHub, FreshRSS, RSSNext/Folo | **AGPL-3.0** | 네트워크 상호작용 제공 시 수정판 소스 공개 의무 발생 가능 → **아키텍처/UX 패턴만 참고, 코드 복사 금지**. FeedLog이 Public 저장소이나 전체가 AGPL로 전환될 리스크 회피 |
| WAI-ARIA/WCAG/NN/g/Cloudflare 공식 문서 | 표준/공개 문서 | 구현 참고 자유, 출처 표기 권장 |
