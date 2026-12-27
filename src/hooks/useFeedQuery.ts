import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
  type InfiniteData,
} from '@tanstack/react-query';
import type { BootstrapData, FeedResponse, FeedSort, PostType } from '../../shared/types.ts';
import {
  fetchAuthMe,
  fetchBookmarks,
  fetchConfig,
  fetchFeed,
  fetchTags,
} from '../services/api.ts';

export interface FeedQueryKey {
  type: 'all' | PostType;
  tag: string | null;
  q: string;
  sort: FeedSort;
}

export function useConfigQuery(bootstrap: BootstrapData | null) {
  return useQuery({
    queryKey: ['config'],
    queryFn: fetchConfig,
    staleTime: 5 * 60_000,
    initialData: bootstrap?.config,
    initialDataUpdatedAt: bootstrap?.config ? Date.now() : undefined,
  });
}

export function useAuthQuery(bootstrap: BootstrapData | null) {
  return useQuery({
    queryKey: ['auth', 'me'],
    queryFn: fetchAuthMe,
    staleTime: 60_000,
    retry: false,
    initialData: bootstrap?.auth,
    initialDataUpdatedAt: bootstrap?.auth ? Date.now() : undefined,
  });
}

export function useTagsQuery(bootstrap: BootstrapData | null, enabled = true) {
  const hasBootstrap = Boolean(bootstrap?.tags && bootstrap?.stats);
  return useQuery({
    queryKey: ['tags'],
    queryFn: fetchTags,
    enabled,
    staleTime: 30_000,
    initialData:
      bootstrap?.tags && bootstrap?.stats
        ? { tags: bootstrap.tags, stats: bootstrap.stats }
        : undefined,
    initialDataUpdatedAt: hasBootstrap ? Date.now() : undefined,
  });
}

/**
 * C1: TanStack Query 무한 스크롤. 수동 feedSeqRef/loadingMoreRef 없이
 * 페이지·요청 순서와 로딩 상태를 라이브러리가 관리한다.
 * C2: 홈 초기 필터와 일치하면 서버 주입 bootstrap 데이터를 첫 페이지로 사용한다(왕복 0).
 */
export function useFeedInfiniteQuery(params: {
  key: FeedQueryKey;
  enabled: boolean;
  bootstrap: BootstrapData | null;
  useBootstrap: boolean;
}) {
  const { key, enabled, bootstrap, useBootstrap } = params;
  return useInfiniteQuery<
    FeedResponse,
    Error,
    InfiniteData<FeedResponse>,
    readonly ['feed', FeedQueryKey],
    string | null
  >({
    queryKey: ['feed', key],
    queryFn: ({ pageParam }) =>
      fetchFeed({
        type: key.type,
        tag: key.tag,
        q: key.q,
        sort: key.sort,
        cursor: pageParam,
        includeStats: false,
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled,
    staleTime: 15_000,
    maxPages: 3,
    placeholderData: keepPreviousData,
    initialData:
      useBootstrap && bootstrap?.feed
        ? { pages: [bootstrap.feed], pageParams: [null] }
        : undefined,
    initialDataUpdatedAt: useBootstrap && bootstrap?.feed ? Date.now() : undefined,
  });
}

/** B2: 서버 저장함(기기 토큰 쿠키) — 저장된 포스트를 단일 쿼리 키로 관리한다. */
export function useBookmarksDataQuery(enabled: boolean) {
  return useQuery({
    queryKey: ['bookmarks'],
    queryFn: fetchBookmarks,
    enabled,
    staleTime: 10_000,
    placeholderData: keepPreviousData,
  });
}
