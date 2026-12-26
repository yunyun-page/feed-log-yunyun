import { useState, useCallback, useRef, useEffect } from 'react';

export type ToastVariant = 'info' | 'success' | 'error';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastOptions {
  action?: ToastAction;
  durationMs?: number;
}

export function useToast(durationMs = 3000) {
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastVariant, setToastVariant] = useState<ToastVariant>('info');
  const [toastDurationMs, setToastDurationMs] = useState(durationMs);
  const [toastKey, setToastKey] = useState<number>(0);
  const [toastAction, setToastAction] = useState<ToastAction | null>(null);
  const timerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (msg: string, variant: ToastVariant = 'info', options?: ToastOptions) => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      // 에러는 읽을 시간을 벌어 5초 유지한다 (일반 토스트 3s, 실행 취소 액션은 6s).
      const base = options?.durationMs ?? durationMs;
      const effectiveDuration =
        options?.action !== undefined
          ? Math.max(base, 6000)
          : variant === 'error'
            ? Math.max(base, 5000)
            : base;
      setToastMessage(msg);
      setToastVariant(variant);
      setToastDurationMs(effectiveDuration);
      setToastAction(options?.action ?? null);
      setToastKey((prev) => prev + 1);
      timerRef.current = window.setTimeout(() => {
        setToastMessage(null);
        setToastAction(null);
        timerRef.current = null;
      }, effectiveDuration);
    },
    [durationMs]
  );

  const dismissToast = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setToastMessage(null);
    setToastAction(null);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  return {
    toastMessage,
    toastVariant,
    toastDurationMs,
    toastKey,
    toastAction,
    showToast,
    dismissToast,
  };
}
