import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n.tsx';
import { useEscape } from '../hooks/useEscape.ts';
import { buildMediaUrl } from '../../shared/media.ts';
import type { PostMedia } from '../../shared/types.ts';
import { useModal } from '../hooks/useModal.ts';
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon } from './Icons.tsx';

interface ImageLightboxProps {
  mediaList: PostMedia[];
  index: number;
  mediaOrigin: string;
  onChangeIndex: (next: number) => void;
  onClose: () => void;
}

export function ImageLightbox({
  mediaList,
  index,
  mediaOrigin,
  onChangeIndex,
  onClose,
}: ImageLightboxProps) {
  const { t } = useI18n();
  const current = mediaList[index];
  const panelRef = useModal<HTMLDivElement>(true);
  useEscape(true, onClose);
  const touchStartX = useRef<number | null>(null);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [index, current?.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' && index < mediaList.length - 1) onChangeIndex(index + 1);
      if (e.key === 'ArrowLeft' && index > 0) onChangeIndex(index - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, mediaList.length, onChangeIndex]);

  if (!current) return null;

  const hasPrev = index > 0;
  const hasNext = index < mediaList.length - 1;
  const fallbackAlt = t('lightbox.imageFallback', { n: index + 1 });

  return (
    <div
      className="lightbox-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t('lightbox.label')}
      ref={panelRef}
      tabIndex={-1}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const delta = (e.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
        touchStartX.current = null;
        if (Math.abs(delta) < 48) return;
        if (delta < 0 && hasNext) onChangeIndex(index + 1);
        if (delta > 0 && hasPrev) onChangeIndex(index - 1);
      }}
    >
      <button type="button" className="lightbox-close" onClick={onClose} aria-label={t('common.close')}>
        <CloseIcon />
      </button>

      {hasPrev && (
        <button
          type="button"
          className="lightbox-nav lightbox-nav--prev"
          onClick={() => onChangeIndex(index - 1)}
          aria-label={t('lightbox.prev')}
        >
          <ChevronLeftIcon />
        </button>
      )}

      <figure className="lightbox-figure">
        <img
          src={buildMediaUrl(current.r2Key, current.mimeType, 'full', mediaOrigin)}
          alt={current.alt || fallbackAlt}
          width={1600}
          height={1200}
          decoding="async"
          className={`lightbox-img${hasError ? ' image-error' : ''}`}
          onError={() => setHasError(true)}
        />
        {hasError && (
          <figcaption className="lightbox-caption">
            {t('lightbox.loadError')}
          </figcaption>
        )}
      </figure>

      {hasNext && (
        <button
          type="button"
          className="lightbox-nav lightbox-nav--next"
          onClick={() => onChangeIndex(index + 1)}
          aria-label={t('lightbox.next')}
        >
          <ChevronRightIcon width={20} height={20} />
        </button>
      )}

      {mediaList.length > 1 && (
        <div className="lightbox-counter" aria-live="polite" aria-atomic="true">
          {t('lightbox.counter', { n: index + 1, total: mediaList.length })}
        </div>
      )}
    </div>
  );
}
