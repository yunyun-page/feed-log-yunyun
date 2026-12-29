import { useEffect, useRef } from 'react';
import { useI18n } from '../i18n.tsx';
import type { ToastOptions, ToastVariant } from './useToast.ts';

type ShowToast = (msg: string, variant?: ToastVariant, options?: ToastOptions) => void;

const CHECK_INTERVAL_MS = 5 * 60 * 1000;
const INITIAL_DELAY_MS = 2_000;
const RELOAD_DELAY_MS = 2_500;
const RELOADED_VERSION_KEY = 'feedlog_reloaded_version';
const UPDATED_NOTICE_KEY = 'feedlog_updated_notice';

interface VersionPayload {
  version?: unknown;
}

function readSession(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSession(key: string, value: string): void {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // ignore storage errors
  }
}

function removeSession(key: string): void {
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
}

export function useAppUpdate(showToast: ShowToast, enabled = import.meta.env.PROD): void {
  const { t } = useI18n();
  const showToastRef = useRef(showToast);
  const tRef = useRef(t);
  const updateTriggeredRef = useRef(false);
  const reloadTimerRef = useRef<number | null>(null);

  useEffect(() => {
    showToastRef.current = showToast;
    tRef.current = t;
  }, [showToast, t]);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    // 직전 강제 새로고침 직후라면 업데이트 완료 토스트를 1회 표시한다.
    if (readSession(UPDATED_NOTICE_KEY) === '1') {
      removeSession(UPDATED_NOTICE_KEY);
      showToastRef.current(tRef.current('toast.appUpdated'), 'success', { durationMs: 4000 });
    }

    const performReload = (targetVersion: string) => {
      writeSession(RELOADED_VERSION_KEY, targetVersion);
      writeSession(UPDATED_NOTICE_KEY, '1');
      window.location.reload();
    };

    const triggerUpdate = (remoteVersion: string, immediate = false) => {
      if (updateTriggeredRef.current) return;
      updateTriggeredRef.current = true;

      const alreadyReloaded = readSession(RELOADED_VERSION_KEY) === remoteVersion;
      const reloadNow = () => {
        if (reloadTimerRef.current !== null) {
          window.clearTimeout(reloadTimerRef.current);
          reloadTimerRef.current = null;
        }
        performReload(remoteVersion);
      };

      showToastRef.current(tRef.current('toast.appUpdating'), 'info', {
        durationMs: alreadyReloaded ? 8000 : Math.max(RELOAD_DELAY_MS + 1500, 4000),
        action: {
          label: tRef.current('toast.reloadNow'),
          onClick: reloadNow,
        },
      });

      // 동일 버전에 대해 이미 자동 새로고침했다면 무한 루프를 막고 수동 버튼만 유지한다.
      if (alreadyReloaded) return;

      if (immediate) {
        reloadTimerRef.current = window.setTimeout(reloadNow, 1200);
      } else {
        reloadTimerRef.current = window.setTimeout(reloadNow, RELOAD_DELAY_MS);
      }
    };

    let checking = false;
    const checkVersion = async () => {
      if (checking || updateTriggeredRef.current) return;
      checking = true;
      try {
        const res = await fetch(`/version.json?_=${Date.now()}`, {
          cache: 'no-store',
          headers: { 'Cache-Control': 'no-cache' },
        });
        if (!res.ok) return;
        const data = (await res.json()) as VersionPayload;
        const remoteVersion = typeof data?.version === 'string' ? data.version.trim() : '';
        if (!remoteVersion || remoteVersion === __APP_VERSION__) return;
        triggerUpdate(remoteVersion);
      } catch {
        // 네트워크 오류나 오프라인 상태는 무시한다.
      } finally {
        checking = false;
      }
    };

    const initialTimer = window.setTimeout(() => {
      void checkVersion();
    }, INITIAL_DELAY_MS);

    const intervalId = window.setInterval(() => {
      void checkVersion();
    }, CHECK_INTERVAL_MS);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void checkVersion();
      }
    };

    const onOnline = () => {
      void checkVersion();
    };

    const onPreloadError = (event: Event) => {
      event.preventDefault();
      triggerUpdate(`preload-${Date.now()}`, true);
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('online', onOnline);
    window.addEventListener('vite:preloadError', onPreloadError);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
      if (reloadTimerRef.current !== null) {
        window.clearTimeout(reloadTimerRef.current);
        reloadTimerRef.current = null;
      }
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('vite:preloadError', onPreloadError);
    };
  }, [enabled]);
}
