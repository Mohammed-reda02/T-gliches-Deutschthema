const pagesRoot = document.querySelector("#pagesRoot");
const siteRoot = document.querySelector("#siteRoot");
const workspace = document.querySelector(".preview-workspace");
const siteViewButton = document.querySelector("#siteViewBtn");
const pagesViewButton = document.querySelector("#pagesViewBtn");
const measureStage = document.querySelector("#measureStage");
const previewStatus = document.querySelector("#previewStatus");
const pageCounter = document.querySelector("#pageCounter");
const previousPageButton = document.querySelector("#previousPage");
const nextPageButton = document.querySelector("#nextPage");
const savePdfButton = document.querySelector("#savePdf");
const backButton = document.querySelector("#backToEditor");

let pages = [];
let activePage = 0;

const blockLabels = {
  heading: "عنوان قسم",
  paragraph: "نص",
  list: "قائمة",
  table: "جدول",
  "vocabulary-table": "جدول مفردات",
  "vocabulary-list": "قائمة مفردات",
  "vocabulary-entry": "مفردات",
  "grammar-rule": "شرح قاعدة",
  "grammar-list": "نقاط القاعدة",
  dialogue: "حوار",
  exercise: "تمرين",
  example: "مثال",
  "phrase-list": "عبارات وتعبيرات"
};

const categoryLabels = {
  grammar: "القواعد",
  vocabulary: "المفردات",
  dialogue: "الحوارات",
  exercises: "التمارين",
  phrases: "عبارات التواصل",
  examples: "الأمثلة",
  translation: "الترجمة",
  topics: "الموضوع",
  lesson: "الدرس",
  reading: "نص القراءة",
  "sentence-analysis": "تحليل الجمل",
  adjectives: "تصريف الصفات",
  speaking: "تدريب المحادثة",
  progress: "التقدم",
  general: "عام"
};

const CREDIT_LINE = "Konzeption und Gestaltung: Dr. Mohammed Reda";

function createPage(title, details, number) {
  const page = document.createElement("article");
  page.className = "paper is-current";
  const header = document.createElement("header");
  header.className = "paper-header";
  const heading = document.createElement("h1");
  heading.className = "paper-title";
  heading.textContent = title;
  header.append(heading);

  if (details) {
    const metadata = [];
    if (details.day) metadata.push("اليوم " + details.day);
    if (details.level) metadata.push(details.level);
    if (details.chapter) metadata.push(details.chapter);
    if (details.topic) metadata.push("موضوع الدرس: " + details.topic);
    if (metadata.length) {
      const meta = document.createElement("p");
      meta.className = "paper-meta";
      meta.textContent = metadata.join("  ·  ");
      header.append(meta);
    }
  }

  const body = document.createElement("div");
  body.className = "paper-body";
  const footer = document.createElement("footer");
  footer.className = "paper-footer";
  const footerLabel = document.createElement("span");
  footerLabel.textContent = CREDIT_LINE;
  const pageNumber = document.createElement("span");
  pageNumber.className = "paper-page-number";
  pageNumber.textContent = String(number);
  footer.append(footerLabel, pageNumber);
  page.append(header, body, footer);
  page.dataset.pageNumber = String(number);
  return page;
}

function getContentDirection(text, preferred = "auto") {
  if (preferred === "ltr" || preferred === "rtl") return preferred;
  const firstStrong = String(text || "").match(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]|[A-Za-z\u00C0-\u024F]/u)?.[0] || "";
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/u.test(firstStrong) ? "rtl" : "ltr";
}

function splitSentenceForDisplay(text) {
  const value = String(text || "").trim();
  if (!value) return [];
  const separator = /\s+(?:und|aber|oder|denn|weil|dass|obwohl|während|nachdem|bevor|wenn|als|damit|sodass|sondern)\s+|[,;:]/giu;
  const segments = [];
  let cursor = 0;
  for (const match of value.matchAll(separator)) {
    const index = match.index ?? 0;
    const before = value.slice(cursor, index).trim();
    if (before) segments.push({ text: before, kind: "phrase" });
    const connector = match[0].trim();
    if (connector) segments.push({ text: connector, kind: "connector" });
    cursor = index + match[0].length;
  }
  const tail = value.slice(cursor).trim();
  if (tail) segments.push({ text: tail, kind: "phrase" });
  return segments.length > 1 ? segments : [];
}

function getDisplayLines(text) {
  return String(text || "").split(/\r\n|\n|\r/).map((line) => line.trim()).filter(Boolean);
}

function getVocabularyPair(text) {
  const line = String(text || "").trim().replace(/^(?:[-*•]|\d+[.)])\s+/, "");
  const match = line.match(/^(.+?)\s*(?:→|::|\s[–—-]\s|\s=\s|\t|\|)\s*(.+)$/u);
  return match ? [match[1].trim(), match[2].trim()] : null;
}function getDialogueLine(text) {
  const match = String(text || "").trim().match(/^([\p{L}][\p{L}\s.'’-]{0,28}):\s*(.+)$/u);
  return match ? [match[1].trim(), match[2].trim()] : null;
}

function appendTypedContent(container, block, classPrefix) {
  const value = String(block.sourceText || "");
  const lines = getDisplayLines(value);
  if (["vocabulary-entry", "vocabulary-list"].includes(block.type)) {
    const pairs = lines.map(getVocabularyPair);
    if (pairs.length && pairs.every(Boolean)) {
      const list = document.createElement("div"); list.className = classPrefix + "-vocabulary-list";
      pairs.forEach(([term, meaning]) => {
        const row = document.createElement("div"); row.className = classPrefix + "-vocabulary-row";
        const termNode = document.createElement("strong"); termNode.className = classPrefix + "-vocabulary-term"; appendMarkdown(termNode, term); termNode.dir = "auto";
        const meaningNode = document.createElement("span"); meaningNode.className = classPrefix + "-vocabulary-meaning"; appendMarkdown(meaningNode, meaning); meaningNode.dir = "auto";
        row.append(termNode, meaningNode); list.append(row);
      });
      container.append(list); return;
    }
  }
  if (block.type === "dialogue") {
    const dialogue = document.createElement("div"); dialogue.className = classPrefix + "-dialogue-lines";
    lines.forEach((line) => {
      const pair = getDialogueLine(line);
      const row = document.createElement("div"); row.className = classPrefix + "-dialogue-line";
      if (pair) {
        const speaker = document.createElement("strong"); speaker.className = classPrefix + "-dialogue-speaker"; appendMarkdown(speaker, pair[0]); speaker.dir = "auto";
        const speech = document.createElement("span"); speech.className = classPrefix + "-dialogue-speech"; appendMarkdown(speech, pair[1]); speech.dir = "auto";
        row.append(speaker, speech);
      } else { const speech = document.createElement("span"); appendMarkdown(speech, line); speech.dir = "auto"; row.append(speech); }
      dialogue.append(row);
    });
    container.append(dialogue); return;
  }
  if (["grammar-list", "phrase-list", "list", "exercise"].includes(block.type)) {
    // A line that starts with a bullet or number is a new item; any other line continues the previous item (answer options)
    // or, before the first item, is an intro sentence that must not be numbered.
    const bullet = /^(?:[-*•]|\d+[.)])\s+/;
    const items = [];
    lines.forEach((line) => {
      if (bullet.test(line)) items.push([line.replace(bullet, "")]);
      else if (items.length) items[items.length - 1].push(line);
      else {
        const intro = document.createElement("p"); intro.className = classPrefix + "-typed-intro";
        appendMarkdown(intro, line); intro.dir = firstStrongDirection(line); container.append(intro);
      }
    });
    const list = document.createElement(block.type === "exercise" ? "ol" : "ul");
    list.className = classPrefix + "-typed-list";
    items.forEach((parts) => {
      const item = document.createElement("li");
      appendMarkdownLines(item, parts.join("\n"));
      item.dir = firstStrongDirection(parts[0]); list.append(item);
    });
    container.append(list); return;
  }
  const content = document.createElement("div");
  content.className = classPrefix + "-block-content";
  appendMarkdownLines(content, value);
  content.dir = "auto";
  if (block.type === "example") {
    const example = document.createElement("aside");
    example.className = classPrefix + "-example-callout";
    example.append(content); container.append(example); return;
  }
  if (block.type === "grammar-rule") {
    const rule = document.createElement("div");
    rule.className = classPrefix + "-grammar-content";
    getDisplayLines(value).forEach((line) => {
      const paragraph = document.createElement("p"); appendMarkdown(paragraph, line); paragraph.dir = "auto"; rule.append(paragraph);
    });
    container.append(rule); return;
  }
  container.append(content);
}

function createBlockElement(block) {
  if (block.type === "heading") {
    const heading = document.createElement("h2");
    heading.className = "paper-section-heading";
    appendMarkdown(heading, block.sourceText);
    heading.dir = getContentDirection(block.sourceText);
    isolateLatinRuns(heading);
    return heading;
  }
  const section = document.createElement("section");
  section.className = "paper-block paper-block-" + (block.type || "paragraph");
  const meta = document.createElement("div");
  meta.className = "paper-block-meta";
  const type = document.createElement("span");
  type.textContent = blockLabels[block.type] || (block.type === "sentence-analysis" ? "تحليل جملة" : "محتوى");
  const category = document.createElement("span");
  category.textContent = categoryLabels[block.category] || categoryLabels.general;
  meta.append(type, category);
  if (!block.continued) section.append(meta);
  if (Array.isArray(block.parts) && block.parts.length) {
    const parts = document.createElement("div");
    parts.className = "paper-analysis-parts";
    block.parts.forEach((part) => {
      const partElement = document.createElement("section");
      partElement.className = "paper-analysis-part paper-analysis-part-" + part.type;
      const label = document.createElement("h3");
      label.className = "paper-analysis-label";
      label.textContent = part.label || "جزء من التحليل";
      const value = part.contentText ?? part.sourceText ?? "";
      partElement.append(label);
      if (part.type === "vocabulary") {
        appendTypedContent(partElement, { type: "vocabulary-list", sourceText: value }, "paper");
      } else if (part.type === "grammar") {
        appendTypedContent(partElement, { type: "grammar-rule", sourceText: value }, "paper");
      } else {
        const content = document.createElement("div");
        content.className = "paper-block-content";
        appendMarkdownLines(content, value);
        content.dir = getContentDirection(value, part.type === "sentence" ? "ltr" : part.type === "translation" ? "rtl" : "auto");
        partElement.append(content);
      }
      if (part.type === "sentence") {
        const segments = splitSentenceForDisplay(value);
        if (segments.length) {
          const group = document.createElement("div");
          group.className = "paper-sentence-segments";
          const caption = document.createElement("p");
          caption.className = "paper-sentence-segments-caption";
          caption.textContent = "تقسيم بصري حسب الروابط وعلامات الترقيم";
          group.append(caption);
          segments.forEach((segment) => {
            const chip = document.createElement("span");
            chip.className = "paper-sentence-segment paper-sentence-segment-" + segment.kind;
            chip.dir = "ltr";
            chip.textContent = segment.text;
            group.append(chip);
          });
          partElement.append(group);
        }
      }
      parts.append(partElement);
    });
    section.append(parts);
  } else if (Array.isArray(block.tableRows) && block.tableRows.length) {
    const table = document.createElement("table");
    table.className = "paper-table";
    const head = document.createElement("thead");
    const body = document.createElement("tbody");
    const headerRow = document.createElement("tr");
    block.tableRows[0].forEach((value) => {
      const cell = document.createElement("th"); cell.textContent = value; cell.dir = "auto"; headerRow.append(cell);
    });
    head.append(headerRow);
    block.tableRows.slice(1).forEach((row) => {
      const tr = document.createElement("tr");
      row.forEach((value) => { const cell = document.createElement("td"); cell.textContent = value; cell.dir = "auto"; tr.append(cell); });
      body.append(tr);
    });
    table.append(head, body); section.append(table);
  } else {
    appendTypedContent(section, block, "paper");
  }
  isolateLatinRuns(section);
  return section;
}
// A Satz card (sentence, translation, words, examples) can be taller than the space left on a page, so on A4 pages each part is its own card.
function splitAnalysisParts(block) {
  if (block.type !== "sentence-analysis" || !Array.isArray(block.parts) || block.parts.length < 2) return [block];
  return block.parts.map((part, index) => ({ ...block, parts: [part], continued: index > 0 }));
}

function splitLongBlock(block) {
  const text = block.sourceText || "";
  if (text.length <= 1700 || !["paragraph", "grammar-rule", "dialogue", "example"].includes(block.type)) return [block];
  const pieces = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + 1450, text.length);
    if (end < text.length) {
      const boundary = text.lastIndexOf(" ", end);
      const lineBoundary = text.lastIndexOf("\n", end);
      end = Math.max(boundary, lineBoundary) > start + 700 ? Math.max(boundary, lineBoundary) + 1 : end;
    }
    pieces.push({ ...block, sourceText: text.slice(start, end), tableRows: null });
    start = end;
  }
  return pieces;
}

function hasOverflow(page) {
  const body = page.querySelector(".paper-body");
  return body.scrollHeight > body.clientHeight + 2;
}

function updatePageControls() {
  const total = Math.max(pages.length, 1);
  pageCounter.textContent = (activePage + 1) + " / " + total;
  previousPageButton.disabled = activePage <= 0;
  nextPageButton.disabled = activePage >= total - 1;
  pages.forEach((page, index) => page.classList.toggle("is-current", index === activePage));
}

// A label-only part (e.g. "Wichtige Wörter:" with nothing after it) is repeated by the next card's label, so it is not drawn.
// Display-only: the stored blocks and source text are untouched.
// Blocks that hold only blank lines or "---" separators draw nothing, so they get no card.
function hasVisibleContent(block) {
  if ((block.parts && block.parts.length) || block.tableRows) return true;
  return parseMarkdownDisplay(block.sourceText).some((run) => run.text.trim());
}

function dropEmptyParts(block) {
  if (!Array.isArray(block.parts) || !block.parts.length) return block;
  const parts = block.parts.filter((part) => part.contentText === undefined || String(part.contentText).trim() !== "");
  return parts.length ? { ...block, parts } : null;
}

function paginate(payload) {
  pagesRoot.replaceChildren();
  measureStage.replaceChildren();
  pages = [];
  activePage = 0;

  let currentPage = createPage(payload.title, payload.details, 1);
  measureStage.append(currentPage);
  pages.push(currentPage);

  const blocks = (payload.blocks || []).filter((block) => block.type !== "separator").map(dropEmptyParts).filter(Boolean).filter(hasVisibleContent);
  const expandedBlocks = blocks.flatMap(splitLongBlock);

  for (let index = 0; index < expandedBlocks.length; index += 1) {
    const block = expandedBlocks[index];
    const groupStart = index;
    const elements = [createBlockElement(block)];

    // Keep headings (a section heading and its "Satz N" heading) attached to the first content block that follows them.
    if (block.type === "heading") {
      while (expandedBlocks[index + 1] && expandedBlocks[index + 1].type === "heading") {
        index += 1;
        elements.push(createBlockElement(expandedBlocks[index]));
      }
      if (expandedBlocks[index + 1]) {
        index += 1;
        elements.push(createBlockElement(expandedBlocks[index]));
      }
    }

    let body = currentPage.querySelector(".paper-body");
    elements.forEach((element) => body.append(element));

    if (hasOverflow(currentPage)) {
      // A Satz card that does not fit is re-split into one card per part and placed again, so pages fill up and nothing is clipped.
      const tall = expandedBlocks.findIndex((item, position) => position >= groupStart && position <= index && splitAnalysisParts(item).length > 1);
      if (tall !== -1) {
        elements.forEach((element) => element.remove());
        expandedBlocks.splice(tall, 1, ...splitAnalysisParts(expandedBlocks[tall]));
        index = groupStart - 1;
      } else if (body.children.length > elements.length) {
        elements.forEach((element) => element.remove());
        currentPage = createPage(payload.title, payload.details, pages.length + 1);
        measureStage.append(currentPage);
        pages.push(currentPage);
        body = currentPage.querySelector(".paper-body");
        elements.forEach((element) => body.append(element));
      }
    }
  }

  pages.forEach((page, index) => {
    page.querySelector(".paper-page-number").textContent = String(index + 1);
    pagesRoot.append(page);
  });
  measureStage.replaceChildren();
  buildSiteView(payload, blocks);
  updatePageControls();
  previewStatus.textContent = pages.length + " × A4";
}

// Website view: same blocks, one continuous reading column (no A4 page limits). Print still uses the A4 pages.
function buildSiteView(payload, blocks) {
  const header = createPage(payload.title, payload.details, 1).querySelector(".paper-header");
  const body = document.createElement("div");
  body.className = "site-body";
  blocks.filter((block) => String(block.sourceText || "").trim() || (block.parts && block.parts.length) || block.tableRows).forEach((block) => body.append(createBlockElement(block)));
  const credit = document.createElement("footer");
  credit.className = "site-credit";
  credit.textContent = CREDIT_LINE;
  siteRoot.replaceChildren(header, body, credit);
}

function setView(view) {
  workspace.dataset.view = view;
  siteViewButton.classList.toggle("is-active", view === "site");
  siteViewButton.setAttribute("aria-pressed", String(view === "site"));
  pagesViewButton.classList.toggle("is-active", view === "pages");
  pagesViewButton.setAttribute("aria-pressed", String(view === "pages"));
  try { localStorage.setItem("dss-preview-view", view); } catch {}
  window.scrollTo({ top: 0 });
}
siteViewButton.addEventListener("click", () => setView("site"));
pagesViewButton.addEventListener("click", () => setView("pages"));
let savedView = "site";
try { savedView = localStorage.getItem("dss-preview-view") === "pages" ? "pages" : "site"; } catch {}
setView(savedView);

function showLoadError(message) {
  previewStatus.textContent = message;
  const note = document.createElement("p");
  note.className = "preview-load-error";
  note.textContent = message;
  pagesRoot.replaceChildren(note);
  siteRoot.replaceChildren();
}

previousPageButton.addEventListener("click", () => {
  if (activePage > 0) {
    activePage -= 1;
    updatePageControls();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
});

nextPageButton.addEventListener("click", () => {
  if (activePage < pages.length - 1) {
    activePage += 1;
    updatePageControls();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
});

savePdfButton.addEventListener("click", () => window.print());
backButton.addEventListener("click", () => {
  if (window.opener && !window.opener.closed) window.close();
  else window.location.href = "./";
});

try {
  const rawPayload = sessionStorage.getItem("dss-preview-payload");
  if (!rawPayload) {
    showLoadError("مش لاقيين بيانات المعاينة. ارجع للمحرر، ونظّم المحتوى، وبعدها افتح المعاينة من جديد.");
  } else {
    const payload = JSON.parse(rawPayload);
    if (!Array.isArray(payload.blocks) || !payload.blocks.length) {
      showLoadError("المحتوى لسه متقسمش. ارجع للمحرر وابدأ تنظيم المحتوى الأول.");
    } else {
      paginate(payload);
    }
  }
} catch (error) {
  console.error("Preview initialization failed:", error);
  showLoadError("حصلت مشكلة أثناء تجهيز المعاينة. ارجع للمحرر وحاول مرة تانية.");
}
