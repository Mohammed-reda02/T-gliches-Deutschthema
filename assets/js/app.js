const titleInput = document.querySelector("#documentTitle");
const sourceInput = document.querySelector("#sourceText");
const previewTitle = document.querySelector("#previewTitle");
const previewMeta = document.querySelector("#previewMeta");
const previewContent = document.querySelector("#previewContent");
const characterCount = document.querySelector("#characterCount");
const continuousButton = document.querySelector("#continuousView");
const pagesButton = document.querySelector("#pagesView");
const documentPreview = document.querySelector("#documentPreview");
const previewModeNote = document.querySelector("#previewModeNote");
const openTextFile = document.querySelector("#openTextFile");
const savePdfButton = document.querySelector("#savePdf");
const connectionStatus = document.querySelector("#connectionStatus");
const installButton = document.querySelector("#installApp");
const projectList = document.querySelector("#projectList");
const storageStatus = document.querySelector("#storageStatus");
const saveProjectButton = document.querySelector("#saveProject");
const saveFeedback = document.querySelector("#saveFeedback");
const currentProjectLabel = document.querySelector("#currentProjectLabel");
const newProjectButton = document.querySelector("#newProject");
const organizeContentButton = document.querySelector("#organizeContent");
const openPreviewButton = document.querySelector("#openPreview");
const organizationProgress = document.querySelector("#organizationProgress");
const organizationStatus = document.querySelector("#organizationStatus");
const acceptStructureButton = document.querySelector("#acceptStructure");
const structuredPanel = document.querySelector("#structuredPanel");
const structuredBlockList = document.querySelector("#structuredBlockList");
const structuredStatus = document.querySelector("#structuredStatus");

const DATABASE_NAME = "deutsch-study-studio";
const DATABASE_VERSION = 1;
const PROJECT_STORE = "projects";

let database = null;
let currentProjectId = null;
let hasUnsavedChanges = false;
let installPrompt = null;
let currentStructuredContent = [];
let proposedStructuredContent = [];
let organizationRunId = 0;
let systemThemeQuery = window.matchMedia("(prefers-color-scheme: dark)");
const ICONS = { sun: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>', moon: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>', open: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M8 7h9v9"/></svg>', trash: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>' };
const themeToggle = document.querySelector("#themeToggle");
const themeToggleIcon = document.querySelector("#themeToggleIcon");
const themeSystemButton = document.querySelector("#themeSystem");
const themeColorMeta = document.querySelector('meta[name="theme-color"]');

function getThemeMode() { try { return localStorage.getItem("dss-theme-mode") || "system"; } catch { return "system"; } }
function getResolvedTheme(mode = getThemeMode()) {
  return mode === "system" ? (systemThemeQuery.matches ? "dark" : "light") : mode;
}
function updateThemeControls() {
  const theme = document.documentElement.dataset.theme || getResolvedTheme();
  const mode = getThemeMode();
  themeToggleIcon.innerHTML = theme === "dark" ? ICONS.sun : ICONS.moon;
  themeToggle.setAttribute("aria-pressed", String(theme === "dark"));
  themeToggle.setAttribute("aria-label", theme === "dark" ? "Heller Modus" : "Dunkler Modus");
  themeToggle.title = theme === "dark" ? "Heller Modus" : "Dunkler Modus";
  themeSystemButton.hidden = mode === "system";
  themeColorMeta?.setAttribute("content", theme === "dark" ? "#140A0C" : "#4A1521");
}
function applyTheme(theme, mode) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.themeMode = mode;
  try {
    if (mode === "system") localStorage.removeItem("dss-theme-mode");
    else localStorage.setItem("dss-theme-mode", mode);
  } catch (error) { console.warn("Could not persist theme preference:", error); }
  updateThemeControls();
}
function transitionTheme(nextTheme, nextMode) {
  const root = document.documentElement;
  const rect = themeToggle.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  const radius = Math.ceil(Math.max(
    Math.hypot(x, y), Math.hypot(window.innerWidth - x, y),
    Math.hypot(x, window.innerHeight - y),
    Math.hypot(window.innerWidth - x, window.innerHeight - y)
  )) + 2;
  root.style.setProperty("--theme-x", x + "px");
  root.style.setProperty("--theme-y", y + "px");
  root.style.setProperty("--theme-radius", radius + "px");
  if (typeof document.startViewTransition === "function" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    try { document.startViewTransition(() => applyTheme(nextTheme, nextMode)); return; }
    catch (error) { console.warn("Theme reveal fallback:", error); }
  }
  applyTheme(nextTheme, nextMode);
}
function initializeTheme() {
  updateThemeControls();
  themeToggle.addEventListener("click", () => {
    const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    transitionTheme(nextTheme, nextTheme);
  });
  themeSystemButton.addEventListener("click", () => transitionTheme(getResolvedTheme("system"), "system"));
  systemThemeQuery.addEventListener?.("change", () => {
    if (getThemeMode() === "system") transitionTheme(getResolvedTheme("system"), "system");
  });
}


function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("IndexedDB is not available in this browser."));
      return;
    }

    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(PROJECT_STORE)) {
        const store = db.createObjectStore(PROJECT_STORE, { keyPath: "id" });
        store.createIndex("updatedAt", "updatedAt", { unique: false });
      }
    };

    request.onsuccess = () => {
      database = request.result;
      database.onversionchange = () => database.close();
      resolve(database);
    };

    request.onerror = () => reject(request.error || new Error("Could not open local storage."));
    request.onblocked = () => reject(new Error("Close other Deutsch Study Studio tabs and try again."));
  });
}

function runProjectTransaction(mode, operation) {
  return new Promise((resolve, reject) => {
    if (!database) {
      reject(new Error("Local project storage is not ready."));
      return;
    }

    const transaction = database.transaction(PROJECT_STORE, mode);
    const store = transaction.objectStore(PROJECT_STORE);
    let result;

    try {
      result = operation(store);
    } catch (error) {
      reject(error);
      return;
    }

    transaction.oncomplete = () => resolve(result?.result);
    transaction.onerror = () => reject(transaction.error || new Error("Local project operation failed."));
    transaction.onabort = () => reject(transaction.error || new Error("Local project operation was cancelled."));
  });
}

function getAllProjects() {
  return runProjectTransaction("readonly", (store) => store.getAll());
}

function getProject(id) {
  return runProjectTransaction("readonly", (store) => store.get(id));
}

function putProject(project) {
  return runProjectTransaction("readwrite", (store) => store.put(project));
}

function removeProject(id) {
  return runProjectTransaction("readwrite", (store) => store.delete(id));
}

function createId() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  return `project-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function formatDate(timestamp) {
  if (!timestamp) return "غير معروف";
  return new Intl.DateTimeFormat("ar-EG", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(timestamp));
}

function markDirty() {
  hasUnsavedChanges = true;
  if (currentProjectId) {
    currentProjectLabel.textContent = "تعديلات غير محفوظة على المشروع الحالي";
  } else {
    currentProjectLabel.textContent = "مشروع جديد · لم يتم الحفظ بعد";
  }
  saveFeedback.textContent = "فيه تغييرات لسه ما اتحفظتش.";
}

function confirmDiscardChanges() {
  if (!hasUnsavedChanges) return true;
  return window.confirm("فيه تغييرات لسه ما اتحفظتش. تحب تكمل من غير حفظها؟");
}

function showPreviewSkeleton() {
  documentPreview.classList.add("is-loading");
  previewContent.setAttribute("aria-busy", "true");
  previewContent.replaceChildren();

  const skeleton = document.createDocumentFragment();
  for (let index = 0; index < 5; index += 1) {
    const line = document.createElement("span");
    line.className = `skeleton-line preview-skeleton-line preview-skeleton-line-${index + 1}`;
    line.setAttribute("aria-hidden", "true");
    skeleton.append(line);
  }
  previewContent.append(skeleton);
}

function animateEditorEntry() {
  const editor = document.querySelector(".editor-layout");
  editor.classList.remove("is-entering");
  void editor.offsetWidth;
  editor.classList.add("is-entering");
  editor.addEventListener("animationend", () => editor.classList.remove("is-entering"), { once: true });
}

function showProjectListSkeleton() {
  projectList.setAttribute("aria-busy", "true");
  projectList.replaceChildren();
  for (let index = 0; index < 2; index += 1) {
    const card = document.createElement("div");
    card.className = "skeleton-card";
    card.setAttribute("aria-hidden", "true");
    for (const lineClass of ["skeleton-line-title", "skeleton-line-short", "skeleton-line-actions"]) {
      const line = document.createElement("span");
      line.className = `skeleton-line ${lineClass}`;
      card.append(line);
    }
    projectList.append(card);
  }
}


// First non-empty line without markdown markers (#, **), list numbering or a trailing colon.
function normalizeHeadingText(rawText) {
  const line = rawText.split(/\r\n|\n|\r/).find((item) => item.trim())?.trim() || "";
  return line.replace(/^#{1,6}\s*/, "").replace(/\*\*|__/g, "").replace(/^\d{1,2}[.)]\s*/, "").replace(/[:：]\s*$/, "").trim();
}

function detectSectionKind(rawText) {
  const heading = rawText.split(/\r\n|\n|\r/).find((line) => line.trim())?.trim() || "";
  if (/^(?:beispiel(?:e)?|example|مثال|أمثلة)\s*[:：]\s*\S/i.test(heading)) return null;
  const normalized = normalizeHeadingText(heading).toLocaleLowerCase();
  const sections = [
    { kind: "progress", pattern: /^(?:study\s*days?|progress)(?:\b|(?=\s|$))/i },
    { kind: "speaking", pattern: /^(?:(?:تدريب|التدريب)\s+(?:على\s+)?(?:ال)?(?:محادثة|كلام)|sprechen|speaking(?:\s+practice)?)(?:\b|(?=\s|$))/i },
    { kind: "reading", pattern: /^(?:النص الألماني|نص القراءة|lesetext|reading text)(?:\b|(?=\s|$))/i },
    { kind: "adjectives", pattern: /^(?:(?:شرح|تحليل)\s+)?(?:الصفات|تصريف\s+الصفات)(?:\b|(?=\s|$))|\badjektivdeklination\b/i },
    { kind: "grammar", pattern: /^(?:(?:شرح|تحليل)\s+)?(?:grammatik|grammar|grammatische regeln|القواعد|قواعد|النحو)(?:\b|(?=\s|$))/i },
    { kind: "vocabulary", pattern: /^(?:(?:تحليل|شرح)\s+)?(?:wortschatz|vokabeln|vocabulary|neue wörter|المفردات|كلمات جديدة)(?:\b|(?=\s|$))/i },
    { kind: "dialogue", pattern: /^(?:dialog(?:e)?|gespräch(?:e)?|conversation(?:s)?|الحوارات|حوارات|الحوار|حوار|المحادثة|محادثة)(?:\b|(?=\s|$))/i },
    { kind: "exercises", pattern: /^(?:übungen|aufgaben|exercise(?:s)?|quiz|fragen|answer key|التمارين|تمارين|التدريبات|تدريبات|الأسئلة|أسئلة|كويز|الاختبار|اختبار|الإجابات الصحيحة)(?:\b|(?=\s|$))/i },
    { kind: "phrases", pattern: /^(?:أهم\s+)?(?:redemittel|ausdrücke|useful phrases|العبارات|عبارات|التعبيرات|تعبيرات)(?:\b|(?=\s|$))/i },
    { kind: "sentence-analysis", pattern: /^(?:satzanalyse|sentence analysis|sentence breakdown|تحليل الجمل|شرح الجمل|تفكيك الجمل)(?:\b|(?=\s|$))|^(?:تحليل|شرح)\s+(?:ال)?نص\s+جملة\s+بجملة|\bsatz\s+für\s+satz\b/i },
    { kind: "examples", pattern: /^(?:beispiele?|examples|الأمثلة|أمثلة)(?:\b|(?=\s|$))/i },
    { kind: "translation", pattern: /^(?:übersetzung|translation|الترجمة|ترجمة)(?:\b|(?=\s|$))/i },
    { kind: "topics", pattern: /^(?:themen?|topics?|الموضوعات|موضوعات|الموضوع|موضوع)(?:\b|(?=\s|$))/i },
    { kind: "lesson", pattern: /^(?:kapitel|lektion|teil|abschnitt|unit|lesson)(?:\b|(?=\s|$))/i }
  ];
  return sections.find((section) => section.pattern.test(normalized))?.kind || null;
}

function isSourceHeading(rawText, sectionKind = null) {
  const firstLine = rawText.split(/\r\n|\n|\r/).find((line) => line.trim())?.trim() || "";
  if (!firstLine) return false;
  const cleanHeading = firstLine.replace(/^#{1,6}\s*/, "").replace(/\*\*/g, "").trim();
  if (sectionKind === "sentence-analysis" && /^(?:الجملة(?:\s+الألمانية)?|النص الألماني|الترجمة|ترجمة الجملة|المعنى|التحليل|تحليل الجملة|شرح الجملة|تقسيم الجملة|تركيب الجملة|الكلمات|شرح الكلمات|المفردات|القاعدة|القواعد|ملاحظة|تنبيه|Originalsatz|Ausgangssatz|Übersetzung|Bedeutung|Analyse|Erklärung|Satzbau|Aufbau|Wortschatz|Wort für Wort|Grammatik|Regel|Hinweis|Merke)\s*[:：]/i.test(cleanHeading)) return false;
  if (sectionKind === "sentence-analysis") {
    if (/^satz\s*\d+\b/i.test(cleanHeading)) return true;
    if (/^(?:الجملة(?:\s+الألمانية)?|النص الألماني|الترجمة|ترجمة الجملة|المعنى|التحليل|تحليل الجملة|شرح الجملة|تقسيم الجملة|تركيب الجملة|الكلمات|شرح الكلمات|المفردات|القاعدة|القواعد|ملاحظة|تنبيه|Originalsatz|Ausgangssatz|Übersetzung|Bedeutung|Analyse|Erklärung|Satzbau|Aufbau|Wortschatz|Wort für Wort|Grammatik|Regel|Hinweis|Merke)\s*[:：]/i.test(cleanHeading)) return false;
    // Plain-text lessons have no "#": a numbered line naming another known section (e.g. "3. الترجمة الكاملة للنص") or the Study Days footer ends the sentence analysis.
    const nextKind = detectSectionKind(firstLine);
    if (nextKind && nextKind !== "sentence-analysis" && ((/^\d{1,2}[.)]\s/.test(cleanHeading) && !/[:：]/.test(cleanHeading.slice(0, 40))) || nextKind === "progress")) return true;
    return /^#{1,6}\s+/.test(firstLine);
  }
    const numberedListEntry = ["vocabulary", "phrases"].includes(sectionKind) && /(?:\s[–—-]\s|→|\||\t)/.test(cleanHeading);
  const numberedHeading = /^\d{1,2}[.)]\s+\S/.test(cleanHeading) && cleanHeading.length <= 120 && !/[.!?؟][\s*_"”“«»)]*$/.test(cleanHeading) && !numberedListEntry;
  const labeledHeading = /^(?:satz\s*\d+|satzanalyse|sentence analysis|sentence breakdown|تحليل الجمل|شرح الجمل|تفكيك الجمل(?:\s*[:：-].*)?|teil\s*\d+(?:\s*[:：-].*)?|abschnitt\s*\d+|study\s*days?|progress|speaking practice|lernziel|ziel|zusammenfassung|einleitung|inhalt|wortschatz|vokabeln|grammatik|grammatische regeln|dialoge?|gespräche?|übungen|aufgaben|quiz|fragen|redemittel|beispiele?|übersetzung|ملخص|مقدمة|المحتويات|المفردات|القواعد|الحوارات|الحوار|التمارين|التدريبات|الأسئلة|العبارات|الأمثلة|الترجمة|القسم|الجزء|الدرس|الهدف|شرح|التحليل|التطبيق|المعنى|الاستخدام|ملاحظات|تدريب المحادثة|التدريب على الكلام|التحدث|المحادثة)(?:\s*[:：-].*|\s*$)/i.test(cleanHeading);
  const titleLike = cleanHeading.length <= 85 && cleanHeading.split(/\s+/).length <= 10
    && !/[.!?؟،,؛;:]/.test(cleanHeading) && /^[A-ZÄÖÜẞ#0-9]/.test(cleanHeading);
  return /^#{1,6}\s+/.test(firstLine) || detectSectionKind(firstLine) !== null || numberedHeading || labeledHeading
    || (titleLike && /[A-ZÄÖÜẞ]/.test(cleanHeading));
}

function getDelimitedRows(rawText) {
  const lines = rawText.split(/\r\n|\n|\r/).filter((line) => line.trim());
  if (lines.length < 2) return null;
  const delimiter = lines.every((line) => line.includes("|")) ? "|" : lines.every((line) => line.includes("\t")) ? "\t" : null;
  if (!delimiter) return null;
  const rows = lines
    .map((line) => line.trim().replace(/^\|/, "").replace(/\|$/, "").split(delimiter).map((cell) => cell.trim()))
    .filter((row) => row.some(Boolean) && !row.every((cell) => /^:?-{3,}:?$/.test(cell)));
  if (rows.length < 2 || rows.some((row) => row.length !== rows[0].length)) return null;
  return rows;
}

// A label line may carry list numbering and bold markers: "1. **Originalsatz:** ..."
function sentenceLabelPattern(words) {
  return new RegExp("^\\s*(?:\\d{1,2}[.)]\\s*)?(?:[-*•]\\s+)?(?:\\*\\*)?(?:" + words + ")(?:\\s*\\*\\*)?(?:\\s*[:：]\\s*(?:\\*\\*)?\\s*|\\s*$)", "i");
}

// fallbackPart: type/label of the previous part in the same Satz unit, so unlabeled follow-up paragraphs continue it.
function extractSentenceAnalysisParts(rawText, sourceStart, fallbackPart = null) {
  const labels = [
    { type: "sentence", label: "الجملة الألمانية", pattern: sentenceLabelPattern("الجملة(?:\\s+الألمانية)?|النص الألماني|Originalsatz|Ausgangssatz") },
    { type: "translation", label: "الترجمة", pattern: sentenceLabelPattern("الترجمة|ترجمة الجملة|المعنى|Übersetzung|Bedeutung") },
    { type: "analysis", label: "التحليل", pattern: sentenceLabelPattern("التحليل|تحليل الجملة|شرح الجملة|Analyse|Erklärung") },
    { type: "structure", label: "تركيب الجملة", pattern: sentenceLabelPattern("تقسيم الجملة|تركيب الجملة|Satzbau|Aufbau") },
    { type: "vocabulary", label: "شرح الكلمات", pattern: sentenceLabelPattern("الكلمات|شرح الكلمات|المفردات|Wichtige Wörter(?: und Ausdrücke)?|Wortschatz|Wort für Wort") },
    { type: "grammar", label: "القاعدة", pattern: sentenceLabelPattern("القاعدة|القواعد|Grammatik|Regel") },
    { type: "examples", label: "أمثلة جديدة", pattern: sentenceLabelPattern("Neue Beispiele(?:\\s*[–—-][^:：]*)?|Beispiele|أمثلة جديدة|الأمثلة") },
    { type: "note", label: "ملاحظة", pattern: sentenceLabelPattern("ملاحظة|تنبيه|Hinweis|Merke") }
  ];
  const lines = [];
  let cursor = 0;
  rawText.split(/\r\n|\n|\r/).forEach((text) => {
    const lineStart = cursor;
    const lineEnd = lineStart + text.length;
    const match = labels.map((item) => ({ item, match: text.match(item.pattern) })).find((entry) => entry.match);
    lines.push({ text, start: lineStart, end: lineEnd, match });
    cursor = lineEnd + (rawText.slice(lineEnd, lineEnd + 2) === "\r\n" ? 2 : rawText[lineEnd] === "\n" || rawText[lineEnd] === "\r" ? 1 : 0);
  });

  const parts = [];
  let active = null;
  const flush = (end) => {
    if (!active) return;
    const localEnd = Math.max(active.start, end);
    parts.push({
      type: active.type,
      label: active.label,
      sourceStart: sourceStart + active.start,
      sourceEnd: sourceStart + localEnd,
      sourceText: rawText.slice(active.start, localEnd),
      contentText: rawText.slice(active.contentStart ?? active.start, localEnd).replace(/^\s+/, "")
    });
    active = null;
  };

  lines.forEach((line) => {
    if (line.match) {
      flush(line.start);
      active = { type: line.match.item.type, label: line.match.item.label, start: line.start, contentStart: line.start + line.match.match[0].length };
    } else if (!active && line.text.trim() && fallbackPart) {
      active = { type: fallbackPart.type, label: fallbackPart.label, start: line.start, contentStart: line.start };
    } else if (!active && line.text.trim() && /[A-Za-z\u00C0-\u024F]/u.test(line.text)) {
      active = { type: "sentence", label: "الجملة الألمانية", start: line.start, contentStart: line.start };
    } else if (!active) {
      active = { type: "unlabeled", label: "محتوى غير معنْون", start: line.start };
    }
  });
  flush(rawText.length);
  return parts.length ? parts : [{ type: "unlabeled", label: "محتوى غير معنْون", sourceStart, sourceEnd: sourceStart + rawText.length, sourceText: rawText }];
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
        const termNode = document.createElement("strong"); termNode.className = classPrefix + "-vocabulary-term"; termNode.textContent = term; termNode.dir = "auto";
        const meaningNode = document.createElement("span"); meaningNode.className = classPrefix + "-vocabulary-meaning"; meaningNode.textContent = meaning; meaningNode.dir = "auto";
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
        const speaker = document.createElement("strong"); speaker.className = classPrefix + "-dialogue-speaker"; speaker.textContent = pair[0]; speaker.dir = "auto";
        const speech = document.createElement("span"); speech.className = classPrefix + "-dialogue-speech"; speech.textContent = pair[1]; speech.dir = "auto";
        row.append(speaker, speech);
      } else { const speech = document.createElement("span"); speech.textContent = line; speech.dir = "auto"; row.append(speech); }
      dialogue.append(row);
    });
    container.append(dialogue); return;
  }
  if (["grammar-list", "phrase-list", "list", "exercise"].includes(block.type)) {
    const list = document.createElement(block.type === "exercise" ? "ol" : "ul");
    list.className = classPrefix + "-typed-list";
    lines.forEach((line) => {
      const item = document.createElement("li");
      item.textContent = line.replace(/^(?:[-*•]|\\d+[.)])\\s+/, "");
      item.dir = "auto"; list.append(item);
    });
    container.append(list); return;
  }
  const content = document.createElement("div");
  content.className = classPrefix + "-block-content";
  content.textContent = value;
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
      const paragraph = document.createElement("p"); paragraph.textContent = line; paragraph.dir = "auto"; rule.append(paragraph);
    });
    container.append(rule); return;
  }
  container.append(content);
}

function classifySourceBlock(rawText, sectionKind, sourceStart = 0, fallbackPart = null) {
  const lines = rawText.split(/\r\n|\n|\r/).filter((line) => line.trim());
  const firstLine = lines[0]?.trim() || "";
  if (!firstLine) return { type: "paragraph", confidence: "low", tableRows: null };
  if (isSourceHeading(rawText, sectionKind)) return { type: "heading", confidence: "explicit", tableRows: null, parts: null };
  if (sectionKind === "sentence-analysis") return { type: "sentence-analysis", confidence: "section", tableRows: null, parts: extractSentenceAnalysisParts(rawText, sourceStart, fallbackPart) };

  const tableRows = getDelimitedRows(rawText);
  if (tableRows) return { type: sectionKind === "vocabulary" ? "vocabulary-table" : "table", confidence: "explicit", tableRows };

  const listPattern = /^(?:[-*•]|\d+[.)])\s+/;
  const isList = lines.length > 1 && lines.every((line) => listPattern.test(line.trim()));
  const dialogueLines = lines.filter((line) => /^[\p{L}][\p{L}\s.'’-]{0,24}:\s+\S/u.test(line.trim()));
  const dialogueLike = dialogueLines.length >= 2 && dialogueLines.length / lines.length >= 0.6;
  const exerciseLike = /^(?:frage|aufgabe|ergänze|verbinde|wähle|ordne|schreibe|beantworte|kreuze an|was\b|wer\b|wo\b|wie\b|warum\b|wann\b|welche?\b|markiere|أجب|اختر|أكمل|صل|رتب|السؤال|ما|من|أين|كيف)(?:\b|(?=\s|$))/i.test(firstLine)
    || (lines.filter((line) => /[?؟]\s*$/.test(line.trim())).length >= 2 && sectionKind === "exercises");
  const exampleLike = /^(?:beispiel(?:e)?|z\.\s*b\.|zum beispiel|example|e\.g\.|مثال|مثال على|أمثلة)(?:\b|(?=\s|$))/i.test(firstLine);
  const bilingualEntry = lines.length >= 2 && lines.every((line) => /(?:\s[–—-]\s|::|→|\t|\|)/.test(line.trim()));

  if (dialogueLike || sectionKind === "dialogue") return { type: "dialogue", confidence: dialogueLike ? "likely" : "section", tableRows: null };
  if (exerciseLike || sectionKind === "exercises") return { type: "exercise", confidence: exerciseLike ? "likely" : "section", tableRows: null };
  if (exampleLike || sectionKind === "examples") return { type: "example", confidence: exampleLike ? "explicit" : "section", tableRows: null };
  if (sectionKind === "grammar") return { type: isList ? "grammar-list" : "grammar-rule", confidence: "section", tableRows: null };
  if (sectionKind === "vocabulary") return { type: isList || bilingualEntry ? "vocabulary-list" : "vocabulary-entry", confidence: "section", tableRows: null };
  if (sectionKind === "phrases") return { type: "phrase-list", confidence: "section", tableRows: null };
  if (isList) return { type: "list", confidence: "explicit", tableRows: null };
  return { type: "paragraph", confidence: "low", tableRows: null };
}

function mergeAdjacentVocabularyRows(blocks, source) {
  const merged = [];
  for (let index = 0; index < blocks.length; index += 1) {
    const first = blocks[index];
    const delimiter = first.type === "vocabulary-entry"
      ? (first.sourceText.includes("|") ? "|" : first.sourceText.includes("\t") ? "\t" : null)
      : null;
    if (first.category !== "vocabulary" || !delimiter) {
      merged.push(first);
      continue;
    }

    const entries = [first];
    let cursor = index + 1;
    let lastEntryIndex = index;
    while (cursor < blocks.length) {
      while (cursor < blocks.length && blocks[cursor].type === "separator") cursor += 1;
      const candidate = blocks[cursor];
      if (!candidate || candidate.type !== "vocabulary-entry" || candidate.category !== "vocabulary") break;
      const candidateDelimiter = candidate.sourceText.includes("|") ? "|" : candidate.sourceText.includes("\t") ? "\t" : null;
      if (candidateDelimiter !== delimiter) break;
      entries.push(candidate);
      lastEntryIndex = cursor;
      cursor += 1;
    }

    if (entries.length < 2) {
      merged.push(first);
      continue;
    }

    const rows = entries.map((entry) => entry.sourceText.trim()
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split(delimiter)
      .map((cell) => cell.trim()));
    if (rows.some((row) => row.length !== rows[0].length)) {
      merged.push(first);
      continue;
    }

    const last = entries[entries.length - 1];
    merged.push({
      ...first,
      id: "block-" + first.sourceStart,
      type: "vocabulary-table",
      confidence: "likely",
      tableRows: rows,
      sourceEnd: last.sourceEnd,
      sourceText: source.slice(first.sourceStart, last.sourceEnd)
    });
    index = lastEntryIndex;
  }
  return merged;
}

async function buildStructuredContent(source, onProgress = () => {}) {
  const blocks = [];
  const lines = [];
  let cursor = 0;
  while (cursor < source.length) {
    let contentEnd = cursor;
    while (contentEnd < source.length && source[contentEnd] !== "\n" && source[contentEnd] !== "\r") contentEnd += 1;
    let lineEnd = contentEnd;
    if (source.slice(lineEnd, lineEnd + 2) === "\r\n") lineEnd += 2;
    else if (source[lineEnd] === "\n" || source[lineEnd] === "\r") lineEnd += 1;
    lines.push({ start: cursor, contentEnd, end: lineEnd, text: source.slice(cursor, contentEnd) });
    cursor = lineEnd;
  }

  let activeSection = null, activeSentenceUnitId = null, activeSentenceUnitTitle = null, lastSentencePart = null;
  let pendingStart = null, pendingEnd = null, pendingLineEnd = null;
  function addBlock(type, start, end, text, sectionKind = activeSection, classification = {}) {
    if (end <= start && !text) return;
    blocks.push({ id: "block-" + start, type, category: sectionKind || "general", sectionKind: sectionKind || "general",
      confidence: classification.confidence || "low", tableRows: classification.tableRows || null,
      parts: classification.parts || null,
      sentenceUnitId: activeSentenceUnitId,
      sentenceUnitTitle: activeSentenceUnitTitle,
      sourceStart: start, sourceEnd: end, sourceText: text, approved: false });
  }
  function flushPending() {
    if (pendingStart === null) return;
    const rawText = source.slice(pendingStart, pendingEnd);
    const detectedKind = detectSectionKind(rawText);
    const classification = classifySourceBlock(rawText, activeSection, pendingStart, lastSentencePart);
    const lastLabeledPart = (classification.parts || []).filter((part) => part.type !== "unlabeled").pop();
    if (lastLabeledPart) lastSentencePart = { type: lastLabeledPart.type, label: lastLabeledPart.label };
    const blockCategory = activeSection === "sentence-analysis" ? activeSection : detectedKind || activeSection;
    addBlock(classification.type, pendingStart, pendingEnd, rawText, blockCategory, classification);
    if (pendingLineEnd > pendingEnd) addBlock("separator", pendingEnd, pendingLineEnd, source.slice(pendingEnd, pendingLineEnd), activeSection);
    pendingStart = null; pendingEnd = null; pendingLineEnd = null;
  }

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index], trimmed = line.text.trim();
    if (!trimmed) {
      flushPending();
      if (line.end > line.start) addBlock("separator", line.start, line.end, source.slice(line.start, line.end));
    } else if (isSourceHeading(line.text, activeSection)) {
      flushPending();
      const sectionKind = detectSectionKind(line.text);
      const isSatzHeading = /^satz\s*\d+/i.test(normalizeHeadingText(line.text));
      const headingKind = sectionKind || (isSatzHeading ? "sentence-analysis" : null);
      if (headingKind) activeSection = headingKind;
      else if (/^\d{1,2}[.)]/.test(trimmed)) activeSection = null;
      lastSentencePart = null;
      if (isSatzHeading) {
        activeSentenceUnitId = "sentence-unit-" + line.start;
        activeSentenceUnitTitle = trimmed;
      } else if (headingKind !== "sentence-analysis") {
        activeSentenceUnitId = null;
        activeSentenceUnitTitle = null;
      } else if (headingKind === "sentence-analysis") {
        activeSentenceUnitId = null;
        activeSentenceUnitTitle = null;
      }
      addBlock("heading", line.start, line.contentEnd, line.text, headingKind || activeSection, { confidence: "explicit" });
      if (line.end > line.contentEnd) addBlock("separator", line.contentEnd, line.end, source.slice(line.contentEnd, line.end));
    } else {
      if (pendingStart === null) pendingStart = line.start;
      pendingEnd = line.contentEnd;
      pendingLineEnd = line.end;
    }
    if ((index + 1) % 70 === 0 || index === lines.length - 1) {
      onProgress(Math.min(94, Math.round(((index + 1) / Math.max(lines.length, 1)) * 94)));
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    }
  }
  flushPending();
  onProgress(98);
  return mergeAdjacentVocabularyRows(blocks, source);
}

function renderStructuredContent(blocks, approved = false) {
  structuredBlockList.replaceChildren();
  const visibleBlocks = blocks.filter((block) => block.type !== "separator");
  const labels = {
    heading: "عنوان قسم", paragraph: "نص عادي", list: "قائمة", table: "جدول", "sentence-analysis": "تحليل جملة",
    "vocabulary-table": "جدول مفردات", "vocabulary-list": "قائمة مفردات", "vocabulary-entry": "مفردات",
    "grammar-rule": "شرح قاعدة", "grammar-list": "نقاط القاعدة", dialogue: "حوار",
    exercise: "تمرين / سؤال", example: "مثال", "phrase-list": "عبارات وتعبيرات"
  };
  const categoryLabels = {
    grammar: "القواعد", vocabulary: "المفردات", dialogue: "الحوارات", exercises: "التمارين", "sentence-analysis": "تحليل الجمل",
    phrases: "عبارات التواصل", examples: "الأمثلة", translation: "الترجمة",
    topics: "الموضوع", lesson: "الدرس", reading: "نص القراءة", adjectives: "تصريف الصفات",
    speaking: "تدريب المحادثة", progress: "التقدم", general: "عام"
  };
  visibleBlocks.forEach((block) => {
    const card = document.createElement("article");
    card.className = `structured-block structured-block-${block.type}`;
    const heading = document.createElement("div");
    heading.className = "structured-block-meta";
    heading.dir = "auto";
    const kind = document.createElement("span");
    kind.textContent = labels[block.type] || "نص";
    const category = document.createElement("span");
    category.textContent = categoryLabels[block.category] || categoryLabels.general;
    const confidence = document.createElement("span");
    confidence.textContent = ({ explicit: "واضح من النص", likely: "مرجح", section: "حسب عنوان القسم", low: "غير محدد" })[block.confidence] || "غير محدد";
    heading.append(kind, category, confidence);
    const content = document.createElement("pre");
    content.className = "structured-block-source";
    content.textContent = block.sourceText;
    content.dir = "auto";

    if (block.sentenceUnitTitle) {
      const sentenceUnit = document.createElement("span");
      sentenceUnit.className = "structured-block-sentence-unit";
      sentenceUnit.textContent = block.sentenceUnitTitle;
      heading.append(sentenceUnit);
    }

    if (Array.isArray(block.parts) && block.parts.length > 0) {
      const partsContainer = document.createElement("div");
      partsContainer.className = "structured-block-parts";
      block.parts.forEach((part) => {
        const partElement = document.createElement("section");
        partElement.className = "structured-block-part structured-block-part-" + part.type;
        const partLabel = document.createElement("strong");
        partLabel.textContent = part.label;
        const partValue = part.contentText ?? part.sourceText ?? "";
        const partText = document.createElement("pre");
        partText.className = "structured-block-source";
        partText.textContent = partValue;
        partText.dir = getContentDirection(partValue, part.type === "sentence" ? "ltr" : part.type === "translation" ? "rtl" : "auto");
        partElement.append(partLabel, partText);
        if (part.type === "sentence") {
          const segments = splitSentenceForDisplay(partValue);
          if (segments.length) {
            const group = document.createElement("div");
            group.className = "sentence-segments";
            const caption = document.createElement("span");
            caption.className = "sentence-segments-caption";
            caption.textContent = "تقسيم بصري حسب الروابط وعلامات الترقيم";
            group.append(caption);
            segments.forEach((segment) => {
              const chip = document.createElement("span");
              chip.className = "sentence-segment sentence-segment-" + segment.kind;
              chip.dir = "ltr";
              chip.textContent = segment.text;
              group.append(chip);
            });
            partElement.append(group);
          }
        }
        partsContainer.append(partElement);
      });
      card.append(heading, partsContainer);
    } else if (Array.isArray(block.tableRows) && block.tableRows.length) {
      const table = document.createElement("table");
      table.className = "structured-source-table";
      const tableHead = document.createElement("thead");
      const tableBody = document.createElement("tbody");
      const headerRow = document.createElement("tr");
      block.tableRows[0].forEach((cellText) => {
        const cell = document.createElement("th");
        cell.textContent = cellText;
        cell.dir = "auto";
        headerRow.append(cell);
      });
      tableHead.append(headerRow);
      block.tableRows.slice(1).forEach((row) => {
        const tableRow = document.createElement("tr");
        row.forEach((cellText) => {
          const cell = document.createElement("td");
          cell.textContent = cellText;
          cell.dir = "auto";
          tableRow.append(cell);
        });
        tableBody.append(tableRow);
      });
      table.append(tableHead, tableBody);
      card.append(heading, table);
    } else {
      appendTypedContent(card, block, "structured");
      card.prepend(heading);
    }
    isolateLatinRuns(card);
    structuredBlockList.append(card);
  });
  structuredPanel.hidden = visibleBlocks.length === 0;
  acceptStructureButton.hidden = approved || visibleBlocks.length === 0;
  acceptStructureButton.disabled = approved || visibleBlocks.length === 0;
  openPreviewButton.disabled = visibleBlocks.length === 0;
  if (approved) structuredStatus.textContent = `تم اعتماد ${visibleBlocks.length} أجزاء تنظيمية. النص الأصلي محفوظ دون تغيير.`;
  else if (visibleBlocks.length) structuredStatus.textContent = `تم اقتراح ${visibleBlocks.length} أجزاء. راجع نوع كل جزء وطريقة عرضه ثم اضغط «اعتماد التنظيم».`;
  else structuredStatus.textContent = "أضف نصًا أولًا حتى نقدر نقترح تنظيمه.";
}

function invalidateStructuredContent() {
  organizationRunId += 1;
  currentStructuredContent = [];
  proposedStructuredContent = [];
  structuredPanel.hidden = true;
  acceptStructureButton.hidden = true;
  acceptStructureButton.disabled = true;
  openPreviewButton.disabled = true;
  organizationProgress.hidden = true;
  organizeContentButton.disabled = false;
  organizationStatus.textContent = sourceInput.value.trim()
    ? "النص اتغير. اضغط «ابدأ تنظيم المحتوى» لتحليله من جديد."
    : "الصق محتوى الدرس ثم ابدأ تنظيمه.";
  structuredStatus.textContent = "";
}

function setOrganizationPendingState() {
  organizationRunId += 1;
  organizeContentButton.disabled = false;
  currentStructuredContent = [];
  proposedStructuredContent = [];
  structuredPanel.hidden = true;
  acceptStructureButton.hidden = true;
  acceptStructureButton.disabled = true;
  openPreviewButton.disabled = true;
  organizationProgress.hidden = true;
  organizationStatus.textContent = sourceInput.value.trim()
    ? "المحتوى جاهز. اضغط «ابدأ تنظيم المحتوى» لتحليله وتقسيمه."
    : "الصق محتوى الدرس ثم ابدأ تنظيمه.";
}

async function proposeStructureFromSource() {
  const source = sourceInput.value;
  if (!source.trim()) {
    setOrganizationPendingState();
    organizationStatus.textContent = "الصق محتوى الدرس أولًا.";
    return;
  }
  const runId = ++organizationRunId;
  currentStructuredContent = [];
  proposedStructuredContent = [];
  structuredPanel.hidden = true;
  acceptStructureButton.hidden = true;
  openPreviewButton.disabled = true;
  organizeContentButton.disabled = true;
  organizationProgress.hidden = false;
  organizationProgress.value = 0;
  organizationStatus.textContent = "بنقرأ النص ونحدد العناوين والأقسام...";
  await new Promise((resolve) => requestAnimationFrame(resolve));
  try {
    const blocks = await buildStructuredContent(source, (percent) => {
      if (runId !== organizationRunId) return;
      organizationProgress.value = percent;
      organizationStatus.textContent = percent < 35 ? "بنحلل بنية النص والعناوين..."
        : percent < 70 ? "بنصنف القواعد والمفردات والحوار والتمارين..."
        : "بنراجع ترتيب الأجزاء ونجهز المعاينة...";
    });
    if (runId !== organizationRunId) return;
    proposedStructuredContent = blocks;
    renderStructuredContent(proposedStructuredContent, false);
    organizationProgress.value = 100;
    organizationStatus.textContent = "اكتمل التنظيم: " + blocks.filter((block) => block.type !== "separator").length + " جزء. راجع التقسيم ثم افتح المعاينة.";
  } catch (error) {
    console.error("Content organization failed:", error);
    organizationStatus.textContent = "حصلت مشكلة أثناء تنظيم النص. جرّب مرة تانية.";
  } finally {
    if (runId === organizationRunId) organizeContentButton.disabled = false;
  }
}

function parseLessonHeader(source) {
  const header = source.split(/\r\n|\n|\r/).find((line) => line.trim())?.trim() || "";
  if (!header || !/(?:اليوم\s*رقم|Day\s*\d)/i.test(header)) return null;
  const dayMatch = header.match(/اليوم\s*رقم\s*(\d+)|\bDay\s*(\d+)\b/i);
  const levelMatch = header.match(/\b(A1\+?|A2\+?|B1\+?|B2|C1|C2)(?=\s|[|)]|$)/i);
  const chapterMatch = header.match(/\b(Kapitel|Lektion)\s*(\d+)\b/i);
  const lessonMatch = header.match(/\b(?:Kapitel|Lektion)\s*\d+\s*[:：]\s*([^)|]+?)(?=\s*[)|]|$)/i);
  const topicMatch = header.match(/موضوع\s*الدرس\s*[:：]\s*(.+)$/i);
  const day = dayMatch ? (dayMatch[1] || dayMatch[2]) : "";
  const level = levelMatch?.[1] || "";
  const chapter = chapterMatch ? chapterMatch[1] + " " + chapterMatch[2] : "";
  const lessonTitle = lessonMatch?.[1]?.trim().replace(/[|،,;؛]+$/, "") || "";
  const topic = topicMatch?.[1]?.trim().replace(/[\s*_]+$/, "") || "";
  const title = lessonTitle || (chapter && day ? chapter + " · اليوم " + day : chapter || (day ? "درس اليوم " + day : ""));
  if (!title && !topic && !level) return null;
  return { title, day, level, chapter, topic };
}

function syncDetectedLessonTitle(force = false) {
  const details = parseLessonHeader(sourceInput.value);
  if (!details?.title) return details;
  const wasAutoGenerated = titleInput.dataset.autoGenerated === "true";
  if (force || !titleInput.value.trim() || wasAutoGenerated) {
    titleInput.value = details.title;
    titleInput.dataset.autoGenerated = "true";
  }
  return details;
}

function renderPreviewMetadata(details) {
  previewMeta.replaceChildren();
  if (!details) {
    previewMeta.hidden = true;
    return;
  }
  const parts = [];
  if (details.day) parts.push("اليوم " + details.day);
  if (details.level) parts.push(details.level);
  if (details.chapter) parts.push(details.chapter);
  if (details.topic) parts.push("موضوع الدرس: " + details.topic);
  if (!parts.length) {
    previewMeta.hidden = true;
    return;
  }
  previewMeta.textContent = parts.join("  ·  ");
  previewMeta.hidden = false;
}

function renderPreview() {
  const details = parseLessonHeader(sourceInput.value);
  const title = titleInput.value.trim() || details?.title || "Untitled lesson";
  previewTitle.textContent = title;
  renderPreviewMetadata(details);
  characterCount.textContent = `${sourceInput.value.length.toLocaleString("ar-EG")} حرف`;
}

function setPreviewMode(mode) {
  const isPages = mode === "pages";
  documentPreview.classList.toggle("preview-pages", isPages);
  documentPreview.classList.toggle("preview-continuous", !isPages);
  continuousButton.classList.toggle("is-active", !isPages);
  pagesButton.classList.toggle("is-active", isPages);
  continuousButton.setAttribute("aria-pressed", String(!isPages));
  pagesButton.setAttribute("aria-pressed", String(isPages));
  previewModeNote.textContent = isPages
    ? "معاينة أولية بشكل صفحة للطباعة؛ التقسيم التلقائي الدقيق للصفحات قيد التطوير."
    : "عرض متصل للقراءة بدون فواصل صفحات.";
}

function createProjectCard(project) {
  const card = document.createElement("article");
  card.className = "project-card";

  const title = document.createElement("h3");
  title.textContent = project.title || "مشروع بدون عنوان";

  const meta = document.createElement("div");
  meta.className = "project-meta";

  const updated = document.createElement("span");
  updated.textContent = `آخر تعديل: ${formatDate(project.updatedAt)}`;

  const characters = document.createElement("span");
  characters.textContent = `${(project.originalContent || "").length.toLocaleString("ar-EG")} حرف`;

  meta.append(updated, characters);

  const actions = document.createElement("div");
  actions.className = "project-actions";

  const openButton = document.createElement("button");
  openButton.className = "button button-outline";
  openButton.type = "button";
  openButton.dataset.action = "open";
  openButton.dataset.projectId = project.id;
  openButton.innerHTML = ICONS.open; openButton.title = openButton.ariaLabel = "Projekt öffnen"; openButton.classList.add("button-icon");

  const deleteButton = document.createElement("button");
  deleteButton.className = "button button-outline";
  deleteButton.type = "button";
  deleteButton.dataset.action = "delete";
  deleteButton.dataset.projectId = project.id;
  deleteButton.innerHTML = ICONS.trash; deleteButton.title = deleteButton.ariaLabel = "Löschen"; deleteButton.classList.add("button-icon");

  actions.append(openButton, deleteButton);
  card.append(title, meta, actions);
  return card;
}

async function renderProjectList() {
  const projects = await getAllProjects();
  projectList.setAttribute("aria-busy", "false");
  projects.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  projectList.replaceChildren();

  if (!projects.length) {
    const empty = document.createElement("p");
    empty.className = "project-empty";
    empty.textContent = "لسه مفيش مشاريع محفوظة. اضغط «مشروع جديد» وابدأ أول درس.";
    projectList.append(empty);
    return;
  }

  projects.forEach((project) => projectList.append(createProjectCard(project)));
}

function updateCurrentProjectLabel(project) {
  currentProjectLabel.textContent = project
    ? `المشروع الحالي: ${project.title || "مشروع بدون عنوان"}`
    : "مشروع جديد · لم يتم الحفظ بعد";
}

async function saveCurrentProject() {
  if (!database) {
    saveFeedback.textContent = "التخزين المحلي مش جاهز؛ أعد تحميل الصفحة وحاول تاني.";
    return;
  }

  saveProjectButton.disabled = true;
  saveFeedback.textContent = "جاري حفظ المشروع على الجهاز...";

  const now = Date.now();
  const project = {
    id: currentProjectId || createId(),
    title: titleInput.value.trim() || "مشروع بدون عنوان",
    originalContent: sourceInput.value,
    structuredContent: currentStructuredContent,
    enhancements: [],
    designSettings: {},
    pageSettings: {},
    createdAt: now,
    updatedAt: now,
    schemaVersion: 1
  };

  try {
    if (currentProjectId) {
      const previous = await getProject(currentProjectId);
      if (previous) {
        project.createdAt = previous.createdAt;
        project.structuredContent = currentStructuredContent;
        project.enhancements = previous.enhancements || [];
        project.designSettings = previous.designSettings || {};
        project.pageSettings = previous.pageSettings || {};
      }
    }

    await putProject(project);
    currentProjectId = project.id;
    hasUnsavedChanges = false;
    updateCurrentProjectLabel(project);
    saveFeedback.textContent = "اتحفظ المشروع على الجهاز بنجاح.";
    storageStatus.textContent = "التخزين المحلي جاهز · بياناتك محفوظة في هذا المتصفح.";
    await renderProjectList();
  } catch (error) {
    console.error("Project save failed:", error);
    saveFeedback.textContent = "محصلش حفظ. تأكد من مساحة التخزين المتاحة وجرب تاني.";
  } finally {
    saveProjectButton.disabled = false;
  }
}

async function openSavedProject(id) {
  if (!confirmDiscardChanges()) return;
  organizationRunId += 1;
  organizeContentButton.disabled = false;
  organizationProgress.hidden = true;

  showPreviewSkeleton();
  try {
    const project = await getProject(id);
    if (!project) {
      renderPreview();
      storageStatus.textContent = "المشروع ده مش موجود في التخزين المحلي.";
      await renderProjectList();
      return;
    }

    currentProjectId = project.id;
    titleInput.value = project.title || "";
    sourceInput.value = project.originalContent ?? "";
    const savedHeader = parseLessonHeader(sourceInput.value);
    if (!titleInput.value && savedHeader?.title) titleInput.value = savedHeader.title;
    titleInput.dataset.autoGenerated = String(Boolean(savedHeader?.title && titleInput.value === savedHeader.title));
    currentStructuredContent = Array.isArray(project.structuredContent) ? project.structuredContent : [];
    proposedStructuredContent = [];
    if (currentStructuredContent.length) renderStructuredContent(currentStructuredContent, true);
    else setOrganizationPendingState();
    hasUnsavedChanges = false;
    updateCurrentProjectLabel(project);
    saveFeedback.textContent = "";
    renderPreview();
    animateEditorEntry();
    window.scrollTo({ top: document.querySelector(".editor-layout").offsetTop - 18, behavior: "smooth" });
  } catch (error) {
    console.error("Project open failed:", error);
    renderPreview();
    storageStatus.textContent = "تعذر فتح المشروع من التخزين المحلي.";
  }
}

function startNewProject() {
  if (!confirmDiscardChanges()) return;
  organizationRunId += 1;
  organizeContentButton.disabled = false;

  currentProjectId = null;
  titleInput.value = "";
  titleInput.dataset.autoGenerated = "true";
  sourceInput.value = "";
  currentStructuredContent = [];
  proposedStructuredContent = [];
  structuredPanel.hidden = true;
  acceptStructureButton.hidden = true;
  acceptStructureButton.disabled = true;
  openPreviewButton.disabled = true;
  organizationProgress.hidden = true;
  organizationStatus.textContent = "الصق محتوى الدرس ثم ابدأ تنظيمه.";
  hasUnsavedChanges = false;
  updateCurrentProjectLabel(null);
  saveFeedback.textContent = "مشروع جديد. احفظه بعد إضافة المحتوى.";
  renderPreview();
  animateEditorEntry();
  titleInput.focus();
  window.scrollTo({ top: document.querySelector(".editor-layout").offsetTop - 18, behavior: "smooth" });
}

async function deleteSavedProject(id) {
  const project = await getProject(id);
  if (!project) return;

  const confirmed = window.confirm(`متأكد إنك عايز تحذف «${project.title || "مشروع بدون عنوان"}»؟ الحذف نهائي من هذا الجهاز.`);
  if (!confirmed) return;

  try {
    await removeProject(id);
    if (currentProjectId === id) {
      organizationRunId += 1;
      organizeContentButton.disabled = false;
      organizationProgress.hidden = true;
      openPreviewButton.disabled = true;
      currentProjectId = null;
      currentStructuredContent = [];
      proposedStructuredContent = [];
      structuredPanel.hidden = true;
      acceptStructureButton.hidden = true;
      hasUnsavedChanges = false;
      titleInput.value = "";
      sourceInput.value = "";
      updateCurrentProjectLabel(null);
      saveFeedback.textContent = "اتحذف المشروع الحالي.";
      renderPreview();
    }
    await renderProjectList();
    storageStatus.textContent = "تم حذف المشروع من هذا الجهاز.";
  } catch (error) {
    console.error("Project deletion failed:", error);
    storageStatus.textContent = "تعذر حذف المشروع. حاول مرة تانية.";
  }
}

organizeContentButton.addEventListener("click", async () => {
  await proposeStructureFromSource();
});

openPreviewButton.addEventListener("click", () => {
  const blocks = currentStructuredContent.length ? currentStructuredContent : proposedStructuredContent;
  if (!blocks.length) {
    organizationStatus.textContent = "نظّم المحتوى أولًا قبل فتح المعاينة.";
    return;
  }
  const details = parseLessonHeader(sourceInput.value);
  const payload = { title: titleInput.value.trim() || details?.title || "Deutsch Study Studio", details, blocks, createdAt: Date.now() };
  try {
    sessionStorage.setItem("dss-preview-payload", JSON.stringify(payload));
    const previewWindow = window.open("./preview.html", "_blank");
    if (!previewWindow) organizationStatus.textContent = "المتصفح منع فتح صفحة المعاينة. اسمح بالنوافذ المنبثقة للموقع وحاول تاني.";
  } catch (error) {
    console.error("Could not prepare preview:", error);
    organizationStatus.textContent = "تعذر تجهيز المعاينة. جرّب تقليل حجم المحتوى أو إعادة تحميل الصفحة.";
  }
});

acceptStructureButton.addEventListener("click", () => {
  if (!proposedStructuredContent.length) return;
  currentStructuredContent = proposedStructuredContent.map((block) => ({ ...block, approved: true }));
  proposedStructuredContent = [];
  renderStructuredContent(currentStructuredContent, true);
  renderPreview();
  markDirty();
  structuredStatus.textContent += " اضغط «حفظ المشروع» للاحتفاظ بالتنظيم على جهازك.";
});

titleInput.addEventListener("input", () => {
  titleInput.dataset.autoGenerated = "false";
  renderPreview();
  markDirty();
});
sourceInput.addEventListener("input", () => {
  invalidateStructuredContent();
  syncDetectedLessonTitle();
  renderPreview();
  markDirty();
});
continuousButton.addEventListener("click", () => setPreviewMode("continuous"));
pagesButton.addEventListener("click", () => setPreviewMode("pages"));
saveProjectButton.addEventListener("click", saveCurrentProject);
newProjectButton.addEventListener("click", startNewProject);

projectList.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const { action, projectId } = button.dataset;
  if (action === "open") await openSavedProject(projectId);
  if (action === "delete") await deleteSavedProject(projectId);
});

openTextFile.addEventListener("change", async (event) => {
  const [file] = event.target.files || [];
  if (!file) return;

  if (!confirmDiscardChanges()) {
    openTextFile.value = "";
    return;
  }

  try {
    sourceInput.value = await file.text();
    titleInput.value = file.name.replace(/\.(txt|md|text)$/i, "");
    titleInput.dataset.autoGenerated = "false";
    syncDetectedLessonTitle(true);
    currentStructuredContent = [];
    proposedStructuredContent = [];
    setOrganizationPendingState();
    currentProjectId = null;
    hasUnsavedChanges = true;
    updateCurrentProjectLabel(null);
    saveFeedback.textContent = "الملف اتفتح. احفظه كمشروع جديد للاحتفاظ بيه.";
    renderPreview();
  } catch {
    previewModeNote.textContent = "تعذر فتح الملف. جرّب ملف TXT أو Markdown بترميز UTF-8.";
  } finally {
    openTextFile.value = "";
  }
});

savePdfButton.addEventListener("click", () => {
  renderPreview();
  window.print();
});

function setConnection(online) {
  connectionStatus.dataset.online = String(online);
  connectionStatus.title = connectionStatus.ariaLabel = online ? "Online" : "Offline";
}
window.addEventListener("online", () => setConnection(true));
window.addEventListener("offline", () => setConnection(false));
setConnection(navigator.onLine);

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  installButton.hidden = false;
});

installButton.addEventListener("click", async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  installButton.hidden = true;
});

window.addEventListener("appinstalled", () => {
  installButton.hidden = true;
});

window.addEventListener("beforeunload", (event) => {
  if (!hasUnsavedChanges) return;
  event.preventDefault();
  event.returnValue = "";
});

if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((error) => {
      console.error("Service worker registration failed:", error);
    });
  });
}

async function initializeApp() {
  initializeTheme();
  renderPreview();
  showProjectListSkeleton();

  try {
    await openDatabase();
    storageStatus.textContent = "التخزين المحلي جاهز · المشاريع بتتحفظ على هذا الجهاز والمتصفح فقط.";
    await renderProjectList();
  } catch (error) {
    console.error("Local database initialization failed:", error);
    storageStatus.textContent = "التخزين المحلي غير متاح في هذا المتصفح أو السياق الحالي. افتح الموقع عبر HTTPS أو localhost.";
    projectList.setAttribute("aria-busy", "false");
    projectList.replaceChildren();
    const message = document.createElement("p");
    message.className = "project-empty";
    message.textContent = "مش قادرين نوصل للتخزين المحلي حاليًا.";
    projectList.append(message);
    saveProjectButton.disabled = true;
  }
}

initializeApp();
