# Deutsch Study Studio

A local-first German learning material organizer and PDF study studio.

## Implemented foundation

- Responsive app shell for desktop, tablet, and mobile.
- PWA manifest and service worker for installability and app-shell caching.
- Paste lesson text or open a local `.txt` / `.md` file.
- Automatically extract the lesson title and available day, level, chapter, and topic metadata from a recognizable first line (for example: `اليوم رقم 2 | Kapitel 1 (A1+ | Kapitel 1: Hallo und guten Tag) | موضوع الدرس: ...`). The original first line remains untouched in the source.
- Analyze the pasted source only when the user starts organization. The organizer scans line-by-line, recognizes explicit and numbered headings, classifies grammar, vocabulary, dialogues, examples, exercises, and tables, and displays progress while processing larger lessons. The original source remains untouched.
- A separate document-preview page that opens from the editor, paginates content into A4 sheets, shows one page at a time with previous/next navigation, and prints the complete document.
- Explicit **Save PDF** action; it opens the browser print dialog only when clicked.
- Arabic RTL and German/English LTR support.
- Local projects dashboard: create, save, reopen, and delete projects.
- Lightweight interface transitions and skeleton loading placeholders for project and preview loading.
- Light and dark themes with system preference by default, manual override, and a circular reveal transition inspired by the A1 app.
- Motion respects the system-level reduced-motion preference, including the theme reveal.
- Project data is stored in IndexedDB on the current browser/device.
- Original text is stored as `originalContent`, separately from structured content and optional enhancements.
- Phase 2: local, deterministic recognition proposals for lesson headings, grammar, vocabulary, dialogues, exercises, examples, useful phrases, and delimited tables. Each block retains exact source offsets and original text.
- Sentence-analysis foundation: recognizes `Satz 1`, `Satz 2`, and explicit Arabic/German labels for the original sentence, translation, analysis, structure, vocabulary, grammar, and notes. Each detected subpart keeps its original source range; unlabeled material remains unclassified rather than receiving invented explanations.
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

- A4 pagination is based on rendered block height; very large tables or unusually long single blocks may still need manual layout refinement.
- Semantic recognition is local and heuristic (no external AI service); ambiguous blocks remain ordinary text and the user can review the proposed structure before approval. It never rewrites source text.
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
