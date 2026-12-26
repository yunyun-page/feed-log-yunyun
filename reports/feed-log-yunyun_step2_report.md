# [feed-log-yunyun] Step 2 검수 리포트: UI/UX·반응형·접근성

- **최종 판정:** Conditional Go
- **검수 대상:** `http://localhost:5173` (Chromium 실 렌더) 및 `/admin`, `/p/:id`
- **저장 파일:** `reports/feed-log-yunyun_step2_report.md`
- **요약:** Blocker 0건, Major 2건, Minor 2건, 확인 불가 4건. 360~1440px 7개 폭에서 가로 스크롤이 발생하지 않았고, 라이트/다크 명도 대비 위반도 0건이었다. 다만 태그 칩·검색 입력의 터치 타겟이 24px 미만이며, CSP로 아이콘 폰트가 차단되어 아이콘이 글자로 표시된다.

## 1. 결함 목록

| ID | 심각도 | 영역 | 위치 (`파일:라인` 또는 `URL·셀렉터`) | 근거 인용 | 재현 조건 / 개선 제안 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| S2-01 | Major | 접근성 | `src/styles/layout.css:1651-1658` (`.feed-footer-tag`), `:1081-1089` (`.feed-inline-tag`), `:463-473` (`.search-input`) | `padding: 0; border: none;` — 최소 크기 규칙 없음 | 실측: 태그 버튼 높이 14~19px, 검색 입력 높이 20px (360~1440px 전 폭 동일). WCAG 2.2 AA 2.5.8 Target Size(24×24) 미달. 최소 24px(권장 44px) 패딩/최소 높이 부여. |
| S2-02 | Major | 상태 UI/폰트 | `public/_headers:4`, `worker/index.ts:45-60`, `index.html:62-72` | CSP `style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net` — `fonts.googleapis.com` 미허용 | 운영 콘솔: 두 Google Fonts 스타일시트 로드 차단. 실측: `.material-symbols-outlined` 중 `lock` 렌더 폭 31.2px(16px), `rss_feed` 70.5px(18px) — 아이콘 글리프가 아닌 텍스트("lock", "rss_feed")로 표시됨. CSP에 `https://fonts.googleapis.com`(style-src), `https://fonts.gstatic.com`(font-src) 추가. |
| S2-03 | Minor | 접근성 | `src/styles/layout.css:293-295, 336-342` (`.feed-tab`) | `min-height: 32px;` → `@media (min-width:640px) { min-height: 40px; }` | 모바일 32px/데스크톱 40px로 44px 권장치 미달(AA 최소 24px는 충족). 44px로 상향 권장. |
| S2-04 | Minor | 폼/오류 | `src/components/AdminLoginPage.tsx:78-90, 119-123` | 이메일 `<input>`이 인증에 미사용, 오류 `<div role="alert">`가 `aria-describedby`로 필드와 연결되지 않음 | 이메일 필드 제거, 오류 메시지에 `id` 부여 후 `aria-describedby`/`aria-invalid` 연결. |

## 2. 영역별 통과 현황

| 검수 영역 | 결과 | 비고 |
| :--- | :--- | :--- |
| 반응형 및 가로 스크롤 | Pass | 360/375/667/768/1024/1280/1440px에서 `scrollWidth ≤ viewport` 실측. 코드 블록은 `.markdown-prose pre { overflow-x: auto }`(`layout.css:1305`)로 내부 스크롤 처리. 앰비언트 오브는 장식 요소(`pointer-events: none`)로 의도된 화면 밖 배치. |
| 상태 UI (로딩/빈/에러) | Pass | 스켈레톤(`FeedCardSkeleton`), 빈 상태·에러 상태+재시도(`App.tsx:612-655`), 토스트(`Toast.tsx`), 업로드 진행(`ComposerCard.tsx:959+`) 구현. |
| 콘텐츠·카피·이미지 alt | Pass | `Lorem ipsum`/`TODO`/임시 텍스트 검색 결과 0건. 모든 `<img>`에 `alt` 속성 존재(장식 로고는 `alt=""`), 이름 없는 버튼/링크 0건. |
| WCAG AA 접근성 | Fail | 명도 대비: 라이트/다크 모두 텍스트 노드 위반 0건(계산 기반). 단일 `h1`·헤딩 계층 준수, 모달 포커스 트랩/스크롤 락(`src/hooks/useModal.ts:19-126`), `prefers-reduced-motion`/`transparency` 대응(`src/styles/base.css:341-389`) 확인. 위반은 터치 타겟(S2-01)과 폰트/아이콘(S2-02). |

## 3. 확인 불가 항목 (Unverified)

- iOS Safari·Android Chrome 실기기 렌더링 및 터치 동작 (Chromium iframe 뷰포트로만 검증).
- 스크린리더(NVDA/VoiceOver) 실제 낭독 품질.
- 200% 확대 시 레이아웃.
- `prefers-reduced-transparency` 실제 렌더 결과.
