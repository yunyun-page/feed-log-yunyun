# FeedLog Design System Master

## Source and scope

- Product: personal knowledge archive with Note and News timelines, bookmarks, read state, search, and admin composition.
- Stack: React 19, Vite 8, TypeScript, TanStack Query, plain CSS semantic tokens, Cloudflare Worker.
- Evidence: codebase audit plus ui-ux-pro-max product, style, color, typography, UX, icon, chart, and React searches in `research/`.
- Product matches: Book & Reading Tracker and Bookmark & Read-Later.
- Style matches: Swiss Modernism 2.0 and Minimalism & Swiss Style, with Editorial Grid / Magazine as a secondary pattern.
- The marketing landing patterns returned by the generic design-system search are not applicable to this SPA. Hero testimonials, subscriber CTAs, and marketing social-proof sections are intentionally excluded.

## Pattern

Use a centered reading frame with a sticky global header, a compact feed hero, search and filter controls, and a timeline that becomes a two-column editorial grid at 768px. Detail, legal, login, and compose pages reuse the same shell and semantic tokens. Keep reading measure bounded and reflow to one column on small screens.

## Color roles

Light palette derived from the Book & Reading Tracker recommendation:

| Role | Value |
| --- | --- |
| Background | `#FFFBEB` |
| Foreground | `#0F172A` |
| Card | `#FFFFFF` |
| Muted | `#F6F6F6` |
| Muted foreground | `#475569` |
| Border | `#E7E5E4` |
| Primary | `#78716C` |
| On primary | `#FFFFFF` |
| Secondary | `#92400E` |
| On secondary | `#FFFFFF` |
| Accent / CTA | `#D97706` |
| On accent | `#000000` |
| Destructive | `#DC2626` |
| Ring | `#78716C` |

Dark mode uses warm ink surfaces (`#1D100C`, `#261814`, `#2A1C18`), light foreground `#F7DDD6`, primary `#D6D3D1`, secondary and accent `#FCD34D`, and destructive `#FFB4AB`. Essential control borders use the stronger control token rather than the subtle decorative border.

Note uses the secondary reading-amber container. News uses a neutral stone container. Status colors have separate success, warning, info, and destructive roles; color is never the only state indicator.

## Typography

- Headings: Crimson Pro with Noto Serif KR fallback.
- Body and UI: Atkinson Hyperlegible with Pretendard Variable and Noto Sans KR fallbacks.
- Metadata: Spline Sans Mono with tabular numerals for dates, counts, domains, and tags.
- Body reading size starts at 14px/22px and increases to 16px/26px on larger screens for detail content.

## Spacing, shape, and elevation

- Spacing scale: 4, 8, 12, 16, 20, 24, 32, 48, and 64px.
- Radii: 6px small, 8px control/card, 12px large, 16px panel, and 9999px only for status pills.
- Surfaces are flat with hairline borders. Card shadows are prohibited; modal and lightbox elevation may use the modal shadow token.
- Ambient mesh and blur are decorative only and disappear under reduced transparency or reduced motion.

## Motion

- State transitions: 150ms.
- Surface transitions: 200ms.
- Slow transitions: 320ms maximum.
- Use `prefers-reduced-motion: reduce` to remove non-essential animation and transform feedback.
- Avoid layout-shifting hover transforms and pulsing calls to action.

## Component rules

- Buttons and links have visible hover, active, disabled, and `focus-visible` states.
- Clickable elements use a pointer cursor; disabled controls do not.
- Icons are inline SVG. Decorative icons are hidden from assistive technology; icon-only controls have accessible names.
- Forms retain values and inline errors after failed submission. Errors use `role="alert"` or an appropriate live region.
- Modals trap and restore focus, close on Escape, and do not close while a destructive operation is in progress.
- Toasts pause on hover and focus; errors remain long enough to read.

## Anti-patterns

- Marketing hero, testimonial carousel, subscriber form, or promotional CTA in the feed UI.
- Emoji or icon fonts used as structural icons; use the existing SVG icon components.
- Hardcoded per-screen colors, fonts, spacing, radii, shadows, or inline styles.
- Low-contrast muted text, invisible focus states, missing reduced-motion handling, and color-only status.
- Horizontal overflow, clipped chips or badges at narrow widths, and controls hidden behind sticky UI.
- Closing or cancelling a form while submission is in progress.

## Verification

Check 375px, 768px, 1024px, and 1440px widths; light and dark themes; text contrast of at least 4.5:1; essential control contrast of at least 3:1; keyboard focus; reduced motion; lint; typecheck; tests; and production build.
