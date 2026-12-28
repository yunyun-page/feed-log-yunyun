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

interface ToastTimerControls {
  pause: () => void;
  resume: () => void;
  dismiss: () => void;
}

let activeToastControls: ToastTimerControls | null = null;

export function pauseActiveToast(): void {
  activeToastControls?.pause();
}

export function resumeActiveToast(): void {
  activeToastControls?.resume();
}

export function dismissActiveToast(): void {
  activeToastControls?.dismiss();
}

export function useToast(durationMs = 3000) {
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastVariant, setToastVariant] = useState<ToastVariant>('info');
  const [toastDurationMs, setToastDurationMs] = useState(durationMs);
  const [toastKey, setToastKey] = useState<number>(0);
  const [toastAction, setToastAction] = useState<ToastAction | null>(null);
  const timerRef = useRef<number | null>(null);
  const remainingMsRef = useRef(durationMs);
  const startedAtRef = useRef(0);
  const isPausedRef = useRef(false);
  const controlsRef = useRef<ToastTimerControls | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const releaseActiveControls = useCallback(() => {
    if (activeToastControls === controlsRef.current) {
      activeToastControls = null;
    }
  }, []);

  const dismissToast = useCallback(() => {
    clearTimer();
    isPausedRef.current = false;
    setToastMessage(null);
    setToastAction(null);
    releaseActiveControls();
  }, [clearTimer, releaseActiveControls]);

  const pauseToast = useCallback(() => {
    if (timerRef.current === null || isPausedRef.current) {
      return;
    }
    const elapsed = Date.now() - startedAtRef.current;
    remainingMsRef.current = Math.max(0, remainingMsRef.current - elapsed);
    window.clearTimeout(timerRef.current);
    timerRef.current = null;
    isPausedRef.current = true;
  }, []);

  const resumeToast = useCallback(() => {
    if (!isPausedRef.current) {
      return;
    }
    isPausedRef.current = false;
    if (remainingMsRef.current <= 0) {
      dismissToast();
      return;
    }
    startedAtRef.current = Date.now();
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      isPausedRef.current = false;
      dismissToast();
    }, remainingMsRef.current);
  }, [dismissToast]);

  const showToast = useCallback(
    (msg: string, variant: ToastVariant = 'info', options?: ToastOptions) => {
      clearTimer();
      // 에러는 읽을 시간을 벌어 5초 유지한다 (일반 토스트 3s, 실행 취소 액션은 6s).
      const base = options?.durationMs ?? durationMs;
      const effectiveDuration =
        options?.action !== undefined
          ? Math.max(base, 6000)
          : variant === 'error'
            ? Math.max(base, 5000)
            : base;
      isPausedRef.current = false;
      remainingMsRef.current = effectiveDuration;
      startedAtRef.current = Date.now();
      setToastMessage(msg);
      setToastVariant(variant);
      setToastDurationMs(effectiveDuration);
      setToastAction(options?.action ?? null);
      setToastKey((prev) => prev + 1);
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        isPausedRef.current = false;
        dismissToast();
      }, effectiveDuration);
      const controls: ToastTimerControls = {
        pause: pauseToast,
        resume: resumeToast,
        dismiss: dismissToast,
      };
      controlsRef.current = controls;
      activeToastControls = controls;
    },
    [clearTimer, dismissToast, durationMs, pauseToast, resumeToast]
  );

  useEffect(() => {
    return () => {
      clearTimer();
      isPausedRef.current = false;
      releaseActiveControls();
    };
  }, [clearTimer, releaseActiveControls]);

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
