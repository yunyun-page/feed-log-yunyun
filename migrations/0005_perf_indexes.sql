-- type 필터 + 최신/조회순 정렬 커버링 인덱스 및 Export 정렬 인덱스
CREATE INDEX IF NOT EXISTS idx_posts_type_pinned_created
  ON posts(type, is_pinned DESC, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_posts_type_views_created
  ON posts(type, view_count DESC, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_posts_created
  ON posts(created_at DESC, id DESC);

DROP INDEX IF EXISTS idx_posts_type_created;

PRAGMA optimize;
