-- B2: 익명 기기 토큰 기준 서버 북마크·읽음 상태
CREATE TABLE IF NOT EXISTS bookmarks (
  device_id TEXT NOT NULL,
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (device_id, post_id)
);

CREATE INDEX IF NOT EXISTS idx_bookmarks_device_created
  ON bookmarks(device_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_bookmarks_post
  ON bookmarks(post_id);
