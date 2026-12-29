# Post Detail Page Overrides

These rules override `MASTER.md` for `/p/:id`.

## Layout

- Reuses the `780px` single-column editorial shell.
- Header block (`.detail-article-head`) separates metadata/title from body prose using `--blog-rule`.
- Body prose stays within comfortable reading measure (`65–75ch`) with generous vertical rhythm.
- Related News, previous/next links, share, bookmark, and admin actions stay visually quiet beneath the article.

## Accessibility

- Clear heading hierarchy (`<h1>` article title, `<h2>+` inside markdown body).
- Back link and prev/next navigation have descriptive labels and visible keyboard focus.
- Images open in the accessible lightbox with keyboard Escape/Arrow navigation.
