import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { BookmarkRecord, BookmarksResponse } from '../../shared/types.ts';
import {
  addBookmarkRequest,
  fetchBookmarks,
  importBookmarksRequest,
  removeBookmarkRequest,
  updateBookmarkReadRequest,
} from '../services/api.ts';

const STORAGE_KEY = 'feedlog_bookmarks';

function readInitialBookmarks(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function persistLocal(ids: string[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage errors
  }
}

interface UseBookmarksOptions {
  /** 서버 부트스트랩에서 기기 쿠키가 없다고 확인된 익명 방문자면 초기 API 호출을 생략한다. */
  skipInitialFetch?: boolean;
}

/**
 * B2: 서버 북마크(익명 기기 토큰 쿠키) + localStorage 폴백/1회 이전.
 * 읽음 상태(isRead)는 서버와 동기화하며, 실패 시 낙관적 변경을 롤백한다.
 */
export function useBookmarks({ skipInitialFetch = false }: UseBookmarksOptions = {}) {
  const queryClient = useQueryClient();
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(readInitialBookmarks);
  const [readIds, setReadIds] = useState<string[]>([]);
  const idsRef = useRef<string[]>(bookmarkedIds);
  idsRef.current = bookmarkedIds;
  const readSet = useMemo(() => new Set(readIds), [readIds]);
  const bookmarkedSet = useMemo(() => new Set(bookmarkedIds), [bookmarkedIds]);

  useEffect(() => {
    persistLocal(bookmarkedIds);
  }, [bookmarkedIds]);

  useEffect(() => {
    const localIds = readInitialBookmarks();
    if (skipInitialFetch && localIds.length === 0) {
      queryClient.setQueryData<BookmarksResponse>(['bookmarks'], { bookmarks: [], items: [] });
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const server = await fetchBookmarks();
        let bookmarks: BookmarkRecord[] = server.bookmarks;
        if (bookmarks.length === 0 && localIds.length > 0) {
          const imported = await importBookmarksRequest(localIds);
          bookmarks = imported.bookmarks;
          if (!cancelled) {
            void queryClient.invalidateQueries({ queryKey: ['bookmarks'] });
          }
        } else if (!cancelled) {
          queryClient.setQueryData<BookmarksResponse>(['bookmarks'], server);
        }
        if (cancelled) return;
        setBookmarkedIds(bookmarks.map((b) => b.postId));
        setReadIds(bookmarks.filter((b) => b.isRead).map((b) => b.postId));
      } catch {
        // 오프라인/서버 오류 시 localStorage 상태 유지
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [queryClient, skipInitialFetch]);

  const isBookmarked = useCallback((id: string) => bookmarkedSet.has(id), [bookmarkedSet]);

  const isRead = useCallback((id: string) => readSet.has(id), [readSet]);

  const applyIds = useCallback((next: string[]) => {
    idsRef.current = next;
    setBookmarkedIds(next);
    persistLocal(next);
  }, []);

  const toggleBookmark = useCallback(
    (id: string): boolean => {
      const current = idsRef.current;
      const added = !current.includes(id);
      const next = added ? [...current, id] : current.filter((item) => item !== id);
      applyIds(next);
      if (!added) {
        setReadIds((prev) => prev.filter((item) => item !== id));
      }
      void (async () => {
        try {
          if (added) await addBookmarkRequest(id);
          else await removeBookmarkRequest(id);
        } catch {
          // 실패 시 롤백
          const rollback = added
            ? idsRef.current.filter((item) => item !== id)
            : [...idsRef.current, id];
          applyIds(rollback);
        } finally {
          void queryClient.invalidateQueries({ queryKey: ['bookmarks'] });
        }
      })();
      return added;
    },
    [applyIds, queryClient]
  );

  const setRead = useCallback(
    (id: string, read: boolean) => {
      setReadIds((prev) => {
        if (read) return prev.includes(id) ? prev : [...prev, id];
        return prev.filter((item) => item !== id);
      });
      void updateBookmarkReadRequest(id, read)
        .then(() => {
          void queryClient.invalidateQueries({ queryKey: ['bookmarks'] });
        })
        .catch(() => {
          // 실패 시 롤백
          setReadIds((prev) => {
            if (read) return prev.filter((item) => item !== id);
            return prev.includes(id) ? prev : [...prev, id];
          });
        });
    },
    [queryClient]
  );

  const markRead = useCallback(
    (id: string) => {
      if (idsRef.current.includes(id) && !readSet.has(id)) setRead(id, true);
    },
    [readSet, setRead]
  );

  return {
    bookmarkedIds,
    isBookmarked,
    isRead,
    toggleBookmark,
    setRead,
    markRead,
    bookmarkCount: bookmarkedIds.length,
  };
}
