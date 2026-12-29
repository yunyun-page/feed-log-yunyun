import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { ArchiveStats, PostItem, PostMedia, TagSummary } from '../../shared/types.ts';
import { useI18n } from '../i18n.tsx';
import type { BookmarkReadFilter, useFeedFilters } from '../hooks/useFeedFilters.ts';
import { FeedCard } from './FeedCard.tsx';
import { FeedSkeletonList } from './FeedCardSkeleton.tsx';
import { FeedToolbar } from './FeedToolbar.tsx';
import { AlertIcon, InboxIcon } from './Icons.tsx';
import { SearchHeader } from './SearchHeader.tsx';
import { ShortcutsDialog } from './ShortcutsDialog.tsx';
import { formatCompactCount } from '../utils/format.ts';

interface FeedPageProps {
  filters: ReturnType<typeof useFeedFilters>;
  active: boolean;
  stats: ArchiveStats;
  tags: TagSummary[];
  posts: PostItem[];
  totalCount: number;
  loading: boolean;
  stale: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  error: string | null;
  isAdmin: boolean;
  mediaOrigin: string;
  bookmarkCount: number;
  isBookmarked: (id: string) => boolean;
  isRead: (id: string) => boolean;
  onLoadMore: () => void;
  onRetry: () => void;
  onResetAll: () => void;
  onOpenDetail: (post: PostItem) => void;
  onToggleBookmark: (id: string) => void;
  onToggleRead: (id: string) => void;
  onShare: (post: PostItem) => void;
  onOpenMedia: (post: PostItem, mediaList: PostMedia[], index: number) => void;
  onTrackView: (id: string) => void;
  onEdit: (post: PostItem) => void;
  onTogglePin: (post: PostItem) => void;
  onDelete: (post: PostItem) => void;
}

function isEditableTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

export function FeedPage({
  filters,
  active,
  stats,
  tags,
  posts,
  totalCount,
  loading,
  stale,
  loadingMore,
  hasMore,
  error,
  isAdmin,
  mediaOrigin,
  bookmarkCount,
  isBookmarked,
  isRead,
  onLoadMore,
  onRetry,
  onResetAll,
  onOpenDetail,
  onToggleBookmark,
  onToggleRead,
  onShare,
  onOpenMedia,
  onTrackView,
  onEdit,
  onTogglePin,
  onDelete,
}: FeedPageProps) {
  const { t } = useI18n();
  const [showShortcuts, setShowShortcuts] = useState(false);
  const feedRef = useRef<HTMLDivElement>(null);

  const {
    activeTab,
    setActiveTab,
    sort,
    setSort,
    selectedTag,
    selectTagToggle,
    clearTag,
    queryInput,
    setQueryInput,
    debouncedQuery,
    readFilter,
    setReadFilter,
  } = filters;

  // A3: `?` 단축키 도움말
  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key !== '?' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (isEditableTarget(e.target)) return;
      if (document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      setShowShortcuts((prev) => !prev);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active]);

  const selectedTagName =
    selectedTag ? (tags.find((tag) => tag.slug === selectedTag)?.name ?? selectedTag) : null;
  const hasQuery = Boolean(debouncedQuery.trim());
  const showRelevance = hasQuery || sort === 'relevance';

  const handleFeedKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (isEditableTarget(e.target)) return;
    const container = feedRef.current;
    if (!container) return;
    const cards = Array.from(container.querySelectorAll<HTMLElement>('.feed-card'));
    if (cards.length === 0) return;

    const focusCard = (index: number) => {
      const clamped = Math.max(0, Math.min(cards.length - 1, index));
      const card = cards[clamped];
      if (!card) return;
      card.focus();
      card.scrollIntoView({ block: 'nearest' });
    };

    const currentIndex = cards.findIndex((card) => card.contains(document.activeElement));
    if (e.key === 'PageDown') {
      e.preventDefault();
      focusCard(currentIndex < 0 ? 0 : currentIndex + 1);
    } else if (e.key === 'PageUp') {
      e.preventDefault();
      focusCard(currentIndex < 0 ? 0 : currentIndex - 1);
    } else if (e.key === 'Home' && e.ctrlKey) {
      e.preventDefault();
      focusCard(0);
    } else if (e.key === 'End' && e.ctrlKey) {
      e.preventDefault();
      focusCard(cards.length - 1);
    }
  };

  const readFilters: { value: BookmarkReadFilter; label: string }[] = [
    { value: 'all', label: t('bookmarks.filter.all') },
    { value: 'unread', label: t('bookmarks.filter.unread') },
    { value: 'read', label: t('bookmarks.filter.read') },
  ];

  return (
    <>
      <main className="center-feed-col" id="main-feed" tabIndex={-1}>
        {/* 블로그 매스트헤드: eyebrow+제목 → 언더라인 탭 네비 → 검색+정렬 행 */}
        <section className="feed-hero" aria-labelledby="feed-hero-title">
          <div className="feed-hero-row">
            <div className="feed-hero-text">
              <span className="feed-hero-eyebrow">{t('hero.eyebrow')}</span>
              <h1 className="feed-hero-title" id="feed-hero-title">
                {t('hero.title')}
              </h1>
            </div>
            <div className="feed-metrics-strip" aria-label="Archive statistics">
              <div className="feed-metric-cell">
                <span className="feed-metric-value">{formatCompactCount(stats.totalCount)}</span>
                <span className="feed-metric-label">{t('nav.all')}</span>
              </div>
              <div className="feed-metric-cell">
                <span className="feed-metric-value">{formatCompactCount(stats.noteCount)}</span>
                <span className="feed-metric-label">{t('nav.note')}</span>
              </div>
              <div className="feed-metric-cell">
                <span className="feed-metric-value">{formatCompactCount(stats.newsCount)}</span>
                <span className="feed-metric-label">{t('nav.news')}</span>
              </div>
              <div className="feed-metric-cell">
                <span className="feed-metric-value">{formatCompactCount(stats.totalViews)}</span>
                <span className="feed-metric-label">Views</span>
              </div>
            </div>
          </div>
          <FeedToolbar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            bookmarkCount={bookmarkCount}
            stats={stats}
          />
          <div className="feed-search-row">
            <SearchHeader
              active={active}
              query={queryInput}
              onChangeQuery={setQueryInput}
              selectedTagName={selectedTagName}
              selectedTagSlug={selectedTag}
              onClearTag={clearTag}
            />
            <div className="feed-sort-controls" role="group" aria-label={t('search.sort')}>
              <button
                type="button"
                className={`feed-sort-btn${sort === 'latest' ? ' is-active' : ''}`}
                aria-pressed={sort === 'latest'}
                onClick={() => setSort('latest')}
              >
                {t('search.sort.latest')}
              </button>
              <button
                type="button"
                className={`feed-sort-btn${sort === 'views' ? ' is-active' : ''}`}
                aria-pressed={sort === 'views'}
                onClick={() => setSort('views')}
              >
                {t('search.sort.views')}
              </button>
              <button
                type="button"
                className={`feed-sort-btn${sort === 'relevance' ? ' is-active' : ''}${showRelevance ? '' : ' is-hidden'}`}
                aria-pressed={sort === 'relevance'}
                aria-hidden={!showRelevance || undefined}
                tabIndex={showRelevance ? undefined : -1}
                disabled={!showRelevance}
                style={showRelevance ? undefined : { visibility: 'hidden' }}
                onClick={() => setSort('relevance')}
              >
                {t('search.sort.relevance')}
              </button>
            </div>
          </div>

          <div className="feed-result-row">
            <span
              className="feed-result-count"
              role="status"
              aria-atomic="true"
            >
              {t('feed.results', { n: totalCount })}
            </span>
            {activeTab === 'bookmarks' && (
              <div
                className="bookmark-read-filter"
                role="group"
                aria-label={t('bookmarks.filterLabel')}
              >
                {readFilters.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    className={`bookmark-read-btn${readFilter === item.value ? ' is-active' : ''}`}
                    aria-pressed={readFilter === item.value}
                    onClick={() => setReadFilter(item.value)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
            {stale && (
              <span className="feed-stale-indicator">
                <span aria-hidden="true">{t('feed.stale')}</span>
                <span className="sr-only" role="status">
                  {t('feed.refreshing')}
                </span>
              </span>
            )}
          </div>
        </section>

        {/* 이미 표시할 피드가 있으면 스켈레톤으로 교체하지 않고 기존 목록을 유지한다 —
            필터/정렬 변경 시 카드가 사라졌다 다시 등장하며 튀는 현상을 없앤다. */}
        {loading && posts.length === 0 ? (
          <>
            <div className="sr-only" role="status">
              {t('feed.loading')}
            </div>
            <FeedSkeletonList count={3} />
          </>
        ) : error && posts.length === 0 ? (
          <div className="glass-panel state-card">
            <div className="state-icon state-icon--danger">
              <AlertIcon />
            </div>
            <div className="state-title">{t('feed.errorTitle')}</div>
            <div className="state-desc">{error}</div>
            <button type="button" className="glass-btn-primary" onClick={onRetry}>
              {t('feed.retry')}
            </button>
          </div>
        ) : posts.length === 0 ? (
          <div className="glass-panel state-card">
            <div className="state-icon state-icon--muted">
              <InboxIcon />
            </div>
            <div className="state-title">
              {activeTab === 'bookmarks'
                ? t('feed.emptyBookmarks')
                : selectedTag || debouncedQuery
                  ? t('feed.emptyFiltered')
                  : t('feed.empty')}
            </div>
            <div className="state-desc">
              {selectedTag || debouncedQuery
                ? t('feed.emptyFilteredDesc')
                : isAdmin
                  ? t('feed.emptyAdminDesc')
                  : t('feed.emptyDesc')}
            </div>
            {(selectedTag || debouncedQuery || activeTab === 'bookmarks') && (
              <button type="button" className="glass-btn" onClick={onResetAll}>
                {t('feed.showAll')}
              </button>
            )}
          </div>
        ) : (
          <>
            <div
              ref={feedRef}
              className={`feed-list${stale ? ' is-stale' : ''}`}
              role="feed"
              aria-labelledby="feed-hero-title"
              aria-busy={stale || loadingMore || undefined}
              onKeyDown={handleFeedKeyDown}
            >
              {posts.map((post, index) => (
                <FeedCard
                  key={post.id}
                  post={post}
                  featured={index === 0}
                  position={index + 1}
                  setSize={posts.length}
                  mediaOrigin={mediaOrigin}
                  selectedTag={selectedTag}
                  query={debouncedQuery}
                  isBookmarked={isBookmarked(post.id)}
                  isRead={isRead(post.id)}
                  isAdmin={isAdmin}
                  onOpenDetail={onOpenDetail}
                  onSelectTag={selectTagToggle}
                  onToggleBookmark={onToggleBookmark}
                  onToggleRead={onToggleRead}
                  onShare={onShare}
                  onTrackView={onTrackView}
                  onOpenMedia={onOpenMedia}
                  onEdit={onEdit}
                  onTogglePin={onTogglePin}
                  onDelete={onDelete}
                />
              ))}

              {hasMore && activeTab !== 'bookmarks' && (
                <button
                  type="button"
                  className="glass-btn feed-load-more"
                  disabled={loadingMore}
                  onClick={onLoadMore}
                >
                  {loadingMore ? t('feed.loadingMore') : t('feed.loadMore')}
                </button>
              )}
            </div>

            {error && posts.length > 0 && (
              <div className="error-summary feed-load-more-error" role="alert">
                <span>{t('feed.loadMoreError')}</span>
                <button
                  type="button"
                  className="glass-btn"
                  onClick={() => (activeTab === 'bookmarks' ? onRetry() : onLoadMore())}
                >
                  {t('feed.retry')}
                </button>
              </div>
            )}
          </>
        )}
      </main>

      {showShortcuts && active && <ShortcutsDialog onClose={() => setShowShortcuts(false)} />}
    </>
  );
}
