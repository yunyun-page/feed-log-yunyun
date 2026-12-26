# Changelog

모든 주요 변경 사항을 기록한다. 형식은 [Keep a Changelog](https://keepachangelog.com/ko/1.1.0/)를 따른다.

## [Unreleased]

### Added
- `/privacy`(개인정보처리방침), `/terms`(이용약관) 페이지와 피드·`/admin` 푸터 링크
- 정적 `404.html` 및 앱 라우트 화이트리스트 (`APP_ROUTE_PATHS`)
- 조회수 서버측 중복 방지: 일일 솔트 방문자 해시 + `post_view_dedupe` 테이블 (쿠키 미사용, `migrations/0004_view_dedupe.sql`)
- ESLint 설정(`eslint.config.js`)과 CI lint 단계
- `README.md`, `CHANGELOG.md`, `docs/release-runbook.md`
- **Track A — 검색·성능·접근성·안정성**
  - 조회수 정렬 인덱스(`migrations/0002_query_indexes.sql`), FTS5/LIKE 검색 분리 및 관련도(`sort=relevance`) 정렬
  - Hono `etag` + Cache API 엣지 캐시(`worker/lib/cache.ts`), 쓰기 시 공개 캐시 무효화 (압축은 Cloudflare 엣지 자동 압축에 위임)
  - WAI-ARIA Feed 패턴(`role="feed"`, `aria-posinset`/`aria-setsize`), PageUp/PageDown/Ctrl+Home/End 키 내비게이션, `?` 단축키 도움말(`ShortcutsDialog`)
  - TanStack Query 기반 낙관적 업데이트 + 실패 롤백 + 실행 취소(Undo) 토스트, `POST /api/posts/batch`, 북마크 N+1 제거
  - 중복 링크 409(`DuplicateLinkError`, `allowDuplicate`로 강제 저장), KV 기반 로그인 레이트 리밋
  - 링크 프리뷰 KV 캐시·동시 요청 병합·SSRF 차단 강화, 추적 파라미터 제거(`normalizeExternalUrl`)
- **Track B — 확산·개인화·검색·테마**
  - `/export.json`, `/export.opml`, `/rss.xml?type=&tag=&limit=`, `/tags/:slug/rss.xml`
  - 서버 동기화 북마크·읽음 상태(`feedlog_device` 쿠키, `bookmarks` 테이블, `migrations/0003_bookmarks.sql`), 읽음 필터(전체/안 읽음/읽음)
  - OG 이미지 R2 미러링(`r2:` 접두사), 외부 이미지 `referrerPolicy="no-referrer"`
  - 검색 연산자(`OR`, `tag:`, `type:`), 본문 `<mark>` 하이라이트, 마크다운 툴바(코드/링크/표), Cmd/Ctrl+Enter 발행
  - 테마 순환(라이트→다크→시스템), 한국어/영어 i18n(`src/i18n.tsx`), 동적 OG SVG 카드(`/og/:id.svg`), 페이지 로딩 스켈레톤
- **Track C — 구조·품질**
  - Zod 스키마(`shared/schemas.ts`), TanStack Query 도입, `App.tsx` 훅/컴포넌트 분해(`useFeedFilters`, `useFeedQuery`, `usePageNavigation`, `usePostMutations`, `FeedPage`)
  - 홈 SPA 셸 부트스트랩 데이터 주입(`<template id="bootstrap-data">`, CSP 안전)
  - Worker 모듈화(`worker/middleware/security.ts`, `worker/routes/{public,admin,feed,seo}.ts`), 게시글 저장 D1 `batch()` 원자화
  - 테스트 81 → 110개 확장(스키마·URL 정리·북마크·내보내기·일일 조회수 등)

### Changed
- CSP: Google Fonts(`fonts.googleapis.com`, `fonts.gstatic.com`)와 Cloudflare Web Analytics(`static.cloudflareinsights.com`) 허용
- 자산 `not_found_handling`을 `404-page`로 전환해 미존재 경로가 200 SPA 대신 404 반환
- 터치 타겟: `.feed-tab` 44px, 태그 칩·검색 입력 최소 24px
- 어드민 로그인: 미사용 이메일 필드 제거, 오류 메시지 `aria-describedby`/`aria-invalid` 연결
- HSTS 기준값(1년) 주석 명시
- 조회수 중복 방지 방식: 6시간 TTL 서명 쿠키(`feedlog_viewed`) → 일일 솔트 방문자 해시(쿠키 미사용)
- `/p/:id` 기본 `og:image`를 정적 이미지에서 동적 SVG 카드(`/og/:id.svg`)로 변경
- 개인정보처리방침: `feedlog_device` 쿠키(북마크·읽음 동기화, 1년) 및 일일 해시 설명 반영, `feedlog_viewed` 쿠키 문구 제거
- `wrangler.jsonc`: `global_fetch_strictly_public` 플래그, KV 네임스페이스 `CACHE` 바인딩 추가
- 의존성 추가: `@tanstack/react-query`, `zod`

## [1.0.0] - 2026-11-25

### Added
- 초기 공개: Note/News 피드, 검색·태그 필터, 상세 페이지, RSS·사이트맵
- 어드민 인증 기반 작성·수정·삭제·고정 및 R2 이미지 업로드
- D1 스키마(`migrations/0001_init.sql`), Cloudflare Workers 배포 파이프라인
