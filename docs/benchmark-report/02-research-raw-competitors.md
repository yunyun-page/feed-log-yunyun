# [원문 산출물 보관] 직접 상용 경쟁 서비스 조사 (서브에이전트 ses_d4e84b6e4ffeCAVBg2fWocwwVS)

Phase 2 카테고리1 원문. 검증은 공식 가격·기능·도움말 페이지 기준. `미확인` 표기는 원문 그대로 보관.

## A. 글로벌 직접 경쟁자

### 1. Micro.blog — 가장 유사한 상용 서비스
- https://micro.blog | 가격 https://micro.blog/about/pricing , https://help.micro.blog/t/pricing/19
- 블로그 호스팅+SNS 스타일 타임라인 결합. 마이크로포스트/장문 발행, RSS/JSON Feed 인바운드로 타임라인 적재(https://book.micro.blog/microblog-and-feeds/). 북마크 아카이빙+하이라이트+북마크 태그는 Premium(https://help.micro.blog/t/micro-blog-premium/1006).
- 가격: $5/월, Premium $10/월, Family $15/월, Studio $20/월(연 $50/$100/$150). 타 플랫폼 블로그 유저 커뮤니티 무료(https://welcome.micro.blog/).
- 강점: 광고 없음·알고리즘 없음·좋아요/팔로워 카운트 없음 순수 크로노 타임라인(https://micro.blog/about); RSS/JSON Feed 기반 외부 블로그 피드 타임라인 통합; Premium 북마크 아카이브·웹 하이라이트·북마크 태그; 커스텀 도메인·테마·ActivityPub.
- 약점: 300자 초과 포스트 타임라인에서 잘림+링크 처리(https://help.micro.blog/t/timeline-display-rules/29); 조회수/공개 뷰 카운트 없음; 북마크 기능 $10 Premium 필요; 커뮤니티 성격; 한국어 공식 지원 미확인.

### 2. Ghost(Pro)
- https://ghost.org/pricing | 태그 https://ghost.org/help/tags/ | MIT 셀프호스트 https://github.com/TryGhost/Ghost
- 태그 1차 분류, 태그 컬렉션 전용 페이지+자체 RSS+사이트맵("own pages, their own RSS feeds", https://docs.ghost.org/publishing).
- 가격: Starter $18/월(연간, 1,000 members), Publisher $29/월, Business $199/월. Substack 비교표의 Starter $15/월 표기와 차이 미확인.
- 강점: 전 플랜 RSS+태그별 자체 RSS; `/tag/news` 자동 생성·SEO·canonical; OG/SEO 메타 필드(https://docs.ghost.org/content-api/tags); 뉴스레터 무제한(Starter 1개)+ActivityPub 모든 플랜; 임베드·이미지 편집.
- 약점: 공개 글별 조회수 없음(관리자 대시보드 분석만) 미확인; 장문/뉴스레터 중심; Starter 제약; $18/월~ vs FeedLog 무료 단일 워커.

### 3. Substack
- https://substack.com/pricing | RSS https://support.substack.com/hc/en-us/articles/360038239391-Is-there-an-RSS-feed-for-my-publication
- 무료 발행/구독자·발송 무제한, 유료구독 90% 정산, 커스텀 도메인 $50 일회성. `/feed` 공식 RSS, 아카이브 페이지, Notes/Recommendations.
- 약점: 포스트 태그 분류 공식 문서 미확인(섹션 중심); 타임라인·조회수·북마크 없음 미확인; 수익화 시 10%+Stripe 수수료; 한국어 UI 미확인.

### 4. Medium
- https://medium.com/plans/member | 요금 https://help.medium.com/hc/en-us/articles/115004545567-Medium-plans | RSS https://help.medium.com/hc/en-us/articles/214874118-Using-RSS-feeds-of-profiles-publications-and-topics
- $5/월 Membership, $10/월 Pro Writer Tools, $15/월 Friend of Medium.
- 강점: 태그 페이지 RSS `medium.com/feed/tag/[tag-name]`, 프로필 피드, 퍼블리케이션 태그 RSS; 파트너 프로그램.
- 약점: 페이월 글은 RSS 전문 미포함(공식); 알고리즘·광고; 공개 조회수 미확인; 페이월이 공개 아카이브 철학과 충돌.

### 5. Tumblr
- https://www.tumblr.com | https://help.tumblr.com/knowledge-base/getting-started-on-tumblr/
- 무료(Automattic), Tumblr Domains 유료. 모든 블로그 RSS `/rss` 무료 로그인 없음; 태그별 RSS `/tagged/{tag}/rss`; 노트(공개 반응 카운트).
- 약점: 대시보드 알고리즘·광고·추천; 비로그인 열람 제한 가능성 스태프 언급; 팬덤 포지셔닝·RSS 품질 불만.

### 6. WordPress.com (+ Blogger)
- https://wordpress.com/pricing | https://www.blogger.com/about/
- 무료(광고 표시), Blogger 무료+AdSense. 전 플랜 뉴스레터+RSS 포함; 방문자 통계(무료 최근 7일); 플러그인 60,000+.
- 약점: 무료 플랜 광고; 유료구독 수수료 10%→0%(플랜별); 역순 블로그 포맷·타임라인/저장함 없음 미확인; 정확한 유료 월가 미확인.

### 7. Bear Blog / Write.as
- Bear Blog https://bearblog.dev (RSS & Atom, 커스텀 도메인, 트래커/JS 없음, 가격/태그/조회수 미확인), Write.as https://write.as/pricing (Free $0 일 3~15포스트, Pro $6~9/월, Team $25/월; RSS+ActivityPub 전 플랜; 뉴스레터/커스텀도메인 Pro).

### 8. Are.na
- https://www.are.na | Guest 무료 / Premium $70년·$7월 / Plus Plus $150년
- 공개 지식 아카이브(채널 그리드), 광고·알고리즘 없음, 오픈 API, 멤버십 20,516명. 약점: 타임라인 아님, 채널 RSS 미확인, 조회수 없음, 소규모 팀 4명 지속성 미확인.

## B. 한국 직접 경쟁자
### 9. Tistory
- https://www.tistory.com (Daum Corp). RSS `/rss` 공식 https://notice.tistory.com/967 , https://notice.tistory.com/2327 ; 태그 `/tag` https://notice.tistory.com/83 ; 스킨·도메인 https://notice.tistory.com/599 . 무료, RSS 공개범위·글개수 설정. 약점: 포털 레거시 UI 경쟁력 미확인, 광고 정책 미확인, 타임라인·공개조회수 미확인.
### 10. Naver Blog
- https://section.blog.naver.com | https://help.naver.com/service/5593 ; 태그 https://help.naver.com/service/5593/contents/15542?lang=ko ; RSS `https://rss.blog.naver.com/...` HTTP/1.0 지원 중단 공지 https://developers.naver.com/notice/article/27228 ; 검색 허용=RSS 외부수집 https://help.naver.com/service/5593/contents/15420?lang=ko ; 통계 https://help.naver.com/service/5593/contents/15185?lang=ko
- 무료·네이버 검색 생태계. 약점: 고정 URL(커스텀 도메인 미확인), RSS 정책 변경 잦음(2025.12), 포털 종속.
### 11. Brunch(브런치스토리)
- https://brunch.co.kr ; 작가신청 https://www.kakaocorp.com/page/service/service/Brunchstory ; 멤버십 ₩3,900/월·수수료 0%(~2026.6)→2026.7 10% https://brunch.co.kr/@brunch/378 ; 수익 공식 https://www.kakaocorp.com/page/detail/11629 ; 작가별 RSS 실존 https://brunch.co.kr/rss/@@2xr ; 라이킷 공개.
- 약점: 작가신청 게이트, 장문 에세이, 수수료 10%, 조회수 대신 라이킷(미확인).
### 12. Velog
- https://velog.io ; 태그 필터 `/@user/posts?tag=React`·시리즈·다크모드(velopert 공식 https://velog.io/@velopert/velog-dark-mode ), 댓글 공개 카운트 카드 실측. 무료(요금제 미확인). 약점: 개발자 한정, RSS 공식 문서 미확인, 조회수 공개 미확인, 운영조직 소규모 미확인.
### 13. Postype
- https://www.postype.com ; 구독 알림 https://help.postype.com/hc/en-us/articles/360000134173 ; 태그 차단 https://help.postype.com/hc/ko/sections/19832938495385 ; 정산 통계 https://help.postype.com/hc/ko/articles/43837504720793
- **채널 URL 변경 시 발행 포스트 주소 전부 변경·기존 URL 접속 불가**(공식 https://help.postype.com/hc/ko/articles/360000143614) = 퍼머링크 불안; RSS "No RSS" 제3자 평가 https://portolan.site/platforms/postype/ vs 일부 블로그 `/rss` 주장 미확인.

## C. 제외 후보(정당화)
| 후보 | 제외 사유 |
|---|---|
| Readwise Reader | 개인 read-it-later, 공개 아카이브/피드 없음. $9.99/월 연간 Full / Reader only $7.99/월 https://readwise.io/pricing . RSS는 입력일 뿐 출력 아님 |
| Mem.ai | **서비스 종료**: 신규 결제 중단, 2026.12.18 읽기전용, **2027.1.15 셧다운** https://get.mem.ai/pricing |
| Reflect.app | 공개 노트는 추측 어려운 단건 URL 퍼블리시 https://reflect.academy/publishing-notes ; 인덱싱·타임라인·태그 필터 아님. 가격 미확인 |
| Notion Sites | wiki 퍼블리시, 무료 사이트 발행+SEO, Plus $10/seat https://www.notion.com/help/notion-sites-availability-and-pricing ; RSS 공식 문서 미확인, 타임라인·조회수·저장함 없음 |
| Obsidian Publish | $8/사이트/월 연간 https://obsidian.md/pricing.html ; Permalinks 있으나 RSS 공식 항목 미확인, 태그 필터 타임라인 아님 |
| X Premium/threads-as-archive | 알고리즘+광고 소셜, 가격 제3자 전달 미확인, RSS 공식 없음 미확인 |
| Yozm/wishket | 요즘 2013 종료; 현재 yozm.wishket.com 요즘IT는 위시켓 IT 매거진(단체 매체) https://yozm.wishket.com/magazine/ ; AI 답변에도 RSS 없음 https://yozm.wishket.com/magazine/questions/share/JsNUFCvSiJHKNO67/ |
| Pinboard | 북마크 아카이브 가입 $27/년, 공개 노트+뉴스 타임라인 퍼블리싱 아님, 공개 피드 미확인 |

## D. 종합
1. Micro.blog — 크로노 타임라인+RSS+북마크 아카이브 겹침, 가장 직접 경쟁(조회수 없음·$5/월)
2. Ghost — 태그 컬렉션별 자체 RSS·퍼머링크·OG/SEO·셀프호스트 무료 정합($18/월~, 공개 조회수 없음)
3. 한국: Tistory·Velog 근접, Brunch 직접 경합 낮음
4. FeedLog의 조회수 공개·OG 링크프리뷰 어드민·localStorage 북마크 조합 동시 제공 상용 경쟁자 발견 못함(미확인)
