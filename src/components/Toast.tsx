import type { ToastAction, ToastVariant } from '../hooks/useToast.ts';
import { AlertIcon, CheckIcon, InfoIcon } from './Icons.tsx';

interface ToastProps {
  message: string;
  variant: ToastVariant;
  durationMs: number;
  action?: ToastAction | null;
}

export function Toast({ message, variant, durationMs, action }: ToastProps) {
  return (
    <div
      className={`toast-pill toast-pill--${variant}${action ? ' toast-pill--action' : ''}`}
      style={{ animationDuration: `${durationMs}ms` }}
      role={variant === 'error' ? 'alert' : 'status'}
      aria-live={variant === 'error' ? 'assertive' : 'polite'}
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
      <span>{message}</span>
      {action && (
        <button
          type="button"
          className="toast-action-btn"
          onClick={() => action.onClick()}
        >
          {action.label}
        </button>
      )}
    </div>
  );
}
