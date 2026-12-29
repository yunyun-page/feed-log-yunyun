import { useEffect } from 'react';
import { useI18n } from '../i18n.tsx';
import { useEscape } from '../hooks/useEscape.ts';
import { useModal } from '../hooks/useModal.ts';
import { CloseIcon } from './Icons.tsx';

interface ShortcutsDialogProps {
  onClose: () => void;
}

/** A3: `?` 키로 여는 키보드 단축키 도움말(WAI-ARIA Feed Pattern). */
export function ShortcutsDialog({ onClose }: ShortcutsDialogProps) {
  const { t } = useI18n();
  const panelRef = useModal<HTMLDivElement>(true);
  useEscape(true, onClose);

  // ? / Shift+/ 로도 닫기 (FeedPage는 dialog가 열려 있으면 ?를 무시)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '?' || (e.key === '/' && e.shiftKey)) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const shortcuts: { keys: string; label: string }[] = [
    { keys: '/ · ⌘/Ctrl+K', label: t('shortcuts.search') },
    { keys: '?', label: t('shortcuts.helpToggle') },
    { keys: 'Page Down', label: t('shortcuts.nextCard') },
    { keys: 'Page Up', label: t('shortcuts.prevCard') },
    { keys: t('shortcuts.home'), label: t('shortcuts.firstCard') },
    { keys: t('shortcuts.end'), label: t('shortcuts.lastCard') },
    { keys: 'Esc', label: t('shortcuts.close') },
  ];

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="glass-panel-strong modal-panel shortcuts-panel" ref={panelRef} tabIndex={-1}>
        <div className="modal-header">
          <h2 className="modal-title" id="shortcuts-dialog-title">
            {t('shortcuts.title')}
          </h2>
          <button
            type="button"
            className="glass-btn icon-square-btn"
            onClick={onClose}
            aria-label={t('shortcuts.close')}
          >
            <CloseIcon />
          </button>
        </div>
        <dl className="shortcuts-list">
          {shortcuts.map((item) => (
            <div className="shortcuts-row" key={`${item.keys}-${item.label}`}>
              <dt>
                <kbd className="shortcut-kbd">{item.keys}</kbd>
              </dt>
              <dd>{item.label}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
