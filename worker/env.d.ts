export interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  MEDIA: R2Bucket;
  /** 링크 프리뷰 캐시·로그인 레이트리밋용 KV (미설정 시 인메모리 폴백) */
  CACHE?: KVNamespace;
  ADMIN_PASSWORD?: string;
  SESSION_SECRET?: string;
  MEDIA_PUBLIC_ORIGIN?: string;
  SITE_ORIGIN?: string;
}
