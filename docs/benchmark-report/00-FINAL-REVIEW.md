# Phase 4 — 최종 종합 검토물 및 고도화 청사진 (FeedLog 벤치마킹)

작성일: 2026-12-26 | 기준 커밋: `f8370a8` (origin/master와 동일, 사전 fetch 확인) | 라이브 실측: `https://feedlog.yunyun.page` totalCount 1 / views 2 / tags 0, `/api/health` ok d1/r2 true
선행 문서: `01-as-is-baseline.md`, `02-discovery-and-selection.md`, `03-deep-dive-analysis.md` + `03a`~`03f`, 원문 보관 `02-research-raw-*.md` 4건

---

## 1. Executive Summary & 자동 결정 내역

### 1.1 객관적 위치
FeedLog는 **단일 Cloudflare Worker(React 19 + Vite + Hono) + D1 + R2 + GitHub Actions**로 구성된 1인 공개 지식 아카이브로, `Note(심층 노트) + News(업계 소식)` 크로노 타임라인에 **공개 조회수·태그(Hot/New 랭킹)·FTS5 검색·OG 링크 프리뷰·이미지 4장·RSS 2.0·sitemap·HTMLRewriter SEO·CSP/보안 헤더 일치·81개 테스트·런북**을 갖춘 **엔지니어링 완성도가 높은 초기 단계 서비스**다. 공개 전환 직후(라이브 1건)이며, `yunyun.page` 허브 12개 서비스 중 하나다.

상용 10개·OSS 6개·표준 3개·실패 10사례군 전수 대조 결과, **"공개 조회수 + Note/News 2형 + 태그 + RSS + OG 어드민 + 단일 워커 무료 운영"의 동시 조합은 발견된 경쟁작 어디에도 없음(미확인)**. 이는 명확한 차별점이나, **Export·중복 방지·읽음 상태·ARIA Feed 접근성·쿼리 인덱스·캐시 계층**에서 공통적으로 뒤처진다.

### 1.2 가장 치명적인 격차 Top 5

| # | 격차 | 정량적 근거 |
|---|---|---|
| 1 | **데이터 이관성(Export) 부재** | `/rss.xml` 30건(`worker/index.ts:466`) + `/sitemap.xml` URL만; Linkwarden #587 "Export links to HTML" **57 reactions**, Miniflux OPML import/export 공식, Omnivore 15일 export 후 전량 삭제·FriendFeed export 부재로 ArchiveTeam 2.4TB 구조 |
| 2 | **WAI-ARIA Feed Pattern 미준수** | `FeedCard.tsx:93` `<article>`에 `role="article"`, `tabindex="0"`, `aria-posinset`, `aria-setsize`, `aria-labelledby` 전무; `App.tsx:679` `role="feed"` 없음; Page Down/Up·Ctrl+Home/End 미구현; SC 4.1.3 결과 수 미전달 |
| 3 | **D1 쿼리/캐시 비효율** | `sort=views` 정렬 인덱스 부재(`migrations/0001_init.sql:53-63` vs `posts.ts:308`), 선행 `%` LIKE 4개 OR FTS(`posts.ts:243-251`), `/api/posts` 페이지당 3회 D1 왕복, `Set-Cookie`(조회수)로 엣지 캐시 자동 무력화, `hono/cache`·`hono/etag` 미적용 |
| 4 | **낙관적 업데이트 롤백 및 동시성 수동 제어** | 삭제·수정 실패 시 롤백 없음(`App.tsx:520-522,832-837`), `feedSeqRef`·`loadingMoreRef` 수동 락(`:103-105`), 북마크 탭 `Promise.allSettled(ids.map(fetchPostDetail))` N+1(`:137`), 조회수 HMAC 쿠키 12칸 초과 재집계(`views.ts:114-118`) |
| 5 | **파워유저 기능 공백(중복·읽음·태그별 RSS·백그라운드 수집)** | `link_url` UNIQUE 없음(Miniflux #797 **62 reactions**, FreshRSS #948 15, Folo #780 2), 읽음 상태 없음(Linkwarden #499 **36**), 태그별 RSS 없음(Ghost 공식 제공), 링크 프리뷰 요청 내 동기 5s(Karakeep crawlerWorker·RSSHub claim 대비) |

### 1.3 가장 강력한 벤치마크 톱 3

1. **Micro.blog** — 문제 정의·포지셔닝(광고 0·알고리즘 0·크로노 타임라인·RSS·북마크)이 FeedLog와 가장 정확히 일치. **배울 점**: 300자 절단·조회수 없음의 반대 지점 명확화.
2. **miniflux/v2 (Apache-2.0)** — 경량 단일 바이너리·보안(트래커 제거·외부 JS 차단)·키보드·OPML·24언어·인덱스/파이프라인 설계. **라이선스 호환 직접 차용 가능** 유일한 최상위 레퍼런스.
3. **RSSHub + DIYgod/RSSHub(Cloudflare Workers 동일 런타임)** — `cloudflare.config.ts` 실측 KV `CACHE` + DO(SQLite) + `global_fetch_strictly_public`, `lib/middleware/cache.ts` 원자적 인플라이트 클레임. **동일 플랫폼 성능 패턴 직결**.

(보조 톱: **Karakeep** 기능 깊이·워커 큐, **Ghost** 태그 컬렉션별 자체 RSS, **WAI-ARIA Feed Pattern** a11y 계약)

### 1.4 자동 결정 내역 (사용자 확인 없이 자율 확정한 모든 분기)

| 항목 | 자율 결정 | 근거 |
|---|---|---|
| 조사 범위·도메인 경계 | "단일 저자 공개 지식 아카이브(Note+News 타임라인+태그/검색+RSS+공개 조회수+OG 프리뷰+북마크)"로 고정 | `worker/index.ts:112`, `App.tsx:589-713` |
| 비교 가중치 | 문제정의 25 / 기능겹침 25 / 아키텍처 전이성 20 / 유지보수 활성 15 / 1차 검증 가능성 10 / 라이선스 5 | 임무 "스타보다 설계 품질·핵심 구현 패턴 우선" |
| 선정 수·분할 | 19개 실체 선정 + 20+ 후보 나열·제외 사유; Phase 3은 6축 파일 `03a`~`03f` 분할 + `03` 인덱스 | 토큰 한계로 인한 축약 방지(임무 1.3) |
| 1차 검증 도구 | GitHub MCP API(메타·디렉토리·릴리스·이슈), Context7 공식 문서, 공식 가격/기능/도움말, HN/작가 증언 | 임무 1.5 |
| 라이선스 정책 | MIT/Apache-2.0은 코드 차용 허용, **AGPL-3.0은 패턴 참고·코드 복제 금지** | Public 저장소·상용 가능성 배제 불가 |
| 언어·비중 | 보고서 한국어(AGENTS.md), 글로벌 70% + 한국 30%, 양쪽 전수 | FeedLog 한국어 UI + Hub 인접성 |
| 모호한 구현 가정 | 가상화는 **프로파일러 측정 후**, 조회수는 **공개 조회수 유지 + 쿠키/캐시 개선** 방향, 단일 비밀번호 인증 **유지하되 분산 레이트리밋 강화** | 현재 제품 정체성(광고 0·조회수 공개·1인 운영) 보존이 최선 |
| 미확인 처리 | 번들 실측·Lighthouse·EXPLAIN QUERY PLAN·한국어 FTS5 품질·DNS rebinding 방어·E2E 미보유 등 전부 `미확인` 명시 | 임무 1.5 |

---

## 2. 종합 비교 매트릭스 (`현재 프로젝트` 첫 열 고정)

| 축 | **현재 프로젝트 (FeedLog)** | Micro.blog | Ghost(+OSS) | Karakeep | Linkwarden | Miniflux | RSSHub | Folo | Velog / Tistory / Brunch(한국) |
|---|---|---|---|---|---|---|---|---|---|
| **기능** | Note+News 2형, 커서 20건, 태그 Hot3/New72h, FTS5+LIKE, 공개 조회수(HMAC 12칸/6h), OG 프리뷰+이미지 4장, localStorage 북마크, RSS 1개·sitemap, 어드민 | 크로노+RSS/JSON 인바운드, Premium 북마크/하이라이트, ActivityPub; **300자 절단·조회수 없음** | 태그 컬렉션 전용 페이지+**자체 RSS**+사이트맵, 뉴스레터, OG API; 공개 조회수 없음(미확인) | 링크+노트+이미지/PDF, 자동 메타수집, 전문+시맨틱 검색, LLM 태깅/요약, OCR, 규칙, 확장/CLI/MCP | **Screenshot+PDF 보존**, 하이라이트·주석, 협업, 읽음 요청 #499(36), Export #587(57) | RSS/Atom/JSON, **OPML import/export**, 트래커 제거·외부JS 차단, scraper/rewrite, regex 필터, 키보드·터치, Fever/GA API, 24언어; entry 태그 #253(31) 미구현 | 경로별 RSS 생성, 1,000+ 파서, Workers KV/DO 캐시 | AI 번역/요약·커스텀 LLM, Obsidian 연동 | Velog 태그·시리즈·다크모드(RSS/조회수 미확인) / Tistory `/rss`·`/tag` / Brunch 작가별 RSS·라이킷 |
| **UX/디자인** | Stitch Editorial Paper 토큰(#FFF8F6/#C2410C), 3컬럼, 다크모드, 스켈레톤3, Load More, 라이트박스(화살표/스와이프/카운터/alt), `useModal` 포커스 트랩, `/`·Cmd+K; **ARIA Feed 미준수·롤백 없음** | 미니멀 크로노, 알고리즘 없음 | 테마 엔진, 태그 IA | Next.js 16 + Radix 20+·Lexical·nuqs·sonner·`react-hotkeys-hook` | Radix/Headless, `@tanstack/react-virtual`, `react-intersection-observer`, i18next | 반응형(앱 불필요), **WAI 키보드/터치**, 24언어 | 개발자용 UI·캐시상태 헤더 | 모던 AI 리더 | Velog 개발자 UI / Tistory 스킨 / Brunch 에세이 매거진 |
| **아키텍처** | 단일 Worker `index.ts` 576줄 + lib 9, `App.tsx` 871줄 props drilling, D1 raw SQL+FTS5, R2, localStorage 4종, 수동 pushState | SAAS 호스팅 | Nx 모노레포 `core/`, MIT, 100M+ DL | pnpm 모노레포 `apps/{web,workers,mobile,cli,mcp}`, tRPC 11 + React Query 5 + Drizzle + better-auth + Zod, **12개 백그라운드 워커** | Yarn 모노레포 `apps/{web,worker,mobile,extension}`, React Query + Playwright E2E | 단일 Go 바이너리 + PostgreSQL, `internal/` 관심사 분리 | **Workers** `app.worker.tsx`, `cloudflare.config.ts`, KV+DO, `lib/middleware/*` | `apps/`+`api/`+`locales/` | SAAS(포털/카카오 종속) |
| **성능 전략** | lazy 6+MarkdownBody, 커서 limit 1~50, Image Transformations 2 preset($0 한도), `/api/tags` SWR 30/60; **페이지당 D1 3회, views 인덱스 없음, Set-Cookie 캐시 무력화** | SAAS CDN | CDN/테마 캐시 | 워커 큐 분리, Next 컴파일 빌드 | react-window/virtual, Preserve 워커 | Go+PG 경량, 읽은 행 최소화 | **원자적 인플라이트 클레임**, Workers Cache Tiered+collapsing, Cache-Tag | - | 포털 캐시 / 검색 유입 의존 |
| **라이선스/가격** | **무료**(Cloudflare 무료 티어 가정, 유료 청구 **미확인**), runtime 4개 전부 MIT | $5~20/월(연 $50~150) | Pro $18~199/월 / **MIT 셀프호스트 무료** | **AGPL-3.0** (패턴만) | **AGPL-3.0** (패턴만) | **Apache-2.0** (직접 차용 가능) | **AGPL-3.0** (패턴만) | **AGPL-3.0** | 무료(광고/수수료/게이트 있음) |
| **핵심 강점** | 차별적 조합·보안/테스트/런북·운영 단순성 | 순수 크로노 철학 | 태그별 RSS·SEO·MIT | 기능 깊이·자동화·MCP | Link Rot 보존 | 경량·보안·확장·i18n | 동일 엣지 플랫폼 검증 | 최신 리더 UX | 한국어·유통 |
| **핵심 약점** | Export·ARIA·인덱스/캐시·롤백·1인 유지보수 | 300자·조회수 없음·$10 잠금 | 과함·$18/월·조회수 | 무거운 셀프호스트·AGPL | 무거움·AGPL | entry 태그·PostgreSQL | 설정/인증(#14706) | AI 의존 | 플랫폼 종속·정체 |

---

## 3. 차용할 베스트 프랙티스 vs 절대 피해야 할 안티패턴

| 영역 | 차용할 베스트 프랙티스 (출처) | 절대 피해야 할 안티패턴 (실패 근거) |
|---|---|---|
| 데이터 소유권 | **OPML/JSON/Markdown 정식 Export + 원문 URL 보존**(miniflux README, Linkwarden #587 57, Karakeep #295 19) | **Export 없는 아카이브**(Omnivore 15일 후 전량 삭제, FriendFeed export 부재→ArchiveTeam 2.4TB, Posterous 즉시 소실) |
| 중복·정리 | 저장 시 동일 `link_url` 경고/병합 + 정기 중복 정리(Miniflux #797 62, FreshRSS #948 15, Folo #780 2) | 중복 누적 → 통계·조회수·FTS 왜곡(FeedLog 현재 UNIQUE 없음) |
| 접근성 | **WAI-ARIA Feed Pattern**(`role="feed"`, `article`, `tabindex=0`, `aria-posinset`/`setsize`, Page Up/Down, `aria-busy` true→false, 단축키 도움말, WCAG 4.1.3 결과 수) | 무한스크롤+ARIA 부재(NN/g 6대 단점: 재발견 불가·푸터 접근 불가·스크린리더 첫 청크만) |
| 상태/업데이트 | **React 19 `useOptimistic` 자동 롤백 + TanStack Query `onMutate` 스냅샷/재검증** + Undo 토스트 | 실패 시 서버/UI 불일치 방치, 수동 `feedSeqRef`·`loadingMoreRef` 확산 |
| 엣지 캐시 | **Workers Cache(Tiered+collapsing+Cache-Tag purge) + `hono/etag` + SWR**, `Set-Cookie` 경로와 GET 캐시 경로 분리, `/` 부트스트랩 주입 | `Set-Cookie` 응답에 캐시 기대, `s-maxage`와 SWR 동시 사용(SWR 무력화), Cache API에 SWR 기대(미지원) |
| D1/쿼리 | `(view_count DESC, created_at DESC, id DESC)` 인덱스, `EXPLAIN QUERY PLAN` 검증, FTS5 external-content 또는 trigram(3자+) + 짧은어 LIKE 보조, `PRAGMA optimize` | 선행 `%` LIKE 4개 OR 결합, 인덱스 없는 ORDER BY, 읽은 행 수 무시(D1은 읽은 행 과금, 단일 스레드 ~1,000 qps@1ms) |
| 수집/프리뷰 | `ctx.waitUntil` + **KV 원자적 인플라이트 클레임**(RSSHub `lib/middleware/cache.ts`) + 파이프라인 분리(fetch→validate→sanitize→store, miniflux `internal/reader`) | 요청 내 동기 5s 외부 fetch, 중복 크롤, 파서 예외가 응답 전체를 깨뜨림(HTMLRewriter 예외 시 잘린 HTML) |
| 비즈니스/요금 | **광고 0·알고리즘 0·자체 도메인·무료 공개 아카이브 유지** (Micro.blog/Ghost MIT 정신) | pageview 광고 충돌(Google Reader), 무료→유료 전환(Readwise $12.99/월·Feedly €155/년·브런치 ₩3,900+10% → 검색노출 1/6), 엔터프라이즈/AI 피벗(Feedly Trustpilot 1.7) |
| 플랫폼 의존 | 자체 D1/R2 데이터 + 표준 RSS + 정기 백업, Cloudflare 무료 10ms/유료 30s CPU 한계 인지 | 단일 독점 API 의존(Tweetbot 즉사·$100~$42,000/월), 카카오 계정 강제(브런치), 포털 RSS 정책 변경(Naver Blog HTTP/1.0 중단) |
| 유지보수 | 최소 runtime 의존 4개 + 81 자동 테스트 + CI/Deploy 게이트 + 런북 + README/Export 문서화 | 1인 bus factor 정체(wallabag 연 €3~4k·2.7 지연, shiori 3인 승계, linkding #1367 응답률 0%) |
| 라이선스 | Apache-2.0/MIT 코드 직접 차용(miniflux, hono, ghost) | AGPL-3.0 코드 복제(karakeep, linkwarden, RSSHub, FreshRSS, Folo) |

---

## 4. 현재 코드베이스 적용 고도화 청사진 (To-Be Upgrade Plan)

> 모든 항목은 **[벤치마크 출처 / 현재 프로젝트 문제점 및 실제 파일 경로 / 구체적 구현·리팩토링 방안 / 기대 효과 / 도입 리스크 및 Breaking Change 여부]** 5요소를 명시한다. 기존 소스 수정은 본 보고서 범위 밖이며, 아래는 실행 지시용 청사진이다.

### Track A — 즉시 투입·고임팩트 (기존 구조 유지, 신규 의존 최소, 0~1주)

**A1. 조회수 정렬 인덱스 + 검색 쿼리 분리**
- [출처] D1 공식 인덱스/과금 문서(https://developers.cloudflare.com/d1/best-practices/use-indexes/), `EXPLAIN QUERY PLAN` 권고; miniflux/v2 인덱스 관리(`internal/database/migrations.go`)
- [현재] `migrations/0001_init.sql:53-63`에 `(view_count DESC, created_at DESC, id DESC)` 부재, `worker/lib/posts.ts:308`이 views 정렬 사용; `:243-251` FTS MATCH OR 선행 `%` LIKE 4개
- [방안] `migrations/0002_query_indexes.sql` 추가: `CREATE INDEX idx_posts_views_created ON posts(view_count DESC, created_at DESC, id DESC);` + `PRAGMA optimize;`. 검색은 FTS5 MATCH 단독 경로와 LIKE 보조 경列为 분리하고, `buildFtsMatchQuery`의 6토큰 cap 상향/랭킹 `ORDER BY rank` 검토, `EXPLAIN QUERY PLAN`으로 `SEARCH USING INDEX` 확인
- [효과] `sort=views`의 `SCAN` 가능성 제거 → D1 읽은 행 수 감소(과금·지연 동시 절감)
- [리스크/Breaking] 없음(인덱스 추가만). **Breaking Change 없음**

**A2. Hono 내장 ETag·캐시·압축 + Cache-Tag 무효화**
- [출처] `honojs/hono` MIT `src/middleware/{cache,etag,compress}` + Workers Cache https://developers.cloudflare.com/workers/cache/ + SWR https://developers.cloudflare.com/cache/concepts/cache-control/
- [현재] `worker/index.ts`에 `etag`/`cache`/`compress` 미적용; `/api/tags`만 `max-age=30, swr=60`(`:246`), `/rss.xml` 300/swr120(`:471`), `/sitemap.xml` 3600/swr86400(`:459`); `/api/posts/:id/view` Set-Cookie로 캐시 불가
- [방안] `app.use('/api/tags', etag())`, `app.get('/rss.xml', compress(), ...)` 등 읽기 전용 경로에 적용. 발행/수정/삭제 시 `ctx.waitUntil`로 `caches.default` 또는 Cache-Tag 무효화(`/api/tags`, `/rss.xml`, `/sitemap.xml`). `Set-Cookie` 경로는 캐시 미들웨어 대상에서 제외
- [효과] 조건부 304·Tiered request collapsing, 발행 후 태그/RSS 신선도 개선(현재 최대 30~90초 지연)
- [리스크/Breaking] `Cache API`는 SWR 미지원·DC 로컬이므로 **Workers Cache 계층과 혼동 금지**; ETag는 본문 변경 시 반드시 갱신. **Breaking Change 없음**

**A3. WAI-ARIA Feed Pattern 최소 보강 + 단축키 도움말**
- [출처] https://www.w3.org/WAI/ARIA/apg/patterns/feed/ , WCAG 2.2 SC 4.1.3 https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html ; Miniflux 키보드/터치
- [현재] `src/App.tsx:679` `.feed-list`에 `role="feed"` 없음, `src/components/FeedCard.tsx:93` `<article>`에 `role="article"`/`tabindex=0`/`aria-posinset`/`aria-setsize`/`aria-labelledby` 없음, `SearchHeader.tsx:59-77` `/`·Cmd+K만 있고 도움말 없음, `ComposerCard.tsx:607,916` 동일 `id="composer-body-error"` 중복
- [방안] `<div role="feed" aria-labelledby="feed-hero-title" aria-busy={loading||undefined}>`, `<FeedCard>` props에 `position`/`setSize` 전달해 `<article role="article" tabIndex={0} aria-labelledby={...} aria-describedby={...} aria-posinset={position} aria-setsize={setSize}>`, 결과 수 `role="status" aria-atomic="true"`("N건의 피드"), Page Down/Up·Ctrl+Home/End 기사 포커스 이동, `?` 단축키 도움말 패널, `useId()` 기반 에러 ID 고유화
- [효과] 스크린리더/키보드 사용자 탐색 가능, WCAG AA 정합
- [리스크/Breaking] CSS `:focus` 스타일이 카드에 추가됨(시각 회귀 점검 필요). **Breaking Change 없음(ARIA 추가)**

**A4. 낙관적 업데이트 롤백 + Undo 토스트 + 북마크 N+1 제거**
- [출처] React 19 `useOptimistic`(https://react.dev/reference/react/useOptimistic), TanStack Query optimistic-updates/infinite-queries
- [현재] `src/App.tsx:515-534` 삭제 즉시 필터 후 실패 시 복구 없음, `:830-837` 수정 map 갱신 롤백 없음, `:126-148` 북마크 `Promise.allSettled(ids.map(fetchPostDetail))` N개 HTTP, `useToast.ts` 단일 슬롯
- [방안] `useOptimistic` + `startTransition`으로 삭제/수정/고정/조회수를 감싸 실패 시 자동 롤백, 토스트에 "실행 취소" 액션 추가. 북마크는 단일 `POST /api/posts/batch {ids:[...]}`(최대 50, `IN` + hydratePosts 재사용) 1회 호출로 대체
- [효과] 실패 시 데이터 불일치 제거, 북마크 50건 시 HTTP 50→1
- [리스크/Breaking] `/api/posts/batch` 신규 엔드포인트(공개 읽기, 인증 불필요) → **기존 API 호환, Breaking Change 없음**

**A5. 중복 링크 방지 + 로그인 레이트리밋 분산화**
- [출처] Miniflux #797(62), FreshRSS #948(15), Folo #780(2); Workers best practices(https://developers.cloudflare.com/workers/best-practices/)
- [현재] `migrations/0001_init.sql` `posts.link_url` UNIQUE 없음, `worker/lib/posts.ts:366-529` 중복 검사 없음; `worker/lib/auth.ts:7-9,142-170` 인메모리 Map(콜드스타트/멀티 인스턴스 리셋)
- [방안] `savePost`에서 정규화 URL(쿼리 추적 파라미터 제거, miniflux `urlcleaner` 패턴) 사전 SELECT → 동일 링크 경고/병합 확인 응답(409 + 기존 postId). 로그인 실패 카운터를 KV/DO 또는 Cloudflare Rate Limiting binding으로 이관(실패 시 인메모리 폴백)
- [효과] News 중복으로 인한 통계·검색 왜곡 제거, 분산 무차별 대입 방어
- [리스크/Breaking] 기존 DB에 이미 중복 링크 존재 시 409가 아닌 경고 모드로 먼저 배포 권장 → **점진적 도입, Breaking Change 없음**

**A6. 링크 프리뷰 캐시 + `ctx.waitUntil` + SSRF 플래그**
- [출처] RSSHub `lib/middleware/cache.ts`(원자적 `claim`, 6초×10 폴링) + `cloudflare.config.ts`(`global_fetch_strictly_public`, KV `CACHE`); miniflux `internal/reader/{urlcleaner,sanitizer}`
- [현재] `worker/lib/linkPreview.ts:159-214` 요청 내 동기 5s/512KB/3홉, 캐시 없음; `worker/index.ts:279-300` 중복 호출 직통; `wrangler.jsonc:6` `nodejs_compat`만
- [방안] KV 바인딩 `CACHE` 추가, URL 해시 키로 프리뷰 캐시(`cacheTtl>=30`, 기본 엣지 60초), 인플라이트 클레임으로 동시 동일 URL 단일 fetch, `ctx.waitUntil`로 캐시 기록/부가 정제. `compatibility_flags`에 `global_fetch_strictly_public` 검토, DNS rebinding 방어 검증
- [효과] 작성 중 프리뷰 체감 지연·외부 호출 중복·차단 우회 위험 감소
- [리스크/Breaking] KV 바인딩 추가(`wrangler.jsonc` + CI/Deploy 권한), **기존 API 응답 형식 동일 → Breaking Change 없음**

### Track B — 핵심 기능·UX 고도화 및 차별화 (1~3주)

**B1. 완전한 데이터 Export + 태그별 RSS/피드 (최우선 차별화 방어)**
- [출처] Linkwarden #587(57), Karakeep #295(19), Miniflux OPML 공식, Ghost 태그 컬렉션별 자체 RSS(https://docs.ghost.org/publishing), Medium 태그 RSS, Omnivore/FriendFeed 실패
- [현재] `worker/index.ts:450-474` `/rss.xml` 단일 30건, `/sitemap.xml` 5000건; `worker/lib/rss.ts:19-53` 단일 채널; 태그별 RSS 없음; 운영자 전용 `wrangler d1 export`(`release-runbook.md:23`)만 존재
- [방안] `/export.json`(전체 posts+tags+media 메타, 커서/스트리밍), `/export.opml`(News 링크용), `/rss.xml?type=note|news&tag=slug` 및 `/tags/:slug/rss.xml`(`generateRssXml` 재사용, `Cache-Control: public, max-age=300, swr=120`), 어드민 UI에 "아카이브 내보내기" 버튼. `/rss.xml` 30건 상한을 100건 또는 `?page` 확장 검토
- [효과] 플랫폼 종료/이전 두려움 제거 = **F5/F6 실패 패턴 직접 차단**, 태그 구독자 확보
- [리스크/Breaking] `/rss.xml` 기존 쿼리 없는 요청은 동일 동작 → **Breaking Change 없음(파라미터 추가)**

**B2. 서버 북마크·읽음 상태(나중에 읽기) + 공유 컬렉션 확장 여지**
- [출처] Linkwarden #499(36), Karakeep #705(18), Micro.blog Premium 북마크 아카이브, Miniflux read/unread
- [현재] `src/hooks/useBookmarks.ts:3-50` localStorage `feedlog_bookmarks`, `src/App.tsx:126-148` N+1 상세조회, 기기 간 미동기, 읽음 상태 없음; 스키마에 사용자/북마크 테이블 없음
- [방안] `bookmarks(device_id TEXT, post_id TEXT, is_read INTEGER, created_at)` 테이블(익명 브라우저 토큰 쿠키 또는 로그인 admin 기준) + `/api/bookmarks` GET/POST/PATCH/DELETE + 마이그레이션 시 기존 localStorage 1회 이전. 저장함 탭에 "읽음/안 읽음" 필터
- [효과] 기기 간 동기, N+1 제거, 재방문 UX, 향후 시리즈/콜렉션 확장 기반
- [리스크/Breaking] **설계 선택 필요**: 익명 북마크는 개인정보/쿠키 정책 고지(`/privacy` 갱신) 및 Set-Cookie 캐시 분리 필요. **기존 localStorage 데이터는 마이그레이션 폴백 유지 → Breaking Change 없음**

**B3. 미디어·링크 보존(Preservation) 강화**
- [출처] Linkwarden Screenshot+PDF 자동 보존(README), Karakeep `modern-screenshot` + `assetPreprocessingWorker`, miniflux `internal/mediaproxy`
- [현재] `worker/lib/linkPreview.ts` 메타데이터만, `FeedCard.tsx:183-192` 외부 `linkImage` 직링크(Link Rot·추적 파라미터 노출), R2는 관리자 업로드 이미지만
- [방안] OG 이미지 선택적 R2 미러링(이미지 CDN 2 preset 재활용, `shared/media.ts`), `link_url` 추적 파라미터 제거(`utm_*`, `fbclid` 등 miniflux `urlcleaner`), 외부 이미지 프록시 또는 `referrerpolicy="no-referrer"` 추가, 이미지 업로드 시 EXIF 제거 재인코딩
- [효과] "링크 죽어도 아카이브 산다" 차별화, 프라이버시 강화
- [리스크/Breaking] R2 저장량·Image Transformations 5,000/월 한도(`shared/media.ts:13`) 주의; 외부 이미지 URL이 R2 키로 바뀌면 기존 게시물은 점진 적용 → **Breaking Change 없음**

**B4. 검색·編집 파워유저 UX**
- [출처] Karakeep 전문+시맨틱 검색/Lexical, Miniflux regex 필터, React `useDeferredValue`
- [현재] `App.tsx:114-119` 240ms 디바운스, `FeedCard.tsx:45-64` 제목/linkTitle만 `<mark>`, `ComposerCard.tsx:420-433` plain textarea(자동높이 460px 제한, `:184`), `worker/lib/posts.ts:90-99` 6토큰 AND prefix
- [방안] `useDeferredValue` + stale opacity 0.5, 본문 `<mark>` 하이라이트, 검색어 연산자(`OR`, `tag:`, `type:`) 또는 필터 칩 확장, 에디터 마크다운 도구바(코드/링크/표 삽입) 및 `Cmd+Enter` 발행, FTS5 `rank`/`snippet()` 활용 관련도 정렬 옵션
- [효과] 심층 Note 아카이브의 탐색·집필 효율 상승(Micro.blog 300자 절단과 대비)
- [리스크/Breaking] FTS5 `unicode61` 한국어 품질 **미확인** → trigram 전환 시 3자 미만 검색 회귀 가능, LIKE 보조 유지 필수. **Breaking Change 없음**

**B5. Hub 다국어/공유 카드/시스템 테마**
- [출처] yunyun.page 허브 한/EN 토글 실측, Miniflux 24언어, Karakeep i18next, 2026-12-04 계획 §3.8/§9 P2
- [현재] UI 한국어 고정(`index.html lang="ko"`), 테마 2값(시스템 초기값만), 공유 시 퍼머링크 복사만(`App.tsx:477-488`), `Suspense fallback={null}`
- [방안] `data-theme`에 `system` 3번째 값, Hub EN 토글 연동 i18n 사전, 공유 미리보기(OG 1200×630 동적 이미지/카드), lazy 전용 페이지 스켈레톤
- [효과] Hub 12개 서비스와 브랜드·언어 일관성
- [리스크/Breaking] 번역 문자열 분리 리팩토링 필요 → **UI 텍스트 변경은 있으나 API 호환, Breaking Change 없음**

### Track C — 구조적 리팩토링·성능 스케일링 (1~2개월)

**C1. 서버 상태 계층 도입 (TanStack Query + Zod) 및 `App.tsx` 분해**
- [출처] Karakeep(`@tanstack/react-query 5.90` + tRPC 11 + Zod 4), Linkwarden(`@tanstack/react-query 5.51`), React 공식 useTransition
- [현재] `src/App.tsx` 871줄 30+ useState, `feedSeqRef`/`loadingMoreRef`/`statsRefreshTimerRef` 수동, `src/services/api.ts` 수동 fetch, `worker/lib/validation.ts` 수동 검증
- [방안] `shared/schemas.ts` Zod로 `SavePostPayload`/`FeedResponse`/`TagsResponse` 단일 정의 → `@hono/zod-validator` + 프론트 공유. `useInfiniteQuery`(`getNextPageParam`, `hasNextPage && !isFetching`, `maxPages:3`, 순차 리프레시) + `useMutation` 낙관적/롤백. `App.tsx`를 `useFeedFilters`, `usePostMutations`, `usePageNavigation` 훅 + `FeedPage`/`DetailRoute` 컴포넌트로 분할
- [효과] 레이스·중복 요청·수동 락 제거, 프론트 테스트 가능성 확보
- [리스크/Breaking] **내부 리팩토링, 외부 API 무변경 → Breaking Change 없음**. 단 신규 의존 3개(MIT) 추가 및 번들 증가 측정 필요

**C2. 초기 로딩 제로 왕복 (Workers SPA Shell Bootstrap)**
- [출처] Cloudflare 공식 https://developers.cloudflare.com/workers/examples/spa-shell/ , HTMLRewriter https://developers.cloudflare.com/workers/runtime-apis/html-rewriter/
- [현재] `index.html` 정적 셸 + `/p/:id`만 HTMLRewriter(`worker/index.ts:476-536`); 홈 최초 로드 시 `fetchConfig`+`fetchAuthMe`+`fetchFeed`+`fetchTags` 4 HTTP/5 D1 쿼리
- [방안] `run_worker_first`에 `/` 포함, `HTMLRewriter`로 `<head>` 즉시 스트리밍 + `<body>`에 `window.__BOOTSTRAP_DATA__={config, firstPage, tags}` 주입(데이터 fetch를 await하지 않고 병렬 시작), `isAdmin`은 `/api/auth/me`로 분리해 공개 홈 캐시 유지. 핸들러 try/catch로 잘린 HTML 방지
- [효과] 공개 홈 초기 데이터 왕복 0, LCP/TTFB 개선(수치 **미확인**, 측정 필요)
- [리스크/Breaking] `/` 캐시와 개인화 분리 설계 필수, CSP 인라인 스크립트 해시 재계산(`worker/index.ts:55`, `public/_headers:4`, `tests/security.test.ts:32`) → **배포 시 CSP 해시 동기화 필수, 사용자 기능 Breaking 없음**

**C3. 조회수 아키텍처 재설계 (캐시 무력화 해소)**
- [출처] Cloudflare Web Analytics https://blog.cloudflare.com/privacy-first-web-analytics/ , Plausible 일일 솔트 해시 https://plausible.io/data-policy , Cache-Control Set-Cookie 규칙
- [현재] `worker/index.ts:212-239` POST `/api/posts/:id/view`가 `Set-Cookie` 발급 → 해당 응답 캐시 불가, `worker/lib/views.ts:8-10` 12칸/6h HMAC 쿠키로 13번째 이후 재집계, `src/services/api.ts:74-93` sessionStorage 탭 단위
- [방안] 두 단계 중 택1(추천: **B안**): (A) 공개 조회수는 Cloudflare Web Analytics(이미 beacon 주입됨)·球员별 D1 카운트는 관리자 집계로 분리; (B) **Plausible식 일일 솔트 해시**: `hash(daily_salt + site + ip + ua)`(솔트 24시간 회전·원본 미저장) + `(post_id, day, hash)` UNIQUE 테이블로 dedupe, **Set-Cookie 제거** → GET/POST 응답 캐시 가능, `ctx.waitUntil`로 배치 집계
- [효과] 쿠키 동의·12칸 재집계·캐시 무력화 동시 해결, 프라이버시 준수
- [리스크/Breaking] **조회수 수치 정의가 "사람 단위 6시간" → "일일 고유"로 변경** → 표시 숫자 리셋 가능성(**데이터 의미상 Breaking Change**, 공지/마이그레이션 필요). A안은 공개 숫자 제거이므로 더 큰 변경

**C4. 백그라운드 수집· boronExtensions 파이프라인 및 워커 분리**
- [출처] Karakeep 12개 워커(`apps/workers/workers/`), RSSHub `cloudflare.config.ts` KV+DO, miniflux `internal/reader` 파이프라인
- [현재] `worker/index.ts` 576줄에 라우트·보안·SEO·폴백 집중, `linkPreview.ts` 동기 실행, `savePost` 6단계 비원자적(`posts.ts:366-529`)
- [방안] `worker/middleware/security.ts`, `worker/routes/{public,admin,feed,seo}.ts`, `worker/lib/linkPipeline.ts`(fetch→validate→sanitize→urlclean→cache), `savePost`를 D1 `batch()`로 태그/FTS/미디어 원자화(실패 시 R2 보상 유지), 대규모 크롤/외부 연동 시 Cloudflare Queues + Durable Object로 분리. `ctx.waitUntil` 최대 30초·Worker 메모리 128MB 준수
- [효과] 코드 응집도·장애 격리·확장성 확보
- [리스크/Breaking] 파일 재배치 및 트랜잭션 경계 변경(내부) → **외부 API 호환, Breaking Change 없음**

**C5. 테스트·운영 자동화 보강**
- [출처] Linkwarden `apps/web/e2e/` + Playwright, RSSHub `*.test.ts` 전역, Karakeep `instrumentation.ts`/`workerTracing.ts`, `docs/release-runbook.md` §5
- [현재] 81개 Vitest 전부 백엔드·유틸, 프론트 컴포넌트/E2E/a11y/부하 0건, Uptime 알람 별도 설정 필요(`release-runbook.md:70`), D1 백업 수동
- [방안] Playwright E2E(홈→필터→상세→북마크→어드민 발행/수정/삭제, /privacy·/terms), axe-core ARIA Feed 자동 검증, Vitest 컴포넌트 테스트, PR Preview deploy, 배포 전 자동 D1 Time Travel bookmark + 배포 후 런북 §5 스모크 자동화, Uptime 알람
- [효과] 1인 유지보수 bus factor 방어(F4), 회귀 조기 발견
- [리스크/Breaking] CI 시간 증가(현재 timeout 10/15분) → **Breaking Change 없음**

---

## 5. 검증된 1차 출처 목록 (실제 확인한 URL 전체)

### 5.1 현재 프로젝트 1차 소스 (로컬 · 라이브)
- 로컬: `package.json`, `wrangler.jsonc`, `index.html`, `public/_headers`, `migrations/0001_init.sql`, `shared/types.ts`, `shared/media.ts`, `worker/index.ts`, `worker/env.d.ts`, `worker/lib/{posts,tags,rss,sitemap,auth,views,validation,linkPreview,escape}.ts`, `src/{App,main}.tsx`, `src/components/*`(26), `src/hooks/*`(5), `src/services/api.ts`, `src/utils/{router,format}.ts`, `src/styles/{tokens,layout,base}.css`, `tests/*.test.ts`(13, 81 `it()`), `.github/workflows/{ci,deploy}.yml`, `docs/release-runbook.md`, `docs/superpowers/specs/2026-12-04-feedlog-design-improvement-plan.md`, `AGENTS.md`
- 라이브: https://feedlog.yunyun.page/ , https://feedlog.yunyun.page/api/health , https://feedlog.yunyun.page/api/posts?limit=50 , https://feedlog.yunyun.page/api/tags , https://feedlog.yunyun.page/rss.xml , https://yunyun.page/

### 5.2 상용 서비스 공식 페이지
- https://micro.blog , https://micro.blog/about , https://micro.blog/about/pricing , https://help.micro.blog/t/pricing/19 , https://help.micro.blog/t/micro-blog-premium/1006 , https://help.micro.blog/t/timeline-display-rules/29 , https://book.micro.blog/microblog-and-feeds/ , https://welcome.micro.blog/
- https://ghost.org/pricing , https://ghost.org/help/tags/ , https://docs.ghost.org/publishing , https://docs.ghost.org/content-api/tags , https://github.com/TryGhost/Ghost
- https://substack.com/pricing , https://support.substack.com/hc/en-us/articles/360038239391-Is-there-an-RSS-feed-for-my-publication
- https://medium.com/plans/member , https://help.medium.com/hc/en-us/articles/115004545567-Medium-plans , https://help.medium.com/hc/en-us/articles/214874118-Using-RSS-feeds-of-profiles-publications-and-topics
- https://www.tumblr.com/policy/en/terms-of-service , https://help.tumblr.com/knowledge-base/getting-started-on-tumblr/
- https://wordpress.com/pricing , https://www.blogger.com/about/
- https://bearblog.dev , https://write.as/pricing , https://www.are.na
- https://www.tistory.com , https://notice.tistory.com/967 , https://notice.tistory.com/2327 , https://notice.tistory.com/83 , https://notice.tistory.com/599
- https://section.blog.naver.com , https://help.naver.com/service/5593 , https://developers.naver.com/notice/article/27228 , https://help.naver.com/service/5593/contents/15542?lang=ko , https://help.naver.com/service/5593/contents/15420?lang=ko , https://help.naver.com/service/5593/contents/15185?lang=ko
- https://brunch.co.kr , https://brunch.co.kr/@brunch/378 , https://brunch.co.kr/@brunch/377 , https://brunch.co.kr/@brunch/21 , https://brunch.co.kr/@brunch/325 , https://www.kakaocorp.com/page/detail/10814 , https://www.kakaocorp.com/page/detail/11438 , https://www.kakaocorp.com/page/detail/11587 , https://www.kakaocorp.com/page/detail/11629 , https://brunch.co.kr/rss/@@2xr
- https://velog.io , https://velog.io/@velopert/velog-dark-mode
- https://www.postype.com , https://help.postype.com/hc/ko/articles/360000143614 , https://help.postype.com/hc/en-us/articles/360000134173
- https://readwise.io/pricing , https://readwise.io/reader/update-jan2024 , https://get.mem.ai/pricing , https://reflect.academy/publishing-notes , https://www.notion.com/help/notion-sites-availability-and-pricing , https://obsidian.md/pricing.html , https://pinboard.in , https://yozm.wishket.com/magazine/

### 5.3 GitHub 저장소·코드·이슈·릴리스
- https://github.com/karakeep-app/karakeep (v0.36.0 https://github.com/karakeep-app/karakeep/releases/tag/v0.36.0 ; README; apps/web/package.json; apps/workers/workers/; 이슈 #1782, #2189, #1652, #295, #705)
- https://github.com/linkwarden/linkwarden (v2.18.0; README; apps/web/package.json; apps/worker/; 이슈 #587, #499, #690, #138, #1138)
- https://github.com/miniflux/v2 (2.3.7 https://github.com/miniflux/v2/releases/tag/2.3.7 ; README; internal/reader/, internal/http/; 이슈 #1925, #797, #412, #253, #2575)
- https://github.com/DIYgod/RSSHub (`lib/middleware/cache.ts`, `cloudflare.config.ts`, README; 이슈 #14706, #21086)
- https://github.com/FreshRSS/FreshRSS (1.31.1; 이슈 #3833, #1053, #8362, #5794, #948)
- https://github.com/RSSNext/Folo (이슈 #4782, #4663, #2678, #780)
- https://github.com/TryGhost/Ghost (v6.85.1, README 100M+ downloads/DPG)
- https://github.com/honojs/hono (`src/middleware/{cache,etag,compress}`), https://github.com/honojs/create-hono , https://github.com/cloudflare/workers-sdk , https://github.com/withastro/astro , https://github.com/gohugoio/hugo
- https://github.com/wallabag/wallabag (2.6.19, https://github.com/wallabag/wallabag/discussions/6796), https://github.com/go-shiori/shiori (https://github.com/go-shiori/shiori/issues/256 , #299 , https://github.com/go-shiori/shiori/commit/ff94c36ae302030eae2fc2538bf58efd603f9b , faq.md), https://github.com/sissbruecker/linkding (v1.47.0, https://github.com/sissbruecker/linkding/issues/1367), https://github.com/omnivore-app/omnivore

### 5.4 공식 표준·엔지니어링 문서 (Context7·webfetch 검증)
- https://www.w3.org/WAI/ARIA/apg/patterns/feed/ , https://www.w3.org/WAI/ARIA/apg/patterns/feed/examples/feed/ , https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html
- https://react.dev/reference/react/lazy , /memo , /useDeferredValue , /useTransition , /useOptimistic
- https://tanstack.com/virtual/latest/docs/introduction , https://github.com/bvaughn/react-window , https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates , https://tanstack.com/query/latest/docs/framework/react/guides/infinite-queries
- https://developers.cloudflare.com/workers/examples/spa-shell/ , https://developers.cloudflare.com/workers/cache/ , https://developers.cloudflare.com/workers/runtime-apis/cache/ , https://developers.cloudflare.com/workers/runtime-apis/html-rewriter/ , https://developers.cloudflare.com/workers/best-practices/
- https://developers.cloudflare.com/cache/concepts/cache-control/ , https://developers.cloudflare.com/cache/concepts/revalidation/ , https://developers.cloudflare.com/cache/concepts/default-cache-behavior/
- https://developers.cloudflare.com/d1/best-practices/use-indexes/ , https://developers.cloudflare.com/d1/platform/limits/ , https://developers.cloudflare.com/d1/observability/metrics-analytics/index-recommendations/ , https://developers.cloudflare.com/d1/llms-full.txt , https://www.sqlite.org/fts5.html , https://use-the-index-luke.com/sql/partial-results/fetch-next-page
- https://developers.cloudflare.com/kv/concepts/how-kv-works/ , https://developers.cloudflare.com/kv/api/read-key-value-pairs/ , https://developers.cloudflare.com/r2/buckets/public-buckets/ , https://developers.cloudflare.com/r2/api/workers/workers-api-usage/
- https://blog.cloudflare.com/introducing-htmlrewriter/ , https://blog.cloudflare.com/privacy-first-web-analytics/ , https://developers.cloudflare.com/web-analytics/get-started/ , https://developers.cloudflare.com/web-analytics/data-metrics/dimensions/ , https://plausible.io/data-policy
- https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/sign , https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie , https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API
- https://www.nngroup.com/articles/skeleton-screens/ , https://www.nngroup.com/articles/response-times-3-important-limits/ , https://www.nngroup.com/articles/infinite-scrolling-tips/

### 5.5 실패·정체·사용자 피드백 1차 출처
- https://blog.google/company-news/inside-google/company-announcements/a-second-spring-of-cleaning/ , http://googlereader.blogspot.com/2013/03/powering-down-google-reader.html , https://www.theverge.com/23778253/google-reader-death-2013-rss-social , https://www.theverge.com/2013/8/2/4582276/google-reader-rss-replacements-feedly-digg-newsblur , https://www.niemanlab.org/2020/12/return-of-the-rss-reader/ , https://www.techdirt.com/2018/07/05/death-google-reader-rise-silos/ , https://twobithistory.org/2018/12/18/rss.html
- https://news.ycombinator.com/item?id=44068545 , https://news.ycombinator.com/item?id=42746682 , https://www.trustpilot.com/review/feedly.com , https://www.jwz.org/blog/2024/10/lets-pick-the-right-product-for-you/ , https://maurice-renck.de/en/blog/2025/from-feedly-to-feedbin , https://polente.de/2025/03/17/warum-ich-feedly-verlassen-habe-und-jetzt-auf-nextcloud-news-setze/ , https://notes.jasonkratz.me/back-to-readwise-part-deux/
- https://t1.daumcdn.net/top/notice/5d242a41cb631f7ba23a05dd.html , https://zdnet.co.kr/view/?no=20130415161829 , https://www.mk.co.kr/news/it/5521116 , https://www.news1.kr/it-science/internet-platform/6072112 , https://www.mk.co.kr/news/it/12087263 , https://notice.naver.com/notices/wwwpc/2129 , https://www.digitaltoday.co.kr/news/articleView.html?idxno=264246 , https://brunch.co.kr/@ruseupi/225 , https://brunch.co.kr/@ruseupi/164 , https://yonoo88.tistory.com/438394 , https://photohistory.tistory.com/505803
- https://lwn.net/Articles/1022399/ , https://nicolas.loeuillet.org/billets/2026/11/15/des-nouvelles-de-wallabag/ , https://linuxfr.org/news/un-an-apres-faisons-le-point-sur-wallabag-it , https://wallabag.it/en/blog/2026/06/30/wallabag-it-funds-open-source-development/ , https://www.trustmystack.com/p/wallabag/wallabag , https://oss-tanbou.dev/en/oss/sissbruecker-linkding , https://insights.linuxfoundation.org/project/sissbruecker-linkding
- https://blog.iconfactory.com/2023/01/twitterrific-end-of-an-era/ , https://www.tapbots.com/tweetbot/ , https://techcrunch.com/2023/01/19/twitterrific-tweetbot-app-store-removal-twitter-api/ , https://www.wired.com/story/twitter-data-api-prices-out-nearly-everyone/ , https://techcrunch.com/2023/03/29/twitter-announces-new-api-with-only-free-basic-and-enterprise-levels/ , https://www.theverge.com/2024/10/29/24283055/one-of-my-favorite-read-later-apps-is-shutting-down , https://www.heise.de/en/news/Later-reading-app-Omnivore-closes-down-9998733.html , https://wallabag.org/news/20241031-migrate-from-omnivore/
- https://web.archive.org/web/20130501011949/http:/blog.posterous.com/thanks-from-posterous , https://techcrunch.com/2013/02/15/posterous-will-shut-down-on-april-30th-co-founder-garry-tan-launches-posthaven-to-save-your-sites/ , https://wiki.archiveteam.org/index.php/Posterous , https://wiki.archiveteam.org/index.php/FriendFeed , https://www.vox.com/2015/3/9/11559956/facebook-shuts-down-friendfeed , https://wiki.archiveteam.org/index.php/Soup.io , https://news.ycombinator.com/item?id=23804496

---

*本 문서는 조사·검토물이며 기존 소스코드·설정·빌드 파일은 일절 수정하지 않았다. 생성 파일은 `docs/benchmark-report/` 하위 14개 파일에 한정된다.*
