import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n.tsx';
import { CloseIcon } from './Icons.tsx';
import { MaterialIcon } from './MaterialIcon.tsx';

interface SearchHeaderProps {
  active: boolean;
  query: string;
  onChangeQuery: (value: string) => void;
  selectedTagName: string | null;
  /** B1: 태그별 RSS 링크에 사용할 슬러그 */
  selectedTagSlug?: string | null;
  onClearTag: () => void;
}

const RECENT_KEY = 'feedlog_recent_searches';
const MAX_RECENT = 6;

function readRecentSearches(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string').slice(0, MAX_RECENT)
      : [];
  } catch {
    return [];
  }
}

function persistRecentSearches(list: string[]) {
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

export function SearchHeader({
  active,
  query,
  onChangeQuery,
  selectedTagName,
  selectedTagSlug,
  onClearTag,
}: SearchHeaderProps) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const [recent, setRecent] = useState<string[]>(readRecentSearches);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = document.activeElement;
      const isEditable =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || (target as HTMLElement | null)?.isContentEditable;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        if (e.altKey || document.querySelector('[role="dialog"]')) return;
        e.preventDefault();
        inputRef.current?.focus();
      } else if (
        e.key === '/' &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !isEditable &&
        !document.querySelector('[role="dialog"]')
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (e.key === 'Escape' && document.activeElement === inputRef.current) {
        inputRef.current?.blur();
        setFocused(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active]);

  const commitSearch = (value: string) => {
    const clean = value.trim();
    if (!clean) return;
    setRecent((prev) => {
      const next = [clean, ...prev.filter((item) => item !== clean)].slice(0, MAX_RECENT);
      persistRecentSearches(next);
      return next;
    });
  };

  const clearRecent = () => {
    setRecent([]);
    persistRecentSearches([]);
  };

  const showRecent = focused && !query.trim() && recent.length > 0;

  return (
    <div className="search-header">
      <div
        onFocus={() => setFocused(true)}
        onBlur={(e) => {
          if (e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget)) return;
          setFocused(false);
        }}
      >
        <div className="glass-panel search-bar-card">
          <div className="search-input-wrap">
            <span className="search-input-icon">
              <MaterialIcon name="search" size={18} />
            </span>
            <input
              ref={inputRef}
              type="search"
              className="search-input"
              value={query}
              onChange={(e) => onChangeQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitSearch(query);
              }}
              placeholder={t('search.placeholder')}
              aria-label={t('search.label')}
              autoComplete="off"
            />
          </div>
          {query && (
            <button
              type="button"
              className="glass-btn icon-square-btn search-clear-btn"
              onClick={() => {
                onChangeQuery('');
                inputRef.current?.focus();
              }}
              aria-label={t('search.clear')}
            >
              <CloseIcon width={16} height={16} />
            </button>
          )}
          {!query && (
            <kbd className="search-kbd-hint" aria-hidden="true">
              /
            </kbd>
          )}
          <button
            type="button"
            className="sidebar-reset-link search-arrow-btn"
            onClick={() => commitSearch(query)}
            aria-label={t('search.run')}
            title={t('search.run')}
          >
            <MaterialIcon name="arrow_forward" size={18} />
          </button>
        </div>

        {showRecent && (
          <div className="glass-panel-strong search-recent" role="group" aria-label={t('search.recent')}>
            <div className="search-recent-header">
              <span>{t('search.recent')}</span>
              <button type="button" className="sidebar-reset-link" onClick={clearRecent}>
                {t('search.clearRecent')}
              </button>
            </div>
            {recent.map((item) => (
              <button
                key={item}
                type="button"
                className="search-recent-item"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChangeQuery(item);
                  commitSearch(item);
                  inputRef.current?.focus();
                }}
              >
                <MaterialIcon name="search" size={14} />
                <span>{item}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {selectedTagName && (
        <div className="active-filter-row">
          <button
            type="button"
            className="active-filter-chip"
            onClick={onClearTag}
            title={t('search.clearTag', { name: selectedTagName })}
            aria-label={t('search.clearTag', { name: selectedTagName })}
          >
            <span>
              {t('search.tagFilter')}: #{selectedTagName}
            </span>
            <CloseIcon width={14} height={14} />
          </button>
          {selectedTagSlug && (
            <a
              href={`/tags/${encodeURIComponent(selectedTagSlug)}/rss.xml`}
              target="_blank"
              rel="noopener noreferrer"
              className="glass-btn icon-square-btn active-filter-rss"
              aria-label={t('search.tagRss')}
              title={t('search.tagRss')}
            >
              <MaterialIcon name="rss_feed" size={16} />
            </a>
          )}
        </div>
      )}
    </div>
  );
}
