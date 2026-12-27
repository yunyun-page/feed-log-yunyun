import { Hono, type Context } from 'hono';
import type { ExportPayload, PostType } from '../../shared/types.ts';
import type { Env } from '../env.d.ts';
import { scheduleWait } from '../lib/cache.ts';
import { generateOpmlXml } from '../lib/export.ts';
import { listAllPosts, listLinkPostsForOpml, listPosts } from '../lib/posts.ts';
import { generateRssXml } from '../lib/rss.ts';
import { generateSitemapXml } from '../lib/sitemap.ts';
import { getCachedTagsAndStats } from '../lib/tags.ts';
import { getAppConfig } from './public.ts';

export const feedRoutes = new Hono<{ Bindings: Env }>();

feedRoutes.get('/sitemap.xml', async (c) => {
  const cfg = getAppConfig(c.env, c.req.url);
  const { results } = await c.env.DB.prepare(
    `SELECT id, updated_at AS updatedAt FROM posts ORDER BY updated_at DESC, id DESC LIMIT 5000`
  ).all<{ id: string; updatedAt: string }>();
  const xml = generateSitemapXml(results ?? [], cfg.siteOrigin);
  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
    },
  });
});

function parseRssParams(c: { req: { query: (name: string) => string | undefined } }): {
  type: 'all' | PostType;
  tag: string | null;
  limit: number;
} {
  const typeParam = c.req.query('type');
  const type = typeParam === 'note' || typeParam === 'news' ? typeParam : 'all';
  const tagRaw = c.req.query('tag');
  const tag = tagRaw && tagRaw.trim() ? tagRaw.trim().toLowerCase() : null;
  const limitRaw = Number(c.req.query('limit') ?? 30);
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(Math.trunc(limitRaw), 1), 100) : 30;
  return { type, tag, limit };
}

async function buildRssResponse(
  c: Context<{ Bindings: Env }>,
  params: { type: 'all' | PostType; tag: string | null; limit: number; selfPath: string }
): Promise<Response> {
  const cfg = getAppConfig(c.env, c.req.url);
  const { items } = await listPosts(c.env.DB, {
    type: params.type,
    tag: params.tag ?? undefined,
    limit: params.limit,
    includeStats: false,
  });
  const typeLabel = params.type === 'note' ? 'Note' : params.type === 'news' ? 'News' : null;
  const titleParts = ['FeedLog (@yunyun)'];
  if (typeLabel) titleParts.push(typeLabel);
  if (params.tag) titleParts.push(`#${params.tag}`);
  const xml = generateRssXml(items, cfg.siteOrigin, {
    title: titleParts.join(' — '),
    description: `${titleParts.slice(1).join(' · ') || 'Note + News'} 피드 — FeedLog 공개 지식 아카이브`,
    selfPath: params.selfPath,
  });
  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300, stale-while-revalidate=120',
    },
  });
}

feedRoutes.get('/rss.xml', async (c) => {
  const { type, tag, limit } = parseRssParams(c);
  const query = new URLSearchParams();
  if (type !== 'all') query.set('type', type);
  if (tag) query.set('tag', tag);
  if (limit !== 30) query.set('limit', String(limit));
  const qs = query.toString();
  return buildRssResponse(c, {
    type,
    tag,
    limit,
    selfPath: `/rss.xml${qs ? `?${qs}` : ''}`,
  });
});

feedRoutes.get('/tags/:slug/rss.xml', async (c) => {
  const tag = c.req.param('slug').trim().toLowerCase();
  if (!tag) return c.json({ error: '태그가 필요합니다.' }, 400);
  const { limit } = parseRssParams(c);
  return buildRssResponse(c, {
    type: 'all',
    tag,
    limit,
    selfPath: `/tags/${encodeURIComponent(tag)}/rss.xml`,
  });
});

feedRoutes.get('/export.json', async (c) => {
  const cfg = getAppConfig(c.env, c.req.url);
  const [posts, { tags, stats }] = await Promise.all([
    listAllPosts(c.env.DB),
    getCachedTagsAndStats(c.env.DB, c.env.CACHE, (p) => scheduleWait(c, p)),
  ]);
  const exportedAt = posts.reduce<string>((max, post) => {
    const candidate = post.updatedAt || post.createdAt;
    return candidate > max ? candidate : max;
  }, '') || new Date(0).toISOString();
  const payload: ExportPayload = {
    version: 1,
    exportedAt,
    siteOrigin: cfg.siteOrigin,
    stats,
    tags,
    posts,
  };
  const stamp = exportedAt.slice(0, 10).replace(/-/g, '');
  return new Response(JSON.stringify(payload), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="feedlog-export-${stamp}.json"`,
      'Cache-Control': 'public, max-age=300',
    },
  });
});

feedRoutes.get('/export.opml', async (c) => {
  const cfg = getAppConfig(c.env, c.req.url);
  const posts = await listLinkPostsForOpml(c.env.DB);
  const xml = generateOpmlXml(posts, cfg.siteOrigin);
  return new Response(xml, {
    headers: {
      'Content-Type': 'text/x-opml; charset=utf-8',
      'Content-Disposition': 'attachment; filename="feedlog-news.opml"',
      'Cache-Control': 'public, max-age=300',
    },
  });
});
