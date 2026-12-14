# Deutsch Study Studio

A local-first German learning material organizer and PDF study studio.

## Implemented foundation

- Responsive app shell for desktop, tablet, and mobile.
- PWA manifest and service worker for installability and app-shell caching.
- Paste lesson text or open a local `.txt` / `.md` file.
- Continuous reading preview and a preliminary page-preview mode.
- Explicit **Save PDF** action; it opens the browser print dialog only when clicked.
- Arabic RTL and German/English LTR support.
- Local projects dashboard: create, save, reopen, and delete projects.
- Lightweight interface transitions and skeleton loading placeholders for project and preview loading.\n- Light and dark themes with system preference by default, manual override, and a circular reveal transition inspired by the A1 app.
- Motion respects the system-level reduced-motion preference, including the theme reveal.
- Project data is stored in IndexedDB on the current browser/device.
- Original text is stored as `originalContent`, separately from structured content and optional enhancements.
- Phase 2 foundation: a local, deterministic structure proposal that segments source text into blocks and records exact source offsets.
- Users explicitly approve a proposed structure before it becomes part of the project's `structuredContent`; source text is never rewritten by this organizer.

## Run locally

Use a local static server (service workers and installability do not work reliably from `file://`):

```bash
python -m http.server 8000
```

Then open http://localhost:8000.

For installation and full PWA behavior, deploy over HTTPS.

## Local storage and backups

Projects are stored in the browser's IndexedDB. They are not uploaded to GitHub, Vercel, or a cloud database. Clearing browser site data or changing devices can remove or make those projects unavailable. A portable JSON backup/import workflow is planned but is not implemented yet.

## Current limitations

- The page preview is preliminary; true automatic A4 pagination is not implemented.
- Automatic semantic recognition of lesson-specific sections (grammar, vocabulary, dialogues, exercises, etc.) is not implemented; current organization is a source-preserving structural proposal based on paragraph boundaries and simple line patterns.
- Full source-to-layout integrity validation and visual layout editing are not implemented.
- Visual layout editing is not implemented.
- JSON backup export/import is not implemented.
- PDF/Word source-file import remains deferred; currently supported source files are plain text and Markdown.
- No accounts, backend, cloud database, or cross-device sync.

## Product principles

- Original source text must remain unchanged.
- Structured content and optional enhancements are separate from the original source.
- Suggested learning additions must require user approval.
- Reading preview and print/page preview are separate modes.
- PDF export must never start automatically.
- Local projects remain on the current browser/device in this release.
