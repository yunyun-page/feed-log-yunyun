import type {
  ArchiveStats,
  FeedResponse,
  FeedSort,
  PostItem,
  PostMedia,
  PostTagRef,
  PostType,
} from '../../shared/types.ts';
import { normalizeTagList } from './tags.ts';
import { normalizeExternalUrl } from './urlClean.ts';
import { mirrorOgImage } from './mediaMirror.ts';
import { MIRRORED_IMAGE_PREFIX, isMirroredImage } from '../../shared/media.ts';

interface PostRow {
  id: string;
  type: PostType;
  title: string | null;
  body: string;
  linkUrl: string | null;
  linkTitle: string | null;
  linkDescription: string | null;
  linkImage: string | null;
  linkDomain: string | null;
  isPinned: number;
  viewCount: number;
  createdAt: string;
  updatedAt: string;
  matched?: number;
}

export interface SavePostInput {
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
  tags?: string[];
  media?: { id: string; alt?: string }[];
}

export interface SavePostOptions {
  /** 중복 링크(409) 검사를 건너뛴다 (사용자가 명시적으로 확인한 경우) */
  allowDuplicate?: boolean;
  /** 외부 OG 이미지를 R2에 미러링한다 (라우트에서만 활성화, 단위 테스트 기본 비활성) */
  mirrorOgImage?: boolean;
}

export interface ListPostsQuery {
  type?: 'all' | PostType;
  tag?: string;
  q?: string;
  sort?: FeedSort;
  cursor?: string;
  limit?: number;
  /** false면 응답 stats를 0으로 채우고 통계 쿼리를 건너뜀 (호출자가 /api/tags로 별도 조회할 때) */
  includeStats?: boolean;
}

const EMPTY_STATS: ArchiveStats = {
  totalCount: 0,
  noteCount: 0,
  newsCount: 0,
  totalViews: 0,
  tagCount: 0,
};

const HYDRATE_CHUNK_SIZE = 50;
const MAX_SEARCH_TERMS = 8;

export class DuplicateLinkError extends Error {
  duplicatePostId: string;
  constructor(duplicatePostId: string) {
    super('이미 같은 링크의 포스트가 있습니다.');
    this.name = 'DuplicateLinkError';
    this.duplicatePostId = duplicatePostId;
  }
}

export class NotFoundError extends Error {
  constructor(message = '요청한 항목을 찾을 수 없습니다.') {
    super(message);
    this.name = 'NotFoundError';
  }
}

export function generateId(length = 12): string {
  return crypto.randomUUID().replace(/-/g, '').slice(0, length);
}

export function encodeCursor(row: {
  isPinned: number;
  createdAt: string;
  id: string;
  viewCount?: number;
}): string {
  return `${row.isPinned}|${row.createdAt}|${row.id}|${Math.max(0, Math.trunc(row.viewCount ?? 0))}`;
}

export function decodeCursor(
  cursor: string | undefined
): { isPinned: number; createdAt: string; id: string; viewCount: number } | null {
  if (!cursor) return null;
  const parts = cursor.split('|');
  // 기존 3필드 커서(`pinned|createdAt|id`)도 조회순 정렬 전환기 호환을 위해 허용한다.
  if (parts.length !== 3 && parts.length !== 4) return null;
  const isPinned = Number(parts[0]);
  const createdAt = parts[1];
  const id = parts[2];
  const viewCount = parts.length === 4 ? Number(parts[3]) : 0;
  if ((isPinned !== 0 && isPinned !== 1) || !createdAt || !id) return null;
  if (!Number.isFinite(viewCount) || viewCount < 0) return null;
  return { isPinned, createdAt, id, viewCount };
}

function sanitizeFtsToken(token: string): string {
  return token.replace(/["'*^()]/g, '').trim();
}

/** 레거시 단일 그룹 FTS 쿼리 빌더 (기존 호출자·테스트 호환). */
export function buildFtsMatchQuery(raw: string): string | null {
  const tokens = raw
    .trim()
    .split(/\s+/)
    .map(sanitizeFtsToken)
    .filter((t) => t.length >= 1)
    .slice(0, 6);
  if (tokens.length === 0) return null;
  return tokens.map((t) => `"${t}"*`).join(' AND ');
}

export interface ParsedSearchQuery {
  /** OR로 묶인 AND 토큰 그룹 */
  groups: string[][];
  tags: string[];
  type: PostType | null;
}

/**
 * 검색어 연산자 파서: `tag:slug`, `type:note|news`, `OR`(대문자) 그룹을 해석한다.
 * 예: `cloudflare OR workers tag:infra type:note`
 */
export function parseSearchQuery(raw: string): ParsedSearchQuery {
  const tokens = raw.match(/(?:[^\s"]+|"[^"]*")+/g) ?? [];
  const tags: string[] = [];
  let type: PostType | null = null;
  const groups: string[][] = [[]];
  let termCount = 0;

  for (const rawToken of tokens) {
    let token = rawToken.trim();
    if (!token) continue;
    const quoted = token.startsWith('"') && token.endsWith('"') && token.length >= 2;
    if (quoted) token = token.slice(1, -1);
    const lower = token.toLowerCase();

    if (!quoted && lower.startsWith('tag:') && token.length > 4) {
      const slug = token.slice(4).replace(/^#+/, '').trim().toLowerCase();
      if (slug) tags.push(slug);
      continue;
    }
    if (!quoted && (lower === 'type:note' || lower === 'type:news')) {
      type = lower.slice(5) as PostType;
      continue;
    }
    if (!quoted && lower === 'or') {
      if (groups[groups.length - 1].length > 0) groups.push([]);
      continue;
    }
    const clean = sanitizeFtsToken(token);
    if (!clean) continue;
    if (termCount >= MAX_SEARCH_TERMS) continue;
    groups[groups.length - 1].push(clean);
    termCount += 1;
  }

  return {
    groups: groups.filter((group) => group.length > 0),
    tags: [...new Set(tags)].slice(0, 6),
    type,
  };
}

export function buildFtsQuery(groups: string[][]): string | null {
  const parts = groups
    .map((group) =>
      group
        .map(sanitizeFtsToken)
        .filter(Boolean)
        .map((token) => `"${token}"*`)
        .join(' AND ')
    )
    .filter(Boolean);
  if (parts.length === 0) return null;
  if (parts.length === 1) return parts[0];
  return parts.map((part) => `(${part})`).join(' OR ');
}

export async function getArchiveStats(
  db: D1Database,
  precomputedTagCount?: number
): Promise<ArchiveStats> {
  const postStatsPromise = db
    .prepare(
      `SELECT
         COUNT(*) AS totalCount,
         COALESCE(SUM(CASE WHEN type = 'note' THEN 1 ELSE 0 END), 0) AS noteCount,
         COALESCE(SUM(CASE WHEN type = 'news' THEN 1 ELSE 0 END), 0) AS newsCount,
         COALESCE(SUM(view_count), 0) AS totalViews
       FROM posts`
    )
    .first<{ totalCount: number; noteCount: number; newsCount: number; totalViews: number }>();

  const tagCountPromise =
    precomputedTagCount !== undefined
      ? Promise.resolve(precomputedTagCount)
      : db
          .prepare(`SELECT COUNT(DISTINCT tag_id) AS tagCount FROM post_tags`)
          .first<{ tagCount: number }>()
          .then((row) => Number(row?.tagCount ?? 0));

  const [postStats, tagCount] = await Promise.all([postStatsPromise, tagCountPromise]);

  return {
    totalCount: Number(postStats?.totalCount ?? 0),
    noteCount: Number(postStats?.noteCount ?? 0),
    newsCount: Number(postStats?.newsCount ?? 0),
    totalViews: Number(postStats?.totalViews ?? 0),
    tagCount,
  };
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
  return chunks;
}

async function hydratePosts(db: D1Database, rows: PostRow[]): Promise<PostItem[]> {
  if (rows.length === 0) return [];

  const tagsByPost = new Map<string, PostTagRef[]>();
  const mediaByPost = new Map<string, PostMedia[]>();
  const chunks = chunkArray(rows, HYDRATE_CHUNK_SIZE);

  const collectTags = (list: { postId: string; id: number; name: string; slug: string }[]) => {
    for (const row of list) {
      const bucket = tagsByPost.get(row.postId) ?? [];
      bucket.push({ id: row.id, name: row.name, slug: row.slug });
      tagsByPost.set(row.postId, bucket);
    }
  };
  const collectMedia = (list: (PostMedia & { postId: string })[]) => {
    for (const row of list) {
      const bucket = mediaByPost.get(row.postId) ?? [];
      bucket.push({
        id: row.id,
        r2Key: row.r2Key,
        mimeType: row.mimeType,
        sizeBytes: row.sizeBytes,
        alt: row.alt,
        sortOrder: row.sortOrder,
      });
      mediaByPost.set(row.postId, bucket);
    }
  };

  if (chunks.length === 1) {
    const ids = chunks[0].map((r) => r.id);
    const placeholders = ids.map(() => '?').join(',');
    const [tagResult, mediaResult] = await Promise.all([
      db
        .prepare(
          `SELECT pt.post_id AS postId, t.id AS id, t.name AS name, t.slug AS slug
           FROM post_tags pt
           INNER JOIN tags t ON t.id = pt.tag_id
           WHERE pt.post_id IN (${placeholders})
           ORDER BY t.id ASC`
        )
        .bind(...ids)
        .all<{ postId: string; id: number; name: string; slug: string }>(),
      db
        .prepare(
          `SELECT id, post_id AS postId, r2_key AS r2Key, mime_type AS mimeType,
                  size_bytes AS sizeBytes, alt, sort_order AS sortOrder
           FROM post_media
           WHERE post_id IN (${placeholders})
           ORDER BY sort_order ASC, created_at ASC`
        )
        .bind(...ids)
        .all<PostMedia & { postId: string }>(),
    ]);
    collectTags(tagResult.results ?? []);
    collectMedia(mediaResult.results ?? []);
  } else {
    // 다중 청크 조회(예: /export.json)는 단일 db.batch()로 RTT를 1회로 압축한다.
    const statements: D1PreparedStatement[] = [];
    for (const chunk of chunks) {
      const ids = chunk.map((r) => r.id);
      const placeholders = ids.map(() => '?').join(',');
      statements.push(
        db
          .prepare(
            `SELECT pt.post_id AS postId, t.id AS id, t.name AS name, t.slug AS slug
             FROM post_tags pt
             INNER JOIN tags t ON t.id = pt.tag_id
             WHERE pt.post_id IN (${placeholders})
             ORDER BY t.id ASC`
          )
          .bind(...ids),
        db
          .prepare(
            `SELECT id, post_id AS postId, r2_key AS r2Key, mime_type AS mimeType,
                    size_bytes AS sizeBytes, alt, sort_order AS sortOrder
             FROM post_media
             WHERE post_id IN (${placeholders})
             ORDER BY sort_order ASC, created_at ASC`
          )
          .bind(...ids)
      );
    }
    const results = await db.batch(statements);
    for (let i = 0; i < chunks.length; i++) {
      const tagRows = (results[i * 2]?.results ?? []) as {
        postId: string;
        id: number;
        name: string;
        slug: string;
      }[];
      const mediaRows = (results[i * 2 + 1]?.results ?? []) as (PostMedia & { postId: string })[];
      collectTags(tagRows);
      collectMedia(mediaRows);
    }
  }

  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    linkUrl: row.linkUrl,
    linkTitle: row.linkTitle,
    linkDescription: row.linkDescription,
    linkImage: row.linkImage,
    linkDomain: row.linkDomain,
    isPinned: row.isPinned === 1,
    viewCount: Number(row.viewCount ?? 0),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    tags: tagsByPost.get(row.id) ?? [],
    media: mediaByPost.get(row.id) ?? [],
  }));
}

const POST_SELECT_COLUMNS = `id, type, title, body,
  link_url AS linkUrl, link_title AS linkTitle, link_description AS linkDescription,
  link_image AS linkImage, link_domain AS linkDomain,
  is_pinned AS isPinned, view_count AS viewCount,
  created_at AS createdAt, updated_at AS updatedAt`;

export async function getPostById(db: D1Database, id: string): Promise<PostItem | null> {
  const row = await db
    .prepare(`SELECT ${POST_SELECT_COLUMNS} FROM posts WHERE id = ?`)
    .bind(id)
    .first<PostRow>();

  if (!row) return null;
  const [item] = await hydratePosts(db, [row]);
  return item ?? null;
}

/** A4: 북마크 저장함 등에서 N개 상세를 한 번에 조회한다 (요청 순서 유지). */
export async function getPostsByIds(db: D1Database, ids: string[]): Promise<PostItem[]> {
  const unique = [...new Set(ids.filter((id) => typeof id === 'string' && id.length > 0))];
  if (unique.length === 0) return [];
  const chunks = chunkArray(unique, HYDRATE_CHUNK_SIZE);
  const rows: PostRow[] = [];
  if (chunks.length === 1) {
    const placeholders = chunks[0].map(() => '?').join(',');
    const { results } = await db
      .prepare(`SELECT ${POST_SELECT_COLUMNS} FROM posts WHERE id IN (${placeholders})`)
      .bind(...chunks[0])
      .all<PostRow>();
    rows.push(...(results ?? []));
  } else {
    const statements = chunks.map((chunk) => {
      const placeholders = chunk.map(() => '?').join(',');
      return db
        .prepare(`SELECT ${POST_SELECT_COLUMNS} FROM posts WHERE id IN (${placeholders})`)
        .bind(...chunk);
    });
    const batchResults = await db.batch(statements);
    for (const res of batchResults) {
      rows.push(...((res?.results ?? []) as PostRow[]));
    }
  }
  const items = await hydratePosts(db, rows);
  const byId = new Map(items.map((item) => [item.id, item]));
  return unique.map((id) => byId.get(id)).filter((item): item is PostItem => Boolean(item));
}

/** OPML 내보내기 전용 단일 쿼리 (본문·태그·미디어 하이드레이션 생략). */
export async function listLinkPostsForOpml(
  db: D1Database,
  limit = 5000
): Promise<
  Pick<PostItem, 'id' | 'title' | 'linkUrl' | 'linkTitle' | 'linkDomain' | 'createdAt'>[]
> {
  const { results } = await db
    .prepare(
      `SELECT id, title, link_url AS linkUrl, link_title AS linkTitle,
              link_domain AS linkDomain, created_at AS createdAt
       FROM posts
       WHERE link_url IS NOT NULL
       ORDER BY created_at DESC, id DESC
       LIMIT ?`
    )
    .bind(limit)
    .all<Pick<PostItem, 'id' | 'title' | 'linkUrl' | 'linkTitle' | 'linkDomain' | 'createdAt'>>();
  return results ?? [];
}

/** B1: Export용 전체 게시물 조회 (하이드레이션은 50개 단위로 나눠 D1 파라미터 한도 회피). */
export async function listAllPosts(db: D1Database, limit = 5000): Promise<PostItem[]> {
  const { results } = await db
    .prepare(`SELECT ${POST_SELECT_COLUMNS} FROM posts ORDER BY created_at DESC, id DESC LIMIT ?`)
    .bind(limit)
    .all<PostRow>();
  return hydratePosts(db, results ?? []);
}

function buildKeysetCursorClause(
  colExpr: string,
  primaryVal: number,
  cursor: { createdAt: string; id: string }
): { clause: string; params: unknown[] } {
  return {
    clause: `(
      ${colExpr} < ?
      OR (${colExpr} = ? AND p.created_at < ?)
      OR (${colExpr} = ? AND p.created_at = ? AND p.id < ?)
    )`,
    params: [primaryVal, primaryVal, cursor.createdAt, primaryVal, cursor.createdAt, cursor.id],
  };
}

export async function listPosts(db: D1Database, query: ListPostsQuery): Promise<FeedResponse> {
  const rawLimit = query.limit ?? 20;
  const limit = Number.isFinite(rawLimit)
    ? Math.min(Math.max(Math.trunc(rawLimit), 1), 50)
    : 20;
  const baseWhere: string[] = [];
  const baseParams: unknown[] = [];

  const q = query.q?.trim() ?? '';
  const parsedSearch = q ? parseSearchQuery(q) : { groups: [], tags: [], type: null };
  const explicitType = query.type === 'note' || query.type === 'news' ? query.type : null;

  if (explicitType && parsedSearch.type && explicitType !== parsedSearch.type) {
    baseWhere.push('0 = 1');
  } else {
    const effectiveType = explicitType ?? parsedSearch.type;
    if (effectiveType) {
      baseWhere.push('p.type = ?');
      baseParams.push(effectiveType);
    }
  }

  const tagFilters: string[] = [];
  if (query.tag && query.tag.trim()) tagFilters.push(query.tag.trim().toLowerCase());
  tagFilters.push(...parsedSearch.tags);
  for (const tagSlug of new Set(tagFilters)) {
    baseWhere.push(
      `EXISTS (
         SELECT 1 FROM post_tags pt
         INNER JOIN tags t ON t.id = pt.tag_id
         WHERE pt.post_id = p.id AND t.slug = ?
       )`
    );
    baseParams.push(tagSlug);
  }

  const cursor = decodeCursor(query.cursor);
  const ftsQuery = parsedSearch.groups.length > 0 ? buildFtsQuery(parsedSearch.groups) : null;
  const sort: FeedSort =
    query.sort === 'views'
      ? 'views'
      : query.sort === 'relevance' && ftsQuery
        ? 'relevance'
        : 'latest';

  const statsPromise =
    query.includeStats === false ? Promise.resolve(EMPTY_STATS) : getArchiveStats(db);

  // 2단계 검색 최적화: relevance 정렬 + FTS 매칭 구간에서는 먼저 FTS5 INNER JOIN으로
  // 풀테이블 OR LIKE 스캔 없이 한 페이지가 가득 차는지 확인한다.
  if (sort === 'relevance' && ftsQuery && (!cursor || cursor.isPinned === 1)) {
    const ftsWhere = [...baseWhere];
    const ftsParams: unknown[] = [ftsQuery, ...baseParams];
    if (cursor) {
      ftsWhere.push('(p.created_at < ? OR (p.created_at = ? AND p.id < ?))');
      ftsParams.push(cursor.createdAt, cursor.createdAt, cursor.id);
    }
    const ftsWhereSql = ftsWhere.length > 0 ? `WHERE ${ftsWhere.join(' AND ')}` : '';
    const ftsSql = `
      WITH matched AS (SELECT DISTINCT post_id FROM posts_fts WHERE posts_fts MATCH ?)
      SELECT p.id, p.type, p.title, p.body,
             p.link_url AS linkUrl, p.link_title AS linkTitle, p.link_description AS linkDescription,
             p.link_image AS linkImage, p.link_domain AS linkDomain,
             p.is_pinned AS isPinned, p.view_count AS viewCount,
             p.created_at AS createdAt, p.updated_at AS updatedAt, 1 AS matched
      FROM posts p
      INNER JOIN matched m ON m.post_id = p.id
      ${ftsWhereSql}
      ORDER BY p.created_at DESC, p.id DESC
      LIMIT ?
    `;
    const ftsRes = await db.prepare(ftsSql).bind(...ftsParams, limit + 1).all<PostRow>();
    const ftsRows = ftsRes.results ?? [];
    if (ftsRows.length > limit) {
      const pageRows = ftsRows.slice(0, limit);
      const [items, stats] = await Promise.all([hydratePosts(db, pageRows), statsPromise]);
      const lastRow = pageRows[pageRows.length - 1];
      return {
        items,
        nextCursor: lastRow ? encodeCursor({ ...lastRow, isPinned: 1 }) : null,
        stats,
      };
    }
  }

  const where = [...baseWhere];
  const params = [...baseParams];
  if (parsedSearch.groups.length > 0) {
    const likePatterns: string[] = [];
    const likeClauses: string[] = [];
    for (const group of parsedSearch.groups) {
      const perTermClauses: string[] = [];
      for (const term of group) {
        const pattern = `%${term.replace(/[%_]/g, '\\$&')}%`;
        likePatterns.push(pattern, pattern, pattern, pattern);
        perTermClauses.push(
          `(COALESCE(p.title, '') LIKE ? ESCAPE '\\' OR p.body LIKE ? ESCAPE '\\' OR COALESCE(p.link_title, '') LIKE ? ESCAPE '\\' OR COALESCE(p.link_domain, '') LIKE ? ESCAPE '\\')`
        );
      }
      if (perTermClauses.length > 0) likeClauses.push(`(${perTermClauses.join(' AND ')})`);
    }

    const orParts: string[] = [];
    if (ftsQuery) orParts.push('p.id IN (SELECT post_id FROM matched)');
    if (likeClauses.length > 0) orParts.push(...likeClauses);
    if (orParts.length > 0) {
      where.push(`(${orParts.join(' OR ')})`);
      params.push(...likePatterns);
    }
  }

  if (cursor) {
    const cursorDef =
      sort === 'views'
        ? buildKeysetCursorClause('p.view_count', cursor.viewCount, cursor)
        : sort === 'relevance'
          ? buildKeysetCursorClause(
              '(CASE WHEN p.id IN (SELECT post_id FROM matched) THEN 1 ELSE 0 END)',
              cursor.isPinned,
              cursor
            )
          : buildKeysetCursorClause('p.is_pinned', cursor.isPinned, cursor);
    where.push(cursorDef.clause);
    params.push(...cursorDef.params);
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const matchedSelect =
    sort === 'relevance' ? `, CASE WHEN p.id IN (SELECT post_id FROM matched) THEN 1 ELSE 0 END AS matched` : '';
  // 조회순은 고정 게시물 우선순위를 벗어나 조회수 자체를 정렬 키로 삼는다.
  const orderBy =
    sort === 'views'
      ? 'p.view_count DESC, p.created_at DESC, p.id DESC'
      : sort === 'relevance'
        ? 'matched DESC, p.created_at DESC, p.id DESC'
        : 'p.is_pinned DESC, p.created_at DESC, p.id DESC';
  const cte = ftsQuery ? `WITH matched AS (SELECT post_id FROM posts_fts WHERE posts_fts MATCH ?)` : '';
  const sql = `
    ${cte}
    SELECT p.id, p.type, p.title, p.body,
           p.link_url AS linkUrl, p.link_title AS linkTitle, p.link_description AS linkDescription,
           p.link_image AS linkImage, p.link_domain AS linkDomain,
           p.is_pinned AS isPinned, p.view_count AS viewCount,
           p.created_at AS createdAt, p.updated_at AS updatedAt${matchedSelect}
    FROM posts p
    ${whereSql}
    ORDER BY ${orderBy}
    LIMIT ?
  `;

  const bindParams = ftsQuery ? [ftsQuery, ...params, limit + 1] : [...params, limit + 1];
  const [{ results }, stats] = await Promise.all([
    db.prepare(sql).bind(...bindParams).all<PostRow>(),
    statsPromise,
  ]);

  const rows = results ?? [];
  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const items = await hydratePosts(db, pageRows);
  const lastRow = pageRows[pageRows.length - 1];

  return {
    items,
    nextCursor:
      hasMore && lastRow
        ? encodeCursor(
            sort === 'relevance'
              ? { ...lastRow, isPinned: Number(lastRow.matched ?? 0) }
              : lastRow
          )
        : null,
    stats,
  };
}

export async function savePost(
  db: D1Database,
  bucket: R2Bucket,
  input: SavePostInput,
  existingId?: string,
  options: SavePostOptions = {}
): Promise<PostItem> {
  const nowIso = new Date().toISOString();
  const postId = existingId ?? generateId(12);
  const title = input.title?.trim() ? input.title.trim().slice(0, 200) : null;
  const body = input.body.trim();
  const linkUrl = input.linkUrl?.trim() ? normalizeExternalUrl(input.linkUrl) : null;
  const linkTitle = input.linkTitle?.trim() || null;
  const linkDescription = input.linkDescription?.trim() || null;
  let linkImage = input.linkImage?.trim() || null;
  // linkDomain은 항상 linkUrl에서 도출한다 (저장 시점에도 위조·스테일 값 차단).
  let linkDomain: string | null = null;
  if (linkUrl) {
    try {
      linkDomain = new URL(linkUrl).hostname.replace(/^www\./, '') || null;
    } catch {
      linkDomain = null;
    }
  }

  const isPinned = input.isPinned ? 1 : 0;

  let existingRow: { id: string; linkImage: string | null } | null = null;
  if (existingId) {
    existingRow = await db
      .prepare(`SELECT id, link_image AS linkImage FROM posts WHERE id = ?`)
      .bind(existingId)
      .first<{ id: string; linkImage: string | null }>();
    if (!existingRow) {
      throw new NotFoundError('수정할 포스트를 찾을 수 없습니다.');
    }
  }

  const allowDuplicate = Boolean(options.allowDuplicate ?? input.allowDuplicate);
  if (linkUrl && !allowDuplicate) {
    const rawInputUrl = input.linkUrl?.trim() ?? linkUrl;
    const duplicate = await db
      .prepare(
        `SELECT id FROM posts
         WHERE (link_url = ? OR link_url = ?) AND id != ?
         LIMIT 1`
      )
      .bind(linkUrl, rawInputUrl, existingId ?? '')
      .first<{ id: string }>();
    if (duplicate) {
      throw new DuplicateLinkError(duplicate.id);
    }
  }

  if (options.mirrorOgImage && linkImage && !isMirroredImage(linkImage)) {
    linkImage = await mirrorOgImage(bucket, postId, linkImage);
  }

  const normalizedTags = normalizeTagList(input.tags ?? []);
  const incomingMedia = (input.media ?? []).slice(0, 4);
  const incomingIds = new Set(incomingMedia.map((m) => m.id));

  const removedMedia: { id: string; r2Key: string }[] = [];
  if (existingId) {
    const { results: currentMedia } = await db
      .prepare(`SELECT id, r2_key AS r2Key FROM post_media WHERE post_id = ?`)
      .bind(postId)
      .all<{ id: string; r2Key: string }>();
    for (const media of currentMedia ?? []) {
      if (!incomingIds.has(media.id)) removedMedia.push(media);
    }
  }

  const statements: D1PreparedStatement[] = [];
  if (existingId) {
    statements.push(
      db
        .prepare(
          `UPDATE posts
           SET type = ?, title = ?, body = ?,
               link_url = ?, link_title = ?, link_description = ?, link_image = ?, link_domain = ?,
               is_pinned = ?, updated_at = ?
           WHERE id = ?`
        )
        .bind(
          input.type,
          title,
          body,
          linkUrl,
          linkTitle,
          linkDescription,
          linkImage,
          linkDomain,
          isPinned,
          nowIso,
          existingId
        )
    );
  } else {
    statements.push(
      db
        .prepare(
          `INSERT INTO posts (
             id, type, title, body,
             link_url, link_title, link_description, link_image, link_domain,
             is_pinned, view_count, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
        )
        .bind(
          postId,
          input.type,
          title,
          body,
          linkUrl,
          linkTitle,
          linkDescription,
          linkImage,
          linkDomain,
          isPinned,
          nowIso,
          nowIso
        )
    );
  }

  // 태그·FTS·미디어를 하나의 D1 batch(트랜잭션)로 원자화한다.
  statements.push(db.prepare(`DELETE FROM post_tags WHERE post_id = ?`).bind(postId));
  for (const tag of normalizedTags) {
    statements.push(
      db
        .prepare(`INSERT OR IGNORE INTO tags (name, slug, created_at) VALUES (?, ?, ?)`)
        .bind(tag.name, tag.slug, nowIso)
    );
  }
  if (normalizedTags.length > 0) {
    const slugPlaceholders = normalizedTags.map(() => '?').join(',');
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO post_tags (post_id, tag_id)
           SELECT ?, id FROM tags WHERE slug IN (${slugPlaceholders})`
        )
        .bind(postId, ...normalizedTags.map((tag) => tag.slug))
    );
  }

  const tagsText = normalizedTags.map((t) => `${t.name} ${t.slug}`).join(' ');
  statements.push(db.prepare(`DELETE FROM posts_fts WHERE post_id = ?`).bind(postId));
  statements.push(
    db
      .prepare(
        `INSERT INTO posts_fts (post_id, title, body, link_title, link_domain, tags_text)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .bind(postId, title ?? '', body, linkTitle ?? '', linkDomain ?? '', tagsText)
  );

  for (const media of removedMedia) {
    statements.push(db.prepare(`DELETE FROM post_media WHERE id = ?`).bind(media.id));
  }
  for (let i = 0; i < incomingMedia.length; i++) {
    const item = incomingMedia[i];
    statements.push(
      db
        .prepare(
          `UPDATE post_media
           SET post_id = ?, sort_order = ?, alt = ?
           WHERE id = ? AND (post_id IS NULL OR post_id = ?)`
        )
        .bind(postId, i, (item.alt ?? '').slice(0, 180), item.id, postId)
    );
  }

  await db.batch(statements);

  if (removedMedia.length > 0) {
    await bucket.delete(removedMedia.map((m) => m.r2Key)).catch((err) => {
      console.warn('savePost removedMedia R2 delete failed:', err);
    });
  }
  const oldMirroredImage = existingRow?.linkImage;
  if (
    oldMirroredImage &&
    oldMirroredImage.startsWith(MIRRORED_IMAGE_PREFIX) &&
    oldMirroredImage !== linkImage
  ) {
    await bucket
      .delete(oldMirroredImage.slice(MIRRORED_IMAGE_PREFIX.length))
      .catch((err) => {
        console.warn('savePost old OG R2 delete failed:', err);
      });
  }

  const saved = await getPostById(db, postId);
  if (!saved) {
    throw new Error('저장된 포스트를 불러오지 못했습니다.');
  }
  return saved;
}

export async function togglePostPin(db: D1Database, postId: string): Promise<PostItem | null> {
  const updated = await db
    .prepare(
      `UPDATE posts SET is_pinned = 1 - is_pinned, updated_at = ?
       WHERE id = ?
       RETURNING id`
    )
    .bind(new Date().toISOString(), postId)
    .first<{ id: string }>();
  if (!updated) return null;
  return getPostById(db, postId);
}

export async function deletePost(db: D1Database, bucket: R2Bucket, postId: string): Promise<boolean> {
  const existing = await db
    .prepare(`SELECT id, link_image AS linkImage FROM posts WHERE id = ?`)
    .bind(postId)
    .first<{ id: string; linkImage: string | null }>();
  if (!existing) return false;

  const { results: mediaRows } = await db
    .prepare(`SELECT r2_key AS r2Key FROM post_media WHERE post_id = ?`)
    .bind(postId)
    .all<{ r2Key: string }>();

  const keysToDelete = (mediaRows ?? []).map((m) => m.r2Key);
  if (existing.linkImage?.startsWith(MIRRORED_IMAGE_PREFIX)) {
    keysToDelete.push(existing.linkImage.slice(MIRRORED_IMAGE_PREFIX.length));
  }
  if (keysToDelete.length > 0) {
    await bucket.delete(keysToDelete).catch((err) => {
      console.warn('deletePost R2 delete failed:', err);
    });
  }

  // FK CASCADE 여부와 무관하게 자식 행을 명시적으로 정리 (고아 행 방지)
  await db.batch([
    db.prepare(`DELETE FROM bookmarks WHERE post_id = ?`).bind(postId),
    db.prepare(`DELETE FROM post_tags WHERE post_id = ?`).bind(postId),
    db.prepare(`DELETE FROM post_media WHERE post_id = ?`).bind(postId),
    db.prepare(`DELETE FROM posts_fts WHERE post_id = ?`).bind(postId),
    db.prepare(`DELETE FROM post_view_dedupe WHERE post_id = ?`).bind(postId),
    db.prepare(`DELETE FROM posts WHERE id = ?`).bind(postId),
  ]);
  return true;
}

export async function incrementPostView(db: D1Database, postId: string): Promise<number | null> {
  const row = await db
    .prepare(`UPDATE posts SET view_count = view_count + 1 WHERE id = ? RETURNING view_count AS viewCount`)
    .bind(postId)
    .first<{ viewCount: number }>();
  return row ? Number(row.viewCount) : null;
}

/** C3: (post_id, day, visitor_hash) 유니크 키로 일일 고유 조회만 집계한다. */
export async function recordDailyView(
  db: D1Database,
  postId: string,
  day: string,
  visitorHash: string
): Promise<{ viewCount: number; counted: boolean } | null> {
  const insert = await db
    .prepare(
      `INSERT OR IGNORE INTO post_view_dedupe (post_id, day, visitor_hash)
       SELECT ?, ?, ?
       WHERE EXISTS (SELECT 1 FROM posts WHERE id = ?)`
    )
    .bind(postId, day, visitorHash, postId)
    .run();
  const inserted = Number(insert.meta?.changes ?? 0) > 0;

  if (inserted) {
    const viewCount = await incrementPostView(db, postId);
    if (viewCount === null) return null;
    return { viewCount, counted: true };
  }

  const row = await db
    .prepare(`SELECT view_count AS viewCount FROM posts WHERE id = ?`)
    .bind(postId)
    .first<{ viewCount: number }>();
  if (!row) return null;
  return { viewCount: Number(row.viewCount), counted: false };
}

let lastPrunedViewDay = '';

/** 격리 인스턴스당 하루 1회만 7일 이전 중복 방지 행을 정리한다 (idx_view_dedupe_day 활용). */
export async function pruneOldViewDedupe(db: D1Database, currentDay: string): Promise<void> {
  if (lastPrunedViewDay === currentDay) return;
  const parsed = Date.parse(`${currentDay}T00:00:00.000Z`);
  if (!Number.isFinite(parsed)) return;
  const cutoffDay = new Date(parsed - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  try {
    await db.prepare(`DELETE FROM post_view_dedupe WHERE day < ?`).bind(cutoffDay).run();
    lastPrunedViewDay = currentDay;
  } catch (err) {
    console.warn('pruneOldViewDedupe failed:', err);
  }
}
