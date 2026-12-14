# Deutsch Study Studio

A local-first German learning material organizer and PDF study studio.

## Current foundation

- Responsive web app shell for desktop, tablet, and mobile.
- Progressive Web App manifest and service worker for installability and app-shell caching.
- Paste text or open a local `.txt` / `.md` file.
- Continuous reading preview and a preliminary page-preview mode.
- PDF action is explicit: the user presses **Save PDF** to open the browser print dialog.
- Arabic RTL and German/English LTR support.
- No framework, external runtime dependency, backend, account, or cloud storage.

## Run locally

Use a local static server (service workers do not run reliably from `file://`):

```bash
python -m http.server 8000
```

Then open http://localhost:8000.

## Current limitations

This is the initial project foundation, not the completed editor. IndexedDB project saving/reopening, structured content recognition, true automatic A4 pagination, visual editing, and robust PDF/Word import are not implemented yet. PDF/Word source import remains deferred until extraction and RTL behavior can be designed safely.

## Product principles

- Original source text must remain unchanged.
- Suggested learning additions must remain separate and require user approval.
- Reading preview and print/page preview are separate modes.
- PDF export must never start automatically.
- Projects are intended to remain local to the user's browser/device in the initial release.
