import type {
  AppConfig,
  BookmarksResponse,
  FeedResponse,
  FeedSort,
  LinkPreview,
  PostItem,
  PostMedia,
  PostType,
  TagsResponse,
} from '../../shared/types.ts';

export class ApiError extends Error {
  status: number;
  data: Record<string, unknown>;
  /** 429 응답의 Retry-After(초). 없으면 undefined. */
  retryAfter?: number;
  constructor(
    message: string,
    status: number,
    data: Record<string, unknown> = {},
    retryAfter?: number
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
    this.retryAfter = retryAfter;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    ...init,
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    const retryAfterRaw = res.headers.get('Retry-After');
    const retryAfterParsed = retryAfterRaw ? Number.parseInt(retryAfterRaw, 10) : Number.NaN;
    const retryAfter =
      Number.isFinite(retryAfterParsed) && retryAfterParsed > 0 ? retryAfterParsed : undefined;
    throw new ApiError(
      data.error || `요청 실패 (${res.status})`,
      res.status,
      data as Record<string, unknown>,
      retryAfter
    );
  }
  return data;
}

export function fetchConfig(): Promise<AppConfig> {
  return requestJson<AppConfig>('/api/config');
}

export function fetchAuthMe(): Promise<{ isAdmin: boolean }> {
  return requestJson<{ isAdmin: boolean }>('/api/auth/me');
}

export function loginAdmin(password: string): Promise<{ isAdmin: boolean }> {
  return requestJson<{ isAdmin: boolean }>('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
}

export function logoutAdmin(): Promise<{ isAdmin: boolean }> {
  return requestJson<{ isAdmin: boolean }>('/api/auth/logout', {
    method: 'POST',
  });
}

export function fetchFeed(params: {
  type: 'all' | PostType;
  tag?: string | null;
  q?: string;
  sort?: FeedSort;
  cursor?: string | null;
  /** false면 서버 통계 쿼리 생략 (호출자가 /api/tags stats를 쓰는 경우 중복 조회 방지) */
  includeStats?: boolean;
}): Promise<FeedResponse> {
  const search = new URLSearchParams();
  if (params.type !== 'all') search.set('type', params.type);
  if (params.tag) search.set('tag', params.tag);
  if (params.q?.trim()) search.set('q', params.q.trim());
  if (params.sort === 'views' || params.sort === 'relevance') search.set('sort', params.sort);
  if (params.cursor) search.set('cursor', params.cursor);
  if (params.includeStats === false) search.set('stats', '0');
  const qs = search.toString();
  return requestJson<FeedResponse>(`/api/posts${qs ? `?${qs}` : ''}`);
}

export function fetchPostDetail(id: string): Promise<{ item: PostItem }> {
  return requestJson<{ item: PostItem }>(`/api/posts/${encodeURIComponent(id)}`);
}

export function fetchTags(): Promise<TagsResponse> {
  return requestJson<TagsResponse>('/api/tags');
}

export function fetchBookmarks(): Promise<BookmarksResponse> {
  return requestJson<BookmarksResponse>('/api/bookmarks');
}

export function addBookmarkRequest(postId: string): Promise<{ bookmarked: boolean }> {
  return requestJson<{ bookmarked: boolean }>(`/api/bookmarks/${encodeURIComponent(postId)}`, {
    method: 'POST',
  });
}

export function removeBookmarkRequest(postId: string): Promise<{ bookmarked: boolean }> {
  return requestJson<{ bookmarked: boolean }>(`/api/bookmarks/${encodeURIComponent(postId)}`, {
    method: 'DELETE',
  });
}

export function updateBookmarkReadRequest(
  postId: string,
  isRead: boolean
): Promise<{ postId: string; isRead: boolean }> {
  return requestJson<{ postId: string; isRead: boolean }>(
    `/api/bookmarks/${encodeURIComponent(postId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isRead }),
    }
  );
}

export function importBookmarksRequest(ids: string[]): Promise<{ imported: number; bookmarks: BookmarksResponse['bookmarks'] }> {
  return requestJson<{ imported: number; bookmarks: BookmarksResponse['bookmarks'] }>(
    '/api/bookmarks/import',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids }),
    }
  );
}

export async function recordPostView(id: string): Promise<number | null> {
  // 서버는 일일 고유 방문자 해시로 중복 집계를 막는다. 클라이언트는 같은 날 같은 탭에서의 중복 요청만 줄인다.
  const day = new Date().toISOString().slice(0, 10);
  const key = `feedlog:viewed:${day}:${id}`;
  try {
    if (window.sessionStorage.getItem(key)) {
      return null;
    }
  } catch {
    // ignore storage errors
  }

  try {
    const res = await requestJson<{ viewCount: number }>(`/api/posts/${encodeURIComponent(id)}/view`, {
      method: 'POST',
    });
    try {
      window.sessionStorage.setItem(key, '1');
    } catch {
      // ignore storage errors
    }
    return res.viewCount;
  } catch {
    return null;
  }
}

export function fetchLinkPreview(url: string): Promise<{ preview: LinkPreview }> {
  return requestJson<{ preview: LinkPreview }>('/api/admin/link-preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  });
}

export function uploadMediaFile(
  file: File,
  onProgress?: (percent: number) => void
): Promise<{ media: PostMedia }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/admin/media');
    xhr.withCredentials = true;

    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable || event.total <= 0) return;
      onProgress?.(Math.min(100, Math.round((event.loaded / event.total) * 100)));
    };

    xhr.onload = () => {
      let data: { media?: PostMedia; error?: string } = {};
      try {
        data = xhr.responseText ? JSON.parse(xhr.responseText) : {};
      } catch {
        // ignore malformed response body
      }
      if (xhr.status >= 200 && xhr.status < 300 && data.media) {
        resolve({ media: data.media });
        return;
      }
      reject(new Error(data.error || `업로드 실패 (${xhr.status})`));
    };

    xhr.onerror = () => reject(new Error('네트워크 오류로 이미지 업로드에 실패했습니다.'));
    xhr.onabort = () => reject(new Error('이미지 업로드가 취소되었습니다.'));

    const form = new FormData();
    form.append('file', file);
    xhr.send(form);
  });
}

export function deleteUploadedMedia(id: string): Promise<{ deleted: boolean }> {
  return requestJson<{ deleted: boolean }>(`/api/admin/media/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export interface SavePostPayload {
  type: PostType;
  title?: string | null;
  body: string;
  linkUrl?: string | null;
  linkTitle?: string | null;
  linkDescription?: string | null;
  linkImage?: string | null;
  linkDomain?: string | null;
  isPinned?: boolean;
  allowDuplicate?: boolean;
  tags: string[];
  media: { id: string; alt?: string }[];
}

export function createPost(payload: SavePostPayload): Promise<{ item: PostItem }> {
  return requestJson<{ item: PostItem }>('/api/admin/posts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function updatePost(id: string, payload: SavePostPayload): Promise<{ item: PostItem }> {
  return requestJson<{ item: PostItem }>(`/api/admin/posts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function togglePinPost(id: string): Promise<{ item: PostItem }> {
  return requestJson<{ item: PostItem }>(`/api/admin/posts/${encodeURIComponent(id)}/pin`, {
    method: 'POST',
  });
}

export function deletePost(id: string): Promise<{ deleted: boolean }> {
  return requestJson<{ deleted: boolean }>(`/api/admin/posts/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
