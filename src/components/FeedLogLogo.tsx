/**
 * FeedLog service logo SVG — Minimalism & Swiss Style geometric mark.
 * Crisp Cobalt Blue (#2563EB) rounded-square mark with tabular horizontal bars and dot.
 */
export function FeedLogLogo() {
  return (
    <svg
      className="feedlog-logo"
      viewBox="0 0 128 32"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="32" height="32" rx="6" fill="#2563EB" />
      <rect x="8" y="8.5" width="16" height="3" rx="1" fill="#FFFFFF" />
      <rect x="8" y="14.5" width="11" height="3" rx="1" fill="#FFFFFF" fillOpacity="0.9" />
      <rect x="8" y="20.5" width="6.5" height="3" rx="1" fill="#FFFFFF" fillOpacity="0.8" />
      <circle cx="20.5" cy="22" r="2" fill="#FFFFFF" />
      <text x="40" y="21.5" className="feedlog-logo-text">
        FeedLog
      </text>
    </svg>
  );
}
