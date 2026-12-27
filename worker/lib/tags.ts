import type { ArchiveStats, TagSummary } from '../../shared/types.ts';
import { getArchiveStats } from './posts.ts';

export const NEW_TAG_WINDOW_MS = 72 * 60 * 60 * 1000;
export const HOT_TAG_LIMIT = 3;

export interface RawTagRow {
  id: number;
  name: string;
  slug: string;
  postCount: number;
  totalViews: number;
  createdAt: string;
  lastUsedAt: string;
}

export interface NormalizedTag {
  name: string;
  slug: string;
}

/**
 * Normalizes a tag label into a clean display name and URL-safe Unicode slug.
 */
export function normalizeTagInput(raw: string): NormalizedTag | null {
  const trimmed = raw.trim().replace(/^#+/, '').replace(/\s+/g, ' ').trim();
  if (!trimmed) return null;

  const displayName = trimmed.slice(0, 32);
  const slug = displayName
    .toLowerCase()
    .replace(/[\s_/]+/g, '-')
    .replace(/[^\p{L}\p{N}-]/gu, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');

  if (!slug) return null;
  return { name: displayName, slug };
}

export function normalizeTagList(inputs: string[]): NormalizedTag[] {
  const seen = new Set<string>();
  const result: NormalizedTag[] = [];
  for (const raw of inputs) {
    const normalized = normalizeTagInput(raw);
    if (!normalized || seen.has(normalized.slug)) continue;
    seen.add(normalized.slug);
    result.push(normalized);
    if (result.length >= 10) break;
  }
  return result;
}

function compareTagMetrics(
  a: { totalViews: number; postCount: number; lastUsedAt: string },
  b: { totalViews: number; postCount: number; lastUsedAt: string }
): number {
  if (b.totalViews !== a.totalViews) return b.totalViews - a.totalViews;
  if (b.postCount !== a.postCount) return b.postCount - a.postCount;
  return b.lastUsedAt.localeCompare(a.lastUsedAt);
}

/**
 * Ranks active tags and attaches `isHot` (top view-count tier) and `isNew` (<= 72h).
 * Sort priority: Hot -> New -> General.
 */
export function rankTags(rows: RawTagRow[], nowMs = Date.now()): TagSummary[] {
  const active = rows.filter((row) => row.postCount > 0);

  const hotCandidates = active
    .filter((row) => row.totalViews > 0)
    .slice()
    .sort(compareTagMetrics)
    .slice(0, HOT_TAG_LIMIT);

  const hotIds = new Set(hotCandidates.map((row) => row.id));

  const enriched: TagSummary[] = active.map((row) => {
    const createdMs = Date.parse(row.createdAt);
    const isNew = Number.isFinite(createdMs) && nowMs - createdMs >= 0 && nowMs - createdMs <= NEW_TAG_WINDOW_MS;
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      postCount: row.postCount,
      totalViews: row.totalViews,
      createdAt: row.createdAt,
      lastUsedAt: row.lastUsedAt,
      isHot: hotIds.has(row.id),
      isNew,
    };
  });

  enriched.sort((a, b) => {
    if (a.isHot !== b.isHot) return a.isHot ? -1 : 1;
    if (a.isHot && b.isHot) return compareTagMetrics(a, b);

    if (a.isNew !== b.isNew) return a.isNew ? -1 : 1;
    if (a.isNew && b.isNew) {
      const createdCmp = b.createdAt.localeCompare(a.createdAt);
      if (createdCmp !== 0) return createdCmp;
      return b.totalViews - a.totalViews;
    }

    return compareTagMetrics(a, b);
  });

  return enriched;
}

export async function fetchRankedTags(db: D1Database): Promise<TagSummary[]> {
  const { results } = await db
    .prepare(
      `SELECT
         t.id AS id,
         t.name AS name,
         t.slug AS slug,
         t.created_at AS createdAt,
         COUNT(pt.post_id) AS postCount,
         COALESCE(SUM(p.view_count), 0) AS totalViews,
         MAX(p.created_at) AS lastUsedAt
       FROM tags t
       INNER JOIN post_tags pt ON pt.tag_id = t.id
       INNER JOIN posts p ON p.id = pt.post_id
       GROUP BY t.id
       HAVING COUNT(pt.post_id) > 0`
    )
    .all<RawTagRow>();

  return rankTags(results ?? []);
}

const TAGS_STATS_KV_KEY = 'archive:tags_stats:v1';
const TAGS_STATS_TTL_SECONDS = 300;

export async function getCachedTagsAndStats(
  db: D1Database,
  kv?: KVNamespace,
  waitUntil?: (promise: Promise<unknown>) => void
): Promise<{ tags: TagSummary[]; stats: ArchiveStats }> {
  if (kv) {
    try {
      const cached = await kv.get<{ tags: TagSummary[]; stats: ArchiveStats }>(
        TAGS_STATS_KV_KEY,
        'json'
      );
      if (cached && Array.isArray(cached.tags) && cached.stats) {
        return cached;
      }
    } catch (err) {
      console.warn('tags/stats KV read failed:', err);
    }
  }

  const tags = await fetchRankedTags(db);
  // fetchRankedTags가 이미 활성 태그 목록을 계산하므로 post_tags 중복 COUNT 스캔을 생략한다.
  const stats = await getArchiveStats(db, tags.length);
  const snapshot = { tags, stats };

  if (kv) {
    const put = kv
      .put(TAGS_STATS_KV_KEY, JSON.stringify(snapshot), { expirationTtl: TAGS_STATS_TTL_SECONDS })
      .catch((err) => {
        console.warn('tags/stats KV write failed:', err);
      });
    if (waitUntil) waitUntil(put);
    else await put;
  }

  return snapshot;
}

export function invalidateTagsAndStatsCache(
  kv?: KVNamespace,
  waitUntil?: (promise: Promise<unknown>) => void
): void {
  if (!kv) return;
  const del = kv.delete(TAGS_STATS_KV_KEY).catch((err) => {
    console.warn('tags/stats KV delete failed:', err);
  });
  if (waitUntil) waitUntil(del);
}
