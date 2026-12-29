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
    'toast.appUpdating': '새 버전이 배포되어 잠시 후 새로고침됩니다.',
    'toast.appUpdated': '최신 버전으로 업데이트되었습니다.',
    'toast.reloadNow': '지금 새로고침',
    // search / feed
    'search.clearTag': '태그 필터 해제: #{name}',
    'search.recentRemove': '최근 검색에서 "{q}" 삭제',
    'page.loading': '페이지를 불러오는 중입니다.',
    'feed.tagFilterToggle': '#{name} 태그로 필터',
    'feed.loadMoreError': '이전 피드를 불러오지 못했습니다.',
    'feed.refreshing': '검색 결과를 갱신하는 중입니다.',
    'common.close': '닫기',
    'common.back': '뒤로',
    // lightbox / overlays
    'lightbox.label': '이미지 크게 보기',
    'lightbox.prev': '이전 이미지',
    'lightbox.next': '다음 이미지',
    'lightbox.counter': '이미지 {n} / {total}',
    'lightbox.imageFallback': '첨부 이미지 {n}',
    'lightbox.loadError': '이미지를 불러오지 못했습니다.',
    // modals
    'modal.delete.title': '포스트 삭제',
    'modal.delete.desc': '"{title}" 포스트{media}를 영구 삭제할까요? 되돌릴 수 없습니다.',
    'modal.delete.mediaSuffix': '와 첨부 이미지 {n}개',
    'modal.delete.confirm': '삭제',
    'modal.delete.cancel': '취소',
    'modal.edit.title': '포스트 수정',
    'modal.edit.discardTitle': '변경 사항을 버릴까요?',
    'modal.edit.discardDesc': '저장하지 않은 변경 내용이 있습니다.',
    'modal.edit.discardConfirm': '버리고 닫기',
    'modal.edit.keepEditing': '계속 편집',
    // error boundary / legal / footer
    'error.title': '문제가 발생했습니다',
    'error.desc': '예기치 않은 오류가 발생했습니다. 페이지를 새로고침해 주세요.',
    'error.retry': '다시 시도',
    'legal.back': '피드로 돌아가기',
    'legal.privacyTitle': '개인정보처리방침',
    'legal.termsTitle': '이용약관',
    'legal.lastUpdated': '최종 수정일: {date}',
    'footer.tagline': '읽고 기록한 것들의 조용한 서랍',
    // admin login
    'admin.login.title': '어드민 로그인',
    'admin.login.subtitle': '관리자 비밀번호를 입력하세요.',
    'admin.login.password': '비밀번호',
    'admin.login.submit': '로그인',
    'admin.login.submitting': '확인 중...',
    'admin.login.show': '비밀번호 표시',
    'admin.login.hide': '비밀번호 숨기기',
    'admin.login.error.invalid': '비밀번호가 일치하지 않습니다.',
    'admin.login.error.rateLimit': '로그인 시도가 너무 많습니다. {n}초 후 다시 시도하세요.',
    'admin.login.error.network': '네트워크 오류로 요청하지 못했습니다. 연결을 확인해 주세요.',
    'admin.login.error.empty': '비밀번호를 입력해 주세요.',
    'admin.login.backToArchive': '공개 아카이브 보기',
    'admin.login.domain': 'yunyun.page · Admin',
    // admin compose
    'admin.compose.title': '새 피드 작성',
    'admin.compose.back': '피드로 돌아가기',
    'admin.compose.publish': '피드 발행',
    'admin.compose.publishing': '게시 중...',
    'admin.compose.draft': '임시저장',
    'admin.compose.draftSaved': '임시저장되었습니다.',
    'admin.compose.draftRestored': '임시저장된 초안을 불러왔습니다.',
    'admin.compose.draftClear': '초안 삭제',
    'admin.compose.typeLabel': '피드 유형',
    'admin.compose.type.note': 'Note',
    'admin.compose.type.news': 'News',
    'admin.compose.field.title': '제목',
    'admin.compose.field.body': '본문',
    'admin.compose.field.linkUrl': '링크 URL',
    'admin.compose.field.tags': '태그',
    'admin.compose.field.publishedAt': '발행일',
    'admin.compose.field.publishedAtHint': '작성 시각이 자동 기록됩니다.',
    'admin.compose.field.pinned': '상단 고정',
    'admin.compose.field.images': '이미지',
    'admin.compose.image.add': '이미지 첨부',
    'admin.compose.image.drop': '이미지를 끌어다 놓거나 클릭하여 첨부 (최대 {n}개)',
    'admin.compose.image.uploading': '업로드 중...',
    'admin.compose.image.failed': '업로드 실패',
    'admin.compose.image.retry': '재시도',
    'admin.compose.image.remove': '이미지 제거',
    'admin.compose.image.alt': '대체 텍스트',
    'admin.compose.preview': '미리보기',
    'admin.compose.edit': '편집',
    'admin.compose.bodyPlaceholder': '내용을 입력하세요...',
    'admin.compose.tagsPlaceholder': '태그 입력 후 Enter (최대 {n}개)',
    'admin.compose.tagsOverflow': '태그는 최대 {n}개까지 등록됩니다.',
    'admin.compose.charCount': '{n}자',
    'admin.compose.error.required': '본문 또는 링크 URL을 입력해 주세요.',
    'admin.compose.error.duplicate': '이미 등록된 링크입니다.',
    'admin.compose.error.viewExisting': '기존 포스트 보기',
    'admin.compose.error.saveAnyway': '그대로 저장',
    'admin.compose.error.network': '네트워크 오류로 저장하지 못했습니다.',
    'admin.compose.banner.published': '피드가 발행되었습니다.',
    'admin.compose.leaveTitle': '저장하지 않은 변경 사항',
    'admin.compose.leaveDesc': '작성 중인 내용이 저장되지 않았습니다. 페이지를 떠나시겠습니까?',
    'admin.compose.leaveConfirm': '나가기',
    'admin.compose.leaveCancel': '계속 작성',
    // shortcuts
    'shortcuts.helpToggle': '단축키 도움말 열기',
    'shortcuts.home': '⌘ / Ctrl + Home',
    'shortcuts.end': '⌘ / Ctrl + End',
    // document titles
    'docTitle.feed': 'FeedLog — Note + News 아카이브',
    'docTitle.detail': '{title} — FeedLog',
    'docTitle.adminLogin': '어드민 로그인 — FeedLog',
    'docTitle.compose': '새 피드 작성 — FeedLog',
    'docTitle.legal': '{title} — FeedLog',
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
    'toast.appUpdating': 'A new version is available. Reloading shortly.',
    'toast.appUpdated': 'Updated to the latest version.',
    'toast.reloadNow': 'Reload now',
    // search / feed
    'search.clearTag': 'Remove tag filter: #{name}',
    'search.recentRemove': 'Remove "{q}" from recent searches',
    'page.loading': 'Loading page.',
    'feed.tagFilterToggle': 'Filter by #{name}',
    'feed.loadMoreError': 'Could not load older posts.',
    'feed.refreshing': 'Refreshing results.',
    'common.close': 'Close',
    'common.back': 'Back',
    // lightbox / overlays
    'lightbox.label': 'Image viewer',
    'lightbox.prev': 'Previous image',
    'lightbox.next': 'Next image',
    'lightbox.counter': 'Image {n} of {total}',
    'lightbox.imageFallback': 'Attachment {n}',
    'lightbox.loadError': 'Could not load image.',
    // modals
    'modal.delete.title': 'Delete post',
    'modal.delete.desc': 'Permanently delete "{title}"{media}? This cannot be undone.',
    'modal.delete.mediaSuffix': ' and {n} attached image(s)',
    'modal.delete.confirm': 'Delete',
    'modal.delete.cancel': 'Cancel',
    'modal.edit.title': 'Edit post',
    'modal.edit.discardTitle': 'Discard changes?',
    'modal.edit.discardDesc': 'You have unsaved changes.',
    'modal.edit.discardConfirm': 'Discard and close',
    'modal.edit.keepEditing': 'Keep editing',
    // error boundary / legal / footer
    'error.title': 'Something went wrong',
    'error.desc': 'An unexpected error occurred. Please refresh the page.',
    'error.retry': 'Try again',
    'legal.back': 'Back to feed',
    'legal.privacyTitle': 'Privacy Policy',
    'legal.termsTitle': 'Terms of Service',
    'legal.lastUpdated': 'Last updated: {date}',
    'footer.tagline': 'A quiet drawer for what you read and wrote',
    // admin login
    'admin.login.title': 'Admin sign in',
    'admin.login.subtitle': 'Enter the admin password.',
    'admin.login.password': 'Password',
    'admin.login.submit': 'Sign in',
    'admin.login.submitting': 'Checking...',
    'admin.login.show': 'Show password',
    'admin.login.hide': 'Hide password',
    'admin.login.error.invalid': 'Incorrect password.',
    'admin.login.error.rateLimit': 'Too many attempts. Try again in {n}s.',
    'admin.login.error.network': 'Network error. Check your connection.',
    'admin.login.error.empty': 'Enter your password.',
    'admin.login.backToArchive': 'View public archive',
    'admin.login.domain': 'yunyun.page · Admin',
    // admin compose
    'admin.compose.title': 'New post',
    'admin.compose.back': 'Back to feed',
    'admin.compose.publish': 'Publish',
    'admin.compose.publishing': 'Publishing...',
    'admin.compose.draft': 'Save draft',
    'admin.compose.draftSaved': 'Draft saved.',
    'admin.compose.draftRestored': 'Draft restored.',
    'admin.compose.draftClear': 'Clear draft',
    'admin.compose.typeLabel': 'Post type',
    'admin.compose.type.note': 'Note',
    'admin.compose.type.news': 'News',
    'admin.compose.field.title': 'Title',
    'admin.compose.field.body': 'Body',
    'admin.compose.field.linkUrl': 'Link URL',
    'admin.compose.field.tags': 'Tags',
    'admin.compose.field.publishedAt': 'Published',
    'admin.compose.field.publishedAtHint': 'The publish time is recorded automatically.',
    'admin.compose.field.pinned': 'Pin to top',
    'admin.compose.field.images': 'Images',
    'admin.compose.image.add': 'Attach images',
    'admin.compose.image.drop': 'Drop images or click to attach (max {n})',
    'admin.compose.image.uploading': 'Uploading...',
    'admin.compose.image.failed': 'Upload failed',
    'admin.compose.image.retry': 'Retry',
    'admin.compose.image.remove': 'Remove image',
    'admin.compose.image.alt': 'Alt text',
    'admin.compose.preview': 'Preview',
    'admin.compose.edit': 'Edit',
    'admin.compose.bodyPlaceholder': 'Write something...',
    'admin.compose.tagsPlaceholder': 'Type a tag and press Enter (max {n})',
    'admin.compose.tagsOverflow': 'Up to {n} tags allowed.',
    'admin.compose.charCount': '{n} chars',
    'admin.compose.error.required': 'Enter a body or a link URL.',
    'admin.compose.error.duplicate': 'This link is already registered.',
    'admin.compose.error.viewExisting': 'View existing post',
    'admin.compose.error.saveAnyway': 'Save anyway',
    'admin.compose.error.network': 'Could not save due to a network error.',
    'admin.compose.banner.published': 'Post published.',
    'admin.compose.leaveTitle': 'Unsaved changes',
    'admin.compose.leaveDesc': 'Your post has unsaved changes. Leave this page?',
    'admin.compose.leaveConfirm': 'Leave',
    'admin.compose.leaveCancel': 'Keep editing',
    // shortcuts
    'shortcuts.helpToggle': 'Open shortcut help',
    'shortcuts.home': '⌘ / Ctrl + Home',
    'shortcuts.end': '⌘ / Ctrl + End',
    // document titles
    'docTitle.feed': 'FeedLog — Note + News Archive',
    'docTitle.detail': '{title} — FeedLog',
    'docTitle.adminLogin': 'Admin sign in — FeedLog',
    'docTitle.compose': 'New post — FeedLog',
    'docTitle.legal': '{title} — FeedLog',
  },
} as const;

export type MessageKey = keyof (typeof MESSAGES)['ko'];

function formatMessage(
  lang: Lang,
  key: MessageKey,
  params?: Record<string, string | number>
): string {
  let text: string = MESSAGES[lang][key] ?? MESSAGES.ko[key] ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
    }
  }
  return text;
}

/** 훅을 쓸 수 없는 곳(문서 제목 동기화·에러 경계 등)에서 현재 언어 문자열을 조회한다. */
export function translateStatic(
  key: MessageKey,
  lang: Lang,
  params?: Record<string, string | number>
): string {
  return formatMessage(lang, key, params);
}

/** document.documentElement.lang 기준 현재 언어(초기 렌더 등 훅 밖) */
export function readCurrentLang(): Lang {
  if (typeof document === 'undefined') return 'ko';
  return document.documentElement.lang === 'en' ? 'en' : 'ko';
}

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
    (key: MessageKey, params?: Record<string, string | number>) =>
      formatMessage(lang, key, params),
    [lang]
  );

  const value = useMemo(() => ({ lang, setLang, toggleLang, t }), [lang, setLang, toggleLang, t]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  return useContext(I18nContext);
}
