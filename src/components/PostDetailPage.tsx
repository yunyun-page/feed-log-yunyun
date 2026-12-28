import { useEffect, useRef } from 'react';
import { buildMediaUrl, resolveLinkImageUrl } from '../../shared/media.ts';
import type { PostItem, PostMedia } from '../../shared/types.ts';
import { useI18n } from '../i18n.tsx';
import { useEscape } from '../hooks/useEscape.ts';
import type { Theme } from '../hooks/useTheme.ts';
import { MarkdownBody } from './MarkdownBody.tsx';
import {
  estimateReadingMinutes,
  formatCompactCount,
  formatDotDate,
  formatFullDateTime,
} from '../utils/format.ts';
import { ExternalLinkIcon } from './Icons.tsx';
import { MaterialIcon } from './MaterialIcon.tsx';

interface PostDetailPageProps {
  post: PostItem;
  mediaOrigin: string;
  isDark: boolean;
  theme: Theme;
  onToggleTheme: () => void;
  isBookmarked: boolean;
  /** 라이트박스가 떠 있는 동안 Escape로 상세 페이지를 닫지 않는다 */
  suspended?: boolean;
  /** 현재 목록 기준 이전/다음 글 (Stitch detail footer 규약) */
  prevPost?: PostItem | null;
  nextPost?: PostItem | null;
  onClose: () => void;
  onSelectTag: (slug: string) => void;
  onToggleBookmark: (id: string) => void;
  onShare: (post: PostItem) => void;
  onOpenMedia: (post: PostItem, mediaList: PostMedia[], index: number) => void;
  onOpenPost?: (post: PostItem) => void;
}

/**
 * Stitch Post Detail 전용 페이지 (/p/:id).
 * 맥락 헤더(돌아가기 · FeedLog | 저장 · 테마) + max-w-3xl 본문 +
 * 관련 News 카드 + 작성자/공유 푸터 + 이전/다음 글 내비게이션.
 */
export function PostDetailPage({
  post,
  mediaOrigin,
  isDark,
  theme,
  onToggleTheme,
  isBookmarked,
  suspended = false,
  prevPost = null,
  nextPost = null,
  onClose,
  onSelectTag,
  onToggleBookmark,
  onShare,
  onOpenMedia,
  onOpenPost,
}: PostDetailPageProps) {
  const { t } = useI18n();
  useEscape(!suspended, onClose);
  const linkImageSrc = resolveLinkImageUrl(post.linkImage, mediaOrigin, 'full');
  const mainRef = useRef<HTMLElement>(null);
  const themeLabel =
    theme === 'light'
      ? t('header.theme.dark')
      : theme === 'dark'
        ? t('header.theme.system')
        : t('header.theme.light');

  // 이전/다음 글로 이동하면 본문으로 포커스를 옮기고 페이지 맨 위로 되돌린다
  useEffect(() => {
    mainRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [post.id]);

  useEffect(() => {
    document.title = `${post.title || t('detail.untitled')} — FeedLog (@yunyun)`;
  }, [post.title, t]);

  return (
    <div className="detail-page">
      <header className="detail-page-header">
        <div className="detail-page-header-inner">
          <button type="button" className="back-link" onClick={onClose}>
            <MaterialIcon name="arrow_back" size={18} />
            <span className="back-label back-label--long">{t('detail.back')}</span>
            <span className="back-label back-label--short">{t('detail.backShort')}</span>
          </button>
          <span className="header-divider detail-header-divider" aria-hidden="true" />
          <span className="detail-brand">
            <span className="detail-brand-name">FeedLog</span>
            <span className="detail-brand-handle">@yunyun</span>
          </span>

          <div className="detail-page-head-actions">
            <button
              type="button"
              className={`detail-save-btn${isBookmarked ? ' is-saved' : ''}`}
              onClick={() => onToggleBookmark(post.id)}
              aria-pressed={isBookmarked}
              aria-label={isBookmarked ? t('detail.saved') : t('detail.save')}
              title={isBookmarked ? t('detail.bookmarkRemove') : t('detail.bookmarkAdd')}
            >
              <MaterialIcon name={isBookmarked ? 'bookmark' : 'bookmark_border'} size={16} filled={isBookmarked} />
              <span className="detail-save-label">{isBookmarked ? t('detail.saved') : t('detail.save')}</span>
            </button>
            <button
              type="button"
              className="glass-btn icon-square-btn detail-theme-btn"
              onClick={onToggleTheme}
              title={themeLabel}
              aria-label={themeLabel}
            >
              <MaterialIcon
                name={theme === 'system' ? 'brightness_auto' : isDark ? 'light_mode' : 'dark_mode'}
                size={18}
              />
            </button>
          </div>
        </div>
      </header>

      <main className="detail-article-wrap" ref={mainRef} tabIndex={-1}>
        <article className="detail-article">
          <header className="detail-article-head">
            <div className="detail-meta-row">
              <div className="feed-card-meta">
                <span className={`type-pill ${post.type === 'note' ? 'type-pill--note' : 'type-pill--news'}`}>
                  {post.type === 'note' ? 'Note' : 'News'}
                </span>
                <time className="feed-time" dateTime={post.createdAt} title={formatFullDateTime(post.createdAt)}>
                  {formatDotDate(post.createdAt)}
                </time>
                <span className="feed-time">· {t('detail.reading', { n: estimateReadingMinutes(post.body) })}</span>
              </div>
              <span className="feed-meta-views" title={t('feed.views', { n: post.viewCount })}>
                <MaterialIcon name="visibility" size={16} />
                <span>{formatCompactCount(post.viewCount)}</span>
              </span>
            </div>

            <h1 className="detail-title">{post.title || t('detail.untitled')}</h1>

            {post.tags.length > 0 && (
              <div className="detail-tags-row">
                {post.tags.map((tag) => (
                  <button
                    key={tag.id}
                    type="button"
                    className="detail-tag-chip"
                    onClick={() => {
                      onSelectTag(tag.slug);
                      onClose();
                    }}
                  >
                    #{tag.name}
                  </button>
                ))}
              </div>
            )}
          </header>

          <MarkdownBody className="markdown-prose detail-body">{post.body}</MarkdownBody>

          {post.type === 'news' && post.linkUrl && (
            <a
              href={post.linkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="link-preview-card link-preview-card--news"
            >
              {linkImageSrc && (
                <img
                  src={linkImageSrc}
                  alt={post.linkTitle || ''}
                  width={1200}
                  height={675}
                  className="link-preview-thumb"
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onLoad={(e) => e.currentTarget.classList.add('is-loaded')}
                />
              )}
              <div className="link-preview-body">
                <span className="link-preview-domain">
                  <ExternalLinkIcon />
                  <span>{post.linkDomain || post.linkUrl}</span>
                </span>
                <span className="link-preview-title">{post.linkTitle || post.linkUrl}</span>
                {post.linkDescription && (
                  <span className="link-preview-desc">{post.linkDescription}</span>
                )}
              </div>
            </a>
          )}

          {/* Note 참고 링크 — Stitch 상세 "관련 News" 카드 규격 */}
          {post.type === 'note' && post.linkUrl && (
            <a
              href={post.linkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="glass-panel detail-ref-card"
            >
              <span className="detail-ref-head">
                <span className="detail-ref-head-left">
                  <span className="type-pill type-pill--news">{t('detail.relatedNews')}</span>
                  <span className="detail-ref-domain">{post.linkDomain || post.linkUrl}</span>
                </span>
                <MaterialIcon name="open_in_new" size={18} />
              </span>
              <span className="detail-ref-title">{post.linkTitle || post.linkUrl}</span>
              {post.linkDescription && <span className="detail-ref-desc">{post.linkDescription}</span>}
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
                    loading="lazy"
                    decoding="async"
                    onLoad={(e) => e.currentTarget.classList.add('is-loaded')}
                  />
                </button>
              ))}
            </div>
          )}

          <footer className="detail-footer">
            <div className="detail-footer-row">
              <span className="detail-author">{t('detail.author')}</span>
              <button
                type="button"
                className="glass-btn detail-share-btn"
                onClick={() => onShare(post)}
                title={t('detail.share')}
              >
                <MaterialIcon name="share" size={16} />
                <span>{t('detail.share')}</span>
              </button>
            </div>

            {(prevPost || nextPost) && onOpenPost && (
              <nav className="post-nav" aria-label={t('detail.navLabel')}>
                {prevPost ? (
                  <button type="button" className="post-nav-item" onClick={() => onOpenPost(prevPost)}>
                    <span className="post-nav-label">{t('detail.prev')} · {prevPost.type === 'note' ? 'Note' : 'News'}</span>
                    <span className="post-nav-title">{prevPost.title || t('detail.untitled')}</span>
                  </button>
                ) : (
                  <span />
                )}
                {nextPost && (
                  <button
                    type="button"
                    className="post-nav-item post-nav-item--next"
                    onClick={() => onOpenPost(nextPost)}
                  >
                    <span className="post-nav-label">{t('detail.next')} · {nextPost.type === 'note' ? 'Note' : 'News'}</span>
                    <span className="post-nav-title">{nextPost.title || t('detail.untitled')}</span>
                  </button>
                )}
              </nav>
            )}
          </footer>
        </article>
      </main>

      <footer className="app-footer">
        <div className="app-footer-inner">
          <span>FeedLog (@yunyun) · Note + News 아카이브</span>
          <span className="footer-domain--long">RSS 2.0 · yunyun.page</span>
          <span className="footer-domain--short">RSS 2.0</span>
        </div>
      </footer>
    </div>
  );
}
