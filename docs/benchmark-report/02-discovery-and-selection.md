# Phase 2 — 유사 서비스 및 오픈소스 전수 발굴 · 자율 선정

조사 기준일: 2026-12-26 | 선행: `01-as-is-baseline.md`
원문 보관 파일(축약 없음): `02-research-raw-competitors.md`, `02-research-raw-oss-github.md`, `02-research-raw-best-practices.md`, `02-research-raw-failure-cases.md`

---

## 0. 자동 결정 내역 (Best Default — 무확인 질문 없이 자율 확정)

| 결정 항목 | 자율 선택(Best Default) | 근거 |
|---|---|---|
| 비교 도메인 경계 | FeedLog의 본질을 **"단일 저자 공개 지식 아카이브(Note+News 크로노 타임라인 + 태그/검색 + RSS + 공개 조회수 + OG 링크 프리뷰 + 북마크)"**로 고정 | `worker/index.ts:112`, `App.tsx:589-713`, `01-as-is-baseline.md` |
| 벤치마킹 가중치 | ①문제 정의 일치 25% ②기능 겹침(태그·RSS·조회수·북마크·프리뷰) 25% ③아키텍처 전이성(Cloudflare/Edge·SQLite/D1·React) 20% ④유지보수 활성도 15% ⑤1차 코드/이슈 검증 가능성 10% ⑥라이선스/요금 호환 5% | 임무 "스타 수보다 설계 품질·핵심 구현 패턴 우선" + 단일 워커 무료 운영 제약(`wrangler.jsonc`, deploy.yml) |
| 핵심 선정 수 | 4개 카테고리 합계 **19개 실체**(상용 10 · OSS 6 · 인접 표준/프랙티스 3 · 실패·정체 10개 사례군) + 브로드 발굴 후보 20+ | Phase 3 분량·1:1 대조 밀도를 고려한 최적 범위; 후보는 전수 나열·제외 사유 명시 |
| 1차 검증 방식 | GitHub MCP API(`search_repositories`, `get_latest_release`, `get_file_contents`, `search_issues`) + Context7 공식 문서 + 공식 가격/기능/도움말 페이지 + HN/Reddit/작가 1차 증언 | 임무 "1차 소스 직접 검증", "미확인 엄격 표기" |
| 라이선스 필터 | 복제·차용 시 **MIT/Apache-2.0 우선**, AGPL-3.0은 "패턴 참고·코드 직접 복제 금지"로 구분 | AGPL 네트워크 사용 상속 리스크(FeedLog는 Public 상용 운영 가능성 배제 불가) |
| 한국어/글로벌 비중 | 글로벌 70% + 한국 30% | FeedLog UI/콘텐츠 한국어(`index.html lang=ko`, RSS `<language>ko</language>`)이나 Yunyun Hub 글로벌 인접성 고려 |
| 제외 처리 | 경쟁은 아니지만 자주 언급되는 Readwise/Mem/Notion/Obsidian/X은 **명시적 제외 사유 표**로 기록 | 임무 "선정 기준·제외 사유 명시" |

---

## 1. 카테고리 1 — 직접 경쟁 상용 서비스 (전수 발굴 → 선정)

### 1.1 선정: 핵심 3 + 보조 4

| # | 서비스 | URL | 가격/모델 | FeedLog과의 문제 정의 겹침 (1차 근거) |
|---|---|---|---|
| **C1** | **Micro.blog** | https://micro.blog | $5/월, Premium $10/월, 연 $50/$100 (https://micro.blog/about/pricing) | **최근접**. 광고·알고리즘·좋아요/팔로워 카운트 없는 순수 크로노 타임라인(https://micro.blog/about); RSS/JSON Feed 인바운드(https://book.micro.blog/microblog-and-feeds/); Premium 북마크 아카이브·하이라이트·북마크 태그(https://help.micro.blog/t/micro-blog-premium/1006); ActivityPub·커스텀 도메인. FeedLog 대비 **조회수 없음**, 300자 초과 타임라인 절단(https://help.micro.blog/t/timeline-display-rules/29). |
| **C2** | **Ghost (Ghost Pro / 셀프호스트)** | https://ghost.org/pricing · https://github.com/TryGhost/Ghost | Pro Starter $18/월~ / OSS MIT 무료 | 태그 1차 분류 + 태그 컬렉션 전용 페이지·**자체 RSS**·사이트맵(https://ghost.org/help/tags/, https://docs.ghost.org/publishing); OG/SEO API 필드(https://docs.ghost.org/content-api/tags); 뉴스레터·ActivityPub·임베드. 공개 글별 조회수 없음(**미확인**). |
| **C3** | **Substack** | https://substack.com/pricing | 무료 발행, 커스텀 도메인 $50 일회성, 유료 90% 정산 | `/feed` RSS 공식(https://support.substack.com/hc/en-us/articles/360038239391), 아카이브 페이지, Notes; 이메일 퍼스트·태그 분류 공식 문서 미확인. |
| **C4** | **Velog** (한국) | https://velog.io | 무료(요금제 **미확인**) | 개발자 아카이브, 태그 필터 `/@user/posts?tag=React`, 시리즈, 다크모드(https://velog.io/@velopert/velog-dark-mode), 댓글 공개 카운트. RSS·조회수 공식 **미확인**. |
| **C5** | **Tistory** (한국) | https://www.tistory.com | 무료 | `/rss`·`/tag` 공식(https://notice.tistory.com/967, /83), 스킨·도메인 연결(https://notice.tistory.com/599). 카테고리/장문 블로그 포맷 → X 타임라인과 거리. |
| **C6** | **Brunch(브런치스토리)** (한국) | https://brunch.co.kr | 작가신청제, 멤버십 ₩3,900/월, 수수료 0%→2026-07 10% (https://brunch.co.kr/@brunch/378) | 작가별 RSS 실존(`/rss/@@2xr`), 라이킷 공개. 장문 에세이+작가 게이트 → 실패·정체 사례군(C-F3)으로도 교차 분석. |
| **C7** | **Medium** | https://medium.com/plans/member | $5~15/월 | 태그별 RSS `medium.com/feed/tag/[tag-name]` 공식(https://help.medium.com/hc/en-us/articles/214874118); **페이월 글은 RSS 전문 미포함** → 공개 아카이브 철학 충돌. |
| **C8** | **Tumblr** | https://www.tumblr.com | 무료(Automattic) | 전 블로그 `/rss`·태그별 `/tagged/{tag}/rss` 무료, 노트 공개 카운트; 대시보드 알고리즘·광고·비로그인 제한 가능성. |
| **C9** | **WordPress.com / Blogger** | https://wordpress.com/pricing · https://www.blogger.com/about/ | 무료(광고) | 전 플랜 뉴스레터+RSS, 방문자 통계(무료 최근 7일), 플러그인 60,000+. 광고·역순 블로그 포맷. |
| **C10** | **Are.na / Bear Blog / Write.as / Postype / Naver Blog** | raw 파일 참조 | 무료~$150/년 | Are.na(공개 채널 아카이브, 광고 없음, $70/년), Bear Blog(트래커/JS 없음, RSS/Atom), Write.as($6~9/월, RSS+ActivityPub), Postype(**채널 URL 변경 시 퍼머링크 전부 변경** 공식 https://help.postype.com/hc/ko/articles/360000143614 = 반면교사), Naver Blog(RSS HTTP/1.0 중단 공지 https://developers.naver.com/notice/article/27228 = 플랫폼 의존 리스크). |

### 1.2 명시적 제외 (선정 안 함)

| 후보 | 제외 사유(1차 근거) |
|---|---|
| **Readwise Reader** | 개인 read-it-later, **공개 아카이브/출력 피드 없음**. RSS는 입력일 뿐. $9.99/월(연간)(https://readwise.io/pricing). 실패·가격 역풍 사례군으로만 차용 |
| **Mem.ai** | **서비스 종료 수순**: 2026-12-18 읽기전용, 2027-01-15 셧다운(https://get.mem.ai/pricing). 경쟁 불가 |
| **Reflect.app** | 공개 노트 = 추측 어려운 단건 URL(https://reflect.academy/publishing-notes), 인덱싱·타임라인·태그 필터 없음 |
| **Notion Sites** | wiki 퍼블리시, RSS 공식 문서 **미확인**, 타임라인·조회수·북마크 없음(https://www.notion.com/help/notion-sites-availability-and-pricing) |
| **Obsidian Publish** | $8/사이트/월, RSS 공식 항목 **미확인**, 위키/디지털가든 UX(https://obsidian.md/pricing.html) |
| **X (트윗 아카이브)** | 알고리즘·광고 소셜, 공식 RSS **미확인**, 가격 1차 미확인; API 의존 실패 사례(E1)로만 분석 |
| **Pinboard** | 북마크 아카이브(가입 $27/년), 공개 Note+News 타임라인 퍼블리싱 아님, 공개 피드 **미확인** |
| **Yozm(요즘)** | 2013 종료; 현재 `yozm.wishket.com`은 위시켓 IT 매거진(단체 매체). 단 `ComposerCard.tsx:400` placeholder에 yozm URL 잔존 → 실패 사례군으로만 |

---

## 2. 카테고리 2 — 최상위 오픈소스 저장소 (GitHub 실측 2026-12-26)

메타데이터·디렉토리·최신 릴리스·이슈 전부 `02-research-raw-oss-github.md`에 원문 보관.

| # | 저장소 | Stars / License / 최신 릴리스 | 선정 이유 + 핵심 구현 패턴(실제 파일 근거) |
|---|---|---|---|
| **O1** | **karakeep-app/karakeep** (구 Hoarder) | 31,509 / AGPL-3.0 / v0.36.0 (2026-12-06) | **가장 가까운 OSS 기능 프로필**: 링크+노트+이미지/PDF, **자동 title·description·image 수집**(=FeedLog linkPreview), 리스트/협업, **전문+시맨틱 검색**, LLM 자동 태깅·요약(ollama 로컬), OCR, 규칙 엔진, 브라우저 확장/CLI/MCP. 구조 `apps/{web,workers,mobile,cli,mcp,browser-extension}` + `packages/`; `apps/workers/{network.ts,trpc.ts,workerTracing.ts}`, `apps/web/{app,components,lib,server}`. AGPL → **코드 복제 금지, 패턴만 차용**. |
| **O2** | **linkwarden/linkwarden** | 20,850 / AGPL-3.0 / v2.18.0 (2026-12-22) | **Link Rot/아카이브 보존**의 모범: 원본 소실 대비 Screenshot+PDF 자동 보관, 하이라이트·주석, read-it-later+웹 아카이브. `apps/web/{components,e2e,playwright.config.ts,hooks,layouts,pages,store}`, `apps/worker`, `packages`. AGPL → 패턴 참고. |
| **O3** | **miniflux/v2** | 10,078 / Apache-2.0 / 2.3.7 (2026-12-24) | **단일 바이너리·오피니언드 설계**: RSS/Atom/JSON Feed+OPML import/export, **pixel tracker·추적 파라미터 제거·외부 JS 차단**, 커스텀 scraper/rewrite로 본문 전문 수집, regex 필터, **키보드 단축키·터치 제스처**, 25+ 연동·REST API, password/passkey/OAuth2/OIDC, 24개 언어. `internal/{ui(database.go),database,reader,mediaproxy,validator,model,http,api,worker,locale,metric}`. Apache-2.0 → **코드 패턴 직접 차용 가능**. |
| **O4** | **DIYgod/RSSHub** | 47,806 / AGPL-3.0 / v2026.12.26-9025 (2026-12-26) | **동일 Cloudflare Workers 배포 레퍼런스**: `cloudflare.config.ts` 실측 `CACHE: bindings.kv()`, `BROWSER: bindings.browser()`, `BrowserSession: exports.durableObject({storage:'sqlite'})`, `compatibilityFlags: ['global_fetch_strictly_public']`, Free 10ms / Paid 30s CPU 주석, observability. `lib/{app.ts,app.worker.tsx,server.ts,container.ts,middleware,routes}`. 공식 rsshub.app 월간 요청 Worker 분석 대시보드 운영. |
| **O5** | **FreshRSS/FreshRSS** | 16,878 / AGPL-3.0 / 1.31.1 (2026-12-24) | 성숙한 셀프호스트 피드 리더( 확장/필터/사용자 관리 ), 이슈 #5794 "Save any article given its URL", #3833 Subcategories, #948 Clear duplicates → 파워유저 요구의 기준선. |
| **O6** | **RSSNext/Folo** | 39,572 / AGPL-3.0 / last push 2026-12-25 | RSSHub 공식 짝(https://github.com/DIYgod/RSSHub README), 모던 AI RSS 리더. `apps/`, `api/`, `locales/`. 이슈 #4782 custom llm, #4663 번역/요약 API, #2678 Obsidian Properties, #780 중복 자동 제거 → 최신 리더 UX 트렌드. |

**보조 참조(전수 목록)**: `TryGhost/Ghost`(56,101★ MIT, v6.85.1, 100M+ 다운로드, DPG 인증), `honojs/hono`(33,651★ MIT, FeedLog의 웹 프레임워크 자체; `src/middleware/{cache,etag,compress}`), `cloudflare/workers-sdk`(4,849★ Apache-2.0), `withastro/astro`(64,905★), `gohugoio/hugo`(91,055★ Apache-2.0), `wallabag/wallabag`(13,114★ MIT, 2.6.19 — 실패·정체군 D1에도), `sissbruecker/linkding`(11,562★ MIT, v1.47.0 — D3에도), `go-shiori/shiori`(D2), `omnivore-app/omnivore`(E2).

---

## 3. 카테고리 3 — 인접 도메인 베스트 프랙티스 (공식 표준·문서)

| # | 레퍼런스 | 구체적 메커니즘(1차 출처) | FeedLog 매핑 포인트 |
|---|---|---|---|
| **P1** | **WAI-ARIA Feed Pattern + WCAG 2.2** | https://www.w3.org/WAI/ARIA/apg/patterns/feed/ : `role="feed"`+aria-labelledby, 기사 `role="article"`+`tabindex=0`+`aria-labelledby`+`aria-describedby`+`aria-posinset`+`aria-setsize`, Page Up/Down·Ctrl+Home/End, aria-busy=true→false 필수, 단축키 문서 발견 가능성. https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html SC 4.1.3 status/alert. | 현재 `<article>`에 role/tabindex/posinset 없음(`FeedCard.tsx:93`), `aria-busy`만 존재(`App.tsx:679`). **a11y 최대 갭** |
| **P2** | **Cloudflare Cache / HTMLRewriter / D1** | https://developers.cloudflare.com/cache/concepts/cache-control/ SWR 비동기+Set-Cookie 미캐시+s-maxage가 SWR 무력화; https://developers.cloudflare.com/workers/cache/ Workers Cache Tiered+collapsing+Cache-Tag purge; https://developers.cloudflare.com/workers/runtime-apis/html-rewriter/ zero-copy streaming·예외 시 잘린 응답; https://developers.cloudflare.com/d1/best-practices/use-indexes/ 읽은 행 과금·EXPLAIN QUERY PLAN·FTS5 trigram(3자+)·unicode61(한국어 형태소 미확인); https://developers.cloudflare.com/d1/platform/limits/ 단일 스레드 ~1,000 qps@1ms. | `/api/posts` private no-store + `/api/tags` SWR + `/p/:id` HTMLRewriter 구조는 정합. **Set-Cookie가 캐시를 깨는 지점**(/api/posts/:id/view, /api/auth/me) 분리 검토 |
| **P3** | **React 19 / TanStack / NN/g** | https://react.dev/reference/react/lazy , memo(Object.is), useDeferredValue(중단 가능,입력 동기), useTransition(라우터), useOptimistic(실패 자동 롤백, reducer 필수); https://tanstack.com/query/.../optimistic-updates /infinite-queries(`hasNextPage && !isFetching`, `maxPages:3`, 첫 페이지 순차 리프레시); https://tanstack.com/virtual/latest/docs/introduction count 10000; https://www.nngroup.com/articles/skeleton-screens/ <1초 스켈레톤 금지·1~10초 권장; https://www.nngroup.com/articles/infinite-scrolling-tips/ Load More가 푸터·a11y·SEO 우위. | App.tsx 수동 feedSeqRef/loadingMoreRef → 표준 훅 전환; 240ms 디바운스 → useDeferredValue; Load More 선택은 **현재 UX 강점 유지** |
| **P4** | **Privacy-friendly Analytics** | https://blog.cloudflare.com/privacy-first-web-analytics/ 쿠키·지문 없음, ABR, Soft Navigation/Routing API로 SPA 집계; https://plausible.io/data-policy `hash(daily_salt+domain+ip+ua)` 24시간 회전·원본 미저장·custom events; https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/sign HMAC + https://developers.cloudflare.com/workers/best-practices/ SHA-256 양쪽 해싱 후 timingSafeEqual. | 현재 HMAC 쿠키(12개/6h) + sessionStorage + CF Web Analytics beacon(`index.html` 실측) 병행 → Set-Cookie 캐시 무력화 및 12건 윈도우 한계 개선 여지 |

---

## 4. 카테고리 4 — 실패·정체 사례 (원문 `02-research-raw-failure-cases.md`)

|군|사례|핵심 실패 메커니즘(1차 증거)|
|---|---|---|
| **F1** | Google Reader (2013), 대체재 Old Reader/NewsBlur | 광고 pageview 모델 vs 클린 리딩 충돌(Nieman Lab), 2011 소셜 제거→Google+ 강제(Techdirt), 인프라 고정비(https://www.theverge.com/2013/8/2/4582276/google-reader-rss-replacements-feedly-digg-newsblur) |
| **F2** | Readwise 가격 인상(2024), Feedly Enterprise/AI 피벗(2024~) | 신규 연간 $7.99→$9.99·월 $8.99→$12.99(https://readwise.io/reader/update-jan2024, HN 44068545); Feedly Trustpilot 1.7/5·1★ 48%, "CDN for RSS feeds"+TI/MI 업셀(https://www.jwz.org/blog/2024/10/lets-pick-the-right-product-for-you/) |
| **F3** | 한국: 요즘(2013), 미투데이(2014), 브런치 유료화·카카오 잠금(2021~2026), 티스토리 방치·AXZ 이전(2025~) | 네트워크 효과 임계 밀도 실패, 카카오 계정 강제·멤버십 전환 시 검색노출 급감(작가 증언), 15개월 기능종료 8건·동영상 일괄삭제(공지 2696/2697) |
| **F4** | OSS 1인 유지보수: wallabag, shiori, linkding | 2.6.0(2023-06) 후 메이저 지연·연 €3~4k 기부(LWN 1022399, discussion #6796); shiori 유지보수자 3연승계(#256/#299); linkding #1367 "Is this project still maintained?"(2026-05, open 172 이슈/40 PR) |
| **F5** | API 의존: Tweetbot/Twitterrific 즉사(2023-01), Omnivore 클라우드 폐쇄(2024-11) | 약관 1줄로 10년 축적물 소멸·$100/월~$42,000/월; Omnivore export 15일 후 전량 삭제 → **데이터 내보내기/자기소유 아카이브의 중요성** |
| **F6** | Posterous(2013), FriendFeed(2015), Soup.io(2020) | aquihire 방치, **export 도구 부재**(FriendFeed ArchiveTeam 2.4TB 구조), 운영비 €10,000/월 vs 광고 €1,500/월 |
| **F7** | 크로스커팅 8패턴 | 플랫폼 단일 의존 / 네트워크 효과 / pageview 모델 충돌 / 유료화 발견가치 소멸 / 인프라 고정비 / 매각 정리 / bus factor / 엔터프라이즈 피벗 |

---

## 5. 최종 자율 선정 결과 (Phase 3 1:1 대조 대상)

**핵심 벤치마크 톱 8 (전부 6개 축에서 FeedLog와 1:1 대조)**
1. **Micro.blog** (상용 · 가장 직접적 경쟁)
2. **Ghost + TryGhost/Ghost** (상용·OSS 동시 · 태그/RSS/SEO 설계 기준)
3. **karakeep-app/karakeep** (OSS · Note+Link+자동 프리뷰+검색/태깅)
4. **linkwarden/linkwarden** (OSS · 링크 보존/아카이브 무결성)
5. **miniflux/v2** (OSS · Apache-2.0, 단일 경량 설계·보안·키보드·확장)
6. **DIYgod/RSSHub** (OSS · Cloudflare Workers 동일 플랫폼·KV/DO 캐시)
7. **WAI-ARIA Feed Pattern + Cloudflare Cache/D1 공식 문서** (인접 표준 · 접근성·엣지 성능 기준)
8. **RSSNext/Folo** (OSS · 최신 피드 리더 UX/AI 트렌드)

**교차 검증군**: Velog·Tistory·Brunch(한국), Readwise·Feedly(가격), wallabag·linkding(1인 유지보수), Google Reader·Omnivore·FriendFeed·Tweetbot(실패 경계).

> Phase 3에서는 위 8개 대상 × 6개 축을 `03a-*.md`~`03f-*.md`로 분할 저장하고 `03-deep-dive-analysis.md`에서 인덱싱한다.
