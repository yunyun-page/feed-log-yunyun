# [feed-log-yunyun] Step 3 검수 리포트: 핵심 사용자 여정 및 기능

- **최종 판정:** Conditional Go
- **실행 환경:** `master @ 8891d5f` / 로컬 dev 서버(`http://localhost:5173`, 시드 D1) + Chromium
- **저장 파일:** `reports/feed-log-yunyun_step3_report.md`
- **요약:** Blocker 0건, Major 2건, Minor 3건, 확인 불가 2건. 단위·통합 테스트 75건이 전부 통과했고 API 매트릭스도 정상 동작했다. 다만 알 수 없는 일반 경로가 200으로 응답하는 소프트 404와, 조회수 API의 서버측 중복 방지 부재가 확인되었다.

## 1. 실행 명령 및 결과 로그

| 명령어 | 종료 코드 | 요약 (Pass / Fail / Skip) | 비고 |
| :--- | :--- | :--- | :--- |
| `npm test` (vitest run) | 0 | 12 files / 75 tests passed (0 failed) | 801ms |
| `npm run typecheck` (tsc -b) | 0 | Pass | 오류 0 |
| `npm run build` | 0 | Pass | worker 109.4 kB, client index 265.4 kB |
| `npm run deploy:dry-run` | 0 | Pass | Total Upload 106.84 KiB / gzip 30.08 KiB |

**API 매트릭스 실측 (로컬 dev):** `/api/config` 200 · `/api/auth/me` 200 `{isAdmin:false}` · `/api/posts` 200(2건, nextCursor) · `?type=note` 200(3) · `?tag=design` 200(3) · `?q=Clear` 200(1) · `?sort=views` 200(6) · `/api/tags` 200(6) · `/api/posts/p1111111111a` 200 · 미존재 포스트 404 · 비인증 `/api/admin/posts` 401 · `/api/unknown` 404 JSON · `/p/:id` 200 · `/p/nonexistent` 404 · `/unknown-path` **200**.

**브라우저 여정:** 검색 "Clear" → 카드 1건 + `?q=Clear` → 태그 필터 → 3건 + `?tag=architecture` + 활성 칩 → 상세 열기 → `/p/p1111111111a` → `history.back()` → 상세 닫힘·피드 복귀.

## 2. 발견된 기능 결함

| ID | 심각도 | 여정/모듈 | 위치 (`파일:라인` 또는 API 엔드포인트) | 재현 절차 및 근거 인용 | 권고 조치 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| S3-01 | Major | 라우팅/404 | `wrangler.jsonc:21`, `worker/index.ts:506-518` | GET `/unknown-path` → 200 HTML(SPA). 자산이 워커보다 먼저 응답(`run_worker_first` 제한)이라 `app.all('*')`의 404 로직이 실행되지 않음. 운영 `/does-not-exist-xyz`도 200 실측. | `run_worker_first: ["/*"]` 또는 커스텀 404 처리. |
| S3-02 | Major | 조회수/데이터 정합성 | `worker/index.ts:197-203`, `worker/lib/posts.ts:572-578`, `src/services/api.ts:74-93` | POST `/api/posts/:id/view`를 반복 호출하면 매번 증가(실측 1285). 중복 방지는 클라이언트 `sessionStorage`뿐이라 API 직접 호출로 우회 가능. | 서버측 중복 방지(쿠키+해시 TTL)와 레이트리밋 추가. |
| S3-03 | Minor | 인증 | `worker/lib/auth.ts:7-9, 142-174` | 로그인 실패 카운터가 인메모리 `Map`이라 isolate 단위로 리셋·분산될 수 있음. | KV/D1 기반 카운터 또는 Cloudflare Rate Limiting Rules 사용. |
| S3-04 | Minor | 링크 프리뷰(SSRF) | `worker/lib/linkPreview.ts:21-52` | 호스트 문자열/IP 리터럴만 검사하고 DNS 해석 결과의 사설 IP 여부는 검증하지 않음(DNS rebinding 가능). 어드민 전용 엔드포인트라 악용 조건은 제한적. | 해석된 IP 검증 또는 신뢰 가능한 fetch 프록시 사용. |
| S3-05 | Minor | 테스트 커버리지 | `tests/*.test.ts` | 관리자 쓰기 플로우(작성·수정·삭제·핀·업로드)의 E2E 테스트와 UI 컴포넌트 테스트가 없음. E2E 프레임워크(Playwright 등) 미도입. | 어드민 여정 E2E와 컴포저 UI 테스트 추가. |

## 3. 테스트 커버리지 공백 및 확인 불가 항목

- 실제 D1/R2를 사용하는 어드민 쓰기 여정 전체(로컬 API로 읽기·조회수만 실측).
- 외부 연동(결제·이메일·웹훅): 해당 기능 없음 → N/A.
- `history.forward()` 동작(도구 제약으로 미검증, `history.back()`은 정상).
