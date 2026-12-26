# [원문 산출물 보관] 실패·정체 사례 조사 (서브에이전트 ses_d4e886bddffeDNUx7DJ3rkfvU0)

Phase 2 카테고리4(실패·정체 사례) 원문. 모든 증거 URL은 서브에이전트 1차 확인분. `미확인` 표기는 서브에이전트 기재 그대로 보관.

## A. RSS 피드 애그리게이터 — Google Reader 셧다운과 후속 대체재들의 붕괴
### A1. Google Reader 종료 (2013)
- 상황: 2005 출시, 정점 약 3,000만 사용자. 2013-03-13 발표 후 2013-07-01 종료. 공식 사유 usage declined + focus.
- 증거: 공식 https://blog.google/company-news/inside-google/company-announcements/a-second-spring-of-cleaning/ , http://googlereader.blogspot.com/2013/03/powering-down-google-reader.html , Reuters https://www.reuters.com/article/2013/03/14/google-reader-idUSL6N0C66D120130314/ , BBC https://www.bbc.com/news/technology-21785378 , TechCrunch https://techcrunch.com/2013/03/13/rip-google-reader/ , The Verge retrospective https://www.theverge.com/23778253/google-reader-death-2013-rss-social
- 근본 원인: 광고/pageview 모델 vs 클린 통합 리딩 충돌(Nieman Lab https://www.niemanlab.org/2020/12/return-of-the-rss-reader/ ); 2011 리디자인 소셜기능 제거→Google+ 강제 통합 자충수(Techdirt https://www.techdirt.com/2018/07/05/death-google-reader-rise-silos/ ); 소셜 네트워크가 RSS 대체(two-bit history https://twobithistory.org/2018/12/18/rss.html , IndieWeb https://indieweb.org/feed_reader ).
### A2. Reader 폐쇄 후 대체재 좌초 (2013)
- Feedly 300만 난민 유입, NewsBlur 유료구독 25배, The Old Reader 한 달 만 폐쇄 선언 후 재오픈("hell in every aspect"), 검색 유료화. NewsBlur 창업자 "market growth just isn't there, charging users is the only way to stay alive."
- 증거: The Verge https://www.theverge.com/2013/8/2/4582276/google-reader-rss-replacements-feedly-digg-newsblur (14-hour days)
- 근본 원인: 크롤링+검색+동기화 인프라 재현 비용; rush 배포 feature gap. Digg Reader 종료일 미확인.

## B. 유료 리딩 서비스 — 가격 역풍 / 엔터프라이즈 피벗
### B1. Readwise+Reader 가격 인상 역풍 (2024~)
- 2024-02-18부터 신규 연간 $7.99→$9.99/월, 월간 $8.99→$12.99/월(기존 구독자 유지). 반발: HN https://news.ycombinator.com/item?id=44068545 , V2EX https://www.v2ex.com/t/1015715 , 앱리뷰 paywall https://appsupports.co/1476885528/readwise/negative-reviews , 탈퇴 후기 https://abhimanyusharma77.medium.com/why-i-am-not-using-readwise-anymore-0ce4f3440f67 , XDA https://www.xda-developers.com/wish-i-found-free-tool-before-paying-for-readwise/
- 공식: Reader Public Beta Update #7 https://readwise.io/reader/update-jan2024 (기존 구독자 유지 방침)
- 파싱 버그 이탈 https://notes.jasonkratz.me/back-to-readwise-part-deux/ . Readwise Reader 기능 정체 공식 근거 미확인.
### B2. Feedly 가격 인상+AI/enterprise 피벗 (2024~2026)
- Trustpilot 1.7/5, 1-star 48% https://www.trustpilot.com/review/feedly.com ; HN https://news.ycombinator.com/item?id=42746682 ; jwz https://www.jwz.org/blog/2024/10/lets-pick-the-right-product-for-you/ ("Feedly is, generously, a CDN for RSS feeds"); 필터 Pro+ 이동 불만 https://polente.de/2025/03/17/warum-ich-feedly-verlassen-habe-und-jetzt-auf-nextcloud-news-setze/ ; €155/년 탈퇴 https://maurice-renck.de/en/blog/2025/from-feedly-to-feedbin . Feedly 공식 답변(jwz 댓글) TI/MI 자금조달 발언.

## C. 한국 서비스 — 종료·변질·방치
### C1. Daum 요즘(Yozm) 종료 (2013)
- 2010-02 출시 150자 단문 마이크로블로그 가입자 약 300만. 2013-04-15 종료 발표, 6/27 API·앱·글쓰기 종료, 8/30 서비스 종료, 백업 6/10~12/10. 사유 모바일 핵심 집중.
- 증거: 공식 공지 https://t1.daumcdn.net/top/notice/5d242a41cb631f7ba23a05dd.html , ZDNet https://zdnet.co.kr/view/?no=20130415161829 , 매경 https://www.mk.co.kr/news/it/5521116 , inews24 http://www.inews24.com/view/738500 , rip.so https://rip.so/yozm.html
- wishket은 2026-12 현재 계속사업자(국세청 https://company.nett.kr/biz/2098157303/ ) — 종료 사례 아님(오기 교정).
### C2. 네이버 미투데이 종료 (2014)
- 2007-02 국내 최초 SNS. 2013-11-28 종료 메일, 2014-06-30 종료.
- 증거: https://www.techsuda.com/me2day-service-ends-june-2014-131105/ , https://platum.kr/archives/15243 , 네이버 공지 https://notice.naver.com/notices/wwwpc/2129
### C3. 브런치 리브랜딩·생태계 잠금·유료화 역풍 (2021~2026)
- 소셜 로그인 종료 2021-03-10(카카오 전용화) https://www.digitaltoday.co.kr/news/articleView.html?idxno=264246 ; 카톡 프로필 홈 공유 종료 2022-03 공식 https://brunch.co.kr/@brunch/21 ; 카카오 뷰 연동 종료 2023-06-19 공식 https://brunch.co.kr/@brunch/325 ; 2023-03 브런치스토리 리브랜드 카카오 공식 https://www.kakaocorp.com/page/detail/10814 ; 멤버십 정식 오픈 2025-07-15 월 3,900원, 수수료 0% 2026-06까지, 2026-07부터 10% 공식 https://brunch.co.kr/@brunch/377 , https://brunch.co.kr/@brunch/378 , 카카오 보도자료 https://www.kakaocorp.com/page/detail/11438 , https://www.kakaocorp.com/page/detail/11587
- 역풍(작가 1차 증언): 검색노출 급감 https://brunch.co.kr/@ruseupi/225 ; 글 소실 버그 https://brunch.co.kr/@ruseupi/164 ; 개편 비판 https://brunch.co.kr/@anessdue/733 ; 10주년 비평 https://brunch.co.kr/@parkchulwoo/1370 ; 멤버십 시스템 버그 https://brunch.co.kr/@seminij15/572 ; POD 종료·댓글차단·통계삭제 공식 공지 미확인(작가 증언).
### C4. 티스토리 방치·기능 축소 (2025~2026)
- 운영사 카카오→AXZ 이전 2025-12-01, 카카오↔업스테이지 주식교환 MOU 2026-01-29 매각 앞두고 노조 반발 뉴스1 https://www.news1.kr/it-science/internet-platform/6072112 ; 동영상 업로드 종료 2026-02-23 일괄삭제(백업 3/23→5/31) 공지 2696/2697; 15개월 기능종료 8건 표 https://yonoo88.tistory.com/438394 ; 자체광고+미러링 v-URL 논란(2025-04) https://photohistory.tistory.com/505803 (카카오 해명 미확인); 검색 유입 붕괴·네이버 이탈 https://photohistory.tistory.com/506088 ; 매일경제 https://www.mk.co.kr/news/it/12087263 . 공식 서비스 종료 공지 없음(2026-12) — 축소·방치 단계.

## D. 자체 호스팅 앱 — 유지보수/자금난
### D1. wallabag 느린 릴리스+1인 창작자 자금 한계
- 마지막 메이저 2.6.0(2023-06), 2.7 알파 2026-11에야(LWN 2025-05 https://lwn.net/Articles/1022399/ ; 창작자 https://nicolas.loeuillet.org/billets/2026/11/15/des-nouvelles-de-wallabag/ "3년 전부터 연말" ). discussion #6796 https://github.com/wallabag/wallabag/discussions/6796 ; wallabag.it 수익 월 €972(2017-02)→€343(2017-11) https://linuxfr.org/news/un-an-apres-faisons-le-point-sur-wallabag-it ; 2026 OSS 투입 €3,000~4,000/년 공식 https://wallabag.it/en/blog/2026/06/30/wallabag-it-funds-open-source-development/ , https://wallabag.it/en/blog/2026/11/24/your-subscriptions-keep-making-wallabag-better/ , https://wallabag.it/en/open-source/ ; TrustMyStack bus factor 2 open issues 751 close median 562일 https://www.trustmystack.com/p/wallabag/wallabag
### D2. shiori 유지보수자 3연속 교체·릴리스 공백
- 원작자 아카이브+모집 이슈 #256 https://github.com/go-shiori/shiori/issues/256 ; deanishe 인계 커밋 https://github.com/go-shiori/shiori/commit/ff94c36ae302030eae2fc2538bf58efd603f9b ; "are we dead yet?" #299 https://github.com/go-shiori/shiori/issues/299 ; FAQ 현재 활성 maintainer @fmartingr https://raw.githubusercontent.com/go-shiori/shiori/master/docs/faq.md ; open issues 119 https://github.com/go-shiori/shiori/issues
### D3. linkding 단독 유지보수자 정체 신호 (2026)
- 이슈 #1367 "Is this project still maintained?" (2026-05-06 open 👍11) https://github.com/sissbruecker/linkding/issues/1367 ; 기여자 단독 https://github.com/sissbruecker/linkding ; 90일 응답률 0%(0/28) https://oss-tanbou.dev/en/oss/sissbruecker-linkding ; LFX health 68/100 Maintainer Health 25/40 bus factor 2 https://insights.linuxfoundation.org/project/sissbruecker-linkding ; v1.47.0 2026-09-13 릴리스 재확인(동일 이슈). 2026-12 last commit Dec 2026 — 정체 신호·생존 단계.

## E. API 의존 치명타
### E1. Tweetbot·Twitterrific 즉사 + X API 유료화
- 2023-01-12 서드파티 전면 차단(무통보); 1/17 @TwitterDev; 1/19 약관 "substitute or similar service" 금지 조항. Twitterrific https://blog.iconfactory.com/2023/01/twitterrific-end-of-an-era/ ; Tapbots 추모 https://www.tapbots.com/tweetbot/ ; TechCrunch https://techcrunch.com/2023/01/19/twitterrific-tweetbot-app-store-removal-twitter-api/ ; The Verge https://www.theverge.com/2023/1/19/23562947/twitter-third-party-client-tweetbot-twitterific-ban-rules ; MacRumors https://www.macrumors.com/2023/01/20/twitter-bans-third-party-apps/
- 가격: 무료 API 폐지(2/2) $100/월 Basic(2/8~9) https://www.businessinsider.com/twitter-api-monthly-subscription-elon-musk-2023-2 ; enterprise $42,000/월(50M) WIRED https://www.wired.com/story/twitter-data-api-prices-out-nearly-everyone/ ; 3단계 확정(2023-03-29) Free write-only 1,500/월 Basic $100 Enterprise TechCrunch https://techcrunch.com/2023/03/29/twitter-announces-new-api-with-only-free-basic-and-enterprise-levels/ , The Verge https://www.theverge.com/2023/3/30/23662832/twitter-api-tiers-free-bot-novelty-accounts-basic-enterprice-monthly-price
### E2. Omnivore 클라우드 폐쇄 (2024)
- 2024-10-29 발표, 11/15→11/30 export 후 데이터 전체 삭제(rising costs). heise https://www.heise.de/en/news/Later-reading-app-Omnivore-closes-down-9998733.html ; The Verge https://www.theverge.com/2024/10/29/24283055/one-of-my-favorite-read-later-apps-is-shutting-down ; wallabag migration guide https://wallabag.org/news/20241031-migrate-from-omnivore/ ; README "Omnivore is now a completely Self-Hosted application" https://github.com/omnivore-app/omnivore ; 대체재 후기 https://oliverbossert.com/software/know-keeper-my-open-source-replacement-for-omnivore/

## F. 타임라인형 퍼스널 블로그/플랫폼 버려짐
### F1. Posterous (2008~2013)
- 이메일 발행 블로그, 2011 사용자 1,200만+/일일로그인 6만+. Twitter aquihire(2012-03) 1년 후 2013-04-30 종료, 5/31 백업 후 "permanently erased". 공식 https://web.archive.org/web/20130501011949/http:/blog.posterous.com/thanks-from-posterous ; TechCrunch Posthaven 출범 https://techcrunch.com/2013/02/15/posterous-will-shut-down-on-april-30th-co-founder-garry-tan-launches-posthaven-to-save-your-sites/ ; The Verge https://www.theverge.com/2013/4/30/4281780/posterous-is-shutting-down-tomorrow-here-are-the-best-alternatives ; ArchiveTeam https://wiki.archiveteam.org/index.php/Posterous
### F2. FriendFeed (2007~2015)
- RSS·소셜·북마크 통합 실시간 피드 애그리게이터. Facebook 인수(2009-08) 후 2015-04-09 종료 "usage steadily declining". export 도구 없음 ArchiveTeam 2.4TB 보존 FreeFeed.net 크라우드펀딩 $11,700. 증거 https://wiki.archiveteam.org/index.php/FriendFeed , https://www.vox.com/2015/3/9/11559956/facebook-shuts-down-friendfeed , https://venturebeat.com/business/facebook-shutting-down-friendfeed-citing-declining-usage , https://www.pcworld.com/article/432331/friendfeed-will-finally-shut-down-on-april-9.html
### F3. Soup.io (2007~2020)
- endless scroll 최초 마이크로블로그 월 약 380만(2015). 2017 데이터 소실, 소유권 3변. 2020-07-20 폐쇄: 운영비 월 약 €10,000 vs 광고 수익 월 €1,500. 백업 10일 "no backups". 오픈소스화 포기(아키텍처 과도 복잡). 증거 https://wiki.archiveteam.org/index.php/Soup.io , HN https://news.ycombinator.com/item?id=23804496 , https://www.trendingtopics.eu/soup-io-ein-kapitel-oesterreichischer-startup-geschichte-geht-zu-ende/

## G. 크로스커팅 패턴 요약(8패턴) — 서브에이전트 원문 그대로 보관(생략 없이 유지)
| # | 실패 패턴 | 대표 사례 |
| 1 | 플랫폼 의존 단일화 | Tweetbot(E1) 브런치 카카오 로그인 강제(C3) Reader 폐쇄(A1) |
| 2 | 네트워크 효과 임계 밀도 실패 | Yozm/me2day(C1/C2) |
| 3 | 광고/pageview 모델 vs 클린 리딩 충돌 | Google Reader(A1) 티스토리 자체광고(C4) |
| 4 | 유료화 전환 시 발견 가치 소멸 | 브런치 멤버십(C3) Readwise 가격(B1) Feedly Pro+ (B2) |
| 5 | 인프라 비용 대비 수익 부재(호스팅형 타임라인) | Soup.io(F3) Reader 대체재들(A2) Omnivore(E2) |
| 6 | aquihire/매각으로 서비스 정리 | Posterous(F1) FriendFeed(F2) Omnivore(E2) 티스토리 AXZ(C4) |
| 7 | 1인/소수 유지보수 bus factor | wallabag(D1) shiori(D2) linkding(D3) |
| 8 | 엔터프라이즈/AI 피벗으로 핵심 사용자 소외 | Feedly(B2) |

미확인 일괄: Digg Reader 종료일, Readwise Reader 기능 정체 공식 근거, 브런치 POD종료·댓글차단·통계삭제 공식공지, 티스토리 미러링 수익구조 공식해명, Wishket 종료(실제 영업중).
