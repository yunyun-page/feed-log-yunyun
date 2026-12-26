import type { PostItem } from '../../shared/types.ts';
import { escapeXml } from './escape.ts';

function attr(value: string): string {
  return escapeXml(value).replace(/"/g, '&quot;');
}

function outlineTitle(post: PostItem): string {
  return post.title || post.linkTitle || post.linkDomain || post.linkUrl || post.id;
}

/** News 링크를 OPML 2.0 북마크 목록으로 내보낸다 (RSS 리더/아카이브 이관용). */
export function generateOpmlXml(posts: PostItem[], siteOrigin: string): string {
  const cleanOrigin = siteOrigin.replace(/\/+$/, '');
  const newsPosts = posts.filter((post) => Boolean(post.linkUrl));
  const outlines = newsPosts
    .map((post) => {
      const permalink = `${cleanOrigin}/p/${post.id}`;
      return `    <outline type="link" text="${attr(outlineTitle(post))}" title="${attr(
        outlineTitle(post)
      )}" url="${attr(post.linkUrl ?? '')}" htmlUrl="${attr(permalink)}" created="${attr(post.createdAt)}" />`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<opml version="2.0">
  <head>
    <title>FeedLog News Links</title>
    <dateCreated>${escapeXml(new Date().toUTCString())}</dateCreated>
    <ownerName>@yunyun</ownerName>
    <ownerId>${escapeXml(cleanOrigin)}</ownerId>
  </head>
  <body>
${outlines}
  </body>
</opml>`;
}
