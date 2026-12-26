# Phase 3 — 현재 프로젝트 vs 외부 레퍼런스 6대 축 무제한 심층 해부 [인덱스]

대상: `feed-log-yunyun` (`master@f8370a8`, 라이브 totalCount 1 / views 2 / tags 0 실측, 2026-12-26)
선정 대상: 02-discovery-and-selection.md §5 톱8 + 교차군.

## 축별 산출물 (전부 분할 저장, 축약 없음)

| 축 | 파일 | 핵심 결론 요약 |
|---|---|---|
| 1. 기능 완성도 및 엣지 케이스 | [`03a-features-edge-cases.md`](./03a-features-edge-cases.md) | **FeedLog 고유 조합(공개 조회수+태그+RSS+크로노+OG 어드민)은 경쟁 전수에서 유일**; 결핍은 **태그별 RSS, 완전 Export, 중복 링크 감지, 읽음 상태, 백그라운드 수집 파이프라인, 검색 랭킹/본문 하이라이트, 서버 북마크**. `savePost` 비원자적 다단계 저장, 조회수 12칸 쿠키 재집계, FTS5/KLIKE 보완 필요. |
| 2. UX/UI 및 인터랙션 | [`03b-ux-ui-interaction.md`](./03b-ux-ui-interaction.md) | Stitch Editorial Paper 토큰·다크모드·라이트박스·모달 포커스 트랩은 **상위권**; 최대 갭은 **WAI-ARIA Feed Pattern 미준수**(`role=feed`/`article`/`posinset`/`setsize`/Page Up·Down), **낙관적 업데이트 롤백 없음**, 좌레일↔상단탭 이중 노출, 단축키 도움말 부재, 스켈레톤 즉시 표시로 <1초 깜빡임. |
| 3. 아키텍처 및 코드베이스 | [`03c-architecture-codebase.md`](./03c-architecture-codebase.md) | 단일 Worker+D1+R2의 **운영 단순성은 강점**, `App.tsx` 871줄 단일 오케스트레이터·수동 동시성·localStorage 북마크 N+1·조회수 정렬 인덱스 부재·FTS5 수동 동기화가 구조 한계. **Apache-2.0/MIT 차용군**(miniflux, hono, ghost) vs **AGPL 패턴만 차용군**(karakeep, linkwarden, rsshub). |
| 4. 성능 및 최적화 | [`03d-performance-optimization.md`](./03d-performance-optimization.md) | lazy 6개+MarkdownBody 분리·커서 20건·2 preset 이미지 변환은 우수. 초기 **4 API 왕복**, `/api/posts` **페이지당 3 D1 왕복**, `sort=views` 인덱스 부재, 선행 `%` LIKE, `Set-Cookie`로 엣지 캐시 무력화, `hono/etag`·`hono/cache`·Workers Cache 미도입. 가상화는 **측정 후**. |
| 5. 안정성·보안·운영성 | [`03e-security-reliability-ops.md`](./03e-security-reliability-ops.md) | **보안 헤더/CSP 일치·매직바이트·SSRF·상수시간 비교·81 테스트·GitHub Actions·런북은 프로젝트 최강 자산**. 갭: 인메모리 로그인 레이트리밋(콜드스타트 우회), 1인 비밀번호/2FA 없음, 프론트 E2E/컴포넌트 테스트 0, ErrorBoundary 전역 reload, D1/R2 자동 백업 없음. |
| 6. 사용자 피드백·이탈 트리거 | [`03f-user-feedback-churn.md`](./03f-user-feedback-churn.md) | 반복 불만 **Export(#587 57), 중복(#797 62), 읽음(#499 36), 외부 DB(#1782 39), 태그 부재(#253 31)** + 실패사례 8패턴. FeedLog 즉시 대응: Export → 중복 방지 → 읽음/재방문 → 무료·광고0·자체도메인 유지 → 1인 유지보수 자동화. |

## 6개 축 종합 1:1 요약표 (FeedLog 첫 열 고정)

| 축 | **FeedLog** | Micro.blog | Ghost | Karakeep | Linkwarden | Miniflux | RSSHub | Folo |
|---|---|---|---|---|---|---|---|---|
| 1 기능 | 조회수+2형+태그 고유 / Export·중복·읽음 결핍 | 300자 절단·조회수 없음 | 태그별 RSS 강점 | AI 태깅·검색·MCP | Screenshot/PDF 보존 | OPML·키보드·24언어 / entry 태그 없음 | 경로별 RSS·워커 | AI 번역/요약 |
| 2 UX | Editorial 토큰·라이트박스 우수 / ARIA Feed·롤백 결핍 | 순수 크로노 | 태그 컬렉션 IA | Radix·Lexical·nuqs | Radix·가상화 | 반응형·단축키·터치 | 개발자 도구 중심 | 모던 리더 |
| 3 아키텍처 | 단일 Worker·수동 상태·App 871줄 | SAAS 블로그 | Nx 모노레포·MIT | Next+tRPC+워커큐(AGPL) | Next+React Query+E2E(AGPL) | Go 단일+PG(Apache) | Workers KV/DO(AGPL) | 모노레포 |
| 4 성능 | lazy·커서 / D1 3회·views 인덱스 없음·Set-Cookie | SAAS | 캐시/테마 | 워커 분리 | react-window | Go+PG 경량 | 인플라이트 클레임 | - |
| 5 보안/운영 | CSP·매직바이트·SSRF·81테스트·런북 최강 / 인메모리 레이트리밋 | SAAS | Members | Turnstile·better-auth | 계정·E2E | OAuth/OIDC·header | access-control·trace | - |
| 6 피드백 | 실사용 데이터 없음(출시 직후) | 300자·$10 잠금 | $18/월·조회수 | #1782(39)·#295(19) | #587(57)·#499(36) | #1925(96)·#797(62) | #14706(3) | #4782(8) |

> Phase 4 종합 검토물은 [`00-FINAL-REVIEW.md`](./00-FINAL-REVIEW.md)에 작성한다.
