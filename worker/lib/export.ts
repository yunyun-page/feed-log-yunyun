import type { PostItem } from '../../shared/types.ts';
import { escapeXml } from './escape.ts';

export type OpmlPost = Pick<
  PostItem,
  'id' | 'title' | 'linkUrl' | 'linkTitle' | 'linkDomain' | 'createdAt'
>;

function outlineTitle(post: OpmlPost): string {
  return post.title || post.linkTitle || post.linkDomain || post.linkUrl || post.id;
}

/** News 링크를 OPML 2.0 북마크 목록으로 내보낸다 (RSS 리더/아카이브 이관용). */
export function generateOpmlXml(posts: OpmlPost[], siteOrigin: string): string {
  const cleanOrigin = siteOrigin.replace(/\/+$/, '');
  const newsPosts = posts.filter((post) => Boolean(post.linkUrl));
  const latestCreated = newsPosts.reduce<string>(
    (max, post) => (post.createdAt > max ? post.createdAt : max),
    ''
  );
  const dateCreated = latestCreated
    ? new Date(latestCreated).toUTCString()
    : new Date(0).toUTCString();
  const outlines = newsPosts
    .map((post) => {
      const permalink = `${cleanOrigin}/p/${post.id}`;
      const title = escapeXml(outlineTitle(post));
      return `    <outline type="link" text="${title}" title="${title}" url="${escapeXml(
        post.linkUrl ?? ''
      )}" htmlUrl="${escapeXml(permalink)}" created="${escapeXml(post.createdAt)}" />`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<opml version="2.0">
  <head>
    <title>FeedLog News Links</title>
    <dateCreated>${escapeXml(dateCreated)}</dateCreated>
    <ownerName>@yunyun</ownerName>
    <ownerId>${escapeXml(cleanOrigin)}</ownerId>
  </head>
  <body>
${outlines}
  </body>
</opml>`;
}
