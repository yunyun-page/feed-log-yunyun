-- C3: 일일 솔트 해시 기반 조회수 중복 집계 (IP/UA 원본 미저장)
CREATE TABLE IF NOT EXISTS post_view_dedupe (
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  visitor_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (post_id, day, visitor_hash)
);

CREATE INDEX IF NOT EXISTS idx_view_dedupe_day
  ON post_view_dedupe(day);
