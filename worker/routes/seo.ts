import { Hono } from 'hono';
import type { BootstrapData, FeedSort, PostType } from '../../shared/types.ts';
import { buildMediaUrl, resolveLinkImageUrl } from '../../shared/media.ts';
import type { Env } from '../env.d.ts';
import { parseCookieHeader } from '../lib/auth.ts';
import { scheduleWait } from '../lib/cache.ts';
import { escapeXml } from '../lib/escape.ts';
import { getPostById, listPosts } from '../lib/posts.ts';
import { getCachedTagsAndStats } from '../lib/tags.ts';
import { getAppConfig } from './public.ts';

export const seoRoutes = new Hono<{ Bindings: Env }>();

function safeJsonForHtml(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function injectBootstrapHtml(html: string, data: BootstrapData): string {
  const template = `<template id="bootstrap-data">${safeJsonForHtml(data)}</template>`;
  if (html.includes('</body>')) return html.replace('</body>', `${template}</body>`);
  return `${html}${template}`;
}

function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlAttr(value: string): string {
  return escapeHtmlText(value).replace(/"/g, '&quot;');
}

interface HomeMetaOverride {
  title: string | null;
  canonical: string | null;
  noindex: boolean;
}

/** HTMLRewriter를 사용할 수 없는 환경(테스트 등)에서 홈 메타를 문자열 치환으로 주입한다. */
function applyHomeMetaFallback(html: string, meta: HomeMetaOverride): string {
  let out = html;
  if (meta.title) {
    const escText = escapeHtmlText(meta.title);
    const escAttr = escapeHtmlAttr(meta.title);
    out = out.replace(/<title>[^<]*<\/title>/, `<title>${escText}</title>`);
    out = out.replace(
      /(<meta property="og:title" content=")[^"]*(")/,
      `$1${escAttr}$2`
    );
    out = out.replace(
      /(<meta name="twitter:title" content=")[^"]*(")/,
      `$1${escAttr}$2`
    );
  }
  if (meta.canonical) {
    const escAttr = escapeHtmlAttr(meta.canonical);
    out = out.replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${escAttr}$2`);
    out = out.replace(/(<meta property="og:url" content=")[^"]*(")/, `$1${escAttr}$2`);
  }
  if (meta.noindex) {
    out = out.replace('</head>', '<meta name="robots" content="noindex,follow"></head>');
  }
  return out;
}

function injectNoindexFallback(html: string): string {
  return html.replace('</head>', '<meta name="robots" content="noindex"></head>');
}

function getSessionHints(cookieHeader: string | undefined): {
  isAnonymous: boolean;
  hints: Pick<BootstrapData, 'auth' | 'hasDevice'>;
} {
  const cookies = parseCookieHeader(cookieHeader);
  const hasSession = 'feedlog_session' in cookies;
  const hasDevice = 'feedlog_device' in cookies;
  const isAnonymous = !hasSession && !hasDevice;
  return {
    isAnonymous,
    hints: {
      ...(hasSession ? {} : { auth: { isAdmin: false } }),
      ...(hasDevice ? {} : { hasDevice: false }),
    },
  };
}

function withCacheControl(res: Response, cacheControl: string): Response {
  const headers = new Headers(res.headers);
  headers.set('Cache-Control', cacheControl);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

seoRoutes.get('/', async (c) => {
  const url = new URL(c.req.url);
  const typeParam = url.searchParams.get('type');
  const type: 'all' | PostType = typeParam === 'note' || typeParam === 'news' ? typeParam : 'all';
  const tag = url.searchParams.get('tag') ?? undefined;
  const q = url.searchParams.get('q') ?? undefined;
  const sortParam = url.searchParams.get('sort');
  const sort: FeedSort =
    sortParam === 'views' || sortParam === 'relevance' ? sortParam : 'latest';
  const { isAnonymous, hints } = getSessionHints(c.req.header('cookie'));
  const cacheControl =
    isAnonymous && url.search === ''
      ? 'public, max-age=30, stale-while-revalidate=60'
      : 'private, no-store';

  const config = getAppConfig(c.env, c.req.url);
  const assetPromise = c.env.ASSETS.fetch(new Request(new URL('/', c.req.url).toString(), c.req.raw));

  try {
    const [assetRes, feed, { tags, stats }] = await Promise.all([
      assetPromise,
      listPosts(c.env.DB, { type, tag, q, sort, limit: 20, includeStats: false }),
      getCachedTagsAndStats(c.env.DB, c.env.CACHE, (p) => scheduleWait(c, p)),
    ]);
    if (!(assetRes.headers.get('content-type') ?? '').includes('text/html')) {
      return assetRes;
    }

    const data: BootstrapData = {
      config,
      feed: { ...feed, stats },
      tags,
      stats,
      ...hints,
    };

    // w5: 필터/검색 URL의 메타. `?q=` 검색은 색인에서 제외(noindex,follow),
    // type/tag 필터는 제목·og:title·canonical을 필터 URL 기준으로 맞춘다.
    const isSearch = Boolean(q && q.trim());
    const hasFilterContext = type !== 'all' || Boolean(tag) || isSearch;
    const filterLabel =
      type === 'note'
        ? 'Note'
        : type === 'news'
          ? 'News'
          : null;
    const metaTitle = isSearch
      ? `검색: ${q} — FeedLog`
      : tag && filterLabel
        ? `${filterLabel} · #${tag} — FeedLog`
        : tag
          ? `#${tag} — FeedLog`
          : filterLabel
            ? `${filterLabel} — FeedLog`
            : null;
    const canonical =
      hasFilterContext ? `${config.siteOrigin}${url.pathname}${url.search}` : null;
    const homeMeta: HomeMetaOverride = {
      title: metaTitle,
      canonical,
      noindex: isSearch,
    };

    let output: Response;
    if (typeof HTMLRewriter === 'undefined') {
      const html = applyHomeMetaFallback(
        injectBootstrapHtml(await assetRes.text(), data),
        homeMeta
      );
      output = new Response(html, { status: assetRes.status, headers: assetRes.headers });
    } else {
      const rewriter = new HTMLRewriter().on('body', {
        element(el) {
          el.append(`<template id="bootstrap-data">${safeJsonForHtml(data)}</template>`, {
            html: true,
          });
        },
      });
      if (metaTitle) {
        rewriter.on('title', {
          element(el) {
            el.setInnerContent(metaTitle);
          },
        });
        rewriter.on('meta[property="og:title"], meta[name="twitter:title"]', {
          element(el) {
            el.setAttribute('content', metaTitle);
          },
        });
      }
      if (canonical) {
        rewriter.on('meta[property="og:url"]', {
          element(el) {
            el.setAttribute('content', canonical);
          },
        });
        rewriter.on('link[rel="canonical"]', {
          element(el) {
            el.setAttribute('href', canonical);
          },
        });
      }
      if (isSearch) {
        rewriter.on('head', {
          element(el) {
            el.append('<meta name="robots" content="noindex,follow">', { html: true });
          },
        });
      }
      output = rewriter.transform(assetRes);
    }
    return withCacheControl(output, cacheControl);
  } catch (err) {
    console.error(err);
    return assetPromise;
  }
});

seoRoutes.get('/p/:id', async (c) => {
  const { isAnonymous, hints } = getSessionHints(c.req.header('cookie'));
  const [assetRes, post] = await Promise.all([
    c.env.ASSETS.fetch(new Request(new URL('/', c.req.url).toString(), c.req.raw)),
    getPostById(c.env.DB, c.req.param('id')),
  ]);
  if (!post) {
    // 소프트 404 방지: 본문은 SPA 셸을 유지하되 상태 코드는 404로 반환하고 색인에서 제외한다.
    const notFoundHeaders = new Headers(assetRes.headers);
    notFoundHeaders.delete('content-length');
    notFoundHeaders.set('Cache-Control', 'private, no-store');
    if (typeof HTMLRewriter === 'undefined') {
      const html = injectNoindexFallback(await assetRes.text());
      return new Response(html, { status: 404, headers: notFoundHeaders });
    }
    const transformed404 = new HTMLRewriter()
      .on('head', {
        element(el) {
          el.append('<meta name="robots" content="noindex">', { html: true });
        },
      })
      .transform(assetRes);
    return new Response(transformed404.body, { status: 404, headers: notFoundHeaders });
  }

  const cfg = getAppConfig(c.env, c.req.url);
  const pageTitle = post.title
    ? `${post.title} — FeedLog`
    : post.linkTitle
      ? `${post.linkTitle} — FeedLog`
      : `FeedLog (${post.type === 'note' ? 'Note' : 'News'})`;

  const description = [...(post.body || post.linkDescription || '').replace(/\s+/g, ' ').trim()]
    .slice(0, 180)
    .join('');
  const firstMedia = post.media[0];
  // B5: 첨부/OG 이미지가 없으면 게시물별 동적 SVG 공유 카드(/og/:id.svg)를 사용한다.
  const ogImage = firstMedia
    ? buildMediaUrl(firstMedia.r2Key, firstMedia.mimeType, 'feed', cfg.mediaOrigin)
    : resolveLinkImageUrl(post.linkImage, cfg.mediaOrigin, 'full') ||
      `${cfg.siteOrigin}/og/${post.id}.svg`;
  const canonicalUrl = `${cfg.siteOrigin}/p/${post.id}`;
  // w5: og:image로 사용하는 실제 리소스 형식에 맞춰 og:image:type을 보정한다.
  const ogImageType = /\.svg(\?|$)/i.test(ogImage)
    ? 'image/svg+xml'
    : /\.jpe?g(\?|$)/i.test(ogImage)
      ? 'image/jpeg'
      : /\.webp(\?|$)/i.test(ogImage)
        ? 'image/webp'
        : /\.png(\?|$)/i.test(ogImage)
          ? 'image/png'
          : firstMedia?.mimeType || 'image/png';
  const bootstrap: BootstrapData = { config: cfg, post, ...hints };
  const cacheControl = isAnonymous
    ? 'public, max-age=60, stale-while-revalidate=120'
    : 'private, no-store';

  if (typeof HTMLRewriter === 'undefined') {
    const html = injectBootstrapHtml(await assetRes.text(), bootstrap);
    return withCacheControl(
      new Response(html, { status: assetRes.status, headers: assetRes.headers }),
      cacheControl
    );
  }

  // HTMLRewriter는 setAttribute/setInnerContent(기본 텍스트 모드) 값을 직렬화 시 이스케이프하므로
  // 사전 이스케이프하면 이중 인코딩(& → &amp;amp;)이 발생한다. 원본 값을 그대로 전달한다.
  const transformed = new HTMLRewriter()
    .on('title', {
      element(el) {
        el.setInnerContent(pageTitle);
      },
    })
    .on('meta[property="og:title"], meta[name="twitter:title"]', {
      element(el) {
        el.setAttribute('content', pageTitle);
      },
    })
    .on('meta[property="og:description"], meta[name="description"], meta[name="twitter:description"]', {
      element(el) {
        el.setAttribute('content', description);
      },
    })
    .on('meta[property="og:url"]', {
      element(el) {
        el.setAttribute('content', canonicalUrl);
      },
    })
    .on('meta[property="og:image"], meta[name="twitter:image"]', {
      element(el) {
        el.setAttribute('content', ogImage);
      },
    })
    .on('meta[property="og:image:type"]', {
      element(el) {
        el.setAttribute('content', ogImageType);
      },
    })
    .on('link[rel="canonical"]', {
      element(el) {
        el.setAttribute('href', canonicalUrl);
      },
    })
    .on('body', {
      element(el) {
        el.append(
          `<template id="bootstrap-data">${safeJsonForHtml(bootstrap)}</template>`,
          { html: true }
        );
      },
    })
    .transform(assetRes);

  return withCacheControl(transformed, cacheControl);
});

/** B5: 게시물별 동적 공유 카드 (1200×630 SVG) */
seoRoutes.get('/og/:id{[^/]+\\.svg}', async (c) => {
  // Hono 파라미터에 '.svg' 접미사가 포함되므로 제거 후 조회한다.
  const postId = (c.req.param('id') || '').replace(/\.svg$/i, '');
  const post = await getPostById(c.env.DB, postId);
  if (!post) {
    return c.json({ error: '포스트를 찾을 수 없습니다.' }, 404);
  }
  const title = (post.title || post.linkTitle || post.body.split('\n')[0] || 'FeedLog').slice(0, 64);
  const meta = post.type === 'note' ? 'NOTE' : 'NEWS';
  const date = post.createdAt.slice(0, 10).replace(/-/g, '.');
  const tags = post.tags.slice(0, 3).map((t) => `#${t.name}`).join('  ');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#fff8f6"/>
  <rect x="0" y="0" width="1200" height="14" fill="#c2410c"/>
  <text x="72" y="120" font-family="Georgia, serif" font-size="34" fill="#7c2d12" letter-spacing="4">FEEDLOG · ${meta}</text>
  <text x="72" y="260" font-family="Georgia, 'Noto Serif KR', serif" font-size="64" font-weight="700" fill="#1d100c">${escapeXml(title.slice(0, 34))}</text>
  <text x="72" y="350" font-family="Georgia, 'Noto Serif KR', serif" font-size="64" font-weight="700" fill="#1d100c">${escapeXml(title.slice(34))}</text>
  <text x="72" y="470" font-family="Arial, sans-serif" font-size="30" fill="#57534e">${escapeXml(tags)}</text>
  <text x="72" y="560" font-family="Arial, sans-serif" font-size="28" fill="#78716c">${escapeXml(date)} · @yunyun · feedlog.yunyun.page</text>
</svg>`;
  return new Response(svg, {
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300, stale-while-revalidate=600',
    },
  });
});
