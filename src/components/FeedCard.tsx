import { memo, useId, type ReactNode } from 'react';
import { buildMediaUrl, resolveLinkImageUrl } from '../../shared/media.ts';
import type { PostItem, PostMedia } from '../../shared/types.ts';
import { useI18n } from '../i18n.tsx';
import {
  estimateReadingMinutes,
  formatCompactCount,
  formatDotDate,
  formatFullDateTime,
} from '../utils/format.ts';
import {
  ChevronRightIcon,
  EditIcon,
  ExternalLinkIcon,
  PinIcon,
  TrashIcon,
} from './Icons.tsx';
import { MaterialIcon } from './MaterialIcon.tsx';

/** 목록 카드 전용 경량 마크다운 제거기 (초기 로드에서 165kB react-markdown 청크 분리). */
function stripMarkdownSyntax(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, (block) => block.replace(/^```[^\n]*\n?|\n?```$/g, ''))
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(\*|_)(.*?)\1/g, '$2')
    .replace(/~~(.*?)~~/g, '$1')
    .replace(/`([^`]+)`/g, '$1');
}

interface FeedCardProps {
  post: PostItem;
  /** 목록 첫 카드 — Stitch featured hero 카드로 크게 렌더링 */
  featured?: boolean;
  mediaOrigin: string;
  selectedTag: string | null;
  query?: string;
  isBookmarked: boolean;
  isRead?: boolean;
  isAdmin: boolean;
  /** WAI-ARIA Feed Pattern: 목록 내 1-기반 위치와 전체 개수 */
  position: number;
  setSize: number;
  onOpenDetail: (post: PostItem) => void;
  onSelectTag: (slug: string) => void;
  onToggleBookmark: (id: string) => void;
  onToggleRead?: (id: string) => void;
  onShare: (post: PostItem) => void;
  onOpenMedia: (post: PostItem, mediaList: PostMedia[], index: number) => void;
  onTrackView: (id: string) => void;
  onEdit?: (post: PostItem) => void;
  onTogglePin?: (post: PostItem) => void;
  onDelete?: (post: PostItem) => void;
}

/** 검색 연산자(OR/tag:/type:)를 제외한 첫 하이라이트 토큰 */
export function pickHighlightTerm(query?: string): string {
  const tokens = (query ?? '').trim().split(/\s+/).filter(Boolean);
  for (const raw of tokens) {
    const token = raw.replace(/^"|"$/g, '');
    if (!token) continue;
    if (token.toUpperCase() === 'OR') continue;
    if (/^(tag|type):/i.test(token)) continue;
    return token;
  }
  return '';
}

function HighlightedText({ text, query }: { text: string; query?: string }) {
  const keyword = pickHighlightTerm(query);
  if (!keyword) return <>{text}</>;

  const lower = text.toLowerCase();
  const target = keyword.toLowerCase();
  const parts: ReactNode[] = [];
  let from = 0;
  let index = lower.indexOf(target);

  while (index !== -1) {
    if (index > from) parts.push(text.slice(from, index));
    parts.push(<mark key={`mark-${index}`}>{text.slice(index, index + keyword.length)}</mark>);
    from = index + keyword.length;
    index = lower.indexOf(target, from);
  }
  if (from < text.length) parts.push(text.slice(from));

  return <>{parts}</>;
}

function FeedCardBase({
  post,
  featured = false,
  mediaOrigin,
  selectedTag,
  query,
  isBookmarked,
  isRead = false,
  isAdmin,
  position,
  setSize,
  onOpenDetail,
  onSelectTag,
  onToggleBookmark,
  onToggleRead,
  onShare,
  onOpenMedia,
  onTrackView,
  onEdit,
  onTogglePin,
  onDelete,
}: FeedCardProps) {
  const { t } = useI18n();
  const uid = useId().replace(/:/g, '');
  const titleId = `${uid}-title`;
  const bodyId = `${uid}-body`;
  const linkTitleId = `${uid}-link-title`;

  const isLongBody = post.body.length > 320 || post.body.split('\n').length > 6;
  const excerptParagraphs = post.body
    ? stripMarkdownSyntax(post.body)
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean)
    : [];

  const featuredMetaIsDomain = post.type === 'news' && Boolean(post.linkDomain || post.linkUrl);
  const featuredMeta = featuredMetaIsDomain
    ? post.linkDomain || post.linkUrl
    : `yunyun.page · ${t('detail.reading', { n: estimateReadingMinutes(post.body) })}`;

  const linkImageSrc = resolveLinkImageUrl(post.linkImage, mediaOrigin, 'feed');
  const labelledBy = post.title ? titleId : post.linkTitle ? linkTitleId : undefined;
  const articleLabel =
    !labelledBy && post.type === 'note' ? `Note · ${formatDotDate(post.createdAt)}` : undefined;

  return (
    <article
      className={`glass-card feed-card feed-card--${post.type}${featured ? ' feed-card--featured' : ''}${isBookmarked && isRead ? ' feed-card--read' : ''}`}
      role="article"
      tabIndex={0}
      aria-labelledby={labelledBy}
      aria-label={articleLabel}
      aria-describedby={excerptParagraphs.length > 0 ? bodyId : undefined}
      aria-posinset={position}
      aria-setsize={setSize}
      data-post-id={post.id}
    >
      <div className="feed-card-header">
        <div className="feed-card-meta">
          <span className={`type-pill ${post.type === 'note' ? 'type-pill--note' : 'type-pill--news'}`}>
            {post.type === 'note' ? 'Note' : 'News'}
          </span>

          {post.isPinned && (
            <span className="pin-pill">
              <PinIcon width={12} height={12} />
              {t('card.pin')}
            </span>
          )}

          {isBookmarked && isRead && (
            <span className="read-pill">
              <MaterialIcon name="check_circle" size={13} filled />
              {t('card.read')}
            </span>
          )}

          <time
            className="feed-time"
            dateTime={post.createdAt}
            title={formatFullDateTime(post.createdAt)}
          >
            {formatDotDate(post.createdAt)}
          </time>

          {/* Stitch featured 카드 헤더 인라인 태그 (데스크톱) */}
          {featured &&
            post.tags.map((tag) => (
              <button
                key={tag.id}
                type="button"
                className={`feed-inline-tag feed-meta-desktop${selectedTag === tag.slug ? ' is-active' : ''}`}
                onClick={() => onSelectTag(tag.slug)}
                aria-pressed={selectedTag === tag.slug}
                aria-label={t('feed.tagFilterToggle', { name: tag.name })}
              >
                #{tag.name}
              </button>
            ))}
        </div>

        <span className="feed-meta-views" title={t('feed.views', { n: post.viewCount })}>
          <span className="sr-only">{t('feed.views', { n: post.viewCount })}</span>
          <MaterialIcon name="visibility" size={16} />
          <span aria-hidden="true">{formatCompactCount(post.viewCount)}</span>
        </span>
      </div>

      {post.title && (
        <h2 className="feed-card-title" id={titleId}>
          <button
            type="button"
            className="feed-card-title-btn"
            onClick={() => onOpenDetail(post)}
          >
            <HighlightedText text={post.title} query={query} />
          </button>
        </h2>
      )}

      {excerptParagraphs.length > 0 && (
        <div
          id={bodyId}
          className={`feed-card-body markdown-prose ${isLongBody ? 'is-clamped' : ''}`}
        >
          {excerptParagraphs.map((para, idx) => (
            <p key={idx}>
              <HighlightedText text={para} query={query} />
            </p>
          ))}
        </div>
      )}

      {isLongBody && (
        <button
          type="button"
          className="read-more-btn"
          onClick={() => onOpenDetail(post)}
        >
          <span>{t('card.readMore')}</span>
          <ChevronRightIcon />
        </button>
      )}

      {/* News는 OG 썸네일·제목·도메인 프리뷰 카드로, Note의 참고 링크는 가벼운 한 줄 참조로 차별화한다. */}
      {post.type === 'news' && post.linkUrl && (
        <a
          href={post.linkUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`link-preview-card link-preview-card--news ${
            linkImageSrc ? 'link-preview-card--wide' : 'link-preview-card--compact'
          }`}
          onClick={() => onTrackView(post.id)}
        >
          {linkImageSrc && (
            <img
              src={linkImageSrc}
              alt={post.linkTitle || ''}
              width={1200}
              height={675}
              className="link-preview-thumb"
              loading={featured ? 'eager' : 'lazy'}
              fetchPriority={featured ? 'high' : undefined}
              decoding="async"
              referrerPolicy="no-referrer"
              onLoad={(e) => e.currentTarget.classList.add('is-loaded')}
              onError={(e) => {
                e.currentTarget.classList.add('is-loaded', 'image-error');
                e.currentTarget.removeAttribute('src');
              }}
            />
          )}
          <div className="link-preview-body">
            <span className="link-preview-domain">
              <ExternalLinkIcon />
              <span>{post.linkDomain || post.linkUrl}</span>
            </span>
            <span className="link-preview-title" id={linkTitleId}>
              <HighlightedText text={post.linkTitle || post.linkUrl} query={query} />
            </span>
            {post.linkDescription && (
              <span className="link-preview-desc">{post.linkDescription}</span>
            )}
          </div>
        </a>
      )}

      {post.type === 'note' && post.linkUrl && (
        <a
          href={post.linkUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="link-preview-card link-preview-card--reference"
          onClick={() => onTrackView(post.id)}
        >
          <span className="link-ref-icon" aria-hidden="true">
            <ExternalLinkIcon />
          </span>
          <span className="link-ref-main">
            <span className="link-ref-domain">{post.linkDomain || post.linkUrl}</span>
            <span className="link-ref-title">
              <HighlightedText text={post.linkTitle || post.linkUrl} query={query} />
            </span>
          </span>
          <ChevronRightIcon />
        </a>
      )}

      {post.media.length > 0 && (
        <div className={`media-grid media-grid--${Math.min(post.media.length, 4)}`}>
          {post.media.map((m, idx) => (
            <button
              key={m.id}
              type="button"
              className="media-tile-btn"
              onClick={() => onOpenMedia(post, post.media, idx)}
              aria-label={m.alt || t('feed.attachmentImage', { n: idx + 1 })}
            >
              <img
                src={buildMediaUrl(m.r2Key, m.mimeType, 'feed', mediaOrigin)}
                alt={m.alt || ''}
                width={960}
                height={600}
                loading={featured && idx === 0 ? 'eager' : 'lazy'}
                fetchPriority={featured && idx === 0 ? 'high' : undefined}
                decoding="async"
                onLoad={(e) => e.currentTarget.classList.add('is-loaded')}
                onError={(e) => {
                  e.currentTarget.classList.add('is-loaded', 'image-error');
                  e.currentTarget.removeAttribute('src');
                }}
              />
            </button>
          ))}
        </div>
      )}

      <div className="feed-card-footer">
        <div className="feed-footer-left">
          {/* Stitch 카드 푸터 좌측: featured=도메인·읽기시간(모바일은 태그), News=도메인, Note=태그 */}
          {featured ? (
            <>
              <span
                className={`feed-card-footer-meta feed-meta-desktop${featuredMetaIsDomain ? ' feed-card-footer-meta--news' : ''}`}
              >
                {featuredMeta}
              </span>
              <span className="feed-footer-tags feed-meta-mobile">
                {post.tags.length > 0
                  ? post.tags.map((tag) => (
                      <button
                        key={tag.id}
                        type="button"
                        className={`feed-footer-tag${selectedTag === tag.slug ? ' is-active' : ''}`}
                        onClick={() => onSelectTag(tag.slug)}
                        aria-pressed={selectedTag === tag.slug}
                        aria-label={t('feed.tagFilterToggle', { name: tag.name })}
                      >
                        #{tag.name}
                      </button>
                    ))
                  : featuredMeta}
              </span>
            </>
          ) : post.type === 'news' ? (
            (post.linkDomain || post.linkUrl) && (
              <span className="feed-card-footer-meta feed-card-footer-meta--news">
                {post.linkDomain || post.linkUrl}
              </span>
            )
          ) : (
            <span className="feed-footer-tags">
              {post.tags.map((tag) => (
                <button
                  key={tag.id}
                  type="button"
                  className={`feed-footer-tag${selectedTag === tag.slug ? ' is-active' : ''}`}
                  onClick={() => onSelectTag(tag.slug)}
                  aria-pressed={selectedTag === tag.slug}
                  aria-label={t('feed.tagFilterToggle', { name: tag.name })}
                >
                  #{tag.name}
                </button>
              ))}
            </span>
          )}
        </div>

        <div className="feed-footer-right">
          {isBookmarked && onToggleRead && (
            <button
              type="button"
              className={`card-action-btn ${isRead ? 'is-read' : ''}`}
              onClick={() => onToggleRead(post.id)}
              aria-pressed={isRead}
              title={isRead ? t('card.markUnread') : t('card.markRead')}
            >
              <MaterialIcon
                name={isRead ? 'check_circle' : 'radio_button_unchecked'}
                size={16}
                filled={isRead}
              />
              <span className="card-action-label">
                {isRead ? t('card.markUnread') : t('card.markRead')}
              </span>
            </button>
          )}
          <button
            type="button"
            className="card-action-btn"
            onClick={() => onShare(post)}
            title={t('card.share')}
          >
            <MaterialIcon name="share" size={16} />
            <span className="card-action-label">{t('card.share')}</span>
          </button>
          <button
            type="button"
            className={`card-action-btn ${isBookmarked ? 'is-bookmarked' : ''}`}
            onClick={() => onToggleBookmark(post.id)}
            aria-pressed={isBookmarked}
          >
            <MaterialIcon name={isBookmarked ? 'bookmark' : 'bookmark_border'} size={16} filled={isBookmarked} />
            <span className="card-action-label">{isBookmarked ? t('card.saved') : t('card.save')}</span>
          </button>
          {isAdmin && (
            <>
              <button
                type="button"
                className="card-action-btn"
                onClick={() => onTogglePin?.(post)}
                title={post.isPinned ? t('card.unpin') : t('card.pin')}
                aria-label={post.isPinned ? t('card.unpin') : t('card.pin')}
                aria-pressed={post.isPinned}
              >
                <PinIcon />
              </button>
              <button
                type="button"
                className="card-action-btn"
                onClick={() => onEdit?.(post)}
                title={t('card.edit')}
                aria-label={t('card.edit')}
              >
                <EditIcon />
              </button>
              <button
                type="button"
                className="card-action-btn is-danger"
                onClick={() => onDelete?.(post)}
                title={t('card.delete')}
                aria-label={t('card.delete')}
              >
                <TrashIcon />
              </button>
            </>
          )}
        </div>
      </div>
    </article>
  );
}

/** 검색어 입력 등 부모 리렌더 시 본문/이미지를 재파싱하지 않도록 메모이제이션한다. */
export const FeedCard = memo(FeedCardBase);
