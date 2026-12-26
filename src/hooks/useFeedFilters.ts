import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FeedSort, PostType } from '../../shared/types.ts';
import type { FeedTab } from '../components/LeftFloatingRail.tsx';
import { buildFeedSearchParams, type InitialRoute } from '../utils/router.ts';

export type BookmarkReadFilter = 'all' | 'unread' | 'read';

/**
 * C1: 피드 필터 상태(탭·태그·검색어·정렬·읽음 필터)와 URL 쿼리 동기화를 한 곳에서 관리한다.
 */
export function useFeedFilters(initial: InitialRoute, urlSyncEnabled: boolean) {
  const [activeTab, setActiveTab] = useState<FeedTab>(initial.tab);
  const [sort, setSort] = useState<FeedSort>(initial.sort);
  const [selectedTag, setSelectedTag] = useState<string | null>(initial.tag);
  const [queryInput, setQueryInput] = useState(initial.q);
  const [debouncedQuery, setDebouncedQuery] = useState(initial.q);
  const [readFilter, setReadFilter] = useState<BookmarkReadFilter>('all');

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(queryInput), 240);
    return () => window.clearTimeout(timer);
  }, [queryInput]);

  // 필터 변경 중 이전 결과를 유지하면서 낡은 응답이 최신 결과를 덮지 않도록 Query가 순서를 보장한다.
  useEffect(() => {
    if (!urlSyncEnabled) return;
    const url = new URL(window.location.href);
    if (url.pathname.startsWith('/p/')) return;
    if (url.pathname.startsWith('/admin')) url.pathname = '/';
    const qs = buildFeedSearchParams(activeTab, selectedTag, debouncedQuery, sort).toString();
    window.history.replaceState(null, '', `${url.pathname}${qs ? `?${qs}` : ''}`);
  }, [activeTab, selectedTag, debouncedQuery, sort, urlSyncEnabled]);

  const selectTagToggle = useCallback((slug: string) => {
    setSelectedTag((prev) => (prev === slug ? null : slug));
  }, []);

  const selectTag = useCallback((slug: string) => {
    setSelectedTag(slug);
  }, []);

  const clearTag = useCallback(() => setSelectedTag(null), []);

  const resetAll = useCallback(() => {
    setActiveTab('all');
    setSort('latest');
    setSelectedTag(null);
    setQueryInput('');
    setDebouncedQuery('');
    setReadFilter('all');
  }, []);

  const apiType: 'all' | PostType =
    activeTab === 'note' || activeTab === 'news' ? activeTab : 'all';

  const queryKey = useMemo(
    () => ({ type: apiType, tag: selectedTag, q: debouncedQuery.trim(), sort }),
    [apiType, selectedTag, debouncedQuery, sort]
  );

  return {
    activeTab,
    setActiveTab,
    sort,
    setSort,
    selectedTag,
    setSelectedTag,
    selectTag,
    selectTagToggle,
    clearTag,
    queryInput,
    setQueryInput,
    debouncedQuery,
    readFilter,
    setReadFilter,
    resetAll,
    apiType,
    queryKey,
  };
}
