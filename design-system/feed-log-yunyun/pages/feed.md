# Feed Page Overrides

These rules override `MASTER.md` only where the main blog index differs from the global system.

## Layout

- Centered single-column shell (`780px`) on all breakpoints — do not switch to a 2-column grid at `768px+`.
- Masthead stack: eyebrow → serif display `<h1>` → hairline bottom rule → underline tab navigation (`FeedToolbar`) → compact search bar with right-aligned underline sort toggles → result count.
- Articles are borderless entries separated by `--blog-rule` hairline dividers; the first article (`feed-card--featured`) gets a `2px` `--blog-accent` top bar and enlarged serif headline.
- Loading skeletons (`FeedCardSkeleton`) mirror the borderless hairline layout and top accent bar so content swap never shifts layout.

## Accessibility

- Visible `--blog-accent` focus ring on every article (`feed-card:focus-visible`), tab, sort control, and action button.
- Underline tabs expose `aria-pressed`; sort controls expose `aria-pressed`; result count uses `role="status"` and `aria-atomic="true"`.
- Reduced motion disables reveal stagger and skeleton shimmer.
