import { useEffect, useState } from 'react';
import { useEscape } from '../hooks/useEscape.ts';
import type { Theme } from '../hooks/useTheme.ts';
import { useI18n } from '../i18n.tsx';
import { ApiError, loginAdmin } from '../services/api.ts';
import { FeedLogLogo } from './FeedLogLogo.tsx';
import { MaterialIcon } from './MaterialIcon.tsx';

interface AdminLoginPageProps {
  isDark: boolean;
  theme: Theme;
  onToggleTheme: () => void;
  onSuccess: () => void;
  onClose: () => void;
}

function parseRetrySeconds(err: ApiError): number {
  if (typeof err.retryAfter === 'number' && err.retryAfter > 0) {
    return Math.ceil(err.retryAfter);
  }
  const match = /(\d+)/.exec(err.message);
  const parsed = match ? Number.parseInt(match[1], 10) : Number.NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 60;
}

/**
 * Stitch Admin Login 전용 페이지 (/admin).
 * 미니멀 상단 바(돌아가기 · 테마) + 중앙 카드.
 * 백엔드 인증은 비밀번호 전용이라 이메일 입력은 제공하지 않는다.
 */
export function AdminLoginPage({ isDark, theme, onToggleTheme, onSuccess, onClose }: AdminLoginPageProps) {
  const { t } = useI18n();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryAfter, setRetryAfter] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  useEscape(!submitting, onClose);

  // 429 잠금 카운트다운 — 1초마다 감소, 0이 되면 자동 해제
  useEffect(() => {
    if (retryAfter <= 0) return;
    const timer = window.setTimeout(() => {
      setRetryAfter((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [retryAfter]);

  const displayError =
    retryAfter > 0 ? t('admin.login.error.rateLimit', { n: retryAfter }) : error;
  const lockedOut = retryAfter > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || lockedOut) return;
    if (!password.trim()) {
      setError(t('admin.login.error.empty'));
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await loginAdmin(password);
      onSuccess();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 429) {
          setError(null);
          setRetryAfter(parseRetrySeconds(err));
        } else if (err.status === 401) {
          setError(t('admin.login.error.invalid'));
        } else {
          setError(err.message);
        }
      } else {
        setError(t('admin.login.error.network'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-page">
      <header className="login-page-header">
        <div className="login-page-header-inner">
          <button type="button" className="back-link" onClick={onClose} disabled={submitting}>
            <MaterialIcon name="arrow_back" size={18} />
            <span className="back-label back-label--long">{t('detail.back')}</span>
            <span className="back-label back-label--short">{t('detail.backShort')}</span>
          </button>
          <button
            type="button"
            className="glass-btn icon-square-btn"
            onClick={onToggleTheme}
            title={
              theme === 'light'
                ? t('header.theme.dark')
                : theme === 'dark'
                  ? t('header.theme.system')
                  : t('header.theme.light')
            }
            aria-label={
              theme === 'light'
                ? t('header.theme.dark')
                : theme === 'dark'
                  ? t('header.theme.system')
                  : t('header.theme.light')
            }
          >
            <MaterialIcon
              name={theme === 'system' ? 'brightness_auto' : isDark ? 'light_mode' : 'dark_mode'}
              size={18}
            />
          </button>
        </div>
      </header>

      <main className="login-page-main">
        <section className="glass-panel login-card" aria-label={t('admin.login.title')}>
          <header className="login-card-head">
            <div className="login-brand-row">
              <FeedLogLogo />
              <span className="brand-yunyun-chip">@yunyun</span>
            </div>
            <h1 className="login-title">{t('admin.login.title')}</h1>
            <p className="login-desc">{t('admin.login.subtitle')}</p>
          </header>

          <form className="login-form" onSubmit={handleSubmit} aria-busy={submitting}>
            <div>
              <label className="composer-field-label" htmlFor="admin-password">
                {t('admin.login.password')}
              </label>
              <div className="password-field-wrap">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  className="glass-field"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (!lockedOut) setError(null);
                  }}
                  placeholder={t('admin.login.password')}
                  autoComplete="current-password"
                  autoFocus
                  aria-invalid={Boolean(displayError)}
                  aria-describedby={displayError ? 'admin-login-error' : undefined}
                />
                <button
                  type="button"
                  className="glass-btn icon-square-btn password-toggle-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? t('admin.login.hide') : t('admin.login.show')}
                  aria-pressed={showPassword}
                >
                  <MaterialIcon name={showPassword ? 'visibility_off' : 'visibility'} size={18} />
                </button>
              </div>
            </div>

            {displayError && (
              <div className="composer-field-error" id="admin-login-error" role="alert">
                {displayError}
              </div>
            )}

            <button
              type="submit"
              className="glass-btn-primary login-submit"
              disabled={submitting || lockedOut}
              aria-busy={submitting}
            >
              {submitting ? t('admin.login.submitting') : t('admin.login.submit')}
            </button>
          </form>

          <footer className="login-card-footer">
            <span className="login-card-domain">{t('admin.login.domain')}</span>
            <span className="login-card-legal">
              <a href="/privacy">{t('footer.privacy')}</a>
              <span aria-hidden="true">·</span>
              <a href="/terms">{t('footer.terms')}</a>
            </span>
            <button type="button" className="sidebar-reset-link" onClick={onClose} disabled={submitting}>
              {t('admin.login.backToArchive')}
            </button>
          </footer>
        </section>
      </main>
    </div>
  );
}
