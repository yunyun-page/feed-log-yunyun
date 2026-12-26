import { useCallback } from 'react';
import {
  useMutation,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';
import { resolveLinkImageUrl } from '../../shared/media.ts';
import type { BookmarksResponse, FeedResponse, PostItem } from '../../shared/types.ts';
import { useI18n } from '../i18n.tsx';
import {
  createPost,
  deletePost,
  togglePinPost,
  updatePost,
  type SavePostPayload,
} from '../services/api.ts';
import type { ToastOptions, ToastVariant } from './useToast.ts';

type FeedInfinite = InfiniteData<FeedResponse, string | null>;
type ShowToast = (msg: string, variant?: ToastVariant, options?: ToastOptions) => void;

interface Snapshot {
  feeds: [readonly unknown[], FeedInfinite | undefined][];
  bookmarks: [readonly unknown[], BookmarksResponse | undefined][];
}

function mapFeedCaches(
  client: QueryClient,
  mapper: (post: PostItem) => PostItem | null
): void {
  client.setQueriesData<FeedInfinite>({ queryKey: ['feed'] }, (old) => {
    if (!old) return old;
    return {
      ...old,
      pages: old.pages.map((page) => ({
        ...page,
        items: page.items.flatMap((item) => {
          const next = mapper(item);
          return next ? [next] : [];
        }),
      })),
    };
  });
  client.setQueriesData<BookmarksResponse>({ queryKey: ['bookmarks'] }, (old) => {
    if (!old) return old;
    return {
      ...old,
      items: old.items.flatMap((item) => {
        const next = mapper(item);
        return next ? [next] : [];
      }),
    };
  });
}

function snapshotCaches(client: QueryClient): Snapshot {
  return {
    feeds: client.getQueriesData<FeedInfinite>({ queryKey: ['feed'] }),
    bookmarks: client.getQueriesData<BookmarksResponse>({ queryKey: ['bookmarks'] }),
  };
}

function restoreCaches(client: QueryClient, snapshot: Snapshot | undefined): void {
  if (!snapshot) return;
  for (const [key, data] of snapshot.feeds) client.setQueryData(key, data);
  for (const [key, data] of snapshot.bookmarks) client.setQueryData(key, data);
}

function postToSavePayload(
  post: PostItem,
  mediaOrigin: string,
  allowDuplicate = true,
  includeMedia = false
): SavePostPayload {
  let linkImage = post.linkImage;
  if (linkImage?.startsWith('r2:')) {
    linkImage = mediaOrigin ? resolveLinkImageUrl(linkImage, mediaOrigin, 'full') : null;
  }
  return {
    type: post.type,
    title: post.title,
    body: post.body,
    linkUrl: post.linkUrl,
    linkTitle: post.linkTitle,
    linkDescription: post.linkDescription,
    linkImage,
    linkDomain: post.linkDomain,
    isPinned: post.isPinned,
    allowDuplicate,
    tags: post.tags.map((tag) => tag.name),
    // 삭제 시 R2 첨부가 함께 정리되므로 복원(create) 시 첨부는 되살리지 않는다.
    // 수정 되돌리기(update)는 기존 첨부 연결을 유지한다.
    media: includeMedia ? post.media.map((m) => ({ id: m.id, alt: m.alt })) : [],
  };
}

interface UsePostMutationsOptions {
  mediaOrigin: string;
  showToast: ShowToast;
  onPostUpdated?: (post: PostItem) => void;
  onPostDeleted?: (id: string) => void;
}

/**
 * A4: 낙관적 업데이트 + 실패 시 스냅샷 롤백 + 실행 취소(Undo) 토스트.
 * 삭제/고정/수정 되돌리기를 TanStack Query 캐시 기준으로 처리한다.
 */
export function usePostMutations({
  mediaOrigin,
  showToast,
  onPostUpdated,
  onPostDeleted,
}: UsePostMutationsOptions) {
  const queryClient = useQueryClient();
  const { t } = useI18n();

  const invalidatePublic = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['feed'] });
    void queryClient.invalidateQueries({ queryKey: ['tags'] });
    void queryClient.invalidateQueries({ queryKey: ['bookmarks'] });
  }, [queryClient]);

  const pinMutation = useMutation({
    mutationFn: (post: PostItem) => togglePinPost(post.id),
    onMutate: async (post) => {
      await queryClient.cancelQueries({ queryKey: ['feed'] });
      const snapshot = snapshotCaches(queryClient);
      const optimistic = { ...post, isPinned: !post.isPinned };
      mapFeedCaches(queryClient, (item) => (item.id === post.id ? optimistic : item));
      onPostUpdated?.(optimistic);
      return snapshot;
    },
    onError: (err, _post, snapshot) => {
      restoreCaches(queryClient, snapshot);
      showToast(err instanceof Error ? err.message : '고정 변경 실패', 'error');
    },
    onSuccess: ({ item }) => {
      mapFeedCaches(queryClient, (post) => (post.id === item.id ? item : post));
      onPostUpdated?.(item);
      showToast(item.isPinned ? t('toast.pinned') : t('toast.unpinned'), 'success', {
        action: {
          label: t('toast.undo'),
          onClick: () => undoPin(item),
        },
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
      void queryClient.invalidateQueries({ queryKey: ['tags'] });
    },
  });

  function undoPin(post: PostItem) {
    pinMutation.mutate(post);
  }

  const deleteMutation = useMutation({
    mutationFn: (post: PostItem) => deletePost(post.id),
    onMutate: async (post) => {
      await queryClient.cancelQueries({ queryKey: ['feed'] });
      const snapshot = snapshotCaches(queryClient);
      mapFeedCaches(queryClient, (item) => (item.id === post.id ? null : item));
      onPostDeleted?.(post.id);
      return snapshot;
    },
    onError: (err, _post, snapshot) => {
      restoreCaches(queryClient, snapshot);
      showToast(err instanceof Error ? err.message : '삭제 실패', 'error');
    },
    onSuccess: (_data, post) => {
      showToast(t('toast.deleted'), 'success', {
        action: {
          label: t('toast.undo'),
          onClick: () => {
            void restoreDeletedPost(post);
          },
        },
      });
    },
    onSettled: () => {
      invalidatePublic();
    },
  });

  async function restoreDeletedPost(post: PostItem) {
    try {
      await createPost(postToSavePayload(post, mediaOrigin, true));
      showToast(t('toast.restored'), 'success');
      invalidatePublic();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '복원 실패', 'error');
    }
  }

  const revertPost = useCallback(
    async (previous: PostItem) => {
      try {
        const { item } = await updatePost(
          previous.id,
          postToSavePayload(previous, mediaOrigin, true, true)
        );
        mapFeedCaches(queryClient, (post) => (post.id === item.id ? item : post));
        onPostUpdated?.(item);
        showToast(t('toast.updated'), 'success');
        invalidatePublic();
      } catch (err) {
        showToast(err instanceof Error ? err.message : '되돌리기 실패', 'error');
      }
    },
    [invalidatePublic, mediaOrigin, onPostUpdated, queryClient, showToast, t]
  );

  async function deletePostAction(post: PostItem): Promise<boolean> {
    try {
      await deleteMutation.mutateAsync(post);
      return true;
    } catch {
      // onError에서 스냅샷 롤백과 오류 토스트를 처리한다.
      return false;
    }
  }

  return {
    togglePin: (post: PostItem) => pinMutation.mutate(post),
    deletePost: deletePostAction,
    revertPost,
    invalidatePublic,
  };
}
