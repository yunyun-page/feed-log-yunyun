import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient, type InfiniteData } from '@tanstack/react-query';
import type {
  ArchiveStats,
  BookmarksResponse,
  FeedResponse,
  PostItem,
  PostMedia,
} from '../shared/types.ts';
import { AmbientBackground } from './components/AmbientBackground.tsx';
import { DeleteConfirmModal } from './components/DeleteConfirmModal.tsx';
import { FeedPage } from './components/FeedPage.tsx';
import { EditIcon } from './components/Icons.tsx';
import { GlobalHeader } from './components/GlobalHeader.tsx';
import { PageLoading } from './components/PageLoading.tsx';
import { Toast } from './components/Toast.tsx';
import { useBookmarks } from './hooks/useBookmarks.ts';
import { useFeedFilters } from './hooks/useFeedFilters.ts';
import {
  useAuthQuery,
  useBookmarksDataQuery,
  useConfigQuery,
  useFeedInfiniteQuery,
  useTagsQuery,
} from './hooks/useFeedQuery.ts';
import { usePageNavigation } from './hooks/usePageNavigation.ts';
import { usePostMutations } from './hooks/usePostMutations.ts';
import { useTheme } from './hooks/useTheme.ts';
import { useToast } from './hooks/useToast.ts';
import { useI18n } from './i18n.tsx';
import { logoutAdmin, recordPostView } from './services/api.ts';
import { readBootstrapData } from './utils/bootstrap.ts';
import { readInitialRoute } from './utils/router.ts';

// 어드민 전용·온디맨드 UI는 초기 번들에서 분리해 지연 로딩한다.
const AdminLoginPage = lazy(() =>
  import('./components/AdminLoginPage.tsx').then((m) => ({ default: m.AdminLoginPage }))
);
const ComposerCard = lazy(() =>
  import('./components/ComposerCard.tsx').then((m) => ({ default: m.ComposerCard }))
);
const ImageLightbox = lazy(() =>
  import('./components/ImageLightbox.tsx').then((m) => ({ default: m.ImageLightbox }))
);
const PostDetailPage = lazy(() =>
  import('./components/PostDetailPage.tsx').then((m) => ({ default: m.PostDetailPage }))
);
const EditPostModal = lazy(() =>
  import('./components/EditPostModal.tsx').then((m) => ({ default: m.EditPostModal }))
);
const LegalPage = lazy(() =>
  import('./components/LegalPage.tsx').then((m) => ({ default: m.LegalPage }))
);

const EMPTY_STATS: ArchiveStats = {
  totalCount: 0,
  noteCount: 0,
  newsCount: 0,
  totalViews: 0,
  tagCount: 0,
};

export function App() {
  const bootstrap = useMemo(() => readBootstrapData(), []);
  const initial = useMemo(() => readInitialRoute(), []);
  const queryClient = useQueryClient();
  const { theme, isDark, toggleTheme } = useTheme();
  const { t } = useI18n();
  const {
    toastMessage,
    toastVariant,
    toastDurationMs,
    toastKey,
    toastAction,
    showToast,
  } = useToast();
  const {
    bookmarkedIds,
    isBookmarked,
    isRead,
    toggleBookmark,
    setRead,
    markRead,
    bookmarkCount,
    syncVersion,
  } = useBookmarks();

  const configQuery = useConfigQuery(bootstrap);
  const authQuery = useAuthQuery();
  const tagsQuery = useTagsQuery(bootstrap);

  const siteOrigin =
    configQuery.data?.siteOrigin ??
    (typeof window !== 'undefined' ? window.location.origin : 'https://feedlog.yunyun.page');
  const mediaOrigin = configQuery.data?.mediaOrigin ?? '';
  const isAdmin = Boolean(authQuery.data?.isAdmin);
  const stats = tagsQuery.data?.stats ?? EMPTY_STATS;
  const tags = tagsQuery.data?.tags ?? [];

  const [deleteTarget, setDeleteTarget] = useState<PostItem | null>(null);
  const [deletingPost, setDeletingPost] = useState(false);
  const [lightboxState, setLightboxState] = useState<{
    mediaList: PostMedia[];
    index: number;
  } | null>(null);

  // 상세 열기 콜백은 네비게이션 훅보다 먼저 안정적인 ref로 전달한다.
  const onDetailOpenedRef = useRef<(post: PostItem) => void>(() => {});
  const stableOnDetailOpened = useCallback((post: PostItem) => {
    onDetailOpenedRef.current(post);
  }, []);
  const handleLoginConfirmed = useCallback(() => {
    queryClient.setQueryData(['auth', 'me'], { isAdmin: true });
  }, [queryClient]);

  const nav = usePageNavigation({
    initial,
    isAdmin,
    onDetailOpened: stableOnDetailOpened,
    onToast: showToast,
    onLoginConfirmed: handleLoginConfirmed,
  });
  const {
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
  } = nav;

  const filters = useFeedFilters(initial, !isPageView);
  const isBookmarksTab = filters.activeTab === 'bookmarks';

  // C2: 초기 필터와 일치할 때만 서버 주입 bootstrap을 첫 페이지로 사용한다.
  const bootstrapMatches =
    Boolean(bootstrap) &&
    initial.tab !== 'bookmarks' &&
    filters.activeTab === initial.tab &&
    filters.selectedTag === initial.tag &&
    filters.debouncedQuery === initial.q &&
    filters.sort === initial.sort;

  const feedQuery = useFeedInfiniteQuery({
    key: filters.queryKey,
    enabled: !isBookmarksTab,
    bootstrap,
    useBootstrap: bootstrapMatches,
  });

  const bookmarkKey = bookmarkedIds.join(',');
  const bookmarkQuery = useBookmarksDataQuery({
    enabled: isBookmarksTab,
    bookmarkKey,
    syncVersion,
  });
  const bookmarkPosts = useMemo(() => bookmarkQuery.data?.items ?? [], [bookmarkQuery.data]);

  const statsRefreshTimerRef = useRef<number | null>(null);
  const scheduleStatsRefresh = useCallback(() => {
    if (statsRefreshTimerRef.current !== null) return;
    statsRefreshTimerRef.current = window.setTimeout(() => {
      statsRefreshTimerRef.current = null;
      void queryClient.invalidateQueries({ queryKey: ['tags'] });
    }, 3000);
  }, [queryClient]);

  useEffect(() => {
    return () => {
      if (statsRefreshTimerRef.current !== null) {
        window.clearTimeout(statsRefreshTimerRef.current);
        statsRefreshTimerRef.current = null;
      }
    };
  }, []);

  const handleTrackView = useCallback(
    (id: string) => {
      void (async () => {
        const nextViews = await recordPostView(id);
        if (nextViews === null) return;
        queryClient.setQueriesData<InfiniteData<FeedResponse>>({ queryKey: ['feed'] }, (old) => {
          if (!old) return old;
          return {
            ...old,
            pages: old.pages.map((page) => ({
              ...page,
              items: page.items.map((post) =>
                post.id === id ? { ...post, viewCount: nextViews } : post
              ),
            })),
          };
        });
        queryClient.setQueriesData<BookmarksResponse>({ queryKey: ['bookmarks'] }, (old) => {
          if (!old) return old;
          return {
            ...old,
            items: old.items.map((post) =>
              post.id === id ? { ...post, viewCount: nextViews } : post
            ),
          };
        });
        setDetailPost((prev) => (prev && prev.id === id ? { ...prev, viewCount: nextViews } : prev));
        scheduleStatsRefresh();
      })();
    },
    [queryClient, scheduleStatsRefresh, setDetailPost]
  );

  const handleDetailOpened = useCallback(
    (post: PostItem) => {
      handleTrackView(post.id);
      markRead(post.id);
    },
    [handleTrackView, markRead]
  );
  onDetailOpenedRef.current = handleDetailOpened;

  const {
    togglePin,
    deletePost: deletePostMutation,
    revertPost,
    invalidatePublic,
  } = usePostMutations({
    mediaOrigin,
    showToast,
    onPostUpdated: (post) => {
      setDetailPost((prev) => (prev && prev.id === post.id ? post : prev));
    },
    onPostDeleted: (id) => {
      setDetailPost((prev) => (prev && prev.id === id ? null : prev));
    },
  });

  // 초기 /admin/compose 처리 (인증 확인 후)
  useEffect(() => {
    if (!authQuery.isSuccess) return;
    if (isAdmin) {
      if (initial.compose && !showComposePage) {
        loginToComposeRef.current = false;
        setShowComposePage(true);
      }
      setShowLoginPage(false);
    } else if (initial.compose) {
      loginToComposeRef.current = true;
    }
  }, [
    authQuery.isSuccess,
    isAdmin,
    initial.compose,
    showComposePage,
    loginToComposeRef,
    setShowComposePage,
    setShowLoginPage,
  ]);

  const handleSelectTagFromDetail = useCallback(
    (slug: string) => {
      filters.setSelectedTag(slug);
    },
    [filters]
  );

  const handleOpenMedia = useCallback(
    (item: PostItem, mediaList: PostMedia[], idx: number) => {
      handleTrackView(item.id);
      setLightboxState({ mediaList, index: idx });
    },
    [handleTrackView]
  );

  const handleEditPost = useCallback(
    (item: PostItem) => {
      setEditingPost(item);
    },
    [setEditingPost]
  );

  const handleLoginSuccessWithToast = useCallback(() => {
    handleLoginSuccess();
    showToast(t('toast.login'), 'success');
  }, [handleLoginSuccess, showToast, t]);

  const handleAdminAction = async () => {
    if (isAdmin) {
      try {
        await logoutAdmin();
        queryClient.setQueryData(['auth', 'me'], { isAdmin: false });
        setEditingPost(null);
        showToast(t('toast.logout'), 'success');
      } catch {
        showToast('로그아웃 중 오류가 발생했습니다.', 'error');
      }
    } else {
      openLoginPage(false);
    }
  };

  const handleShare = useCallback(
    async (post: PostItem) => {
      const shareUrl = `${siteOrigin}/p/${post.id}`;
      try {
        await navigator.clipboard.writeText(shareUrl);
        showToast(t('toast.linkCopied'), 'success');
      } catch {
        showToast(shareUrl);
      }
    },
    [siteOrigin, showToast, t]
  );

  const handleToggleBookmark = useCallback(
    (id: string) => {
      const added = toggleBookmark(id);
      showToast(added ? t('toast.bookmarkAdded') : t('toast.bookmarkRemoved'), 'success', {
        action: {
          label: t('toast.undo'),
          onClick: () => {
            toggleBookmark(id);
          },
        },
      });
    },
    [toggleBookmark, showToast, t]
  );

  const handleToggleRead = useCallback(
    (id: string) => {
      const next = !isRead(id);
      setRead(id, next);
      showToast(next ? t('card.markRead') : t('card.markUnread'), 'success', {
        action: {
          label: t('toast.undo'),
          onClick: () => setRead(id, !next),
        },
      });
    },
    [isRead, setRead, showToast, t]
  );

  const handleDeletePost = useCallback((post: PostItem) => {
    setDeleteTarget(post);
  }, []);

  const confirmDeletePost = async () => {
    if (!deleteTarget || deletingPost) return;
    const post = deleteTarget;
    const detailWasOpen = detailPost?.id === post.id;
    setDeletingPost(true);
    try {
      const ok = await deletePostMutation(post);
      if (ok) {
        setDeleteTarget(null);
        if (detailWasOpen) closeDetail();
      } else if (detailWasOpen) {
        // 낙관적 제거가 실패하면 열려 있던 상세를 원복한다.
        setDetailPost(post);
      }
    } finally {
      setDeletingPost(false);
    }
  };

  const handleResetAll = () => {
    filters.resetAll();
    if (detailPost) closeDetail();
  };

  const displayedPosts = useMemo(() => {
    if (isBookmarksTab) {
      const items = bookmarkPosts.filter((post) => bookmarkedIds.includes(post.id));
      const filtered = items.filter((post) => {
        if (filters.readFilter === 'all') return true;
        const read = isRead(post.id);
        return filters.readFilter === 'read' ? read : !read;
      });
      // 저장함은 클라이언트 정렬 — 최신순은 작성순, 조회순은 조회수 우선.
      return [...filtered].sort((a, b) =>
        filters.sort === 'views'
          ? b.viewCount - a.viewCount || b.createdAt.localeCompare(a.createdAt)
          : b.createdAt.localeCompare(a.createdAt)
      );
    }
    return feedQuery.data?.pages.flatMap((page) => page.items) ?? [];
  }, [
    isBookmarksTab,
    bookmarkPosts,
    bookmarkedIds,
    filters.readFilter,
    filters.sort,
    isRead,
    feedQuery.data,
  ]);

  const feedLoading = isBookmarksTab
    ? bookmarkQuery.isLoading && bookmarkPosts.length === 0
    : feedQuery.isLoading;
  const feedStale =
    !isBookmarksTab &&
    displayedPosts.length > 0 &&
    (feedQuery.isPlaceholderData ||
      (feedQuery.isFetching && !feedQuery.isFetchingNextPage && !feedQuery.isLoading));
  const feedErrorSource = isBookmarksTab ? bookmarkQuery.error : feedQuery.error;
  const feedError = feedErrorSource instanceof Error ? feedErrorSource.message : null;
  const feedHasMore = !isBookmarksTab && Boolean(feedQuery.hasNextPage);
  const feedLoadingMore = feedQuery.isFetchingNextPage;
  const resultCount = isBookmarksTab
    ? displayedPosts.length
    : !filters.selectedTag && !filters.debouncedQuery.trim() && !feedHasMore && filters.apiType === 'all'
      ? stats.totalCount
      : displayedPosts.length;

  const handleLoadMore = useCallback(() => {
    if (feedQuery.hasNextPage && !feedQuery.isFetchingNextPage) {
      void feedQuery.fetchNextPage();
    }
  }, [feedQuery]);

  const handleRetry = useCallback(() => {
    if (isBookmarksTab) void bookmarkQuery.refetch();
    else void feedQuery.refetch();
  }, [isBookmarksTab, bookmarkQuery, feedQuery]);

  const applyUpdatedPost = useCallback(
    (updated: PostItem) => {
      queryClient.setQueriesData<InfiniteData<FeedResponse>>({ queryKey: ['feed'] }, (old) => {
        if (!old) return old;
        return {
          ...old,
          pages: old.pages.map((page) => ({
            ...page,
            items: page.items.map((post) => (post.id === updated.id ? updated : post)),
          })),
        };
      });
      queryClient.setQueriesData<BookmarksResponse>({ queryKey: ['bookmarks'] }, (old) => {
        if (!old) return old;
        return {
          ...old,
          items: old.items.map((post) => (post.id === updated.id ? updated : post)),
        };
      });
      setDetailPost((prev) => (prev && prev.id === updated.id ? updated : prev));
    },
    [queryClient, setDetailPost]
  );

  // 상세 이전/다음 글 — 현재 표시 목록 순서 기준 (Stitch detail footer)
  const detailIndex = detailPost ? displayedPosts.findIndex((p) => p.id === detailPost.id) : -1;
  const prevPost = detailIndex > 0 ? displayedPosts[detailIndex - 1] : null;
  const nextPost =
    detailIndex >= 0 && detailIndex < displayedPosts.length - 1
      ? displayedPosts[detailIndex + 1]
      : null;

  return (
    <>
      <a href="#main-feed" className="skip-link">
        본문으로 건너뛰기
      </a>
      <AmbientBackground />

      <div className="app-shell" hidden={isPageView || undefined}>
        <GlobalHeader
          isDark={isDark}
          theme={theme}
          onToggleTheme={toggleTheme}
          isAdmin={isAdmin}
          onAdminAction={() => void handleAdminAction()}
          onResetAll={handleResetAll}
          onCompose={openComposePage}
        />

        <div className="feed-layout">
          <FeedPage
            filters={filters}
            active={!isPageView}
            stats={stats}
            tags={tags}
            posts={displayedPosts}
            totalCount={resultCount}
            loading={feedLoading}
            stale={feedStale}
            loadingMore={feedLoadingMore}
            hasMore={feedHasMore}
            error={feedError}
            isAdmin={isAdmin}
            mediaOrigin={mediaOrigin}
            bookmarkCount={bookmarkCount}
            isBookmarked={isBookmarked}
            isRead={isRead}
            onLoadMore={handleLoadMore}
            onRetry={handleRetry}
            onResetAll={handleResetAll}
            onOpenDetail={openDetail}
            onToggleBookmark={handleToggleBookmark}
            onToggleRead={handleToggleRead}
            onShare={handleShare}
            onOpenMedia={handleOpenMedia}
            onTrackView={handleTrackView}
            onEdit={handleEditPost}
            onTogglePin={togglePin}
            onDelete={handleDeletePost}
          />
        </div>

        <footer className="app-footer">
          <div className="app-footer-inner">
            <span>FeedLog (@yunyun) · Note + News 아카이브</span>
            <span className="footer-legal-links">
              <a
                href="/privacy"
                onClick={(e) => {
                  e.preventDefault();
                  openLegalPage('privacy');
                }}
              >
                {t('footer.privacy')}
              </a>
              <span aria-hidden="true">·</span>
              <a
                href="/terms"
                onClick={(e) => {
                  e.preventDefault();
                  openLegalPage('terms');
                }}
              >
                {t('footer.terms')}
              </a>
              <span aria-hidden="true">·</span>
              <a href="/export.json" download>
                JSON
              </a>
              <span aria-hidden="true">·</span>
              <a href="/export.opml" download>
                OPML
              </a>
            </span>
            <span className="footer-domain--long">RSS 2.0 · yunyun.page</span>
            <span className="footer-domain--short">RSS 2.0</span>
          </div>
        </footer>

        {isAdmin && !detailPost && !editingPost && !deleteTarget && !showLoginPage && !showComposePage && (
          <button
            type="button"
            className="admin-fab"
            onClick={openComposePage}
            aria-label={t('header.compose')}
          >
            <EditIcon width={20} height={20} />
          </button>
        )}
      </div>

      {legalPage && (
        <Suspense fallback={<PageLoading />}>
          <LegalPage
            kind={legalPage}
            isDark={isDark}
            onToggleTheme={toggleTheme}
            onClose={closeLegalPage}
            onNavigate={openLegalPage}
          />
        </Suspense>
      )}

      {detailPost && (
        <Suspense fallback={<PageLoading />}>
          <PostDetailPage
            post={detailPost}
            mediaOrigin={mediaOrigin}
            isDark={isDark}
            onToggleTheme={toggleTheme}
            isBookmarked={isBookmarked(detailPost.id)}
            suspended={Boolean(lightboxState)}
            prevPost={prevPost}
            nextPost={nextPost}
            onOpenPost={openDetail}
            onClose={closeDetail}
            onSelectTag={handleSelectTagFromDetail}
            onToggleBookmark={handleToggleBookmark}
            onShare={handleShare}
            onOpenMedia={handleOpenMedia}
          />
        </Suspense>
      )}

      {showLoginPage && !isAdmin && (
        <Suspense fallback={<PageLoading />}>
          <AdminLoginPage
            isDark={isDark}
            onToggleTheme={toggleTheme}
            onSuccess={handleLoginSuccessWithToast}
            onClose={closeLoginPage}
          />
        </Suspense>
      )}

      {showComposePage && isAdmin && (
        <Suspense fallback={<PageLoading />}>
          <ComposerCard
            layout="compose-page"
            existingTags={tags}
            mediaOrigin={mediaOrigin}
            onNotify={showToast}
            onClose={closeComposePage}
            onSaved={() => {
              setShowComposePage(false);
              const url = new URL(window.location.href);
              url.pathname = '/';
              window.history.pushState(null, '', `${url.pathname}${url.search}`);
              showToast(t('toast.saved'), 'success');
              invalidatePublic();
            }}
          />
        </Suspense>
      )}

      {editingPost && (
        <Suspense fallback={<PageLoading />}>
          <EditPostModal
            post={editingPost}
            existingTags={tags}
            mediaOrigin={mediaOrigin}
            onClose={() => setEditingPost(null)}
            onNotify={showToast}
            onSaved={(updated) => {
              const previous = editingPost;
              setEditingPost(null);
              applyUpdatedPost(updated);
              void queryClient.invalidateQueries({ queryKey: ['tags'] });
              showToast(
                t('toast.updated'),
                'success',
                previous
                  ? {
                      action: {
                        label: t('toast.undo'),
                        onClick: () => {
                          void revertPost(previous);
                        },
                      },
                    }
                  : undefined
              );
            }}
          />
        </Suspense>
      )}

      {deleteTarget && (
        <DeleteConfirmModal
          deleting={deletingPost}
          onClose={() => setDeleteTarget(null)}
          onConfirm={() => void confirmDeletePost()}
        />
      )}

      {lightboxState && (
        <Suspense fallback={null}>
          <ImageLightbox
            mediaList={lightboxState.mediaList}
            index={lightboxState.index}
            mediaOrigin={mediaOrigin}
            onChangeIndex={(next) =>
              setLightboxState((prev) => (prev ? { ...prev, index: next } : null))
            }
            onClose={() => setLightboxState(null)}
          />
        </Suspense>
      )}

      {toastMessage && (
        <Toast
          key={toastKey}
          message={toastMessage}
          variant={toastVariant}
          durationMs={toastDurationMs}
          action={toastAction}
        />
      )}
    </>
  );
}

export default App;
