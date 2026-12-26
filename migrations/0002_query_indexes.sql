-- A1/A5: 조회순 정렬 인덱스, 중복 링크 조회 인덱스, sitemap 정렬 인덱스
CREATE INDEX IF NOT EXISTS idx_posts_views_created
  ON posts(view_count DESC, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_posts_link_url
  ON posts(link_url)
  WHERE link_url IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_posts_updated
  ON posts(updated_at DESC, id DESC);

PRAGMA optimize;
