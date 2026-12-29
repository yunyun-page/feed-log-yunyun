import { useCallback, useId, useRef, useState } from 'react';
import type { PostItem, TagSummary } from '../../shared/types.ts';
import { useEscape } from '../hooks/useEscape.ts';
import { useModal } from '../hooks/useModal.ts';
import type { ToastVariant } from '../hooks/useToast.ts';
import { useI18n } from '../i18n.tsx';
import { ComposerCard } from './ComposerCard.tsx';
import { CloseIcon } from './Icons.tsx';

interface EditPostModalProps {
  post: PostItem;
  existingTags: TagSummary[];
  mediaOrigin: string;
  onClose: () => void;
  onNotify: (msg: string, variant?: ToastVariant) => void;
  onSaved: (updated: PostItem) => void;
}

export function EditPostModal({
  post,
  existingTags,
  mediaOrigin,
  onClose,
  onNotify,
  onSaved,
}: EditPostModalProps) {
  const { t } = useI18n();
  const panelRef = useModal<HTMLDivElement>(true);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const discardTitleId = useId();
  const discardDescId = useId();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const focusCloseButton = useCallback(() => {
    window.requestAnimationFrame(() => closeBtnRef.current?.focus());
  }, []);

  const dismissDiscard = useCallback(() => {
    setConfirmDiscard(false);
    focusCloseButton();
  }, [focusCloseButton]);

  const handleEscape = useCallback(() => {
    if (isSubmitting) return;
    if (confirmDiscard) {
      dismissDiscard();
      return;
    }
    if (dirty) {
      setConfirmDiscard(true);
      return;
    }
    onClose();
  }, [isSubmitting, confirmDiscard, dirty, dismissDiscard, onClose]);

  useEscape(!isSubmitting, handleEscape);

  const handleClose = () => {
    if (isSubmitting) return;
    if (dirty) {
      setConfirmDiscard(true);
      return;
    }
    onClose();
  };

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        className="glass-panel-strong modal-panel"
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-busy={isSubmitting}
      >
        <div className="modal-header">
          <h2 className="modal-title" id={titleId}>
            {t('modal.edit.title')}
          </h2>
          <button
            type="button"
            ref={closeBtnRef}
            className="glass-btn icon-square-btn"
            onClick={handleClose}
            aria-label={t('common.close')}
            disabled={isSubmitting}
          >
            <CloseIcon />
          </button>
        </div>
        <ComposerCard
          existingTags={existingTags}
          mediaOrigin={mediaOrigin}
          initialPost={post}
          onNotify={onNotify}
          onCancel={handleClose}
          onSaved={(updated) => {
            setDirty(false);
            onSaved(updated);
          }}
          onSubmittingChange={setIsSubmitting}
          onDirtyChange={setDirty}
        />

        {confirmDiscard && (
          <div
            className="modal-backdrop"
            onClick={(e) => {
              if (e.target === e.currentTarget) dismissDiscard();
            }}
          >
            <div
              className="glass-panel-strong modal-panel modal-panel--narrow"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby={discardTitleId}
              aria-describedby={discardDescId}
            >
              <h2 className="modal-title" id={discardTitleId}>
                {t('modal.edit.discardTitle')}
              </h2>
              <p className="modal-text" id={discardDescId}>
                {t('modal.edit.discardDesc')}
              </p>
              <div className="modal-actions">
                <button
                  type="button"
                  className="glass-btn"
                  autoFocus
                  onClick={dismissDiscard}
                >
                  {t('modal.edit.keepEditing')}
                </button>
                <button
                  type="button"
                  className="glass-btn btn-danger"
                  onClick={() => {
                    setConfirmDiscard(false);
                    onClose();
                  }}
                >
                  {t('modal.edit.discardConfirm')}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
