import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PostItem } from '../../shared/types.ts';
import { fetchPostDetail } from '../services/api.ts';
import { readInitialRoute, type InitialRoute, type LegalPageKind } from '../utils/router.ts';

const DEFAULT_TITLE = 'FeedLog (@yunyun) — Note + News 아카이브';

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

  // 전용 페이지에서 피드로 돌아오면 스크롤 위치 복원 + 제목 초기화
  useEffect(() => {
    if (wasPageViewRef.current && !isPageView) {
      window.scrollTo(0, feedScrollRef.current);
      document.title = DEFAULT_TITLE;
    }
    wasPageViewRef.current = isPageView;
  }, [isPageView]);

  const openDetail = useCallback(
    (post: PostItem) => {
      // 목록에서 처음 여는 경우에만 피드 스크롤 위치를 기억한다 (이전/다음 이동 제외)
      if (!detailPostRef.current) {
        feedScrollRef.current = window.scrollY;
      }
      setDetailPost(post);
      onDetailOpened(post);
      window.history.pushState(null, '', `/p/${post.id}`);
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
    const url = new URL(window.location.href);
    url.pathname = '/';
    window.history.pushState(null, '', `${url.pathname}${url.search}`);
  }, []);

  const openLoginPage = useCallback((toCompose = false) => {
    loginToComposeRef.current = toCompose;
    feedScrollRef.current = window.scrollY;
    setShowLoginPage(true);
    window.history.pushState(null, '', '/admin');
  }, []);

  const closeLoginPage = useCallback(() => {
    setShowLoginPage(false);
    loginToComposeRef.current = false;
    window.history.pushState(null, '', '/');
  }, []);

  const openComposePage = useCallback(() => {
    if (!detailPostRef.current) {
      feedScrollRef.current = window.scrollY;
    }
    setShowLoginPage(false);
    setShowComposePage(true);
    window.history.pushState(null, '', '/admin/compose');
  }, []);

  const closeComposePage = useCallback(() => {
    setShowComposePage(false);
    const url = new URL(window.location.href);
    url.pathname = '/';
    window.history.pushState(null, '', `${url.pathname}${url.search}`);
  }, []);

  const openLegalPage = useCallback((kind: LegalPageKind) => {
    feedScrollRef.current = window.scrollY;
    setShowLoginPage(false);
    setShowComposePage(false);
    setDetailPost(null);
    setLegalPage(kind);
    window.history.pushState(null, '', kind === 'privacy' ? '/privacy' : '/terms');
  }, []);

  const closeLegalPage = useCallback(() => {
    setLegalPage(null);
    const url = new URL(window.location.href);
    url.pathname = '/';
    window.history.pushState(null, '', `${url.pathname}${url.search}`);
  }, []);

  const handleLoginSuccess = useCallback(() => {
    onLoginConfirmed();
    setShowLoginPage(false);
    if (loginToComposeRef.current) {
      loginToComposeRef.current = false;
      setShowComposePage(true);
      window.history.pushState(null, '', '/admin/compose');
    } else {
      window.history.pushState(null, '', '/');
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
