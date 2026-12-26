import type { ReactNode } from 'react';
import type { ArchiveStats, PostType } from '../../shared/types.ts';
import { useI18n, type MessageKey } from '../i18n.tsx';
import {
  BookmarkIcon,
  FileTextIcon,
  LayersIcon,
  LockIcon,
  NewspaperIcon,
  UnlockIcon,
} from './Icons.tsx';

export type FeedTab = 'all' | PostType | 'bookmarks';

interface LeftFloatingRailProps {
  activeTab: FeedTab;
  onSelectTab: (tab: FeedTab) => void;
  stats: ArchiveStats;
  bookmarkCount: number;
  isAdmin: boolean;
  onAdminAction: () => void;
}

const NAV_ITEMS: {
  value: FeedTab;
  labelKey: MessageKey;
  icon: (active: boolean) => ReactNode;
  count: (stats: ArchiveStats, bookmarkCount: number) => number;
}[] = [
  {
    value: 'all',
    labelKey: 'nav.all',
    icon: () => <LayersIcon />,
    count: (stats) => stats.totalCount,
  },
  {
    value: 'note',
    labelKey: 'nav.note',
    icon: () => <FileTextIcon />,
    count: (stats) => stats.noteCount,
  },
  {
    value: 'news',
    labelKey: 'nav.news',
    icon: () => <NewspaperIcon />,
    count: (stats) => stats.newsCount,
  },
  {
    value: 'bookmarks',
    labelKey: 'nav.bookmarks',
    icon: (active) => <BookmarkIcon filled={active} />,
    count: (_stats, bookmarkCount) => bookmarkCount,
  },
];

/**
 * 경량화한 좌측 레일 — 브랜드·테마·RSS는 상단 글로벌 헤더로 이동했고
 * 여기서는 내비게이션 카운트와 최하단 어드민 텍스트 링크만 남긴다.
 */
export function LeftFloatingRail({
  activeTab,
  onSelectTab,
  stats,
  bookmarkCount,
  isAdmin,
  onAdminAction,
}: LeftFloatingRailProps) {
  const { t } = useI18n();
  return (
    <aside className="left-rail-col" aria-label="피드 내비게이션">
      <div className="rail-card">
        <nav className="rail-nav-list" aria-label="피드 종류">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.value;
            return (
              <button
                key={item.value}
                type="button"
                className={`rail-nav-btn ${isActive ? 'is-active' : ''}`}
                onClick={() => onSelectTab(item.value)}
                aria-current={isActive ? 'page' : undefined}
              >
                <span className="rail-nav-left">
                  {item.icon(isActive)}
                  <span>{t(item.labelKey)}</span>
                </span>
                <span className="rail-count-pill">{item.count(stats, bookmarkCount)}</span>
              </button>
            );
          })}
        </nav>

        <div className="rail-admin-section">
          <button type="button" className="rail-admin-link" onClick={onAdminAction}>
            {isAdmin ? <UnlockIcon width={13} height={13} /> : <LockIcon width={13} height={13} />}
            <span>{isAdmin ? t('header.logout') : t('header.admin')}</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
