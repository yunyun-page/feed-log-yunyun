# Phase 1 — 현재 프로젝트(FeedLog) 정밀 진단 As-Is Baseline

조사 기준일: 2026-12-26 | 저장소: feed-log-yunyun (master @ f8370a8) | 워크스페이스: C:\Users\qqeew\Projects\feed-log-yunyun
본 파일은 `docs/benchmark-report/` 시리즈의 기준점(Baseline)이다. 모든 근거는 실제 파일 경로·라인 번호 기준이며, 확인 불가 항목은 `미확인`으로 표기한다.

---

## 0. 제품 개요 (증거: worker/index.ts getAppConfig, package.json, wrangler.jsonc)

- 서비스명 **FeedLog (@yunyun)** — "기술 노트(Note)와 업계 소식(News)을 실시간 타임라인으로 정리하는 퍼블릭 지식 아카이브" (`worker/index.ts:112-115` profile.bio 원문).
- 도메인 `feedlog.yunyun.page`, custom_domain true (`wrangler.jsonc:8-13`). Worker명 `feedlog-yunyun`, 호환성 2026-11-22 + `nodejs_compat` (`wrangler.jsonc:3-6`).
- 단일 저자(@yunyun) 공개 아카이브. 관리자(글쓰기)는 비밀번호 1인 체계 (`worker/index.ts:271-277 /api/admin/*` 미들웨어, AGENTS.md "관리자 인증은 비밀번호 전용").
- 배포: GitHub Actions push master → deploy (`deploy.yml:4-6`). CI는 PR 전용 (`ci.yml:3-8`). 시크릿은 GitHub Secrets(CLOUDFLARE_API_TOKEN/ACCOUNT_ID/ADMIN_PASSWORD/SESSION_SECRET)만 참조 (`deploy.yml:66-67,109-115`).
- 저장소 Public (AGENTS.md). 시크릿 실제값 절대 미기입.

## 1. 제품 정의 및 실제 기능 인벤토리

### 1.1 현재 동작하는 기능 (증거 기반)

**공개 피드(Timeline)**
- 전체/Note/News/저장함 좌측 레일 탭 + 카운트 배지 (`src/components/LeftFloatingRail.tsx:23-53` NAV_ITEMS, counts from stats/bookmarkCount).
- 정렬 최신순/조회순 토글 (`src/App.tsx:611-628` feed-sort-btn group; `sort === 'views'` → API sort=views).
- 태그 필터: 우측 TAGS 사이드바 `#이름  개수` 버튼, active chip `aria-pressed` (`src/components/RightTagSidebar.tsx:33-49`), 상단 active-filter-chip 해제 (`src/components/SearchHeader.tsx:185-198`).
- 검색: 상단 search input debounce 240ms (`src/App.tsx:114-119`), FTS5 + LIKE 복합 (`worker/lib/posts.ts:238-264`), 최근 검색 localStorage 6개 + Cmd+K·`/` 포커스 단축키 (`src/components/SearchHeader.tsx:21-22,59-77,79-87`), 검색어 Enter 커밋(`:87,112`).
- 카드 목록: `<FeedCard memo>` 첫 카드 featured 확장형 (`src/components/FeedCard.tsx:84-90,358-359`), Note long-note 클램프+전문 읽기 버튼 (`:85,160-168`), News OG 프리뷰 wide/compact 카드 (`:172-207`), Note 참고링크 한 줄 ref 카드 (`:209-227`), 미디어 그리드 최대 4 타일 → 라이트박스 (`:230-252`, `src/components/ImageLightbox.tsx lazy`).
- 카드 푸터 액션: 공유(퍼머링크 클립보드), 저장(북마크 토글 aria-pressed), 어드민 전용 고정/수정/삭제 (`src/components/FeedCard.tsx:301-353`).
- 무한 페이지네이션 대신 "이전 피드 더 보기" 버튼 커서 페이지네이션 (`src/App.tsx:702-713`, `worker/lib/posts.ts:214-338` keyset cursor `pinned|createdAt|id|viewCount`).
- 스켈레톤 3장 (`src/components/FeedCardSkeleton.tsx`, App.tsx:636-642), 에러 상태 카드 다시 시도 (`App.tsx:642-652`), 빈 상태 카드 필터별 메시지+전체 피드 보기 (`App.tsx:653-677`), 로딩중 sr-only status (`App.tsx:637-639`).

**상세 페이지 /p/:id**
- 전용 페이지 레이아웃 context header(피드로 돌아가기·FeedLog 브랜드·저장·테마) (`src/components/PostDetailPage.tsx:65-101`), 본문 max-w-3xl article, 메타 행(type pill·dot date·분 읽기·조회수)(`:106-119`), 태그 칩 → 필터+닫기(`:125-140`), MarkdownBody prose(`:143`), News link-preview-card / Note 관련 News ref card(`:145-195`), 미디어 그리드(`:197-218`), 푸터 작성자@yunyun·공개 아카이브·링크 공유(`:221-233`), 이전/다음 글 nav(`:235-256`), Escape 닫기 단 lightbox suspended guard (`:55, src/hooks/useEscape.ts`).
- SEO: HTMLRewriter title/og/twitter/canonical/description 180자/ogImage fallback (`worker/index.ts:484-536`), soft-404 방지 404 status+shell (`:478-482`), sitemap.xml lastmod date-only(`worker/lib/sitemap.ts:15-19`), RSS 2.0 채널+카테고리(`worker/lib/rss.ts:42-53`).

**관리자(Compose)**
- 비밀번호 로그인 페이지 (`src/components/AdminLoginPage.tsx lazy`), 로그인 후 작성 이어가기 loginToComposeRef (`src/App.tsx:166-175,449-460`), 어드민 FAB 새 글 작성 (`App.tsx:746-755`).
- 작성 전용 페이지 /admin/compose: Note/News radio(`ComposerCard.tsx:516-542`), News 원문 URL+출처 도메인 필드(`:544-566`), 제목 maxLength 200(`:583`), 본문 textarea 자동높이 min(scrollHeight,460)(`:180-185`), Note 마크다운 미리보기 토글(`:698-699`), 발행일 표시 필드(전송 안함, 서버 발급)(`:144-149,604`), 태그 #텍스트 파싱 최대 10(`:59-71,446-457`), 이미지 업로드 4장 제한 드래그/붙여넣기/파일다이얼로그+진행률 XHR(`:220-257,974-997,652-655,752-758`), alt 입력 180자(`:941-953`), 임시저장 localStorage draft v1 미디어 제외(`:42-56,282-303`), 발행 상태 배너 1100ms 후 목록 이동(`:364-369`), 소프트 5000자 경고(`:382,768-773`), 태그 자동완성 suggested 8개(`:378-380,899-912`), OG 자동추출 붙여넣기 30ms + 버튼(`:393-398,804-812`).
- 인라인 컴포저(피드 하단) + EditPostModal 수정 모달 공유 폼 (`ComposerCard.tsx layout inline`, `src/components/EditPostModal.tsx lazy`).
- 어드민 카드 액션 고정/수정/삭제+확인 모달 (`FeedCard.tsx:320-353`, `src/components/DeleteConfirmModal.tsx`), 삭제 후 낙관적 목록 제거+태그 리프레시 (`App.tsx:515-534`).

**조회수**
- POST /p/:id/view dedupe: HMAC 서명 쿠키 feedlog_viewed 최근 12개/6h TTL(`worker/lib/views.ts:8-10,107-120`), 클라이언트 sessionStorage 1회 차단(`src/services/api.ts:74-93`), counted flag 반환(`worker/index.ts:220-238`), optimistic viewCount 업데이트+3s debounce 태그통계 갱신(`App.tsx:263-278,188-204`).

**저장함(북마크)**
- localStorage feedlog_bookmarks 클라이언트 전용 (`src/hooks/useBookmarks.ts:3-50`), 저장함 탭은 북마크ID 전체 상세조회 Promise.allSettled (`App.tsx:126-148`), 클라이언트 재정렬 최신/조회 (`App.tsx:546-556`), 카드/상단 저장 버튼 aria-pressed.

**기타**
- 테마 라이트/다크 토글 전역+상세+법적고지 (`src/hooks/useTheme.ts`, PostDetailPage:88-98), skip-link 본문으로 건너뛰기 (`App.tsx:573-574`), 법적 고지 /privacy /terms 전용 페이지 (`src/components/LegalPage.tsx lazy`), 푸터 RSS 2.0 링크(`App.tsx:717-744`), 토스트 useToast variant/duration/key (`src/hooks/useToast.ts`).

### 1.2 미완성·임시 처리 영역
1. **발행일 필드 표시 전용**: `ComposerCard.tsx:144-149` 주석 "서버가 작성 시각을 발급하므로 전송하지 않는다" — UI 목업 규격 잔재(AGENTS.md "이메일 입력 필드는 UI 목업 표시용" 동류).
2. **출처 도메인 입력 필드 값 무시**: `worker/lib/posts.ts:380-387` linkDomain은 linkUrl에서 재도출, validation.ts:102-110도 동일 — 컴포저의 도메인 필드는 화면 표시용이며 위조 방지 의도지만 UX 혼선 가능.
3. **`linkDomain` 클라이언트 전송** 그대로 payload에 포함(`ComposerCard.tsx:336`)하나 서버 무시.
4. **임시저장 복원 한정**: compose-page 새 글만 draft 복원(`ComposerCard.tsx:112-115`), 인라인 컴포저/수정은 미지원.
5. **`/admin/compose` 비로그인** → 로그인 후 작성 이어가기 구현돼 있으나(`App.tsx:166-175`) popstate 분기 복잡도 존재.
6. **북마크 탭 필터/검색 미지원**: 저장함 탭은 type/tag/q/sort중 일부만 클라이언트 정렬, 서버 필터 없음(`App.tsx:546-556`).

### 1.3 빠져 있는 핵심 사용자 흐름 (갭 후보)
- 댓글/반응/좋아요·공유 카운트·소셜 로그인·멀티 저자·구독(이메일 뉴스레터)·개인화 추천·시리즈/콜렉션·검색 하이라이트 서버측·단축키 도움말·PWA/앱설치·오프라인 캐시·다국어(i18n)·통계 대시보드·스케줄링(정기 발행)·임베드(oEmbed)·API 토큰 공개·AI 요약·백업/내보내기(export)·사용자 신고/필터링·아카이브 달력 뷰·태그 병합·중복 링크 감지.

## 2. 아키텍처 및 기술 스택

### 2.1 프레임워크·의존성 (package.json)
- React 19.3.1 + react-dom, Vite 8.3.4 + @vitejs/plugin-react 6.1.2 + @cloudflare/vite-plugin 1.70.1 (dev `npm run dev`).
- 백엔드 Hono ^4.10.6 단일 Worker(`worker/index.ts` export default app).
- react-markdown 10.1.0 + remark-gfm 4.0.1 (MarkdownBody), TypeScript ~6.0.3 `tsc -b`, eslint 10 + react-hooks, vitest 4.1.0, wrangler 4.166.0.
- 상태 관리: React useState/useReducer 없음·Context 없음·전역상태 라이브러리 없음 — App.tsx 단일 트리 props drilling. TanStack Query/SWR 없음(미확인 설계 의도).
- 라우터 라이브러리 없음: `src/utils/router.ts` readInitialRoute + pushState 수동 SPA 라우팅.

### 2.2 저장소 구조
- `src/` 프론트(components 26개·hooks 5·services/api.ts·styles 3·utils 2), `worker/` Hono(index.ts 576줄 + lib 8모듈), `shared/` types.ts+media.ts, `migrations/0001_init.sql` 단일, `tests/` 13 Vitest 파일, `public/` 정적 자산, `docs/` 설계, `design/` Stitch 원본, `.github/workflows/` ci.yml·deploy.yml.
- 레이어 분리: worker/lib posts·tags·rss·sitemap·auth·views·validation·linkPreview·escape·media(shared) — 기능별 모듈화 양호. 프론트 컴포넌트-서비스(api.ts) 분리 있음.

### 2.3 데이터 모델/스키마 (migrations/0001_init.sql)
- posts(id TEXT PK, type CHECK note/news, title nullable, body NOT NULL, link_url/link_title/link_description/link_image/link_domain nullable, is_pinned 0, view_count 0, created_at/updated_at strftime UTC ISO).
- tags(id AI PK,name,slug UNIQUE,created_at) / post_tags PK(post_id,tag_id) FK ON DELETE CASCADE 양방향 / post_media(id PK, post_id nullable FK cascade, r2_key UNIQUE, mime, size_bytes, alt '', sort_order 0, created_at) / posts_fts fts5(post_id UNINDEXED, title, body, link_title, link_domain, tags_text, tokenize unicode61).
- 인덱스: idx_posts_pinned_created(is_pinned DESC,created_at DESC,id DESC), idx_posts_type_created(type,created_at DESC), idx_post_tags_tag(tag_id,post_id), idx_post_media_post(post_id,sort_order).

### 2.4 API/통신 계층
- REST JSON: /api/health, /api/config(300s public), /api/auth/me|login|logout, /api/posts[?type|tag|q|sort|cursor|limit|stats], /api/posts/:id, POST view, /api/tags(30s+swr60), /api/media/* R2 proxy, /api/admin/* (auth) link-preview/media/media/:id/posts/posts/:id patch|pin|delete.
- 에러: onError 500 JSON generic(`worker/index.ts:95-98`), sanitize DB error test(`tests/endpoints.test.ts:161`), 404 JSON API fallback(`:538-540`), soft-404 SPA shell 404(`:476-482`).
- 캐시 헤더 정책: public max-age=300 config·3600+swr86400 sitemap·300+swr120 rss·30+swr60 tags·31536000 immutable R2 media·assets immutable /index.html max-age=0 must-revalidate(`public/_headers:12-16`), /api/posts private no-store.

### 2.5 모듈 결합도 및 구조적 한계
1. App.tsx 871줄 단일 오케스트레이터 — 필터·페이지·모달 상태 30개+ 콜백 밀집, 가독성/테스트 어려움(`src/App.tsx:63-107`).
2. feedSeqRef 낡은응답 가드·loadingMoreRef 락 수동 동시성 제어 수기 구현(`App.tsx:103-106,376-401`).
3. 저장함 N+1: bookmarkIds 전부 fetchPostDetail 개별 호출(`App.tsx:136-137`) — 북마크 많을수록 선형 비용.
4. hydratePosts 페이지당 태그·미디어 IN쿼리 2회 추가 + getArchiveStats 병렬 COUNT(`worker/lib/posts.ts:127-153,322-325`) — 커서 페이지당 최소 3회 쿼리+태그조회 중복 가능(listPosts includeStats=false 시 생략).
5. RSS 30건·sitemap 5000건 LIMIT 상수(`worker/index.ts:466,453`) 확장성 단순.
6. 인메모리 상태: 로그인 실패 Map(`worker/lib/auth.ts:7-9`) — 멀티 워커/콜드스타트 시 리셋, D1/KV 대안 없음(미확인 스케일 요구).
7. 테마·북마크·드래프트·최근검색 localStorage 4종 클라이언트 상태(`useBookmarks.ts:3`, `ComposerCard.tsx:43`, `SearchHeader.tsx:21`) — 브라우저 간 미동기.
8. 모든 프론트 상태 페이지 전환 시 유지 안 됨(SPA 셸 단일 DOM, detailPage 오버레이) — 브라우저 뒤로가기 popstate 수기 복원(`App.tsx:294-334`).

## 3. UX/UI 현황

### 3.1 정보 구조(IA)
- 좌레일 전역탭(전체/Note/News/저장함)+어드민, 우레일 TAGS, 중앙 피드 hero(eyebrow NOTE+NEWS ARCHIVE·h1 "읽고 기록한 것들의 조용한 서랍")+탭/검색/정렬 행(`App.tsx:589-630`), 푸터 브랜드·법적고지·RSS(`:717-744`).
- URL 동기화: type/tag/q/sort 쿼리 replaceState(`App.tsx:241-251`), 딥링크 /p/:id·/admin·/admin/compose·/privacy·/terms(`src/utils/router.ts:40-57`).
- 디자인 토큰 CSS vars: Stitch "FeedLog RSS Reader" 임포트 따뜻한 종이 #FFF8F6/#1D100C burnt terracotta #C2410C ink navy, Crimson Pro·Commissioner·Spline Sans Mono, 1px hairline, flat stepping(`src/styles/tokens.css:1-80`).

### 3.2 주요 플로우
1. 홈 진입 → hero+탭+검색+정렬 → 카드목록 스켈레톤→로드 → 카드 클릭 상세 오버레이(pushState /p/:id) → 뒤로가기 복원+스크롤 복원(feedScrollRef).
2. 태그 클릭 우측사이드/카드푸터/상세칩 → 필터+URL qs.
3. 검색 Cmd+K → debounce 240ms → FTS.
4. 저장 버튼 → 북마크 탭 전체 재조회.
5. 어드민 로그인 /admin → compose FAB·헤더 작성 → /admin/compose 폼 → 발행 배너→목록.

### 3.3 상태 피드백
- 로딩: FeedSkeletonList 3 + sr-only status(`App.tsx:636-642`); loadMore 버튼 disabled+불러오는 중...(`:708-710`); 업로드 진행률 바(`ComposerCard.tsx:959-971`); 게시 중... 버튼 텍스트(`:490`).
- 에러: 피드 에러 카드+다시 시도(`App.tsx:642-652`), 토스트 error variant(`useToast`), 필드 에러 role=alert(`ComposerCard.tsx:606-610`), 업로드 실패 재시도 배지(`:998-1008`).
- 빈 상태: 저장함 없음/조건 없음/전체 없음 3분기 메시지+전체 피드 보기(`App.tsx:653-677`).
- 낙관적 업데이트: 삭제 즉시 목록 제거(`App.tsx:520-522`), 수정 map 갱신(`:830-837`), 조회수 optimistic(`:266-277`) — 단 생성(create)은 재요청 loadFeed 전체(`:815-817`), 고정 토글도 loadFeed 전체 재조회(`:503-504`).
- 토스트 단일 슬롯 key 기반(`Toast key={toastKey}`) — 다중 토스트 미지원.

### 3.4 디자인 일관성 및 마찰 지점
- 일관성: tokens.css 전역 CSS vars+glass-* 컴포넌트 클래스, Stitch 규격 주석 다수(`App.tsx:590,632,115,257`).
- 마찰: 카드 제목 버튼 전체 너비(`FeedCard.tsx:136-145`), featured 첫 카드만 확장(나머지 균일), 본문 클램프 is-clamped CSS 미확인 경계, 모바일 헤더 중앙정렬 목업 재적용 커밋(b0bbc1c/76106d6) 이력상 픽셀 단위 목업 추적 존재.
- a11y: skip-link(`App.tsx:573`), aria-pressed/current/label/atomic 대부분 적용, 이미지 alt 기본값 "" 일부(`FeedCard.tsx:244`), 라이트박스 접근성 미확인.
- 반응형: CSS media query 확인 필요(`styles/layout.css` 미검증 구간).

## 4. 성능·안정성 병목 후보

### 4.1 렌더링/번들
- 지연로딩 분리 양호: AdminLoginPage·ComposerCard·ImageLightbox·PostDetailPage·EditPostModal·LegalPage lazy + MarkdownBody lazy plain-text fallback(`App.tsx:36-53`, `FeedCard.tsx:13-15`).
- react-markdown 무거운 파서 초기번들 분리 주석(`FeedCard.tsx:11-12`).
- 후보: detailPost 오버레이 상태일 때 app-shell hidden으로 전체 재렌더(`App.tsx:578` hidden={isPageView}), featured 카드 첫 index===0 리렌더 조건, MarkdownBody Suspense fallback 평문→파서 도착 교체 깜빡임 가능.
- 번들 크기 실측: `npm run build` 출력 미실행(미확인). 소스맵 프로덕션 비활성 정책(`tests/security.test.ts:64` vite/wrangler sourcemap off).

### 4.2 쿼리/네트워크
- 커서 페이지 LIMIT+1 hasMore slice 방식(`posts.ts:322-329`) 표준 keyset, 단 `includeStats=false`에도 `/api/tags` 별도 호출 2회 중복 (`App.tsx:211-224` fetchFeed+fetchTags 병렬, stats=0 생략 확인).
- FTS MATCH `"t"* AND` prefix 다토큰, tokens 6 cap, LIKE ESCAPE 보조(`posts.ts:90-99,238-264`) — 검색 결과 정렬 순위(rank) 없음, OR 부재(AND only)로 희소검색 누락 가능.
- hydratePosts IN-쿼리 placeholders unbounded page size 50 이하 clamp(`posts.ts:217-218 limit 1..50`) OK.
- getPostById per bookmark N+1 상동.

### 4.3 네트워크/동시성
- view 중복: 쿠키 12개 슬라이딩 윈도(`views.ts:114-118`) — 12번째 이후 오래된 항목 evict 재집계 허용(한계), sessionStorage 탭별 분리.
- login rate limit Map 전역(`auth.ts:142-170`) prune size<1000 조건부 — 대규모 IP 플러드 시 메모리.
- linkPreview fetch 외부 5s timeout+3 redirect manual(`linkPreview.ts:163-177`) SSRF 차단 테스트(`tests/linkPreview.test.ts:10`) OK.
- 동시성: savePost batch 순서 tags upsert→link→media UPDATE guard(`posts.ts:450-521`) race 미검증(미확인).

### 4.4 에러 복구 및 테스트 공백
- 테스트 13파일 81 it() 단위·통합(mocked app) — 보안·SEO·엔드포인트·뷰·태그·RSS·미디어·라우터·포맷·인증·링크프리뷰·유효성·포스트(`tests/` grep 81 matches).
- 공백: E2E 브라우저 테스트 없음, 컴포넌트 렌더 테스트 없음(React Testing Library 미사용), 프론트 상태머신 테스트 없음, 부하 테스트 없음, 접근성 자동화 없음.
- 복구: ErrorBoundary root 전체 래핑 확정(`src/main.tsx:10-12`), 폴백은 전역 reload 버튼만 제공(`ErrorBoundary.tsx:23-34`), onError 500 JSON, ASSETS fetch 헤더 immutable 복사 로직(`index.ts:82-93`).
- 반응형 확정: breakpoints 640/768/1079px(`styles/layout.css` 36 media queries), prefers-reduced-motion·transparency·hover-fine 대응(`styles/base.css:341,374,457`).
- 라이브 실측(2026-12-26): `/api/health` ok d1/r2 true; `/api/posts` totalCount=1(News 1건, viewCount 2, 태그 0, nextCursor null, createdAt 2026-11-25T03:16:58.150Z); RSS item 1건 "첫 피드 테스트"(pubDate Wed, 25 Nov 2026 03:16:58 GMT). 아카이브 초기 상태(공개 전환 직후) 확인.
- 배포 전 런북 `docs/release-runbook.md` 체크리스트 존재.

---

*Phase 1 baseline 확정. 다음 Phase 2에서 이 Baseline의 본질적 문제(단일 저자 공개 아카이브 + Note/News 타임라인 + 태그/RSS/조회수)를 기준으로 유사 서비스·오픈소스 발굴.*
