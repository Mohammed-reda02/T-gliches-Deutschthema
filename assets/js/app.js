const titleInput = document.querySelector("#documentTitle");
const sourceInput = document.querySelector("#sourceText");
const previewTitle = document.querySelector("#previewTitle");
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
let systemThemeQuery = window.matchMedia("(prefers-color-scheme: dark)");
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
  themeToggleIcon.textContent = theme === "dark" ? "☀" : "☾";
  themeToggle.setAttribute("aria-pressed", String(theme === "dark"));
  themeToggle.setAttribute("aria-label", theme === "dark" ? "التبديل إلى الوضع الفاتح" : "التبديل إلى الوضع الداكن");
  themeToggle.title = theme === "dark" ? "التبديل إلى الوضع الفاتح" : "التبديل إلى الوضع الداكن";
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


function classifySourceBlock(rawText) {
  const meaningfulLine = rawText.split(/\r\n|\n|\r/).find((line) => line.trim()) || "";
  const trimmed = meaningfulLine.trim();
  if (!trimmed) return "separator";
  if (/^#{1,6}\s+/.test(trimmed) || /^(?:Kapitel|Lektion|Teil|Abschnitt|Grammatik|Wortschatz|Redemittel|Übungen|Aufgaben|Dialoge|Themen)\b/i.test(trimmed) || (/^[^.!?؟]{2,65}$/.test(trimmed) && trimmed === trimmed.toLocaleUpperCase("de-DE"))) return "heading";
  if (/^(?:[-*•]|\d+[.)])\s+/.test(trimmed)) return "list";
  if (rawText.includes("|") && rawText.split(/\r\n|\n|\r/).filter((line) => line.includes("|")).length > 1) return "table";
  return "paragraph";
}

function buildStructuredContent(source) {
  const blocks = [];
  const separatorPattern = /(?:\r\n|\n|\r){2,}/g;
  let cursor = 0;
  let match;
  while ((match = separatorPattern.exec(source)) !== null) {
    if (match.index > cursor) {
      const rawText = source.slice(cursor, match.index);
      blocks.push({ id: \`block-\${cursor}\`, type: classifySourceBlock(rawText), sourceStart: cursor, sourceEnd: match.index, sourceText: rawText, approved: false });
    }
    const separatorEnd = match.index + match[0].length;
    blocks.push({ id: \`block-\${match.index}\`, type: "separator", sourceStart: match.index, sourceEnd: separatorEnd, sourceText: match[0], approved: false });
    cursor = separatorEnd;
  }
  if (cursor < source.length) {
    const rawText = source.slice(cursor);
    blocks.push({ id: \`block-\${cursor}\`, type: classifySourceBlock(rawText), sourceStart: cursor, sourceEnd: source.length, sourceText: rawText, approved: false });
  }
  return blocks;
}

function renderStructuredContent(blocks, approved = false) {
  structuredBlockList.replaceChildren();
  const visibleBlocks = blocks.filter((block) => block.type !== "separator");
  visibleBlocks.forEach((block) => {
    const card = document.createElement("article");
    card.className = \`structured-block structured-block-\${block.type}\`;
    const heading = document.createElement("div");
    heading.className = "structured-block-meta";
    const kind = document.createElement("span");
    const labels = { heading: "عنوان", paragraph: "فقرة", list: "قائمة", table: "جدول محتمل" };
    kind.textContent = labels[block.type] || "نص";
    const range = document.createElement("span");
    range.textContent = \`المصدر: \${block.sourceStart}–\${block.sourceEnd}\`;
    heading.append(kind, range);
    const content = document.createElement("pre");
    content.className = "structured-block-source";
    content.textContent = block.sourceText;
    card.append(heading, content);
    structuredBlockList.append(card);
  });
  structuredPanel.hidden = visibleBlocks.length === 0;
  acceptStructureButton.hidden = approved || visibleBlocks.length === 0;
  acceptStructureButton.disabled = approved || visibleBlocks.length === 0;
  if (approved) structuredStatus.textContent = \`تم اعتماد \${visibleBlocks.length} أجزاء تنظيمية. النص الأصلي محفوظ دون تغيير.\`;
  else if (visibleBlocks.length) structuredStatus.textContent = \`تم اقتراح \${visibleBlocks.length} أجزاء. راجعها ثم اضغط «اعتماد التنظيم» لحفظها ضمن المشروع.\`;
  else structuredStatus.textContent = "أضف نصًا أولًا حتى نقدر نقترح تنظيمه.";
}

function invalidateStructuredContent() {
  if (!currentStructuredContent.length && !proposedStructuredContent.length) return;
  currentStructuredContent = [];
  proposedStructuredContent = [];
  structuredPanel.hidden = true;
  acceptStructureButton.hidden = true;
  structuredStatus.textContent = "اتغير النص الأصلي؛ أعد اقتراح التنظيم لمطابقة النسخة الحالية.";
}

function renderPreview() {
  documentPreview.classList.remove("is-loading");
  previewContent.removeAttribute("aria-busy");
  const title = titleInput.value.trim() || "Untitled lesson";
  previewTitle.textContent = title;
  previewContent.textContent = sourceInput.value;

  if (!sourceInput.value) {
    const emptyMessage = document.createElement("p");
    emptyMessage.className = "empty-state";
    emptyMessage.textContent = "المعاينة هتظهر هنا بمجرد ما تضيف محتوى الدرس.";
    previewContent.replaceChildren(emptyMessage);
  }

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
  openButton.textContent = "فتح المشروع";

  const deleteButton = document.createElement("button");
  deleteButton.className = "button button-outline";
  deleteButton.type = "button";
  deleteButton.dataset.action = "delete";
  deleteButton.dataset.projectId = project.id;
  deleteButton.textContent = "حذف";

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
        project.structuredContent = previous.structuredContent || [];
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
    currentStructuredContent = Array.isArray(project.structuredContent) ? project.structuredContent : [];
    proposedStructuredContent = [];
    if (currentStructuredContent.length) renderStructuredContent(currentStructuredContent, true);
    else structuredPanel.hidden = true;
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

  currentProjectId = null;
  titleInput.value = "";
  sourceInput.value = "";
  currentStructuredContent = [];
  proposedStructuredContent = [];
  structuredPanel.hidden = true;
  acceptStructureButton.hidden = true;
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

organizeContentButton.addEventListener("click", () => {
  if (!sourceInput.value) {
    structuredPanel.hidden = false;
    structuredStatus.textContent = "الصق نص الدرس أولًا، وبعدها اطلب اقتراح التنظيم.";
    structuredBlockList.replaceChildren();
    acceptStructureButton.hidden = true;
    return;
  }
  proposedStructuredContent = buildStructuredContent(sourceInput.value);
  renderStructuredContent(proposedStructuredContent, false);
});

acceptStructureButton.addEventListener("click", () => {
  if (!proposedStructuredContent.length) return;
  currentStructuredContent = proposedStructuredContent.map((block) => ({ ...block, approved: true }));
  proposedStructuredContent = [];
  renderStructuredContent(currentStructuredContent, true);
  markDirty();
  structuredStatus.textContent += " اضغط «حفظ المشروع» للاحتفاظ بالتنظيم على جهازك.";
});

titleInput.addEventListener("input", () => {
  renderPreview();
  markDirty();
});
sourceInput.addEventListener("input", () => {
  invalidateStructuredContent();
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
    currentStructuredContent = [];
    proposedStructuredContent = [];
    structuredPanel.hidden = true;
    acceptStructureButton.hidden = true;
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

window.addEventListener("online", () => {
  connectionStatus.textContent = "متصل";
});
window.addEventListener("offline", () => {
  connectionStatus.textContent = "بدون إنترنت";
});
connectionStatus.textContent = navigator.onLine ? "متصل" : "بدون إنترنت";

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
