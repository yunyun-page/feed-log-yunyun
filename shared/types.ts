export type PostType = 'note' | 'news';
export type FeedTab = 'all' | PostType | 'bookmarks';
/** 피드 정렬 — latest: 고정 게시물 우선+최신순, views: 조회수 순, relevance: 검색 관련도(FTS 우선) */
export type FeedSort = 'latest' | 'views' | 'relevance';
export type MediaPreset = 'feed' | 'full';

export interface PostMedia {
  id: string;
  r2Key: string;
  mimeType: string;
  sizeBytes: number;
  alt: string;
  sortOrder: number;
}

export interface PostTagRef {
  id: number;
  name: string;
  slug: string;
}

export interface TagSummary {
  id: number;
  name: string;
  slug: string;
  postCount: number;
  totalViews: number;
  createdAt: string;
  lastUsedAt: string;
  isHot: boolean;
  isNew: boolean;
}

export interface ArchiveStats {
  totalCount: number;
  noteCount: number;
  newsCount: number;
  totalViews: number;
  tagCount: number;
}

export interface LinkPreview {
  url: string;
  title: string;
  description: string;
  image: string;
  domain: string;
}

export interface PostItem {
  id: string;
  type: PostType;
  title: string | null;
  body: string;
  linkUrl: string | null;
  linkTitle: string | null;
  linkDescription: string | null;
  linkImage: string | null;
  linkDomain: string | null;
  isPinned: boolean;
  viewCount: number;
  createdAt: string;
  updatedAt: string;
  tags: PostTagRef[];
  media: PostMedia[];
}

export interface FeedResponse {
  items: PostItem[];
  nextCursor: string | null;
  stats: ArchiveStats;
}

export interface TagsResponse {
  tags: TagSummary[];
  stats: ArchiveStats;
}

export interface BookmarkRecord {
  postId: string;
  isRead: boolean;
  createdAt: string;
}

export interface BookmarksResponse {
  bookmarks: BookmarkRecord[];
  items: PostItem[];
}

export interface ExportPayload {
  version: 1;
  exportedAt: string;
  siteOrigin: string;
  stats: ArchiveStats;
  tags: TagSummary[];
  posts: PostItem[];
}

export interface AppConfig {
  siteOrigin: string;
  mediaOrigin: string;
  profile: {
    name: string;
    handle: string;
    bio: string;
  };
}

/** C2: HTML 셸에 인라인 주입되는 초기 데이터 (비실행 template 태그, CSP 영향 없음) */
export interface BootstrapData {
  config: AppConfig;
  feed?: FeedResponse;
  tags?: TagSummary[];
  stats?: ArchiveStats;
  post?: PostItem;
  auth?: { isAdmin: boolean };
  hasDevice?: boolean;
}
