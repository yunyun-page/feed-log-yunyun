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

interface QueuedToast {
  message: string;
  variant: ToastVariant;
  options?: ToastOptions;
}

const MAX_QUEUE = 3;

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

export function getToastLive(variant: ToastVariant): 'polite' | 'assertive' {
  return variant === 'error' ? 'assertive' : 'polite';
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
  const pendingRef = useRef<QueuedToast[]>([]);
  const showingRef = useRef(false);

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

  const showNowRef = useRef<(msg: string, variant?: ToastVariant, options?: ToastOptions) => void>(() => {});

  const promoteNext = useCallback(() => {
    const next = pendingRef.current.shift();
    if (next) {
      // Defer to allow state to settle before showing next
      window.setTimeout(() => {
        showNowRef.current(next.message, next.variant, next.options);
      }, 0);
    }
  }, []);

  const dismissToast = useCallback(() => {
    clearTimer();
    isPausedRef.current = false;
    showingRef.current = false;
    setToastMessage(null);
    setToastAction(null);
    releaseActiveControls();
    promoteNext();
  }, [clearTimer, promoteNext, releaseActiveControls]);

  const showNow = useCallback((msg: string, variant: ToastVariant = 'info', options?: ToastOptions) => {
    clearTimer();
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
    showingRef.current = true;
    setToastMessage(msg);
    setToastVariant(variant);
    setToastDurationMs(effectiveDuration);
    setToastAction(options?.action ?? null);
    setToastKey((prev) => prev + 1);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      isPausedRef.current = false;
      showingRef.current = false;
      setToastMessage(null);
      setToastAction(null);
      releaseActiveControls();
      promoteNext();
    }, effectiveDuration);
  }, [clearTimer, durationMs, promoteNext, releaseActiveControls]);

  useEffect(() => { showNowRef.current = showNow; }, [showNow]);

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
      showingRef.current = false;
      setToastMessage(null);
      setToastAction(null);
      releaseActiveControls();
      promoteNext();
    }, remainingMsRef.current);
  }, [dismissToast, promoteNext, releaseActiveControls]);

  const showToast = useCallback(
    (msg: string, variant: ToastVariant = 'info', options?: ToastOptions) => {
      if (showingRef.current) {
        pendingRef.current.push({ message: msg, variant, options });
        // keep total max 3 (1 showing + up to 2 pending)
        while (pendingRef.current.length > MAX_QUEUE - 1) {
          const dropIdx = pendingRef.current.findIndex((q) => !q.options?.action);
          if (dropIdx > -1) pendingRef.current.splice(dropIdx, 1);
          else pendingRef.current.shift();
        }
        return;
      }
      showNow(msg, variant, options);
    },
    [showNow]
  );

  // Keep active controls in sync with current toast
  useEffect(() => {
    if (toastMessage !== null) {
      const controls: ToastTimerControls = {
        pause: pauseToast,
        resume: resumeToast,
        dismiss: dismissToast,
      };
      controlsRef.current = controls;
      activeToastControls = controls;
    } else {
      showingRef.current = false;
      releaseActiveControls();
    }
  }, [toastMessage, toastKey, pauseToast, resumeToast, dismissToast, releaseActiveControls]);

  useEffect(() => {
    return () => {
      clearTimer();
      isPausedRef.current = false;
      pendingRef.current = [];
      showingRef.current = false;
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

