import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PostItem } from '../../shared/types.ts';
import { useI18n } from '../i18n.tsx';
import { fetchPostDetail } from '../services/api.ts';
import { readInitialRoute, type InitialRoute, type LegalPageKind } from '../utils/router.ts';

interface NavHistoryState {
  appNav?: boolean;
  /** 앱 내 페이지를 열기 직전의 URL (보통 피드) */
  from?: string;
}

function isFeedUrl(url: string | undefined): url is string {
  if (!url) return false;
  const path = url.split('?')[0];
  return path === '' || path === '/';
}

/** 현재 엔트리가 "피드에서 앱이 push한" 경우 원래 피드 URL을 반환한다. */
function feedUrlFromState(): string | null {
  try {
    const state = window.history.state as NavHistoryState | null;
    if (!state?.appNav) return null;
    return isFeedUrl(state.from) ? state.from : null;
  } catch {
    return null;
  }
}

/** 앱 내 전용 페이지를 열 때: 이전 URL을 상태에 기록해 닫을 때 안전하게 되돌아갈 수 있게 한다. */
function pushRoute(path: string): void {
  const current = `${window.location.pathname}${window.location.search}`;
  const state: NavHistoryState = { appNav: true, from: current };
  window.history.pushState(state, '', path);
}

/**
 * 전용 페이지 닫기: 앱이 피드에서 연 엔트리라면 히스토리 뒤로가기로 피드에 복귀하고,
 * 직링크로 들어온 경우에는 현재 엔트리를 `/`로 교체해 히스토리를 누적하지 않는다.
 */
function closeToFeed(): void {
  if (feedUrlFromState()) {
    window.history.back();
    return;
  }
  window.history.replaceState(null, '', '/');
}

interface UsePageNavigationOptions {
  initial: InitialRoute;
  initialPost?: PostItem | null;
  isAdmin: boolean;
  /** 상세를 열 때 조회수 집계·읽음 처리 등 후속 작업 */
  onDetailOpened: (post: PostItem) => void;
  onToast: (message: string, variant?: 'info' | 'success' | 'error') => void;
  /** 로그인 성공 시 어드민 상태 반영 */
  onLoginConfirmed: () => void;
}

/**
 * C1: 전용 페이지(상세/로그인/작성/법적 고지) 라우팅·히스토리·스크롤 복원을 App에서 분리한다.
 */
export function usePageNavigation({
  initial,
  initialPost = null,
  isAdmin,
  onDetailOpened,
  onToast,
  onLoginConfirmed,
}: UsePageNavigationOptions) {
  const { t } = useI18n();
  const matchedInitialPost =
    initial.detailId && initialPost && initialPost.id === initial.detailId ? initialPost : null;
  const [detailPost, setDetailPost] = useState<PostItem | null>(matchedInitialPost);
  const initialDetailTrackedRef = useRef(false);
  const [showLoginPage, setShowLoginPage] = useState(initial.openAdmin || initial.compose);
  const [showComposePage, setShowComposePage] = useState(false);
  const [legalPage, setLegalPage] = useState<LegalPageKind | null>(initial.legal);
  const [editingPost, setEditingPost] = useState<PostItem | null>(null);

  const detailPostRef = useRef<PostItem | null>(null);
  detailPostRef.current = detailPost;
  const loginToComposeRef = useRef(false);
  const feedScrollRef = useRef(0);
  const wasPageViewRef = useRef(false);

  const isPageView =
    Boolean(detailPost) || showLoginPage || showComposePage || Boolean(legalPage);

  useEffect(() => {
    try {
      window.history.scrollRestoration = 'manual';
    } catch {
      // ignore
    }
  }, []);

  // 전용 페이지에서 피드로 돌아오면 스크롤 위치 복원
  useEffect(() => {
    if (wasPageViewRef.current && !isPageView) {
      window.scrollTo(0, feedScrollRef.current);
    }
    wasPageViewRef.current = isPageView;
  }, [isPageView]);

  // 문서 제목 동기화 — 상세/법적 고지는 각 페이지 컴포넌트가 자체 설정한다.
  useEffect(() => {
    if (detailPost || legalPage) return;
    if (showComposePage) {
      document.title = t('docTitle.compose');
    } else if (showLoginPage) {
      document.title = t('docTitle.adminLogin');
    } else {
      document.title = t('docTitle.feed');
    }
  }, [detailPost, legalPage, showComposePage, showLoginPage, t]);

  const openDetail = useCallback(
    (post: PostItem) => {
      // 목록에서 처음 여는 경우에만 피드 스크롤 위치를 기억한다 (이전/다음 이동 제외)
      if (!detailPostRef.current) {
        feedScrollRef.current = window.scrollY;
      }
      setDetailPost(post);
      onDetailOpened(post);
      pushRoute(`/p/${post.id}`);
    },
    [onDetailOpened]
  );

  const openDetailById = useCallback(
    async (id: string) => {
      try {
        const { item } = await fetchPostDetail(id);
        if (detailPostRef.current?.id === id) return;
        setDetailPost(item);
        onDetailOpened(item);
      } catch {
        onToast('요청한 포스트를 찾을 수 없습니다.', 'error');
      }
    },
    [onDetailOpened, onToast]
  );

  const closeDetail = useCallback(() => {
    setDetailPost(null);
    closeToFeed();
  }, []);

  const openLoginPage = useCallback((toCompose = false) => {
    loginToComposeRef.current = toCompose;
    feedScrollRef.current = window.scrollY;
    setShowLoginPage(true);
    pushRoute('/admin');
  }, []);

  const closeLoginPage = useCallback(() => {
    setShowLoginPage(false);
    loginToComposeRef.current = false;
    closeToFeed();
  }, []);

  const openComposePage = useCallback(() => {
    if (!detailPostRef.current) {
      feedScrollRef.current = window.scrollY;
    }
    setShowLoginPage(false);
    setShowComposePage(true);
    pushRoute('/admin/compose');
  }, []);

  const closeComposePage = useCallback(() => {
    setShowComposePage(false);
    closeToFeed();
  }, []);

  const openLegalPage = useCallback((kind: LegalPageKind) => {
    feedScrollRef.current = window.scrollY;
    setShowLoginPage(false);
    setShowComposePage(false);
    setDetailPost(null);
    setLegalPage(kind);
    pushRoute(kind === 'privacy' ? '/privacy' : '/terms');
  }, []);

  const closeLegalPage = useCallback(() => {
    setLegalPage(null);
    closeToFeed();
  }, []);

  const handleLoginSuccess = useCallback(() => {
    onLoginConfirmed();
    setShowLoginPage(false);
    if (loginToComposeRef.current) {
      loginToComposeRef.current = false;
      setShowComposePage(true);
      // 로그인 엔트리를 작성 페이지로 교체해 뒤로가기가 로그인으로 돌아가지 않게 한다.
      const state = window.history.state as NavHistoryState | null;
      window.history.replaceState(
        state?.appNav
          ? state
          : ({ appNav: true, from: '/' } satisfies NavHistoryState),
        '',
        '/admin/compose'
      );
    } else if (feedUrlFromState()) {
      window.history.back();
    } else {
      window.history.replaceState(null, '', '/');
    }
  }, [onLoginConfirmed]);

  // 초기 /p/:id 퍼머링크 (bootstrap 주입 시 API 재요청 없이 즉시 추적만 수행)
  useEffect(() => {
    if (!initial.detailId) return;
    if (matchedInitialPost) {
      if (!initialDetailTrackedRef.current) {
        initialDetailTrackedRef.current = true;
        onDetailOpened(matchedInitialPost);
      }
      return;
    }
    void openDetailById(initial.detailId);
  }, [initial.detailId, matchedInitialPost, onDetailOpened, openDetailById]);

  // 브라우저 뒤로/앞으로
  useEffect(() => {
    const onPopState = () => {
      const route = readInitialRoute();
      setLegalPage(route.legal);
      if (!route.detailId) {
        setShowComposePage(false);
        setShowLoginPage(false);
      }
      if (route.detailId) {
        if (detailPostRef.current?.id === route.detailId) return;
        void openDetailById(route.detailId);
        return;
      }
      if (detailPostRef.current) setDetailPost(null);
      if (route.compose) {
        if (isAdmin) {
          setShowComposePage(true);
        } else {
          loginToComposeRef.current = true;
          setShowLoginPage(true);
        }
      } else if (route.openAdmin && !isAdmin) {
        setShowLoginPage(true);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [isAdmin, openDetailById]);

  return useMemo(
    () => ({
      detailPost,
      setDetailPost,
      editingPost,
      setEditingPost,
      showLoginPage,
      setShowLoginPage,
      showComposePage,
      setShowComposePage,
      legalPage,
      loginToComposeRef,
      isPageView,
      openDetail,
      closeDetail,
      openLoginPage,
      closeLoginPage,
      openComposePage,
      closeComposePage,
      openLegalPage,
      closeLegalPage,
      handleLoginSuccess,
    }),
    [
      detailPost,
      editingPost,
      showLoginPage,
      showComposePage,
      legalPage,
      isPageView,
      openDetail,
      closeDetail,
      openLoginPage,
      closeLoginPage,
      openComposePage,
      closeComposePage,
      openLegalPage,
      closeLegalPage,
      handleLoginSuccess,
    ]
  );
}
