# Phase 3 · 축 2 — UX/UI 및 인터랙션 디자인 (1:1 대조)

현재 구현 근거: `src/App.tsx`, `src/components/*`, `src/styles/{tokens,layout,base}.css`, `index.html` 실측. 외부 근거: 02-discovery 원문 파일.

## 2.1 정보 구조(IA)·내비게이션·화면 밀도

| 축 | FeedLog 현재 | 외부 레퍼런스 | 격차/시사점 |
|---|---|---|---|
| IA | 3컬럼(좌 레일 전체/Note/News/저장함+어드민 / 중앙 히어로+필터+검색+정렬+피드 / 우 TAGS) + 전용 페이지 오버레이(/p/:id, /admin, /admin/compose, /privacy, /terms). `App.tsx:578-756`, `LeftFloatingRail.tsx:23-53`, `FeedToolbar.tsx:14-29` | **Micro.blog**: 타임라인+블로그+북마크+커뮤니티, 300자 초과 절단 규칙. **Ghost**: 1차 분류=태그 컬렉션(전용 페이지+RSS+사이트맵). **Miniflux**: categorie/feed → entries → entry reading view(`internal/ui/category_entries.go` 등 화면별 핸들러). **Karakeep**: Next.js app router + Radix UI + `nuqs` URL 상태(`apps/web/package.json`) | FeedLog의 **좌 레일과 상단 FeedToolbar가 동일 4탭을 이중 노출**(`LeftFloatingRail.tsx:23-53` vs `FeedToolbar.tsx:14-29`) → 인지 중복. URL 필터 상태는 `buildFeedSearchParams`로 동기화되나 `bookmarks` 탭은 쿼리 파라미터 없음 → 저장함 새로고침 시 전체 탭으로 복귀(`router.ts:59-80`). |
| 화면 밀도 | featured 첫 카드 확장 + 나머지 균일(`FeedCard.tsx:84-90`), 카드 헤더 type pill+고정+시간+조회수+featured 인라인 태그, 푸터 도메인/읽기시간/태그+액션 3~6개(`:94-134,254-353`) | **Miniflux** "minimalist and opinionated", **Bear Blog** 트래커/JS 없음, **WAI-ARIA Feed Pattern** 기사 단위 탐색 | 카드 당 인터랙션 요소 계산: 헤더 인라인 태그 N + 제목 1 + 본문/전문읽기 1 + 링크 1 + 미디어 ≤4 + 푸터 태그 N + 공유/저장 2 + 어드민 3 = **최대 ~15개 focusable/카드**. WAI-ARIA feed에서 기사별 `tabindex=0`과 병행 시 Tab 과다(02-research-raw-best-practices.md §3.1). |
| 빈/로딩/에러 | 스켈레톤 3장(`FeedCardSkeleton.tsx`), `sr-only role=status`, 에러 카드+다시 시도, 빈 상태 3분기(`App.tsx:632-677`) | **NN/g** <1초 스켈레톤 금지(깜빡임), 1~10초 권장, >10초 진행률; **WAI-ARIA** `aria-busy=true→false` | FeedLog는 스켈레톤을 **조건부 지연 없이 즉시** 표시(`loading && displayedPosts.length===0`) → Cloudflare 엣지 캐시 HIT 100~300ms 응답에서 깜빡임 유발 가능. `aria-busy={loading||undefined}`는 `true`만 설정되고 `false`로 명시 해제되는 패턴은 React props 제거로 처리(`:679`). |
| 페이지네이션 | "이전 피드 더 보기" 버튼(`App.tsx:702-713`) + 커서(`posts.ts:65-88`) | **NN/g infinite-scrolling-tips**: Load More가 푸터 접근·a11y·SEO·데이터 절약 우위, 재발견/푸터 불가 회피 | **FeedLog의 강점 유지점**. 단 `maxPages` 상한/메모리 제한 없음(TanStack Query infinite-queries 권고 `maxPages:3`) → 수백~수천 건 누적 시 DOM 노드 선형 증가. |

## 2.2 마이크로 인터랙션·상태 피드백·낙관적 업데이트

| 항목 | FeedLog | 외부 베스트/경쟁 | 평가 |
|---|---|---|---|
| 낙관적 업데이트 | 삭제 즉시 필터(`App.tsx:520-522`), 수정 map(`:832-837`), 조회수(`:266-277`) — **롤백 없음**, 생성·고정은 `loadFeed()` 전체 재요청(`:503-504,816`) | **React 19 useOptimistic**: Action(`startTransition`) 중 임시값, **실패 시 자동 롤백**, 리스트 reducer 필수(`react.dev/reference/react/useOptimistic`). **TanStack Query**: `onMutate`cancelQueries→스냅샷→`setQueryData`→`onError` 복원→`onSettled` invalidate; `useMutationState+variables`로 `pending:true`·opacity 0.5·Retry | FeedLog는 삭제/수정 API 실패 시 서버 상태와 UI가 불일치할 수 있음(토스트 error만). **즉시 개선 가능한 고임팩트 갭**. |
| 검색 입력 | 240ms debounce + `HighlightedText` `<mark>`(제목/linkTitle만) + 최근 검색 6개 + `/`·Cmd+K(`App.tsx:114-119`, `SearchHeader.tsx:21-22,59-87`, `FeedCard.tsx:45-64`) | **React useDeferredValue**: 입력 동기·리스트 중단 가능 백그라운드, stale 시 opacity 0.5, 디바운스는 블로킹. **Karakeep**: 전문+시맨틱 검색 + 검색 워커 | debounce 240ms는 타이핑 중 240ms 블로킹 없으나 고정 지연. `useDeferredValue` 전환 시 저사양 기기 적응형. **본문 하이라이트 누락**. |
| 토스트 | 단일 슬롯 `Toast key={toastKey}` variants/duration(`useToast.ts`, `App.tsx:864-866`) | Karakeep `sonner`, Linkwarden `react-hot-toast`, Ghost Admin toast | 다중 액션/실행 취소(undo) 부재 → 낙관적 삭제와 결합 시 Undo 토스트가 최선의 회복 UX. |
| 업로드/전송 피드백 | XHR `upload.onprogress` percent + 프로그레스 바 + 실패 재시도(`api.ts:103-138`, `ComposerCard.tsx:959-1008`), 발행 후 1100ms 배너(`:364-369`) | NN/g 0.1/1/10초 한계. **RSSHub** 인플라이트 클레임 + 6초 폴링 | 10MB 업로드의 진행률은 우수. 단 **링크 프리뷰 추출 중에는 `fetchingPreview` 버튼 텍스트만**(`ComposerCard.tsx:804-812`), 외부 사이트 5s 타임아웃 동안 스켈레톤/취소 버튼 없음. |
| 라이트박스/모달 | `ImageLightbox.tsx` 이전/다음·카운터(`n/total`)·alt 캡션·Arrow/Escape·터치 스와이프 48px·`useModal`(body 스크롤 락+포커스 트랩+포커스 복원+포인터 시 focus ring 억제, `useModal.ts:1-126`). `PostDetailPage`는 Escape only | **WAI-ARIA Dialog Pattern**, **2026-12-04 디자인 개선 계획 §4.8** 요구사항 | `ImageLightbox`는 계획 §4.5 항목 대부분 충족. **상세 페이지(/p/:id)는 전용 페이지라 dialog가 아니므로 적합**, 단 `EditPostModal`/`DeleteConfirmModal`의 `useModal` 적용 여부는 각 파일 확인 필요(미확인). |
| 키보드 | `/`·Cmd/Ctrl+K 검색 포커스·Escape blur(`SearchHeader.tsx:59-77`), 태그 입력 Enter/Comma/Backspace(`ComposerCard.tsx:877-884`), 라이트박스 Arrow/Swipe, 상세 Escape(`useEscape`) | **WAI-ARIA Feed Pattern** Page Down/Up·Ctrl+Home/End, **도움말 발견 가능성 의무**, **Miniflux** 키보드 단축키+터치 제스처, **Karakeep** `react-hotkeys-hook` | `/`·Cmd+K는 구현됐으나 **단축키 도움말 UI 없음**(WAI-ARIA 표준 위반 소지). Feed 기사 간 이동(Page Down/Up) 미구현. `'/'`·`j/k` 단일 키 표준은 **미확인**(02-research-raw-best-practices.md §3.4). |

## 2.3 디자인 시스템·토큰·다크모드·반응형·접근성

### 디자인 토큰 및 일관성
- FeedLog: `src/styles/tokens.css:1-80` "Editorial Paper" (Stitch "FeedLog RSS Reader" 임포트) — 캔버스 `#FFF8F6`/`#1D100C`, burnt terracotta `#C2410C`/`#9B2F00`, ink navy `#3E5980`, 1px hairline `#E1BFB5`, flat surface 3단(`--surface-frame/--content/--overlay`), blur·shadow 제거(모달만 shadow), Crimson Pro·Commissioner·Spline Sans Mono + Pretendard dynamic subset + Material Symbols Outlined(`index.html` 실측), 다크모드 `data-theme` + 인라인 FOUC 방지 스크립트(SHA-256 CSP 해시 `'sha256-wzE9AatsE/m2PPLKWT8TJFBR55PncnEGh/xltblKdV4='`, `worker/index.ts:55`).
- 외부: **Karakeep** Tailwind + Radix UI 20+ 컴포넌트 + `class-variance-authority` + `lucide-react` + `next-themes`(`apps/web/package.json`), **Linkwarden** Tailwind + Radix + Headless UI + Phosphor Icons + `react-i18next`, **Ghost** 커스텀 테마 시장 + 디자인 시스템.
- 평가: **Stitch 기반 토큰 일관성 및 자체 브랜드 아이덴티티는 상위권**(경쟁 OSS의 보일러플레이트 Radix 대비 차별화). 다만 `--glass-*` 변수명이 구 "Clear Glass" 시절 잔존(`--glass-blur:none`, `--glass-shadow:none`, `tokens.css:54-59`) → 기술 부채 아님으나 명명 정리 여지. **시스템 테마 "따르기" 미구현**(초기값은 `prefers-color-scheme`로 판단하나 저장 후 토글 2값만, `index.html` 인라인 스크립트 + `useTheme.ts`) — 2026-12-04 계획 P2 항목 미해결.

### 반응형
- FeedLog: 36개 미디어 쿼리, breakpoints `640/768/1079px`, `prefers-reduced-motion`, `prefers-reduced-transparency`, `(hover:hover) and (pointer:fine)` 적용(`layout.css`, `base.css:341,374,457`), 모바일 `back-label--long/short` 분기, 안전영역 `viewport-fit=cover`(`index.html`).
- 외부: **Miniflux** "responsive interface, no mobile app needed", **Micro.blog** 타임라인 300자 절단(모바일 밀도), **Karakeep/Linkwarden** 전용 모바일 앱.
- 평가: 웹 반응형은 양호하나 **태블릿(768~1079) 전용 중간 레이아웃**은 2026-12-04 계획 §5에서 제안된 900px가 실제 코드엔 미반영(실측 `1079px`만). 실기기 뷰포트 360/390/768/1024/1440 검증 **미확인**.

### 접근성(a11y) — 가장 큰 구조적 갭
- FeedLog 보유: skip-link(`App.tsx:573`), `sr-only role=status`(`:637`), `aria-pressed`/`aria-current`/`aria-selected`/`aria-busy`/`aria-invalid`/`aria-describedby`, `role=tablist/tab`, `role=dialog aria-modal`, `role=alert`, `useModal` 포커스 트랩·복원, reduced-motion/transparency, `alt` 대부분 지정(미디어 alt 편집 UI `ComposerCard.tsx:941-953`).
- **WAI-ARIA Feed Pattern 대비 누락**(`https://www.w3.org/WAI/ARIA/apg/patterns/feed/`):
  1. `.feed-list`에 `role="feed"` + `aria-labelledby` 없음(`App.tsx:679`는 `<div className="feed-list" aria-busy>`만).
  2. `<FeedCard>` `<article>`에 `role="article"`, `tabindex="0"`, `aria-labelledby`(제목), `aria-describedby`(본문), `aria-posinset`(index+1), `aria-setsize` **전부 없음**(`FeedCard.tsx:93`).
  3. 기사 이동 키 `Page Down`/`Page Up`/`Ctrl+Home`/`Ctrl+End` 미구현.
  4. 다중 DOM 변경 시 `aria-busy=true` → 완료 후 `false` 명시 계약 미비.
  5. WCAG 2.2 SC 4.1.3 Status Messages: 검색 결과 수("N건"), 필터 변경 알림이 `sr-only` 로딩 문구 외에 없음 → 스크린리더가 결과 수 변화를 인지 못함.
  6. `ComposerCard.tsx:607` `id="composer-body-error"`가 인라인/ compose-page 두 분기에서 **동일 ID 중복**(모달+컴포저 동시 오픈 시 충돌).
  7. 링크 프리뷰 카드 `alt=""`(`FeedCard.tsx:185`)로 외부 링크임을 스크린리더가 텍스트로만 인지.
- **대조**: Miniflux는 키보드/터치/24개 언어/접근성 지향, Karakeep/Linkwarden은 Radix/Headless UI 기반 ARIA 준수 컴포넌트 사용. FeedLog은 커스텀 CSS+HTML로 **ARIA Feed 계약만 수동 보완하면 경쟁작 대비 빠르게 상위권** 가능.

## 2.4 한국어 로컬라이제이션
- FeedLog: UI 전부 한국어, `lang="ko"`, Relative time `format.ts`, RSS `<language>ko</language>`. i18n 라이브러리 없음.
- 대조: Miniflux 24개 언어(`internal/locale`), Karakeep `i18next`+`react-i18next`, Linkwarden `next-i18next`+Crowdin, Folo `locales/`, Ghost/Substack 한국어 UI **미확인**.
- 시사점: Hub(yunyun.page)가 한/EN 토글을 제공하나(`https://yunyun.page/` 실측) FeedLog은 단일 언어 → **Hub 다국어 전략과 불일치**.
