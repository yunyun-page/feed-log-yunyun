import { useEffect, useRef, type FocusEvent } from 'react';
import { useI18n } from '../i18n.tsx';
import {
  dismissActiveToast,
  pauseActiveToast,
  resumeActiveToast,
  type ToastAction,
  type ToastVariant,
} from '../hooks/useToast.ts';
import { AlertIcon, CheckIcon, CloseIcon, InfoIcon } from './Icons.tsx';

interface ToastProps {
  message: string;
  variant: ToastVariant;
  durationMs: number;
  action?: ToastAction | null;
  live?: 'polite' | 'assertive';
}

export function Toast({ message, variant, durationMs, action, live: _live = 'polite' }: ToastProps) {
  const { t } = useI18n();
  const rootRef = useRef<HTMLDivElement>(null);
  const hoverRef = useRef(false);
  const focusRef = useRef(false);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    const activeElement = document.activeElement;
    returnFocusRef.current = activeElement instanceof HTMLElement ? activeElement : null;
    return () => {
      const currentActive = document.activeElement;
      if (!root || (currentActive !== document.body && !root.contains(currentActive))) {
        return;
      }
      const target = returnFocusRef.current;
      if (target && target.isConnected && target !== document.body) {
        target.focus({ preventScroll: true });
      }
    };
  }, []);

  const syncPause = () => {
    if (hoverRef.current || focusRef.current) {
      pauseActiveToast();
    } else {
      resumeActiveToast();
    }
  };

  const handleMouseEnter = () => {
    hoverRef.current = true;
    syncPause();
  };

  const handleMouseLeave = () => {
    hoverRef.current = false;
    syncPause();
  };

  const handleFocus = () => {
    focusRef.current = true;
    syncPause();
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    const nextTarget = event.relatedTarget as Node | null;
    if (nextTarget && event.currentTarget.contains(nextTarget)) {
      return;
    }
    focusRef.current = false;
    syncPause();
  };

  const handleAction = () => {
    if (!action) {
      return;
    }
    dismissActiveToast();
    action.onClick();
  };

  return (
    <div
      ref={rootRef}
      className={`toast-pill toast-pill--${variant}${action ? ' toast-pill--action' : ''}`}
      style={{ animationDuration: `${durationMs}ms` }}
      tabIndex={0}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onFocus={handleFocus}
      onBlur={handleBlur}
    >
      <span className="toast-icon" aria-hidden="true">
        {variant === 'success' ? (
          <CheckIcon width={16} height={16} />
        ) : variant === 'error' ? (
          <AlertIcon width={16} height={16} />
        ) : (
          <InfoIcon width={16} height={16} />
        )}
      </span>
      <span className="toast-message">{message}</span>
      {action && (
        <button
          type="button"
          className="toast-action-btn"
          onClick={handleAction}
        >
          {action.label}
        </button>
      )}
      <button
        type="button"
        className="toast-close-btn"
        onClick={dismissActiveToast}
        aria-label={t('common.close')}
      >
        <CloseIcon width={14} height={14} />
      </button>
    </div>
  );
}


