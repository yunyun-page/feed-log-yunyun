import { useI18n } from '../i18n.tsx';

/** B5: lazy 전용 페이지 Suspense 폴백 스켈레톤 */
export function PageLoading({ label }: { label?: string }) {
  const { t } = useI18n();
  return (
    <div className="page-loading" role="status" aria-live="polite">
      <span className="sr-only">{label ?? t('page.loading')}</span>
      <div className="page-loading-inner" aria-hidden="true">
        <span className="skeleton-line skeleton-line--title" />
        <span className="skeleton-line" />
        <span className="skeleton-line" />
        <span className="skeleton-line skeleton-line--short" />
      </div>
    </div>
  );
}
