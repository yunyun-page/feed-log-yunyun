import { useId, useState } from 'react';
import type { PostItem, TagSummary } from '../../shared/types.ts';
import { useEscape } from '../hooks/useEscape.ts';
import { useModal } from '../hooks/useModal.ts';
import type { ToastVariant } from '../hooks/useToast.ts';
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
  const panelRef = useModal<HTMLDivElement>(true);
  const titleId = useId();
  const [isSubmitting, setIsSubmitting] = useState(false);
  useEscape(!isSubmitting, onClose);

  const handleClose = () => {
    if (!isSubmitting) onClose();
  };

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div
        className="glass-panel-strong modal-panel"
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="modal-header">
          <h2 className="modal-title" id={titleId}>포스트 수정</h2>
          <button
            type="button"
            className="glass-btn icon-square-btn"
            onClick={handleClose}
            aria-label="닫기"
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
          onSaved={(updated) => onSaved(updated)}
          onSubmittingChange={setIsSubmitting}
        />
      </div>
    </div>
  );
}
