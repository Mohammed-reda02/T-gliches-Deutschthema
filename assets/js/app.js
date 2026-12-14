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

function renderPreview() {
  const title = titleInput.value.trim() || "Untitled lesson";
  previewTitle.textContent = title;
  previewContent.textContent = sourceInput.value;

  if (!sourceInput.value.trim()) {
    previewContent.innerHTML = '<p class="empty-state">المعاينة هتظهر هنا بمجرد ما تضيف محتوى الدرس.</p>';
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

titleInput.addEventListener("input", renderPreview);
sourceInput.addEventListener("input", renderPreview);
continuousButton.addEventListener("click", () => setPreviewMode("continuous"));
pagesButton.addEventListener("click", () => setPreviewMode("pages"));

openTextFile.addEventListener("change", async (event) => {
  const [file] = event.target.files || [];
  if (!file) return;

  try {
    sourceInput.value = await file.text();
    titleInput.value = file.name.replace(/\.(txt|md|text)$/i, "");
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

let installPrompt = null;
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

if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((error) => {
      console.error("Service worker registration failed:", error);
    });
  });
}

renderPreview();
