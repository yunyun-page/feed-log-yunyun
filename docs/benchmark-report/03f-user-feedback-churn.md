# Phase 3 · 축 6 — 실제 사용자 피드백 및 이탈 트리거

근거 원칙: GitHub Issues/PR/Releases·공식 공지·HN·Reddit·작가 1차 증언· Trustpilot·리뷰. 추측 금지, 확인 불가 `미확인`.

## 6.1 대상별 핵심 칭찬 포인트 vs 최악의 불만 Top 5

### A. Micro.blog (https://micro.blog)
**칭찬(공식 기능 직접 확인)**
1. 광고·알고리즘·좋아요/팔로워 카운트 없는 순수 크로노 타임라인(https://micro.blog/about) — FeedLog 포지셔닝과 동일.
2. RSS/JSON Feed 인바운드로 외부 블로그를 타임라인 소스로 통합(https://book.micro.blog/microblog-and-feeds/).
3. ActivityPub·커스텀 도메인·테마를 기본 제공($5/월, https://micro.blog/about/pricing).
4. Premium 북마크 아카이브·웹 하이라이트·북마크 태그(https://help.micro.blog/t/micro-blog-premium/1006).
**불만/이탈 Top 5**
1. **300자 초과 포스트가 타임라인에서 잘리고 링크 처리**(https://help.micro.blog/t/timeline-display-rules/29) → 심층 Note 작성자 이탈(Design/기능 제약, 1차 확인).
2. **조회수/공개 뷰 카운트 없음**(https://micro.blog/about) → "내 글이 읽혔는지" 피드백 결핍.
3. **북마크/하이라이트가 $10 Premium 잠금**(https://micro.blog/about/pricing) → 기본 $5에서는 저장 UX 미제공.
4. 커뮤니티/SNS 성격으로 개인 지식 아카이브 큐레이션과 괴리(1차 문서 추론, 직접 불만 글 **미확인**).
5. 한국어 공식 지원 **미확인**.

### B. Ghost (https://github.com/TryGhost/Ghost, 56,101★ MIT)
**칭찬**
1. 태그가 1차 분류, 태그 컬렉션마다 전용 페이지·자체 RSS·사이트맵(https://ghost.org/help/tags/, https://docs.ghost.org/publishing) — **FeedLog 태그별 RSS의 정확한 벤치마크**.
2. MIT 오픈소스 셀프호스트 무료 + Ghost(Pro) $18/월~, 100M+ 다운로드, Digital Public Goods 인증(README).
3. OG/SEO 메타 API 필드, ActivityPub, 뉴스레터(https://docs.ghost.org/content-api/tags, https://ghost.org/pricing).
**불만 Top 5**
1. Starter($18/월)는 유료구독·마켓플레이스 테마·고급분석 제외(https://ghost.org/pricing).
2. 공개 글별 조회수 없음(**미확인**, 관리자 참여도 분석만) → 공개 지표 원하는 작가 불만.
3. 뉴스레터·장문 중심 → 숏노트 타임라인 UX不匹配.
4. 셀프호스트 운영(MySQL/Node/워커) 부담 → 단일 워커 대비 진입장벽.
5. Substack 비교표 Starter $15/월 표기와 공식 $18/월 불일치 **미확인**(https://substack.com/pricing).

### C. Karakeep (https://github.com/karakeep-app/karakeep, 31,509★ AGPL-3.0, v0.36.0)
**칭찬(README + 실제 package.json)**
1. 링크·노트·이미지·PDF 올인원 + **자동 title/description/image 수집**(FeedLog linkPreview의 상위 버전).
2. 전문+시맨틱 검색, LLM 자동 태깅/요약(ollama 로컬), OCR, 규칙 엔진.
3. Chrome/Firefox/Safari 확장 + CLI + **공식 MCP 서버**(https://docs.karakeep.com/integrations/mcp) + AI 에이전트 친화.
4. 리스트 협업, 모바일 앱(`apps/mobile`), `next-themes`, `nuqs` URL 상태.
**실제 이슈 Top 5 (search_issues reactions desc, 2026-12-26)**
| 순위 | 이슈 | 제목 | 반응 | 이탈/불만 성격 |
|---|---|---|---:|---|
| 1 | [#1782](https://github.com/karakeep-app/karakeep/issues/1782) | Support for external databases (like Postgres) | 39 | **아키텍처 확장 한계**(SQLite 의존) |
| 2 | [#2189](https://github.com/karakeep-app/karakeep/issues/2189) | Enhanced Prompt Customization for Advanced Tagging Workflows | 33 | AI 태깅 통제권 |
| 3 | [#1652](https://github.com/karakeep-app/karakeep/issues/1652) | Option to enable archive.org as a middle-man | 19 | 링크 보존 실패 시 우회 |
| 4 | [#295](https://github.com/karakeep-app/karakeep/issues/295) | Allow Epub generation from multiple bookmarks | 19 | **내보내기/이관성** |
| 5 | [#705](https://github.com/karakeep-app/karakeep/issues/705) | "Remind me of this" feature | 18 | 재방문/알림 부재 |

### D. Linkwarden (https://github.com/linkwarden/linkwarden, 20,850★ AGPL-3.0, v2.18.0)
**칭찬**
1. **Link Rot 대응**: 모든 웹페이지를 Screenshot+PDF로 보존(README) — "링크가 죽어도 아카이브는 산다".
2. 하이라이트·주석·read-it-later + 웹 아카이브 결합, 오픈소스+Cloud 호스팅 병행.
3. `@tanstack/react-virtual`, `react-window`, E2E Playwright 골격(`apps/web/package.json`).
**실제 이슈 Top 5**
| 순위 | 이슈 | 제목 | 반응 | 성격 |
|---|---|---|---:|---|
| 1 | [#587](https://github.com/linkwarden/linkwarden/issues/587) | [Feature Request] Export links to HTML | 57 | **Export 최우선 불만** |
| 2 | [#499](https://github.com/linkwarden/linkwarden/issues/499) | Mark as Read | 36 | 읽음 상태 부재 |
| 3 | [#690](https://github.com/linkwarden/linkwarden/issues/690) | sqlite as db in docker version | 30 | DB 선택권 |
| 4 | [#138](https://github.com/linkwarden/linkwarden/issues/138) | Avoid to capture message box about cookies | 27 | 보존 품질(쿠키 배너 캡처) |
| 5 | [#1138](https://github.com/linkwarden/linkwarden/issues/1138) | Ability to archive pages that require login to view | 26 | 보존 범위 한계 |

### E. Miniflux (https://github.com/miniflux/v2, 10,078★ Apache-2.0, 2.3.7)
**칭찬(README)**
1. 단일 Go 바이너리 + PostgreSQL만, 경량·단순·빠름("minimalist and opinionated").
2. **pixel tracker·추적 파라미터 제거·외부 JS 차단**, 본문 전문 수집(scraper/rewrite), regex 필터.
3. 키보드 단축키·터치 제스처·반응형("No mobile app needed"), 24개 언어, 25+ 연동+REST API, Fever/Google Reader API 호환.
**실제 이슈 Top 5**
| 순위 | 이슈 | 제목 | 반응 | 성격 |
|---|---|---|---:|---|
| 1 | [#1925](https://github.com/miniflux/v2/issues/1925) | Pure-go Sqlite | 96 | **PostgreSQL 의존 탈피 요구** |
| 2 | [#797](https://github.com/miniflux/v2/issues/797) | Deduplicate Feature | 62 | **중복 기사 불만** |
| 3 | [#412](https://github.com/miniflux/v2/issues/412) | Fresh frequency setting for single feed | 52 | 갱신 제어 |
| 4 | [#253](https://github.com/miniflux/v2/issues/253) | Implement tags for entries | 31 | **entry 태그 부재**(FeedLog은 이미 보유) |
| 5 | [#2575](https://github.com/miniflux/v2/issues/2575) | Allow multiple categories for a feed | 26 | 분류 유연성 |

### F. RSSHub / FreshRSS / Folo (요약)
- **RSSHub** 이슈 #14706 "Proposal for user system and user configuration"(3), #21086 "API for dynamically setting and getting cookies"(2) → 설정/인증/쿠키 관리 요구. 안정적 운영(47,806★, 2026-12-26 릴리스, open issues **17개만** → 이슈 triage 모범).
- **FreshRSS** #3833 Subcategories(24), #1053 LDAP/AD(19), #8362 Docker rootless(19), #5794 Save any article given its URL(18), #948 Clear duplicates(15).
- **Folo** #4782 custom llm(8), #4663 번역/요약 커스텀 AI(5), #2678 Customize Obsidian Properties(4), #780 중복 자동 제거(2) → **AI·내보내기·중복 제거**가 2026 리더 트렌드.

### G. 실패·정체 사례의 결정적 이탈 트리거 (02-research-raw-failure-cases.md 원문)
| 서비스 | 최악의 불만/이탈 계기 | 1차 증거 |
|---|---|---|
| **Google Reader** | 소셜 기능 제거→Google+ 강제 통합 + 광고 모델 충돌 → 2013-07-01 종료(정점 3,000만) | https://www.techdirt.com/2018/07/05/death-google-reader-rise-silos/ , https://www.niemanlab.org/2020/12/return-of-the-rss-reader/ |
| **Feedly** | Pro+ 이중 페이월(≈€155/년), TI/MI 엔터프라이즈 피벗, AI 업셀 nag → **Trustpilot 1.7/5, 1★ 48%**, "Bait and switch" | https://www.trustpilot.com/review/feedly.com , https://www.jwz.org/blog/2024/10/lets-pick-the-right-product-for-you/ , HN https://news.ycombinator.com/item?id=42746682 , https://maurice-renck.de/en/blog/2025/from-feedly-to-feedbin |
| **Readwise** | 2024-02-18 신규 $7.99→$9.99/월·$8.99→$12.99/월, 무료 대체재로 이탈, 파싱 버그 | HN https://news.ycombinator.com/item?id=44068545 , https://notes.jasonkratz.me/back-to-readwise-part-deux/ , 공식 https://readwise.io/reader/update-jan2024 |
| **브런치** | 카카오 계정 강제, 멤버십 ₩3,900/월+2026-07 수수료 10%, **작가 증언 검색노출 구글 약 1/6·네이버 10%**, 2025-05-22 글 소실 버그 | https://brunch.co.kr/@ruseupi/225 , https://brunch.co.kr/@ruseupi/164 , 공식 https://brunch.co.kr/@brunch/378 |
| **티스토리** | 15개월 기능종료 8건, 2026-02-23 동영상 업로드 종료+기존 영상 일괄삭제, 운영사 AXZ 이전 | https://www.news1.kr/it-science/internet-platform/6072112 , https://yonoo88.tistory.com/438394 |
| **Omnivore** | 인수 후 **export 15일(11/15~11/30) 후 데이터 전량 삭제** | https://www.theverge.com/2024/10/29/24283055/one-of-my-favorite-read-later-apps-is-shutting-down , https://github.com/omnivore-app/omnivore |
| **Tweetbot/Twitterrific** | 무통보 서드파티 전면 차단 → 즉시 폐업, API $100~$42,000/월 | https://www.tapbots.com/tweetbot/ , https://blog.iconfactory.com/2023/01/twitterrific-end-of-an-era/ , https://www.wired.com/story/twitter-data-api-prices-out-nearly-everyone/ |
| **FriendFeed / Posterous / Soup.io** | export 부재(ArchiveTeam 2.4TB 구조), 운영비 €10,000/월 vs 광고 €1,500/월 | https://wiki.archiveteam.org/index.php/FriendFeed , https://wiki.archiveteam.org/index.php/Posterous , https://wiki.archiveteam.org/index.php/Soup.io |
| **wallabag / shiori / linkding** | 1인 유지보수 bus factor·릴리스 지연·응답률 0%(linkding 90일 0/28)·PR 방치 → Karakeep 이주 언급 | https://github.com/wallabag/wallabag/discussions/6796 , https://github.com/go-shiori/shiori/issues/299 , https://github.com/sissbruecker/linkding/issues/1367 |

## 6.2 FeedLog에 그대로 적용되는 이탈 트리거 Top 5 (우선 대응)

1. **Export/이관 부재** — Linkwarden #587(57), Karakeep #295(19), Omnivore/FriendFeed/Posterous의 최대 후회. *FeedLog 현재 RSS 30건·sitemap URL만* → 독자/소유자 데이터 소유권 확보가 최우선 신뢰 개선.
2. **중복/정리 피로** — Miniflux #797(62), FreshRSS #948(15), Folo #780(2). *FeedLog `link_url` UNIQUE 없음* → 저장 시 동일 URL 경고/병합.
3. **읽음/재방문 상태 부재** — Linkwarden #499(36), Karakeep #705(18). *FeedLog 저장함은 ID 배열뿐* → 북마크 탭 읽음/미읽음·나중에 읽기 상태 추가.
4. **무료→유료/플랫폼 잠금 전환** — Readwise·Feedly·브런치·티스토리의 공통 실패. *FeedLog 무료·광고0·자체도메인 유지 시压强 우위*, 단 **Cloudflare 플랜/ D1 한계에 대한 의존은 인지**(RSSHub 주석 Free 10ms CPU).
5. **1인 유지보수 번아웃/정체** — wallabag·shiori·linkding·Yozm. *FeedLog은 현재 Hub 12개 서비스 동시 운영 중* → **자동 테스트 81개·런북·최소 의존성·자동 배포** 유지가 생존 전략이며, README 정리(현재 working tree 진행 중)·Export·문서화로 bus factor 완화.

## 6.3 확인 불가(`미확인`) 일괄
- Micro.blog 한국어 지원·커뮤니티 불만 1차 글, Ghost 공개 조회수 공식 명시, Karakeep/Linkwarden 공식 가격표·사용자 리뷰 사이트 점수, SpeedFlu/FreshRSS Reddit/HN 스레드 직접 인용(본 조사에서는 GitHub Issues·공식 문서·HN/작가 증언만 1차 확인), FeedLog 자체 실사용자 피드백(공개 직후 총 1건/조회 2 → **실사용자 불만 데이터 없음**).
