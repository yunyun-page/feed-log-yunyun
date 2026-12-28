import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type Lang = 'ko' | 'en';

const STORAGE_KEY = 'feedlog_lang';

const MESSAGES = {
  ko: {
    'nav.all': '전체',
    'nav.note': 'Note',
    'nav.news': 'News',
    'nav.bookmarks': '저장함',
    'header.admin': '관리자',
    'header.logout': '로그아웃',
    'header.compose': '새 피드 작성',
    'header.rss': 'RSS 피드',
    'header.export': '아카이브 내보내기',
    'header.theme.light': '라이트 테마로 전환',
    'header.theme.dark': '다크 테마로 전환',
    'header.theme.system': '시스템 테마로 전환',
    'header.lang': 'English로 전환',
    'header.homeLabel': 'FeedLog 홈으로 이동',
    'logo.hubLabel': '윤윤 서비스 허브로 이동',
    'skipLink.label': '본문으로 건너뛰기',
    'hero.eyebrow': 'NOTE + NEWS ARCHIVE',
    'hero.title': '읽고 기록한 것들의 조용한 서랍',
    'search.placeholder': 'Note, News, 도메인, #태그 검색... (OR, tag:, type:)',
    'search.label': '피드 검색',
    'search.clear': '검색어 지우기',
    'search.run': '검색 실행',
    'search.recent': '최근 검색',
    'search.clearRecent': '전체 삭제',
    'search.tagFilter': '태그 필터',
    'search.tagRss': '이 태그 RSS',
    'search.sort': '정렬',
    'search.sort.latest': '최신순',
    'search.sort.views': '조회순',
    'search.sort.relevance': '관련도',
    'feed.loading': '피드를 불러오는 중입니다.',
    'feed.retry': '다시 시도',
    'feed.errorTitle': '피드를 불러오지 못했습니다',
    'feed.emptyBookmarks': '저장한 피드가 아직 없습니다.',
    'feed.emptyFiltered': '조건에 맞는 피드가 없습니다.',
    'feed.empty': '표시할 피드가 없습니다.',
    'feed.emptyFilteredDesc': '검색어나 필터를 변경해 보세요.',
    'feed.emptyAdminDesc': '새 피드 작성 페이지에서 첫 번째 Note 또는 News를 올려보세요.',
    'feed.emptyDesc': '아직 등록된 기록이 없습니다.',
    'feed.showAll': '전체 피드 보기',
    'feed.loadMore': '이전 피드 더 보기',
    'feed.loadingMore': '불러오는 중...',
    'feed.results': '총 {n}건의 피드',
    'feed.stale': '검색 결과를 갱신하는 중입니다.',
    'feed.filterGroup': '피드 분류',
    'feed.views': '조회수 {n}',
    'feed.tagLabel': '태그: {name}',
    'feed.attachmentImage': '첨부 이미지 {n} 크게 보기',
    'card.share': '공유',
    'card.save': '저장',
    'card.saved': '저장됨',
    'card.pin': '상단 고정',
    'card.unpin': '고정 해제',
    'card.edit': '수정',
    'card.delete': '삭제',
    'card.readMore': '전문 읽기',
    'card.markRead': '읽음으로 표시',
    'card.markUnread': '안 읽음으로 표시',
    'card.read': '읽음',
    'bookmarks.filterLabel': '저장함 읽음 필터',
    'bookmarks.filter.all': '전체',
    'bookmarks.filter.unread': '안 읽음',
    'bookmarks.filter.read': '읽음',
    'footer.privacy': '개인정보처리방침',
    'footer.terms': '이용약관',
    'detail.back': '피드로 돌아가기',
    'detail.backShort': '피드',
    'detail.reading': '{n}분 읽기',
    'detail.share': '링크 공유',
    'detail.author': '작성자 @yunyun · 공개 아카이브',
    'detail.prev': '이전 글',
    'detail.next': '다음 글',
    'detail.navLabel': '이전 및 다음 글',
    'detail.untitled': '제목 없는 기록',
    'detail.relatedNews': '관련 News',
    'detail.saved': '저장됨',
    'detail.save': '저장',
    'detail.bookmarkAdd': '저장함에 추가',
    'detail.bookmarkRemove': '저장함에서 제거',
    'shortcuts.title': '키보드 단축키',
    'shortcuts.search': '검색창 포커스',
    'shortcuts.help': '단축키 도움말 열기/닫기',
    'shortcuts.nextCard': '다음 피드 카드로 이동',
    'shortcuts.prevCard': '이전 피드 카드로 이동',
    'shortcuts.firstCard': '첫 피드 카드로 이동',
    'shortcuts.lastCard': '마지막 피드 카드로 이동',
    'shortcuts.close': '닫기',
    'toast.login': '어드민으로 로그인했습니다.',
    'toast.logout': '어드민에서 로그아웃했습니다.',
    'toast.bookmarkAdded': '저장함에 추가했습니다.',
    'toast.bookmarkRemoved': '저장함에서 제거했습니다.',
    'toast.pinned': '상단에 고정했습니다.',
    'toast.unpinned': '고정을 해제했습니다.',
    'toast.deleted': '포스트를 삭제했습니다.',
    'toast.updated': '포스트를 수정했습니다.',
    'toast.saved': '피드가 저장되었습니다.',
    'toast.linkCopied': '퍼머링크를 복사했습니다.',
    'toast.restored': '포스트를 복원했습니다.',
    'toast.undo': '실행 취소',
  },
  en: {
    'nav.all': 'All',
    'nav.note': 'Note',
    'nav.news': 'News',
    'nav.bookmarks': 'Saved',
    'header.admin': 'Admin',
    'header.logout': 'Log out',
    'header.compose': 'New post',
    'header.rss': 'RSS feed',
    'header.export': 'Export archive',
    'header.theme.light': 'Switch to light theme',
    'header.theme.dark': 'Switch to dark theme',
    'header.theme.system': 'Switch to system theme',
    'header.lang': '한국어로 전환',
    'header.homeLabel': 'Go to FeedLog home',
    'logo.hubLabel': 'Go to yunyun service hub',
    'skipLink.label': 'Skip to main content',
    'hero.eyebrow': 'NOTE + NEWS ARCHIVE',
    'hero.title': 'A quiet drawer for what you read and wrote',
    'search.placeholder': 'Search notes, news, domains, #tags... (OR, tag:, type:)',
    'search.label': 'Search feed',
    'search.clear': 'Clear search',
    'search.run': 'Run search',
    'search.recent': 'Recent searches',
    'search.clearRecent': 'Clear all',
    'search.tagFilter': 'Tag filter',
    'search.tagRss': 'RSS for this tag',
    'search.sort': 'Sort',
    'search.sort.latest': 'Latest',
    'search.sort.views': 'Most viewed',
    'search.sort.relevance': 'Relevance',
    'feed.loading': 'Loading feed.',
    'feed.retry': 'Try again',
    'feed.errorTitle': 'Could not load the feed',
    'feed.emptyBookmarks': 'No saved posts yet.',
    'feed.emptyFiltered': 'No posts match your filters.',
    'feed.empty': 'No posts to show.',
    'feed.emptyFilteredDesc': 'Try changing your search or filters.',
    'feed.emptyAdminDesc': 'Create your first Note or News from the compose page.',
    'feed.emptyDesc': 'No entries have been published yet.',
    'feed.showAll': 'Show all posts',
    'feed.loadMore': 'Load older posts',
    'feed.loadingMore': 'Loading...',
    'feed.results': '{n} posts',
    'feed.stale': 'Refreshing results.',
    'feed.filterGroup': 'Feed category',
    'feed.views': '{n} views',
    'feed.tagLabel': 'Tag: {name}',
    'feed.attachmentImage': 'Open attached image {n}',
    'card.share': 'Share',
    'card.save': 'Save',
    'card.saved': 'Saved',
    'card.pin': 'Pin',
    'card.unpin': 'Unpin',
    'card.edit': 'Edit',
    'card.delete': 'Delete',
    'card.readMore': 'Read more',
    'card.markRead': 'Mark as read',
    'card.markUnread': 'Mark as unread',
    'card.read': 'Read',
    'bookmarks.filterLabel': 'Saved read filter',
    'bookmarks.filter.all': 'All',
    'bookmarks.filter.unread': 'Unread',
    'bookmarks.filter.read': 'Read',
    'footer.privacy': 'Privacy',
    'footer.terms': 'Terms',
    'detail.back': 'Back to feed',
    'detail.backShort': 'Feed',
    'detail.reading': '{n} min read',
    'detail.share': 'Share link',
    'detail.author': 'By @yunyun · Public archive',
    'detail.prev': 'Previous',
    'detail.next': 'Next',
    'detail.navLabel': 'Previous and next posts',
    'detail.untitled': 'Untitled',
    'detail.relatedNews': 'Related News',
    'detail.saved': 'Saved',
    'detail.save': 'Save',
    'detail.bookmarkAdd': 'Add to saved',
    'detail.bookmarkRemove': 'Remove from saved',
    'shortcuts.title': 'Keyboard shortcuts',
    'shortcuts.search': 'Focus search',
    'shortcuts.help': 'Toggle shortcut help',
    'shortcuts.nextCard': 'Next feed card',
    'shortcuts.prevCard': 'Previous feed card',
    'shortcuts.firstCard': 'First feed card',
    'shortcuts.lastCard': 'Last feed card',
    'shortcuts.close': 'Close',
    'toast.login': 'Signed in as admin.',
    'toast.logout': 'Signed out.',
    'toast.bookmarkAdded': 'Saved to bookmarks.',
    'toast.bookmarkRemoved': 'Removed from bookmarks.',
    'toast.pinned': 'Pinned to top.',
    'toast.unpinned': 'Unpinned.',
    'toast.deleted': 'Post deleted.',
    'toast.updated': 'Post updated.',
    'toast.saved': 'Post published.',
    'toast.linkCopied': 'Permalink copied.',
    'toast.restored': 'Post restored.',
    'toast.undo': 'Undo',
  },
} as const;

export type MessageKey = keyof (typeof MESSAGES)['ko'];

interface I18nValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  toggleLang: () => void;
  t: (key: MessageKey, params?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nValue>({
  lang: 'ko',
  setLang: () => {},
  toggleLang: () => {},
  t: (key) => MESSAGES.ko[key] ?? key,
});

function readInitialLang(): Lang {
  if (typeof window === 'undefined') return 'ko';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === 'en' ? 'en' : 'ko';
  } catch {
    return 'ko';
  }
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(readInitialLang);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // ignore
    }
  }, [lang]);

  const setLang = useCallback((next: Lang) => setLangState(next), []);
  const toggleLang = useCallback(() => setLangState((prev) => (prev === 'ko' ? 'en' : 'ko')), []);

  const t = useCallback(
    (key: MessageKey, params?: Record<string, string | number>) => {
      let text: string = MESSAGES[lang][key] ?? MESSAGES.ko[key] ?? key;
      if (params) {
        for (const [k, v] of Object.entries(params)) {
          text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
        }
      }
      return text;
    },
    [lang]
  );

  const value = useMemo(() => ({ lang, setLang, toggleLang, t }), [lang, setLang, toggleLang, t]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  return useContext(I18nContext);
}
