import { useEffect, useRef } from 'react';
import { useI18n } from '../i18n.tsx';
import type { Theme } from '../hooks/useTheme.ts';
import { FeedLogLogo } from './FeedLogLogo.tsx';
import { EditIcon } from './Icons.tsx';
import { MaterialIcon } from './MaterialIcon.tsx';
import { YunyunHubLogo } from './YunyunHubLogo.tsx';

interface GlobalHeaderProps {
  isDark: boolean;
  theme: Theme;
  onToggleTheme: () => void;
  isAdmin: boolean;
  onAdminAction: () => void;
  onResetAll: () => void;
  /** 어드민 로그인 상태에서 새 피드 작성 페이지(/admin/compose)로 이동 */
  onCompose?: () => void;
}

/**
 * yunyun.page 표준 상단 통합 헤더.
 * 좌측 브랜드 락업: [허브 로고] CSS 디바이더 [서비스 워드마크 SVG] (Standard 32px / 모바일 Compact 28px).
 * 우측은 관리자·내보내기·RSS·언어·테마 액션.
 */
export function GlobalHeader({
  isDark,
  theme,
  onToggleTheme,
  isAdmin,
  onAdminAction,
  onResetAll,
  onCompose,
}: GlobalHeaderProps) {
  const { t, toggleLang } = useI18n();
  const headerRef = useRef<HTMLElement>(null);

  // sticky 헤더 실측 높이를 CSS 변수로 노출해 사이드바·검색 sticky 오프셋에 쓴다.
  useEffect(() => {
    const node = headerRef.current;
    if (!node || typeof ResizeObserver === 'undefined') return;
    const root = document.documentElement;
    const update = () => {
      root.style.setProperty('--global-header-height', `${node.offsetHeight}px`);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--global-header-height');
    };
  }, []);

  const nextThemeKey =
    theme === 'light' ? 'header.theme.dark' : theme === 'dark' ? 'header.theme.system' : 'header.theme.light';
  const themeIcon = theme === 'system' ? 'brightness_auto' : isDark ? 'light_mode' : 'dark_mode';

  return (
    <header ref={headerRef} className="global-header">
      <div className="global-header-inner">
        <div className="brand-cluster">
          <YunyunHubLogo isDark={isDark} />
          <span className="brand-divider" aria-hidden="true" />
          <a
            href="/"
            className="brand-lockup"
            draggable={false}
            aria-label={t('header.homeLabel')}
            title={t('header.homeLabel')}
            onClick={(e) => {
              e.preventDefault();
              onResetAll();
            }}
          >
            <FeedLogLogo />
          </a>
        </div>

        <div className="topbar-actions">
          {isAdmin && onCompose && (
            <button
              type="button"
              className="glass-btn-primary header-compose-btn"
              onClick={onCompose}
            >
              <EditIcon width={15} height={15} />
              <span>{t('header.compose')}</span>
            </button>
          )}
          <button
            type="button"
            className="header-admin-link"
            onClick={onAdminAction}
            aria-label={isAdmin ? t('header.logout') : t('header.admin')}
          >
            <MaterialIcon name={isAdmin ? 'lock_open' : 'lock'} size={16} />
            <span>{isAdmin ? t('header.logout') : t('header.admin')}</span>
          </button>
          <a
            href="/export.json"
            download
            className="glass-btn icon-square-btn header-export-btn"
            aria-label={t('header.export')}
            title={`${t('header.export')} (JSON)`}
          >
            <MaterialIcon name="download" size={18} />
          </a>
          <a
            href="/rss.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="glass-btn icon-square-btn header-rss-btn"
            aria-label={t('header.rss')}
            title={t('header.rss')}
          >
            <MaterialIcon name="rss_feed" size={18} />
          </a>
          <button
            type="button"
            className="glass-btn icon-square-btn"
            onClick={toggleLang}
            title={t('header.lang')}
            aria-label={t('header.lang')}
          >
            <MaterialIcon name="translate" size={18} />
          </button>
          <button
            type="button"
            className="glass-btn icon-square-btn"
            onClick={onToggleTheme}
            title={t(nextThemeKey)}
            aria-label={t(nextThemeKey)}
          >
            <MaterialIcon name={themeIcon} size={18} />
          </button>
        </div>
      </div>
    </header>
  );
}
