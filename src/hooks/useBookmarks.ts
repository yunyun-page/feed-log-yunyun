import { useState, useCallback, useEffect, useRef } from 'react';
import type { BookmarkRecord } from '../../shared/types.ts';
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

/**
 * B2: 서버 북마크(익명 기기 토큰 쿠키) + localStorage 폴백/1회 이전.
 * 읽음 상태(isRead)는 서버와 동기화하며, 실패 시 낙관적 변경을 롤백한다.
 */
export function useBookmarks() {
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(readInitialBookmarks);
  const [readIds, setReadIds] = useState<string[]>([]);
  // 서버 북마크 변경이 끝난 뒤 저장함 탭 쿼리를 다시 읽기 위한 버전 (N+1 대체)
  const [syncVersion, setSyncVersion] = useState(0);
  const idsRef = useRef<string[]>(bookmarkedIds);
  idsRef.current = bookmarkedIds;

  useEffect(() => {
    persistLocal(bookmarkedIds);
  }, [bookmarkedIds]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const localIds = readInitialBookmarks();
        const server = await fetchBookmarks();
        let bookmarks: BookmarkRecord[] = server.bookmarks;
        if (bookmarks.length === 0 && localIds.length > 0) {
          const imported = await importBookmarksRequest(localIds);
          bookmarks = imported.bookmarks;
        }
        if (cancelled) return;
        setBookmarkedIds(bookmarks.map((b) => b.postId));
        setReadIds(bookmarks.filter((b) => b.isRead).map((b) => b.postId));
        setSyncVersion((v) => v + 1);
      } catch {
        // 오프라인/서버 오류 시 localStorage 상태 유지
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const isBookmarked = useCallback(
    (id: string) => bookmarkedIds.includes(id),
    [bookmarkedIds]
  );

  const isRead = useCallback((id: string) => readIds.includes(id), [readIds]);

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
          setSyncVersion((v) => v + 1);
        }
      })();
      return added;
    },
    [applyIds]
  );

  const setRead = useCallback((id: string, read: boolean) => {
    setReadIds((prev) => {
      if (read) return prev.includes(id) ? prev : [...prev, id];
      return prev.filter((item) => item !== id);
    });
    void updateBookmarkReadRequest(id, read).catch(() => {
      // 실패 시 롤백
      setReadIds((prev) => {
        if (read) return prev.filter((item) => item !== id);
        return prev.includes(id) ? prev : [...prev, id];
      });
    });
  }, []);

  const markRead = useCallback(
    (id: string) => {
      if (idsRef.current.includes(id) && !readIds.includes(id)) setRead(id, true);
    },
    [readIds, setRead]
  );

  return {
    bookmarkedIds,
    readIds,
    isBookmarked,
    isRead,
    toggleBookmark,
    setRead,
    markRead,
    bookmarkCount: bookmarkedIds.length,
    syncVersion,
  };
}
