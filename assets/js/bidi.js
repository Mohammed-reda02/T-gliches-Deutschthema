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
