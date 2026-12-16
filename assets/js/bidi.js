// Shared by index.html and preview.html.
// German (Latin-script) runs inside an Arabic line must be isolated as LTR, otherwise the RTL paragraph
// reorders their words and moves their punctuation. The text itself is never changed, only wrapped.
const ARABIC_CHAR = /[؀-ۿݐ-ݿࢠ-ࣿ]/;
// optional opening marks, one Latin letter/digit, then Latin text with its usual punctuation and spaces
const LATIN_RUN = /[(\[„‚"'«*_]*[A-Za-zÀ-ɏ0-9][A-Za-zÀ-ɏ0-9\s„“”‚‘’'"«».,;:!?\-–—\/&+*_()\[\]|=]*/g;

// Cuts a matched run so it never swallows punctuation that belongs to the Arabic text around it.
function trimLatinRun(run) {
  let depth = 0;
  for (let i = 0; i < run.length; i += 1) {
    if (run[i] === "(" || run[i] === "[") depth += 1;
    else if (run[i] === ")" || run[i] === "]") {
      if (depth === 0) { run = run.slice(0, i); break; }
      depth -= 1;
    }
  }
  return run.replace(/[\s(\[|\-–—\/&+=„‚«]+$/, "");
}

// Returns [{ text, latin }]; joining every text gives back the input exactly.
function splitLatinRuns(text) {
  const value = String(text || "");
  if (!ARABIC_CHAR.test(value)) return [{ text: value, latin: false }];
  const parts = [];
  let cursor = 0;
  for (const match of value.matchAll(LATIN_RUN)) {
    const run = trimLatinRun(match[0]);
    if (!/[A-Za-zÀ-ɏ0-9]/.test(run)) continue;
    if (match.index > cursor) parts.push({ text: value.slice(cursor, match.index), latin: false });
    parts.push({ text: run, latin: true });
    cursor = match.index + run.length;
  }
  if (cursor < value.length) parts.push({ text: value.slice(cursor), latin: false });
  return parts;
}

function isolateLatinRuns(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) if (!walker.currentNode.parentElement.closest("bdi")) nodes.push(walker.currentNode);
  nodes.forEach((node) => {
    const parts = splitLatinRuns(node.nodeValue);
    if (!parts.some((part) => part.latin) || parts.length === 1) return;
    const fragment = document.createDocumentFragment();
    parts.forEach((part) => {
      if (!part.latin) return fragment.append(part.text);
      const isolate = document.createElement("bdi");
      isolate.dir = "ltr";
      isolate.textContent = part.text;
      fragment.append(isolate);
    });
    node.replaceWith(fragment);
  });
}

// Display-only markdown: the stored source text is never changed, only how it is drawn.
// ponytail: lives in bidi.js because both pages already load it; handles ** __ * and line-start # - * markers only (no links/tables/nesting).
function parseMarkdownDisplay(text) {
  const lines = String(text || "").split("\n").filter((line) => !/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line));
  const runs = [];
  lines.forEach((raw, index) => {
    const line = raw.replace(/^(\s*)#{1,6}\s+/, "$1").replace(/^(\s*)[*-]\s+/, "$1• ");
    line.split(/(\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\s][^*\n]*\*)/).forEach((piece) => {
      if (!piece) return;
      if (/^(\*\*|__).+\1$/.test(piece)) runs.push({ text: piece.slice(2, -2), bold: true, italic: false });
      else if (/^\*[^*\s].*\*$/.test(piece)) runs.push({ text: piece.slice(1, -1), bold: false, italic: false }); // italic markers are hidden, text stays plain
      else runs.push({ text: piece, bold: false, italic: false });
    });
    if (index < lines.length - 1) runs.push({ text: "\n", bold: false, italic: false });
  });
  return runs;
}

function appendMarkdown(element, text) {
  parseMarkdownDisplay(text).forEach((run) => {
    if (!run.bold) return element.append(run.text);
    const node = document.createElement("strong");
    node.textContent = run.text;
    element.append(node);
  });
}

function firstStrongDirection(text) {
  const first = String(text || "").match(/[A-Za-z\u00C0-\u024F]|[\u0600-\u06FF]/);
  return first && first[0] >= "\u0600" ? "rtl" : "ltr";
}

// One block per line, each with its own direction, so Arabic lines under a German line are not forced left-to-right.
function appendMarkdownLines(element, text) {
  String(text || "").split("\n").forEach((line) => {
    if (!line.trim() || /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line)) return;
    const row = document.createElement("div");
    // dir="auto" skips text wrapped in <bdi>, so a line that starts with German would turn RTL once its run is isolated.
    row.dir = firstStrongDirection(line);
    appendMarkdown(row, line);
    element.append(row);
  });
}
