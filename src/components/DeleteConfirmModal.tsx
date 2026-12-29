import { useId, useRef } from 'react';
import type { PostItem } from '../../shared/types.ts';
import { useEscape } from '../hooks/useEscape.ts';
import { useModal } from '../hooks/useModal.ts';
import { useI18n } from '../i18n.tsx';
import { CloseIcon } from './Icons.tsx';

interface DeleteConfirmModalProps {
  deleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
  /** 삭제 대상 포스트 제목 (선택) — 설명 문구에 표시 */
  postTitle?: string | null;
  /** 첨부 이미지 개수 (선택) — 설명 문구에 표시 */
  mediaCount?: number;
  /** post 객체를 통째로 넘기는 경우의 대체 입력 */
  post?: Pick<PostItem, 'title' | 'media'> | null;
}

export function DeleteConfirmModal({
  deleting,
  onClose,
  onConfirm,
  postTitle,
  mediaCount,
  post,
}: DeleteConfirmModalProps) {
  const { t } = useI18n();
  const panelRef = useModal<HTMLDivElement>(true);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descId = useId();
  useEscape(!deleting, onClose);

  const resolvedTitle = (postTitle ?? post?.title ?? '').trim() || t('detail.untitled');
  const resolvedMediaCount = mediaCount ?? post?.media.length ?? 0;
  const mediaSuffix =
    resolvedMediaCount > 0 ? t('modal.delete.mediaSuffix', { n: resolvedMediaCount }) : '';
  const description = t('modal.delete.desc', { title: resolvedTitle, media: mediaSuffix });

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !deleting) onClose();
      }}
    >
      <div
        className="glass-panel-strong modal-panel modal-panel--narrow"
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        aria-busy={deleting}
      >
        <div className="modal-header">
          <h2 className="modal-title" id={titleId}>
            {t('modal.delete.title')}
          </h2>
          <button
            type="button"
            className="glass-btn icon-square-btn"
            onClick={() => {
              if (!deleting) onClose();
            }}
            aria-label={t('common.close')}
            aria-disabled={deleting}
          >
            <CloseIcon />
          </button>
        </div>
        <p className="modal-text" id={descId}>
          {description}
        </p>
        <div className="modal-actions">
          <button
            type="button"
            ref={cancelRef}
            className="glass-btn"
            autoFocus
            onClick={() => {
              if (!deleting) onClose();
            }}
            aria-disabled={deleting}
          >
            {t('modal.delete.cancel')}
          </button>
          <button
            type="button"
            className="glass-btn btn-danger"
            onClick={() => {
              if (deleting) return;
              // 삭제 중 disabled로 포커스가 body로 떨어지지 않게 취소 버튼으로 이동
              cancelRef.current?.focus();
              onConfirm();
            }}
            disabled={deleting}
            aria-busy={deleting}
          >
            {deleting ? `${t('modal.delete.confirm')}…` : t('modal.delete.confirm')}
          </button>
        </div>
      </div>
    </div>
  );
}
