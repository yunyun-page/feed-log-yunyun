# [feed-log-yunyun] Step 1 검수 리포트: 기획·범위 정합성

- **최종 판정:** Conditional Go
- **검수 기준:** `master @ 8891d5f` / `docs/superpowers/specs/2026-11-25-feedlog-design.md`, `2026-12-04-feedlog-design-improvement-plan.md`
- **저장 파일:** `reports/feed-log-yunyun_step1_report.md`
- **요약:** 공식 PRD·인수 기준 문서가 없어 설계 문서를 기준선으로 대조했다 (Major 2건, Minor 2건, 확인 불가 4건, Blocker 0건). 기능 범위는 설계 의도와 대체로 일치하지만, "조회수 세션당 1회"와 "소프트 404 방지"는 실제 요청 경로에서 강제되지 않아 기획 대비 구현 갭으로 판정한다.

## 1. 인수 기준(AC) 매핑 결과

| AC ID | 요구사항 요약 | 구현 위치 (`파일:라인`) | 테스트 존재 여부 | 판정 |
| :--- | :--- | :--- | :--- | :--- |
| AC-01 | 읽기·검색·태그 필터·퍼머링크(`/p/:id`)·RSS 공개 | `worker/index.ts:173-438` | `tests/endpoints.test.ts`, `tests/rss.test.ts`, `tests/seo.test.ts` | Pass |
| AC-02 | 어드민 인증 후 작성·수정·삭제·고정·이미지 업로드 | `worker/index.ts:235-412` | `tests/endpoints.test.ts:230-371`, `tests/auth.test.ts` | Pass |
| AC-03 | 다중 사용자·댓글·팔로우는 비목표 | 미구현(의도적) | - | Pass (범위 준수) |
| AC-04 | 단일 Worker + D1 + R2 + 커스텀 도메인 | `wrangler.jsonc:2-36` | `.github/workflows/deploy.yml` | Pass |
| AC-05 | 이미지 변환 프리셋 2종 고정 + GIF passthrough + onerror=redirect | `shared/media.ts:3-33` | `tests/media.test.ts` | Pass |
| AC-06 | `핫`/`신규` 태그 규칙과 정렬 우선순위 | `worker/lib/tags.ts:53-108` | `tests/tags.test.ts` | Pass |
| AC-07 | 조회수 세션당 1회 증가(봇 왜곡 방지) | `src/services/api.ts:74-93` (클라이언트 전용) | 없음 | Fail |
| AC-08 | 데스크톱 3컬럼 / 모바일 상단 전환 | `src/styles/layout.css:2244` 등 | - | Pass (브라우저 실 렌더 확인) |
| AC-09 | 소프트 404 방지 (알 수 없는 경로 404) | `worker/index.ts:506-518` | `tests/seo.test.ts:160-164` | Fail (운영 경로에서 우회됨) |

## 2. 발견된 결함 및 갭(Gap)

| ID | 심각도 | 구분 | 근거 인용 (기획서 vs 코드) | 권고 조치 |
| :--- | :--- | :--- | :--- | :--- |
| S1-01 | Major | 불일치 | 설계 문서 §3 "조회수 집계: 세션당 1회" ↔ `src/services/api.ts:74-93`는 `sessionStorage`만 사용하고, `worker/index.ts:197-203` → `worker/lib/posts.ts:572-578`은 호출마다 무조건 증가. 로컬 API 실측에서 1회 호출 시 `viewCount: 1285`로 증가 확인. | 서버측 중복 방지(쿠키/해시+TTL, Durable Object 또는 D1 기록) 또는 요청 레이트리밋 추가. |
| S1-02 | Major | 불일치 | `worker/index.ts:511-516` "SPA 폴백… 404 부여" 주석 ↔ `wrangler.jsonc:21`의 `run_worker_first`가 `/api/*`,`/rss.xml`,`/sitemap.xml`,`/p/*`만 포함. 그 외 경로는 자산이 먼저 응답해 200 SPA 반환. 운영에서 `https://feedlog.yunyun.page/does-not-exist-xyz` → 200 HTML 실측. | `run_worker_first: ["/*"]`로 전환하거나 `not_found_handling`을 커스텀 404로 구성. |
| S1-03 | Minor | 불일치 | 설계 문서 §1 "어드민 인증(본인)" ↔ `src/components/AdminLoginPage.tsx:20-21,78-90`: 이메일 입력 필드가 표시되지만 인증에 사용되지 않음(코드 주석에 명시). | 이메일 필드 제거 또는 실제 인증 흐름과 연결. |
| S1-04 | Minor | 문서 | README·CHANGELOG·릴리즈 노트가 없고, 개선 계획 문서가 현재 존재하지 않는 파일(`PostDetailModal.tsx`, `MobileTopBar.tsx`, `AdminLoginModal.tsx`)을 참조. | 문서 최신화 및 릴리즈 노트 도입. |

## 3. 확인 불가 항목 (Unverified)

- **공식 PRD/AC 기준선**: 저장소에 PRD가 없어 설계 문서를 기준으로 해석했다. 별도 기획서가 있다면 재대조 필요.
- **지원 환경 매트릭스**: 명시된 지원 브라우저/기기 목록이 없어 iOS Safari 등 실기기 검증 범위를 확정할 수 없다.
- **PR 단위 변경 범위**: PR이 아닌 master 직접 커밋 흐름이라 `main...feature` 단위 diff 검수가 불가하다.
- **제외 범위(Out of Scope) 명시**: 이번 릴리즈에서 의도적으로 제외한 기능 목록이 없다.
