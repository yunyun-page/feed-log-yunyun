export function FeedCardSkeleton({ featured = false }: { featured?: boolean }) {
  return (
    <div
      className={`glass-card feed-skeleton${featured ? ' feed-skeleton--featured' : ''}`}
      aria-hidden="true"
    >
      <div className="skeleton-row">
        <div className="skeleton skeleton-pill" />
        <div className="skeleton skeleton-time" />
      </div>
      <div className="skeleton skeleton-title" />
      {featured && <div className="skeleton skeleton-thumb" />}
      <div className="skeleton skeleton-line" />
      <div className="skeleton skeleton-line" />
      <div className="skeleton skeleton-line is-short" />
      <div className="skeleton skeleton-footer" />
    </div>
  );
}

export function FeedSkeletonList({ count = 3 }: { count?: number }) {
  return (
    <div className="feed-list" aria-busy="true">
      {Array.from({ length: count }, (_, i) => (
        <FeedCardSkeleton key={i} featured={i === 0} />
      ))}
    </div>
  );
}
