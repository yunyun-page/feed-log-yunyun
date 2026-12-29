# FeedLog Design System Master

## Source and scope

- Product: personal editorial blog & knowledge archive (Note and News articles, bookmarks, read state, search, admin composition).
- Stack: React 19, Vite 8, TypeScript, TanStack Query, plain CSS semantic tokens, Cloudflare Worker.
- Evidence: `ui-ux-pro-max` (`--variance 3 --motion 2 --density 3`) editorial blog design-system search + codebase audit.
- Style: **Minimalism & Swiss Style** (centered single-column editorial blog, spacious rhythm, subtle motion).
- Marketing landing patterns (hero testimonials, subscriber CTAs, social-proof carousels) are intentionally excluded.

## Pattern

- Centered single-column reading shell (`--blog-shell-max: 780px`) shared across feed, detail, legal, login, and compose pages.
- Sticky global header with hub logo + FeedLog wordmark and right-aligned utility controls.
- Blog masthead: monospace eyebrow → balanced serif display title → hairline rule → minimalist underline tab navigation → compact search bar with quiet underline sort toggles.
- Article stream: single-column vertical list on all breakpoints, borderless entries separated by subtle hairline rules (`--blog-rule`), with the lead/first article marked by a `2px` top accent rule (`--blog-accent`) and enlarged serif title.

## Color roles

Light palette (warm journal brown + cream paper):

| Role | Value |
| --- | --- |
| Background | `#FFFBEB` |
| Foreground | `#0F172A` |
| Card / Surface | `#FFFFFF` |
| Muted | `#F6F6F6` |
| Muted foreground | `#475569` |
| Blog accent | `#92400E` (`--blog-accent`) |
| Blog rule | `#E7DFD6` (`--blog-rule`) |
| Blog rule strong | `#C9BFB3` (`--blog-rule-strong`) |
| Destructive | `#DC2626` |
| Toast surface | `#FFFDF7` with `#1C1917` text, `#92400E` action button |

Dark mode (warm espresso + reading amber):

| Role | Value |
| --- | --- |
| Background | `#1D100C` |
| Surface | `#261814` / `#2A1C18` |
| Foreground | `#F7DDD6` |
| Blog accent | `#FCD34D` (`--blog-accent`) |
| Blog rule | `#46322C` (`--blog-rule`) |
| Blog rule strong | `#6A4E46` (`--blog-rule-strong`) |
| Destructive | `#FFB4AB` |
| Toast surface | `#2A1C18` with `#F7DDD6` text, `#FCD34D` action button |

Note uses the amber container; News uses neutral stone. Color is never the sole indicator of state.

## Typography

- Headings: Crimson Pro with Noto Serif KR fallback.
- Body and UI: Atkinson Hyperlegible with Pretendard Variable and Noto Sans KR fallbacks.
- Metadata: Spline Sans Mono with `tabular-nums` for dates, counts, domains, and tags.
- Prose measure: `max-width: 68ch` (65–75ch target), body line-height `1.72–1.75`.

## Spacing, shape, and elevation

- Spacing scale: 4, 8, 12, 16, 20, 24, 32, 48, and 64px.
- Radii: 4px xs, 6px small, 8px control/media, 12px large/toast, 16px panel.
- Article list entries are flat and borderless with hairline separators (no box shadows).
- Toasts, modals, and lightbox overlays use theme-matched elevation shadows.

## Motion

- State transitions: 150ms (`--dur-fast`).
- Surface transitions: 200ms (`--dur-base`).
- Respect `prefers-reduced-motion: reduce` globally.
- Update flow: `version.json` polling (`no-store`) + `vite:preloadError` triggers an update toast and automatic reload with loop protection (`sessionStorage`).

## Anti-patterns

- Reintroducing a multi-column card grid or boxed card borders on the main blog stream.
- Cold navy/slate hardcoded colors (`#0f172a`) for toasts or overlays that clash with the warm espresso/cream palette.
- Emoji used as structural icons (always use inline SVG components).
- Invisible keyboard focus states, low-contrast muted text (`< 4.5:1`), or skeleton layouts that jump when replaced by real entries.
- Full-width unmeasured body prose on large screens.

## Pre-Delivery Verification Checklist

- [ ] Widths verified: `375px`, `768px`, `1024px`, `1440px` (no horizontal overflow).
- [ ] Light and dark themes tested independently (`>= 4.5:1` text contrast, `>= 3:1` control/icon contrast).
- [ ] Blog list, skeletons, and detail pages share the `780px` single-column shell and `--blog-rule` hairline dividers.
- [ ] Keyboard navigation (`Tab`, `Enter`, `Escape`, `/`, `Ctrl+K`) and visible `--blog-accent` focus rings.
- [ ] `prefers-reduced-motion` and `forced-colors` respected.
- [ ] `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build:vite` pass in CI.
- [ ] `/version.json` returns `200` with `Cache-Control: no-store, no-cache, must-revalidate`.
