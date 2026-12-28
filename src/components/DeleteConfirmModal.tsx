import { useId } from 'react';
import { useEscape } from '../hooks/useEscape.ts';
import { useModal } from '../hooks/useModal.ts';
import { CloseIcon } from './Icons.tsx';

interface DeleteConfirmModalProps {
  deleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function DeleteConfirmModal({ deleting, onClose, onConfirm }: DeleteConfirmModalProps) {
  const panelRef = useModal<HTMLDivElement>(true);
  const titleId = useId();
  const descId = useId();
  useEscape(!deleting, onClose);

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
      >
        <div className="modal-header">
          <h2 className="modal-title" id={titleId}>포스트 삭제</h2>
          <button
            type="button"
            className="glass-btn icon-square-btn"
            onClick={() => {
              if (!deleting) onClose();
            }}
            aria-label="닫기"
            disabled={deleting}
          >
            <CloseIcon />
          </button>
        </div>
        <p className="modal-text" id={descId}>이 포스트와 첨부 이미지를 영구 삭제할까요? 삭제하면 되돌릴 수 없습니다.</p>
        <div className="modal-actions">
          <button
            type="button"
            className="glass-btn"
            onClick={() => {
              if (!deleting) onClose();
            }}
            disabled={deleting}
          >
            취소
          </button>
          <button
            type="button"
            className="glass-btn btn-danger"
            onClick={() => {
              if (!deleting) onConfirm();
            }}
            aria-disabled={deleting}
          >
            {deleting ? '삭제 중...' : '삭제'}
          </button>
        </div>
      </div>
    </div>
  );
}
