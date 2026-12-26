# Phase 3 · 축 1 — 기능 완성도 및 엣지 케이스 (1:1 대조)

대상: 현재 FeedLog(`master@f8370a8`, 라이브 1건/조회 2/태그 0 실측) vs 02-discovery 선정 8개 핵심 + 교차군.
모든 코드 경로는 `feed-log-yunyun/` 기준 상대경로, 외부 경로는 실제 GitHub 파일/공식 문서 URL.

---

## 1.1 기능 인벤토리 1:1 매트릭스 (□ 없음 / △ 부분 / ■ 있음)

| 기능 | FeedLog | Micro.blog | Ghost(+OSS) | Karakeep | Linkwarden | Miniflux | RSSHub | Folo |
|---|---|---|---|---|---|---|---|---|
| Note(자체 글)+News(링크+코멘트) 2형 | ■ `posts.type CHECK('note','news')`, `ComposerCard.tsx:516-542` | ■ 마이크로포스트+장문(300자 초과 절단 규칙) | ■ Post/Page/Draft, 뉴스레터 | ■ 북마크+짧은 노트+이미지/PDF | △ 링크 중심+노트/주석 | △ 읽기 전용 피드 항목 | □ 생성 아님(피드 생성기) | △ 읽기/수집 중심 |
| 크로노 타임라인 피드 | ■ `App.tsx:679-713` Load More | ■ 광고·알고리즘 없는 순수 크로노 | △ 블로그 역순 목록 | ■ 북마크 타임라인/그리드 | ■ 카드 목록 | ■entries 목록(읽음/안읽음) | □ | ■ |
| 태그 필터 + 태그별 페이지 | ■ `RightTagSidebar.tsx:33-49`, `worker/lib/tags.ts:57-109`(Hot 3/New 72h) | ■ 북마크 태그(Premium $10) | ■ `/tag/news` 전용 페이지+자체 RSS+사이트맵(https://ghost.org/help/tags/) | ■ 자동 LLM 태깅+수동+규칙 엔진 | ■ 다중 태그/ 컬렉션 | △ **entry 태그는 미구현 이슈 #253(31 reactions)** → 카테고리만 | □ | ■ |
| 태그별 RSS | □ `/rss.xml` 단일 + `/sitemap.xml`(`worker/index.ts:450-474`) | △ 블로그 RSS/JSON Feed | ■ 태그 컬렉션별 자체 RSS(https://docs.ghost.org/publishing) | □ | □ | □(전체/카테고리 RSS) | ■ 경로별 RSS 생성 | □ |
| 공개 조회수 | ■ HMAC 쿠키+sessionStorage+optimistic(`views.ts`, `api.ts:74-93`) | □ 명시적 없음(https://micro.blog/about) | □ 공개 글별 조회수(**미확인**, 관리자 분석만) | □(미확인) | □ | □ | □ | □ |
| OG 링크 자동 프리뷰 | ■ `worker/lib/linkPreview.ts`(SSRF 차단, 5s, 512KB, redirect 3) + `ComposerCard.tsx:187-203` | ■ RSS/JSON 인바운드 | ■ 내장 OG/SEO 필드(https://docs.ghost.org/content-api/tags) | ■ 자동 title/description/image+크롤러 워커(`apps/workers/workers/crawlerWorker.ts`) | ■ 메타데이터+Preservation | ■ Readability/scraper/rewrite 전체 본문 수집(`internal/reader/{readability,scraper,rewrite}`) | ■ 소스별 파서 1,000+ | ■ |
| 북마크/저장함 | △ localStorage 전용(`useBookmarks.ts:3`), 기기 간 미동기 | ■ Premium 북마크 아카이브+하이라이트+북마크 태그 | □ | ■ 리스트·협업·하이라이트·OCR | ■ 핵심 기능+하이라이트+PDF 보존 | ■ Starred entries | □ | ■ | ■ |
| 전문 검색 | △ FTS5 `unicode61` + LIKE, AND prefix만, rank 없음(`posts.ts:90-99,238-264`) | □(미확인) | □(미확인) | ■ 전문+시맨틱 검색, 임베딩 워커(`embeddingsWorker.ts`, `searchWorker.ts`) | ■ 전문 검색 | ■ 필터/검색+regex 규칙 | □ | ■ AI/search |
| 데이터 내보내기/이전 | △ `/rss.xml` 30건 + `/sitemap.xml` 5000건, OPML/JSON/전체 export 없음 | ■ OPML/이전工具 | ■ JSON export/Ghost → 다른 플랫폼 | ■ CLI+Export(이슈 #587 HTML export 57 reactions은 Linkwarden) | ■ 이슈 #587 HTML export(57 reactions), JSON/HTML | ■ **OPML import/export 공식** | ■ | △ Obsidian Properties 이슈 #2678 |
| 인증 | ■ 비밀번호 1인+In-memory rate limit+HMAC 7일(`auth.ts`) | ■ 계정/ActivityPub | ■ Members,별도 가입/유료 | ■ better-auth 1.7.30(OAuth/OIDC/Turnstile) | ■ 사용자 계정 | ■ password/passkey/OAuth2/OIDC/reverse-proxy, 24개 언어 | △ Access key | ■ |
| 이미지/미디어 | ■ R2 업로드 5 MIME·10MB·4장·매직바이트·CDN 2 preset(`shared/media.ts`) | ■ 첨부 | ■ 내장 이미지 편집+Unsplash/Giphy/YouTube 임베드 | ■ 이미지/PDF+OCR+modern-screenshot | ■ Screenshot+PDF 자동 보존 | ■ `internal/mediaproxy` 외부 이미지 프록시 | □ | ■ |
| 키보드/터치 | △ `/`·Cmd+K·Escape·lightbox Arrow/Swipe | □(미확인) | □(미확인) | ■ react-hotkeys-hook 5.2.1 | □(미확인) | ■ 키보드 단축키+터치 제스처(README) | □ | ■ |
| 알림/구독 | □ | ■ ActivityPub·RSS | ■ 뉴스레터 무제한 | ■ Webhook 워커 | ■ 구독/알림 | ■ Webhooks 25+ 연동 | □ | ■ |
| 오프라인/PWA | □ | □(미확인) | △ Service Worker(미확인) | ■ 모바일 앱(`apps/mobile`) | ■ 모바일 앱 + 오프라인 소스 미확인 | □(모바일 앱 불필요 설계, PWA **미확인**) | □ | ■ 모바일/데스크톱 |

---

## 1.2 FeedLog에 없거나 미흡한 파워유저 기능 (구체적 메커니즘)

1. **태그별 RSS / 컬렉션별 피드**: Ghost는 `https://docs.ghost.org/publishing`에서 "Tag archives… own pagination and RSS feeds"를 공식 제공, Medium도 `medium.com/feed/tag/[tag-name]` 제공(https://help.medium.com/hc/en-us/articles/214874118). FeedLog는 `/api/posts?tag=slug`만 존재하고 `/rss.xml`은 `listPosts({type:'all', limit:30})` 고정(`worker/index.ts:464-474`) → `/tags/:slug/rss.xml`, `/rss.xml?type=note` 부재. 태그를 구독하는 독자가 없음.
2. **완전한 데이터 내보내기(Export)**: Miniflux는 OPML import/export 공식(README), Linkwarden은 "#587 Export links to HTML"(57 reactions, 02-research-raw-oss-github.md §3), Micro.blog은OPML/이전 경로. FeedLog는 RSS 30건 상한 + sitemap(URL만)뿐 → `docs/release-runbook.md:23`의 `wrangler d1 export`는 운영자 전용, 독자/소유자 셀프 백업 UI 없음. **F5 Omnivore(15일 export 후 전량 삭제), F6 FriendFeed(export 도구 부재→ArchiveTeam 2.4TB 구조)의 정확한 반대 지점**.
3. **입력/저장/동기화 신뢰성**: Karakeep `apps/workers/workers/{crawlerWorker,assetPreprocessing,ruleEngine,backup,import,search,embeddings}Worker.ts`는 링크 수집·이미지 전처리·백업·가져오기를 비동기 잡으로 분리. FeedLog는 `fetchLinkPreview`가 요청 내 동기 실행(5s timeout + 3 redirect + 512KB stream 제한, `linkPreview.ts:159-214`) → 관리자 작성 중 외부 사이트 지연이 곧 폼 응답 지연, 실패 시 재시도 큐 없음(`ComposerCard.tsx:187-203` 단순 onNotify).
4. **중복 링크/콘텐츠 감지**: Miniflux "#797 Deduplicate Feature"(62 reactions), FreshRSS "#948 Clear duplicates"(15), Folo "#780 Automatic Removal of Duplicate Titles/Content"(2). FeedLog는 `posts`에 link_url UNIQUE 제약도, `savePost`에 동일 URL 사전 검사도 없음(`migrations/0001_init.sql:3-17`, `posts.ts:366-529`) → 같은 News를 두 번 저장 가능, 조회수/통계 왜곡.
5. **읽음 상태/나중에 읽기**: Linkwarden "#499 Mark as Read"(36 reactions), Miniflux entries unread/read 핵심 모델. FeedLog의 "저장함"은 북마크 ID 목록일 뿐 읽음/미읽음 구분 없음(`useBookmarks.ts:3-50`).
6. **자동 태깅/규칙/시리즈**: Karakeep LLM 자동 태깅 + 규칙 엔진 + OCR, Velog 시리즈, Miniflux regex 필터. FeedLog 태그는 `#텍스트` 수동 파싱 최대 10개(`ComposerCard.tsx:59-71`) + `suggestedTags` 8개 제안(`:378-380`)만.
7. **검색 품질/하이라이트 범위**: `HighlightedText`는 `FeedCard.tsx:45-64`에서 카드 제목·linkTitle에만 `<mark>` 적용, 본문 마크다운에는 미적용. FTS5 `unicode61`의 한국어 조사/어미 처리 품질 **미확인**(공식 문서에 한국어 형태소 근거 없음, 02-research-raw-best-practices.md §2.4). `buildFtsMatchQuery`는 토큰 6개 cap + `"t"*` AND 고정(`posts.ts:90-99`) → 7단어 검색어의 7번째 토큰 무시, OR/구문검색/랭킹 없음.
8. **버전 이력/협업/다중 저자**: Karakeep 리스트 협업, Linkwarden 협업, Ghost multiple authors/Staff/Contributor. FeedLog는 단일 `ADMIN_PASSWORD` + `sub:'admin'` 토큰(`auth.ts:58-67`) → 사용자/권한 테이블 없음.
9. **트래커 제거/본문 정제**: Miniflux "Removes pixel trackers and tracking parameters. Blocks external JavaScript." + `internal/reader/{urlcleaner,sanitizer,readability}`. FeedLog는 `linkUrl`을 그대로 저장·표시하고 `linkPreview.ts`는 메타 태그만 추출(본문 수집/정제 없음), `FeedCard.tsx:172-207` 외부 이미지 `linkImage`를 그대로 `<img src>` → 추적 파라미터/외부 이미지 로드 노출.
10. **모바일 앱/오프라인/푸시**: Karakeep `apps/mobile`, Linkwarden `apps/mobile`, Miniflux Fever/Google Reader API 호환으로 서드파티 앱 사용. FeedLog는 `/api/*` 공개 읽기 API가 있으나 Fever/Google Reader API 미구현, PWA manifest **미확인**(index.html에 apple-touch-icon은 있으나 manifest 링크 없음).

---

## 1.3 엣지 케이스·예외·충돌·대량 작업 1:1

### (1) 대량 작업 / 페이지네이션 경계
- FeedLog: `listPosts` limit clamp 1~50, `LIMIT limit+1` hasMore, 커서 `isPinned|createdAt|id|viewCount`(`posts.ts:65-88,214-338`). **정렬 전환 시 커서 재해석**: views 정렬 커서는 viewCount 기준, latest는 isPinned 기준으로 decodeCursor가 두 형식을 허용(`:79-80`). `togglePin`은 `updated_at`을 갱신(`posts.ts:539-542`)하지만 `created_at`/`is_pinned` 커서 키는 안정적. **결함 후보**: 조회순 정렬 중 다른 사용자가 조회수를 올리면 커서 `(view_count < ? ...)` 경계가 실시간 변동 → 페이지 간 중복/누락 가능( keyset의 일반적 한계, 고정 스냅샷 없음).
- miniflux/v2: `internal/database/database.go` + PostgreSQL, 단일 스레드 D1과 달리 커서+필터 조합이 DB 엔진 최적화 대상. RSSHub `lib/middleware/cache.ts`: 캐시 키 `getRouteCacheKey(ctx)` + `claim(controlKey, config.cache.requestTimeout)` **원자적 인플라이트 클레임**, 동시 요청 시 6초 간격 최대 10회 폴링 후 `RequestInProgressError`. FeedLog에는 이런 중복 fetch 방지가 없어 `/api/admin/link-preview` 동시 호출 시 동일 URL 중복 외부 fetch.
- Linkwarden: `apps/web/e2e/`, `playwright.config.ts` 존재 → 대량 북마크/가져오기 회귀 테스트. FeedLog E2E 없음(Phase 1 §4.4).

### (2) 오프라인 / 네트워크 단절
- FeedLog: 오프라인 감지 없음(`navigator.onLine` 미사용), 서비스워커 없음, 실패 시 토스트+다시 시도 버튼(`App.tsx:642-652`), 작성 중 임시저장 localStorage(미디어 제외, `ComposerCard.tsx:42-56,282-303`) → **오프라인에서 작성 중 이미지 업로드/발행 불가, 재연결 시 자동 재전송 없음**.
- Miniflux: 모바일 앱(PWA/네이티브) 오프라인 읽기 **미확인**(README에 "No mobile app needed" 반응형 명시, PWA 여부 미확인). Karakeep/Linkwarden: `apps/mobile` 존재, 오프라인 캐시 상세 **미확인**.

### (3) 충돌 / 동시성 / 실패 원자성
- FeedLog `savePost`(`posts.ts:366-529`): posts UPDATE → `DELETE post_tags` → tags upsert batch → link batch → `bucket.delete(removed)` + `UPDATE post_media WHERE id=? AND (post_id IS NULL OR post_id=?)` → `syncPostFts` delete+insert batch. **단일 D1 batch 트랜잭션으로 묶이지 않음** → 중간 실패 시 posts는 갱신됐으나 태그/FTS 불일치 가능. `/api/admin/media`는 R2.put 성공 후 DB INSERT 실패 시 `MEDIA.delete` 보상 실행(`worker/index.ts:336-354`) → 부분 원자성은 확보. R2 객체 삭제는 복구 불가(`release-runbook.md:51`).
- 조회수: `UPDATE posts SET view_count = view_count+1 WHERE id=? RETURNING view_count` 원자적 증분(`posts.ts:572-578`), HMAC 쿠키 12칸 슬라이딩(`views.ts:114-118`) → **13번째 고유 조회부터 이전 항목 eviction으로 재집계**. sessionStorage는 탭 단위 → 새 탭/시크릿에서 재집계.
- Karakeep/Linkwarden: Drizzle ORM + tRPC/Zod, 워커 큐로 크롤/보존 분리, `apps/workers/network.ts` + test로 리다이렉트/SSRF 검증. FeedLog linkPreview SSRF 차단은 `tests/linkPreview.test.ts`로 검증하나 **IPv6·DNS rebinding·리다이렉트 체인 내 사설 IP 재검증은 `validateExternalUrl`이 매 홉 호출하므로 커버**(linkPreview.ts:178), 단 IPv6 리터럴은 `host.startsWith('[')||host.includes(':')` 전면 차단(`:45`).

### (4) FeedLog 대비 경쟁작의 미해결 공백 (Gap — 차별화 기회)
| 미해결 공백 | 근거 | FeedLog 입지 |
|---|---|---|
| 공개 조회수 + RSS + 태그 + 크로노 타임라인 + OG 어드민의 단일 조합 | 상용 10개·OSS 6개 전수 조사에서 동시 제공 사례 발견 못함(**미확인**, 02-research-raw-competitors.md §D) | **현재 유일한 차별점**. 단 조회수 신뢰도(12칸 쿠키)·캐시 충돌 개선 필요 |
| Micro.blog 300자 절단 / 조회수 없음 | https://help.micro.blog/t/timeline-display-rules/29 , https://micro.blog/about | FeedLog는 50,000자 본문 + 조회수 → **심층 Note 우위** |
| Ghost/Substack/Medium의 뉴스레터·페이월·유료화 압력 | https://ghost.org/pricing $18/월~, Medium 페이월 RSS 전문 미포함, Brunch 2026-07 10% 수수료 | FeedLog 무료·광고 없음·전문 공개 → **아카이브 순도 우위** |
| Miniflux entry 태그 미구현(#253, 31 reactions), 중복 제거(#797, 62) | GitHub 이슈 실측 | FeedLog는 태그 이미 완성, **중복 링크만 보완하면 우위** |
| Karakeep/Linkwarden의 무거운 셀프호스트(Next.js+PostgreSQL/SQLite+워커+) | `apps/web/package.json` Karakeep Next 16.5.3 + better-auth + drizzle + lexical + radix 20+ | FeedLog 단일 Worker + D1 + R2 → **운영 비용/복잡도 우위**(단 기능 깊이 열위) |
| Linkwarden #587 HTML export(57), #499 Mark as Read(36), Karakeep #1782 외부 DB(39) | GitHub 이슈 실측 | **Export·읽음상태·이관성**을 먼저 채우면 경쟁 공백 선점 |

---

## 1.4 엣지 케이스 체크리스트 (현재 구현 상태)

| 엣지 케이스 | FeedLog 구현 | 근거 |
|---|---|---|
| 빈 DB / 태그 0 | EMPTY_STATS + 빈 상태 카드 3분기 | `App.tsx:55-61,653-677`, 라이브 실측 태그 0 |
| 존재하지 않는 /p/:id | 404 상태 + SPA 셸(소프트404 차단) | `worker/index.ts:476-482`, `tests/seo.test.ts:145` |
| 잘못된 커서 | decodeCursor strict(3/4필드, isPinned 0/1, viewCount>=0) → null | `posts.ts:74-88`, `tests/posts.test.ts:19` |
| limit 남용 | clamp 1~50 | `posts.ts:215-218` |
| 50,000자 초과 본문 / 200자 초과 제목 | parseSavePayload 400 거부 | `validation.ts:21-26,48-63` |
| 빈 본문+링크 없음 | 400 거부 | `validation.ts:56-58` |
| 비-http 링크/사설 IP 프리뷰 | 400/SSRF 차단 | `validation.ts:53-55`, `linkPreview.ts:21-52` |
| 이미지 MIME 위조 | 매직바이트 불일치 400 | `validation.ts:134-152`, `worker/index.ts:331-334` |
| 10MB 초과/미지원 이미지 | 400 | `worker/index.ts:314-322` |
| 4장 초과 업로드 / 10태그 초과 | 클라이언트 절단·안내 | `ComposerCard.tsx:212-233`, `tags.ts:40-50` |
|相同 필터 응답 레이스 | feedSeqRef 시퀀스 + loadingMoreRef 락 | `App.tsx:103-105,206-239,376-401` |
| 로그인 10회 실패 | IP별 10분 락, 429 retryAfterSec | `auth.ts:7-9,142-170`, `worker/index.ts:138-146` |
| 비밀번호/시크릿 미설정 | 503 | `worker/index.ts:148-152` |
| R2 put 후 DB 실패 | R2 delete 보상 | `worker/index.ts:343-354` |
| 포스트 삭제 후 고아 행 | FK CASCADE + 명시적 4행 batch 삭제 | `posts.ts:562-569` |
| HTMLRewriter 이중 이스케이프 | 원본 전달 주석+테스트 | `worker/index.ts:500-533`, `tests/seo.test.ts:131` |
| CSP 인라인 스크립트 해시 불일치 | security.test.ts가 worker/_headers 동일성+해시 검증 | `tests/security.test.ts:28-47` |
| 미확인 엣지 | IPv6/IDN 프리뷰, 동시 편집 낙관적 잠금(버전 필드 없음), 대량 삭제/일괄 편집, 시간대별 발행 예약, SEO 구조화데이터(JSON-LD) | 코드에 해당 구현 없음 → **미확인/부재** |
