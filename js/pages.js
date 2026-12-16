import { ctx, canvas, fillBackground, applyPenStyle, applyEraserStyle, applyPaperSize, setCanvasDimensions } from './canvas.js';
import { clearHistory, isRestoring } from './history.js';
import { setBgColor, currentBgColor, setPaperSize, currentPaperSize, setOrientation, currentOrientation, isErasing } from './state.js';
import { showToast } from './ui.js';

export const MAX_PAGES = 10;

const PAGES_KEY  = 'roughpaper-pages';
const ACTIVE_KEY = 'roughpaper-activepage';
const PAPER_SIZES = new Set(['infinite', 'a3', 'a4', 'a5', 'letter', 'legal']);
const ORIENTATIONS = new Set(['portrait', 'landscape']);
const MAX_DIMENSION = 5000;

let pages        = [];
let activePageId = null;
let pageLoadToken = 0;
let pageLoading = false;

function newPage(id, index) {
  return {
    id, label: `Page ${index}`, bgColor: '#fef9f0', canvasData: null,
    paperSize: 'a3', orientation: 'portrait', paperWidth: null, paperHeight: null,
  };
}

function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    showToast('Browser storage is unavailable. Changes will not survive a reload.');
    return null;
  }
}

export function initPages() {
  const saved = readStorage(PAGES_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      pages = Array.isArray(parsed) ? parsed.map((page, index) => normalizePage(page, index)).filter(Boolean) : [];
      const ids = new Set();
      pages = pages.filter(page => {
        if (ids.has(page.id)) return false;
        ids.add(page.id);
        return true;
      });
    } catch {
      pages = [];
    }
    if (!pages.length) pages = [newPage(1, 1)];
  } else {
    // Migrate from old single-canvas storage
    const oldBg   = readStorage('roughpaper-bgcolor') || '#fef9f0';
    const oldData = readStorage('roughpaper-canvas')  || null;
    pages = [{ id: 1, label: 'Page 1', bgColor: oldBg, canvasData: oldData, paperSize: 'a3', orientation: 'portrait', paperWidth: null, paperHeight: null }];
  }

  const savedId = readStorage(ACTIVE_KEY);
  const parsed  = savedId ? Number(savedId) : null;
  activePageId  = (parsed && pages.find(p => p.id === parsed))
    ? parsed
    : pages[0].id;
}

export function getPages()        { return pages; }
export function getActivePageId() { return activePageId; }
export function canAddPage()      { return pages.length < MAX_PAGES; }
export function isPageLoading()   { return pageLoading; }

function normalizeDimension(value) {
  return Number.isFinite(value) && value >= 100 && value <= MAX_DIMENSION ? value : null;
}

function normalizePage(page, index = 0) {
  if (!page || !Number.isFinite(page.id) || page.id < 1) return null;
  const label = typeof page.label === 'string' ? page.label.trim().slice(0, 24) : '';
  const bgColor = typeof page.bgColor === 'string' && /^#[0-9a-f]{6}$/i.test(page.bgColor)
    ? page.bgColor
    : '#fef9f0';
  const canvasData = typeof page.canvasData === 'string' && page.canvasData.startsWith('data:image/')
    ? page.canvasData
    : null;

  return {
    id: Math.floor(page.id),
    label: label || `Page ${index + 1}`,
    bgColor,
    canvasData,
    paperSize: PAPER_SIZES.has(page.paperSize) ? page.paperSize : 'a3',
    orientation: ORIENTATIONS.has(page.orientation) ? page.orientation : 'portrait',
    paperWidth: normalizeDimension(page.paperWidth),
    paperHeight: normalizeDimension(page.paperHeight),
  };
}

function persistPages() {
  try {
    localStorage.setItem(PAGES_KEY,  JSON.stringify(pages));
    localStorage.setItem(ACTIVE_KEY, String(activePageId));
  } catch {
    showToast('Storage is full. Export your drawing before closing this tab.');
  }
}

export function renamePage(id, newLabel) {
  const page = pages.find(p => p.id === id);
  if (!page || !newLabel.trim()) return;
  page.label = newLabel.trim();
  persistPages();
}

export function saveCurrentPageData() {
  const page = pages.find(p => p.id === activePageId);
  if (!page) return;
  page.bgColor = currentBgColor;
  page.paperSize = currentPaperSize;
  page.orientation = currentOrientation;
  // Always record the actual bitmap size (even in infinite mode) so printing
  // can composite it 1:1 without stretching/distorting the image.
  page.paperWidth  = canvas.width;
  page.paperHeight = canvas.height;
  try {
    page.canvasData = canvas.toDataURL();
  } catch {
    showToast('This drawing could not be saved. Export a copy before continuing.');
  }
  persistPages();
}

function applyPageToCanvas(page) {
  if (!page) return;
  const token = ++pageLoadToken;
  pageLoading = true;
  canvas.setAttribute('aria-busy', 'true');
  // Undo snapshots belong to the previous page's bitmap
  clearHistory();
  setBgColor(page.bgColor);
  fillBackground(page.bgColor);   // explicit — avoids any stale-binding edge case
  const paperSize = page.paperSize ?? 'infinite';
  setPaperSize(paperSize);
  setOrientation(page.orientation ?? 'portrait');
  if (paperSize !== 'infinite' && page.paperWidth && page.paperHeight) {
    setCanvasDimensions(page.paperWidth, page.paperHeight);
  } else {
    applyPaperSize(paperSize, page.orientation ?? 'portrait');
  }
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (page.canvasData) {
    const img   = new Image();
    img.onload  = () => {
      if (token !== pageLoadToken) return;
      ctx.drawImage(img, 0, 0);
      isErasing ? applyEraserStyle() : applyPenStyle();
      pageLoading = false;
      canvas.removeAttribute('aria-busy');
    };
    img.onerror = () => {
      if (token !== pageLoadToken) return;
      pageLoading = false;
      canvas.removeAttribute('aria-busy');
      isErasing ? applyEraserStyle() : applyPenStyle();
      showToast('This page could not be restored. The saved image may be damaged.');
    };
    img.src = page.canvasData;
  } else {
    isErasing ? applyEraserStyle() : applyPenStyle();
    pageLoading = false;
    canvas.removeAttribute('aria-busy');
  }
  // Notify other modules (e.g. toolbar) that a new page is now active
  document.dispatchEvent(new CustomEvent('pageloaded', { detail: { page } }));
}

export function loadActivePage() {
  const page = pages.find(p => p.id === activePageId);
  if (page) applyPageToCanvas(page);
}

export function switchPage(id) {
  if (id === activePageId) return;
  if (pageLoading || isRestoring()) return false;
  saveCurrentPageData();
  activePageId = id;
  persistPages();
  applyPageToCanvas(pages.find(p => p.id === id));
}

export function addPage() {
  if (!canAddPage()) return null;
  if (pageLoading || isRestoring()) return null;
  saveCurrentPageData();
  const maxId = pages.reduce((m, p) => Math.max(m, p.id), 0);
  const newId = maxId + 1;
  const pg    = newPage(newId, pages.length + 1);
  pages.push(pg);
  activePageId = newId;
  persistPages();
  applyPageToCanvas(pg);
  return newId;
}

export function deletePage(id) {
  if (pages.length <= 1) return false;
  if (pageLoading || isRestoring()) return false;
  const idx = pages.findIndex(p => p.id === id);
  if (idx === -1) return false;
  pages.splice(idx, 1);
  if (activePageId === id) {
    activePageId = pages[Math.min(idx, pages.length - 1)].id;
    applyPageToCanvas(pages.find(p => p.id === activePageId));
  }
  persistPages();
  return true;
}
