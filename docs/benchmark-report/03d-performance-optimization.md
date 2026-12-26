# Phase 3 · 축 4 — 성능 및 최적화 (1:1 대조)

실측 한계 명시: `npm run build` 번들 크기·Lighthouse·TTFB·D1 `EXPLAIN QUERY PLAN`은 본 과제에서 **실행하지 않음(미확인)**. 아래는 코드 경로·공식 수치·메커니즘 기반 분석.

## 4.1 초기 로딩 / 번들 / 코드 스plit팅

| 항목 | FeedLog 현재 | 외부 Mecanism/수치 | 격차 |
|---|---|---|---|
| 초기 번들 분리 | `App.tsx:36-53` lazy 6개(AdminLoginPage, ComposerCard, ImageLightbox, PostDetailPage, EditPostModal, LegalPage), `FeedCard.tsx:13-15` MarkdownBody lazy + 평문 Suspense fallback | React 공식 https://react.dev/reference/react/lazy : 최초 렌더까지 load 안 함, Promise 캐시, **모듈 최상위 선언 필수** → FeedLog 준수. **Workers SPA shell 공식 예시** https://developers.cloudflare.com/workers/examples/spa-shell/ : head 즉시 스트리밍 + `<body>`에 `window.__BOOTSTRAP_DATA__` 주입 | **잘 설계됨**. 단 부트스트랩 데이터 주입 없음 → 초기 홈 로드 시 `fetchConfig`+`fetchAuthMe`+`fetchFeed`+`fetchTags` **4개 API 왕복**(App.tsx:156-175,211-224) 직렬/병렬 발생. HTMLRewriter로 `/`에도 초기 20건 인라인 주입 시 왕복 0으로 감소 가능(주의: `/` 캐시 시 개인화 `isAdmin` 분리). |
| 폰트/외부 CSS | `index.html` 실측: Google Fonts(Commissioner/Crimson Pro/Noto Serif KR/Spline Sans Mono/Material Symbols), jsdelivr Pretendard dynamic subset, `preconnect` 3개, Cloudflare Insights beacon | `CSP style-src 'unsafe-inline' https://cdn.jsdelivr.net https://fonts.googleapis.com` → **외부 렌더 블로킹 CSS 3~4개**; Material Symbols `display=block` | **LCP 리스크(수치 미확인)**. `font-display: swap`은 URL에 명시(crimson 등)이나 Material Symbols는 `display=block` → 아이콘 FOIT 가능. self-host/subset 또는 `media="print" onload` 전환 검토. |
| 압축 | `worker/index.ts`에 `compress` 미들웨어 없음; Cloudflare 엣지가 자동 gzip/brotli 적용 여부 **미확인** | `hono/compress` gzip/deflate, threshold 기본 1024바이트, `Cache-Control: no-transform` 스킵 | RSS XML·JSON API에 `hono/compress` 명시적 적용 가능(이미 설치). |
| 소스맵 | `upload_source_maps:false`(`wrangler.jsonc:7`), `tests/security.test.ts:64` 검증 | 보안 기준 우수 | 유지 |

## 4.2 렌더링 최적화

| 기법 | FeedLog | 외부 수치/메커니즘 | 격차 |
|---|---|---|---|
| 메모이제이션 | `FeedCard = memo(FeedCardBase)`(`FeedCard.tsx:358`) + `useCallback`/`useMemo` 다수(`App.tsx:63-70,545-561`) | React 공식 https://react.dev/reference/react/memo : `Object.is` 얕은 비교, **보장 아님**, React Compiler 시 수동 memo 불필요. `memo` 이점이 사라지는 패턴: `onSelectTag={handleSelectTagToggle}`은 안정적이나 `query={debouncedQuery}`, `selectedTag` 등 변경 시 **전체 카드가 리렌더**(모든 카드가 동일 props 수신). | `FeedCard`는 props 15개 중 `post`, `featured`, `query`, `selectedTag`, `isBookmarked`만 카드별 차이 → **검색어 1글자 변경 시 20장 전부 re-render + `<mark>` 재계산**. `useDeferredValue` + `useTransition` 병행 권장. |
| 리스트 가상화 | 없음(20건씩 커서 Load More로 청크 제한) | **Linkwarden** `@tanstack/react-virtual 3.14.13` + `react-window 1.8.10` + `react-masonry-css` 실사용(`apps/web/package.json`); **TanStack Virtual** 공식 count 10000/estimateSize 35; **react-window** overscanCount 3, `useDynamicRowHeight`(ResizeObserver) 비용 큼, `useIsScrolling` 간소화 | **현재 규모에선 불필요**(20건 청크). 단 누적 200~500건 시 `content-visibility:auto; contain-intrinsic-size`가 가상화보다 저침입(2026-12-04 계획 §7 제안, 적용 여부 **미확인**). 가상화는 **측정 후** 결정(02-research-raw-best-practices.md §1.3). |
| Suspense/깜빡임 | `MarkdownBody` lazy → fallback 평문 → 파서 도착 시 교체(`FeedCard.tsx:149-157`), `Suspense fallback={null}` 6개(`App.tsx:759,771,792,803,823,851`) | Workers SPA shell 스트리밍 + React `useTransition` 인터럽트 | **Plain→Markdown 전환 레이아웃 시프트(CLS) 가능**, 수치 **미확인**. `Suspense fallback={null}`은 전용 페이지 로딩 중 백지 순간 가능 → 최소 스켈레톤 권장. |
| 상태/effect 체인 | `App.tsx` 871줄, `useEffect` 9개, `feedSeqRef`·`loadingMoreRef`·`detailPostRef`·`feedScrollRef`·`statsRefreshTimerRef` 5개 ref, `scheduleStatsRefresh` 3s 디바운스 | React 공식: 상태 지역화·Effect 체인 제거·`useTransition`; **TanStack Query** `useInfiniteQuery` (`hasNextPage && !isFetching`, `maxPages:3`, 순차 리프레시) |필터 변경 중 낡은 응답 차단 로직은 정확하나 **수동 동시성 제어의 유지보수 비용**. TanStack Query 전환 시 제거 가능. |

## 4.3 쿼리 / D1 / 네트워크 비용

### FeedLog 요청당 쿼리 수 실측(코드 추적)
| 엔드포인트 | 쿼리 수/동작 | 병목 |
|---|---|---|
| `GET /api/posts?stats=0` (피드 기본) | ① `SELECT posts ... LIMIT 21` → ② `hydratePosts`: `post_tags IN(20)` + `post_media IN(20)` 병렬 2건 = **총 3회 와이어 왕복**(Promise.all 병렬이나 `posts` 결과 이후 의존) | N+1은 아니나 **페이지당 고정 3 round-trip**, `limit+1`×hydrate. |
| `GET /api/tags` (피드 병렬 호출) | `fetchRankedTags`(JOIN 3테이블 GROUP BY) + `getArchiveStats`(COUNT/SUM + COUNT DISTINCT) = **2회**(`worker/index.ts:241-248`) | `App.tsx:212-221`에서 `/api/posts`와 `/api/tags` 병렬 → **초기 로드 합계 5 D1 쿼리 + 2 HTTP 요청**. `Cache-Control: public, max-age=30, stale-while-revalidate=60`이나 **조회수 갱신 시 3초 뒤 `refreshTags()`가 매번 재호출**(`App.tsx:188-195`). |
| `GET /api/posts?sort=views` | `ORDER BY view_count DESC, created_at DESC, id DESC`(`posts.ts:308`) | **대응 인덱스 없음**(`0001_init.sql:53-63`) → Data 표면에서 `SCAN` 가능성(EXPLAIN 미실행 **미확인**). D1은 **읽은 행 과금**, 단일 스레드 ~1,000 qps@1ms / ~10 qps@100ms(https://developers.cloudflare.com/d1/platform/limits/). |
| `GET /api/posts?q=...` | FTS5 MATCH OR `LIKE '%q%'` 4회(`posts.ts:243-251`) | **선행 `%` LIKE는 B-tree 인덱스 무력화**(https://developers.cloudflare.com/d1/best-practices/use-indexes/), OR 결합으로 FTS 인덱스 단독 사용 저해. `unicode61` 한국어 형태소 품질 **미확인**. |
| `GET /rss.xml` | `listPosts({type:'all',limit:30})` → 3회 | 30건 상한, 태그별 RSS 없음. |
| `GET /sitemap.xml` | `SELECT id,updated_at ... LIMIT 5000` 1회 | 5000 상한, 404/soft404 방지 양호. |
| POST `/api/posts/:id/view` | `readViewedIds`(HMAC 검증) + `getPostById`(중복 시) 또는 `incrementPostView`(UPDATE RETURNING) + `appendViewedId` = **1~3회** + **Set-Cookie 발급** | D1 쓰기는 다중 리전 내구화로 **수 ms**(공식 Limits). **Set-Cookie로 인해 Cloudflare 캐시에서 자동 제외**(공식 Cache-Control 문서) → 조회수 트래픽은 매 요청 Origin(D1) 직통. |

### 외부 최적화 대조
- **RSSHub `lib/middleware/cache.ts`**: `globalCache.get(key)` → 원자적 `claim(controlKey, requestTimeout)` → HIT 시 `RSSHub-Cache-Status: HIT` 즉시 반환, 미스 시 단일 fetcher만 실행, 대기자는 6초×10회 폴링. Workers 배포에서는 `CACHE: bindings.kv()`(기본 엣지 캐시 60초, `cacheTtl>=30`, negative lookup 캐시, https://developers.cloudflare.com/kv/concepts/how-kv-works/).
- **Workers Cache** https://developers.cloudflare.com/workers/cache/ : **Worker 실행 전 캐시**, Tiered + **request collapsing**(동시 요청 1회 실행), `Cache-Tag`+`ctx.cache.purge({tags})`로 발행 시 `/api/tags`·`/rss.xml`·`/sitemap.xml` 무효화 가능. **Cache API**(`caches.default`)는 SWR 미지원·DC 로컬·collapse 미지원 → **두 계층 차이를 이해해야 함**.
- **SWR** https://developers.cloudflare.com/cache/concepts/cache-control/ : `max-age=600, stale-while-revalidate=30` → 만료 후 첫 요청이 즉시 stale+UPDATING 반환, 백그라운드 재검증. **`s-maxage`는 `proxy-revalidate`를 함의해 SWR 비활성화** → FeedLog의 `public, max-age=30, stale-while-revalidate=60`(/api/tags)은 SWR 활성이나 max-age 30초로 짧음, 새 글 발행 시 30~90초 사이 태그/통계 지연 가능 → `Cache-Tag` purge 또는 waitUntil 무효화로 보완.
- **HTMLRewriter** https://developers.cloudflare.com/workers/runtime-apis/html-rewriter/ : zero-copy streaming, **핸들러 예외 시 잘린 HTML 응답** → FeedLog `/p/:id`의 `.on()` 핸들러에 try/catch 없음(`worker/index.ts:502-533`), `pageTitle`/`description` 계산은 안전하나 방어적 래핑 권장. 인스턴스는 스크립트당 1회 생성 권고(현재 요청마다 `new HTMLRewriter()` → 오버헤드 **미확인**).
- **Miniflux**: Go 단일 바이너리 + PostgreSQL, `internal/reader` 파이프라인 + `internal/metric`, "simple, fast, lightweight" 설계. FeedLog 대비 **컴파일·쿼리 실행 속도 우위**이나 **인프라 비용/배포 복잡도 열위**(FeedLog 무료 Worker+D1+R2).

## 4.4 대용량·고빈도 이벤트 / 체감 속도

| 시나리오 | FeedLog 한계 | 외부 대조/개선 |
|---|---|---|
| 조회수 폭주(인기 글) | 매 조회마다 D1 `UPDATE` 쓰기 + `Set-Cookie` → 캐시 불가 + 단일 스레드 D1直결. **쿠키 12칸** 초과 시 재집계 | Cloudflare Web Analytics(쿠키 0·ABR·무료 상한 없음, https://blog.cloudflare.com/privacy-first-web-analytics/)로 공개 조회수 대체하거나, **Plausible 일일 솔트 해시**(`hash(daily_salt+domain+ip+ua)`, 24시간 회전·원본 미저장, https://plausible.io/data-policy)로 쿠키 없이 `(post_id, day, hash)` UNIQUE dedupe + 배치 write |
| 북마크 다수 | `Promise.allSettled(ids.map(fetchPostDetail))` → N개 HTTP 병렬(`App.tsx:137`), 50개면 50요청, 서버 부하 + 브라우저 커넥션 포화 | 단일 `POST /api/posts/batch` (ids IN, 최대 50) 또는 서버 북마크 테이블 + 페이지네이션 |
| 링크 프리뷰 폭주/지연 외부 | 5s timeout, 요청 내 동기, 캐시 없음, 중복 fetch 방지 없음 | RSSHub `claim` 인플라이트 + KV 캐시 + `ctx.waitUntil` |
| 대량 피드 누적 | Load More로 DOM 선형 증가, `maxPages` 없음 | TanStack Query `maxPages:3` / `content-visibility:auto` / 필요 시 `@tanstack/react-virtual`(Linkwarden 실사용) |
| 로그인 무차별 대입 | 인메모리 Map IP당 10회/10분(`auth.ts:7-9`), 워커 콜드스타트·멀티 인스턴스에서 리셋, `pruneExpiredAttempts`는 size>=1000일 때만(`auth.ts:154-159`) | KV/DO 기반 분산 카운터, Cloudflare Turnstile(Karakeep이 `@marsidev/react-turnstile` 사용) |

## 4.5 트레이드오프 요약
- **현재 구조의 정당성**: 단일 Worker + D1 + R2 + 정적 자산, 초기 번들 lazy 분리, 커서 페이지네이션, Image Transformations 2 preset 고정($0/월 5,000 변환 상한 준수, `shared/media.ts:11-15`), 소스맵 비활성 — **소규모 1인 아카이브에 과잉 없이 잘 맞음**.
- **성능 투자 우선순위(비용 대비 효과)**: ① `(view_count DESC, created_at DESC, id DESC)` 인덱스 + FTS 쿼리 분리(마이그레이션 1건) → ② `hono/etag`+`hono/cache`+`Cache-Tag` 무효화(신규 의존 0) → ③ `/` 부트스트랩 주입으로 초기 API 왕복 절감 → ④ TanStack Query/useDeferredValue → ⑤ 조회수 쿠키→일일 솔트 해시/WA 전환 → ⑥ 가상화는 **프로파일러 측정 후**.
