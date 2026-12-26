import type { ReactNode } from 'react';
import type { ArchiveStats } from '../../shared/types.ts';
import { useI18n, type MessageKey } from '../i18n.tsx';
import { MaterialIcon } from './MaterialIcon.tsx';
import type { FeedTab } from './LeftFloatingRail.tsx';

interface FeedToolbarProps {
  activeTab: FeedTab;
  onSelectTab: (tab: FeedTab) => void;
  bookmarkCount: number;
  stats: ArchiveStats;
}

/* Stitch tabs-with-icon: 아이콘 + 라벨 + mono 카운트 (모바일은 아이콘 숨김) */
const TABS: {
  value: FeedTab;
  labelKey: MessageKey;
  icon: () => ReactNode;
  count: (stats: ArchiveStats, bookmarkCount: number) => number;
}[] = [
  { value: 'all', labelKey: 'nav.all', icon: () => <MaterialIcon name="layers" size={16} />, count: (s) => s.totalCount },
  { value: 'note', labelKey: 'nav.note', icon: () => <MaterialIcon name="description" size={16} />, count: (s) => s.noteCount },
  { value: 'news', labelKey: 'nav.news', icon: () => <MaterialIcon name="newspaper" size={16} />, count: (s) => s.newsCount },
  {
    value: 'bookmarks',
    labelKey: 'nav.bookmarks',
    icon: () => <MaterialIcon name="bookmark" size={16} />,
    count: (_s, bookmarkCount) => bookmarkCount,
  },
];

export function FeedToolbar({ activeTab, onSelectTab, bookmarkCount, stats }: FeedToolbarProps) {
  const { t } = useI18n();
  return (
    <div className="feed-tabs" role="tablist" aria-label="피드 분류">
      {TABS.map((tab) => {
        const isActive = activeTab === tab.value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            id={`feed-tab-${tab.value}`}
            aria-selected={isActive}
            className={`feed-tab${isActive ? ' is-active' : ''}`}
            onClick={() => onSelectTab(tab.value)}
          >
            <span className="feed-tab-icon" aria-hidden="true">
              {tab.icon()}
            </span>
            <span>{t(tab.labelKey)}</span>
            <span className="feed-tab-count">{tab.count(stats, bookmarkCount)}</span>
          </button>
        );
      })}
    </div>
  );
}
