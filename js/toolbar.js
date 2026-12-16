import { setColor, setSize, setBgColor, setIsErasing, setIsPanning, setPaperSize, setOrientation, currentColor, currentBgColor, currentPaperSize, currentOrientation, isDrawing } from './state.js';
import { canvas, fillBackground, clearCanvas, applyPenStyle, applyEraserStyle, applyPaperSize, nudgePaperSize, PAPER_STEP_PX, setCanvasZoom, fitCanvas, getCanvasDisplayScale } from './canvas.js';
import { saveCurrentPageData, isPageLoading } from './pages.js';
import { printCurrentPage } from './print.js';
import { pushHistory, clearHistory, undo, redo, canUndo, canRedo, isRestoring } from './history.js';
import { createModalController, showToast } from './ui.js';

const THEME_KEY = 'roughpaper-theme';
const SUPPORTED_THEMES = new Set(['pearl', 'warm', 'midnight', 'mint']);

function closePanels(...panels) {
  panels.forEach(p => p.classList.remove('open'));
}

function activatePen(penBtn, eraserBtn, panBtn) {
  penBtn.classList.add('active');
  eraserBtn.classList.remove('active');
  panBtn.classList.remove('active');
  setIsErasing(false);
  setIsPanning(false);
  canvas.style.cursor = '';
  applyPenStyle();
}

export function registerToolbarEvents() {
  const colorBtn   = document.getElementById('color-btn');
  const colorDot   = document.getElementById('color-btn-dot');
  const colorPanel = document.getElementById('color-panel');
  const penBtn     = document.getElementById('pen-btn');
  const penPanel   = document.getElementById('pen-panel');
  const eraserBtn  = document.getElementById('eraser-btn');
  const panBtn     = document.getElementById('pan-btn');
  const paperBtn   = document.getElementById('paper-btn');
  const paperPanel = document.getElementById('paper-panel');
  const printBtn   = document.getElementById('print-btn');
  const undoBtn    = document.getElementById('undo-btn');
  const redoBtn    = document.getElementById('redo-btn');
  const toolbar    = document.getElementById('toolbar');
  const zoomOut    = document.getElementById('zoom-out');
  const zoomFit    = document.getElementById('zoom-fit');
  const zoomIn     = document.getElementById('zoom-in');

  const widthMinus  = document.getElementById('paper-width-minus');
  const widthPlus   = document.getElementById('paper-width-plus');
  const widthValue  = document.getElementById('paper-width-value');
  const heightMinus = document.getElementById('paper-height-minus');
  const heightPlus  = document.getElementById('paper-height-plus');
  const heightValue = document.getElementById('paper-height-value');

  function syncPaperPanel() {
    document.querySelectorAll('.paper-size-opt').forEach((o) => {
      o.classList.toggle('active', o.dataset.size === currentPaperSize);
    });
    const isFixed = currentPaperSize !== 'infinite';
    document.querySelectorAll('.orientation-opt').forEach((o) => {
      o.disabled = !isFixed;
      o.classList.toggle('active', o.dataset.orientation === currentOrientation);
    });
    [widthMinus, widthPlus, heightMinus, heightPlus].forEach((btn) => { btn.disabled = !isFixed; });
    widthValue.textContent  = isFixed ? `${canvas.width}px` : '—';
    heightValue.textContent = isFixed ? `${canvas.height}px` : '—';
    [zoomOut, zoomFit, zoomIn].forEach((btn) => { btn.disabled = !isFixed; });
  }
  syncPaperPanel();

  function canMutateCanvas() {
    if (isRestoring() || isPageLoading()) {
      showToast('Please wait for the current canvas operation to finish.');
      return false;
    }
    return true;
  }

  // Resizing the canvas invalidates undo snapshots taken at the old size
  function onPaperChanged() {
    fitCanvas();
    syncPaperPanel();
    saveCurrentPageData();
    clearHistory();
  }

  // Initialise dot and active states from current state
  colorDot.style.background = currentColor;
  document.querySelectorAll('.pen-swatch').forEach((s) => {
    if (s.dataset.color === currentColor) s.classList.add('active');
  });
  document.querySelectorAll('.bg-chip').forEach((c) => {
    if (c.dataset.color === currentBgColor) c.classList.add('active');
  });

  // Mark default active size option
  const defaultSize = '4';
  document.querySelectorAll('.pen-size-opt').forEach((o) => {
    if (o.dataset.size === defaultSize) o.classList.add('active');
  });

  function positionPanel(panel) {
    const tbRect = toolbar.getBoundingClientRect();
    if (window.innerWidth <= 900) {
      panel.style.top = 'auto';
      panel.style.bottom = `${window.innerHeight - tbRect.top + 10}px`;
      panel.style.left = '50%';
    } else {
      panel.style.bottom = 'auto';
      panel.style.top  = `${tbRect.bottom + 10}px`;
      panel.style.left = `${tbRect.left + tbRect.width / 2}px`;
    }
  }

  // Colour button — toggle colour panel
  colorBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    closePanels(penPanel, paperPanel);
    positionPanel(colorPanel);
    colorPanel.classList.toggle('open');
  });

  // Pen button — toggle pen size panel
  penBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    closePanels(colorPanel, paperPanel);
    positionPanel(penPanel);
    penPanel.classList.toggle('open');
    // Also switch to pen mode if another tool was active
    activatePen(penBtn, eraserBtn, panBtn);
  });

  // Paper button — toggle paper size panel
  paperBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    closePanels(colorPanel, penPanel);
    positionPanel(paperPanel);
    paperPanel.classList.toggle('open');
  });

  // Paper size options
  document.querySelectorAll('.paper-size-opt').forEach((opt) => {
    opt.addEventListener('click', () => {
      if (!canMutateCanvas()) return;
      setPaperSize(opt.dataset.size);
      applyPaperSize(currentPaperSize, currentOrientation);
      onPaperChanged();
    });
  });

  // Orientation options
  document.querySelectorAll('.orientation-opt').forEach((opt) => {
    opt.addEventListener('click', () => {
      if (opt.disabled || !canMutateCanvas()) return;
      setOrientation(opt.dataset.orientation);
      applyPaperSize(currentPaperSize, currentOrientation);
      onPaperChanged();
    });
  });

  // Custom width/height steppers — nudge the current fixed paper size
  widthMinus.addEventListener('click', () => {
    if (!canMutateCanvas()) return;
    nudgePaperSize('width', -PAPER_STEP_PX);
    onPaperChanged();
  });
  widthPlus.addEventListener('click', () => {
    if (!canMutateCanvas()) return;
    nudgePaperSize('width', PAPER_STEP_PX);
    onPaperChanged();
  });
  heightMinus.addEventListener('click', () => {
    if (!canMutateCanvas()) return;
    nudgePaperSize('height', -PAPER_STEP_PX);
    onPaperChanged();
  });
  heightPlus.addEventListener('click', () => {
    if (!canMutateCanvas()) return;
    nudgePaperSize('height', PAPER_STEP_PX);
    onPaperChanged();
  });

  // Print button — prints the current page directly
  printBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    closePanels(colorPanel, penPanel, paperPanel);
    if (!canMutateCanvas()) return;
    printCurrentPage();
  });

  // Pen size options
  document.querySelectorAll('.pen-size-opt').forEach((opt) => {
    opt.addEventListener('click', () => {
      document.querySelectorAll('.pen-size-opt').forEach((o) => o.classList.remove('active'));
      opt.classList.add('active');
      setSize(parseInt(opt.dataset.size, 10));
      applyPenStyle();
      closePanels(penPanel);
    });
  });

  // Pen swatches — apply colour, switch to pen mode
  document.querySelectorAll('.pen-swatch').forEach((swatch) => {
    swatch.addEventListener('click', () => {
      document.querySelectorAll('.pen-swatch').forEach((s) => s.classList.remove('active'));
      swatch.classList.add('active');
      setColor(swatch.dataset.color);
      colorDot.style.background = swatch.dataset.color;
      activatePen(penBtn, eraserBtn, panBtn);
    });
  });

  // Background chips — apply immediately
  document.querySelectorAll('.bg-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.bg-chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      setBgColor(chip.dataset.color);
      fillBackground();
      saveCurrentPageData();
    });
  });

  // Eraser button
  eraserBtn.addEventListener('click', () => {
    closePanels(colorPanel, penPanel, paperPanel);
    const erasing = eraserBtn.classList.toggle('active');
    setIsErasing(erasing);
    setIsPanning(false);
    panBtn.classList.remove('active');
    canvas.style.cursor = '';
    if (erasing) {
      penBtn.classList.remove('active');
      applyEraserStyle();
    } else {
      penBtn.classList.add('active');
      applyPenStyle();
    }
  });

  // Pan button
  panBtn.addEventListener('click', () => {
    closePanels(colorPanel, penPanel, paperPanel);
    const panning = panBtn.classList.toggle('active');
    setIsPanning(panning);
    setIsErasing(false);
    eraserBtn.classList.remove('active');
    canvas.style.cursor = panning ? 'grab' : '';
    if (panning) {
      penBtn.classList.remove('active');
    } else {
      penBtn.classList.add('active');
      applyPenStyle();
    }
  });

  // Clear button
  document.getElementById('clear-btn').addEventListener('click', () => {
    if (!canMutateCanvas()) return;
    pushHistory();
    clearCanvas();
    applyPenStyle();
    saveCurrentPageData();
    showToast('Canvas cleared', {
      label: 'Undo',
      run: () => undo(saveCurrentPageData),
    });
  });

  // Undo / redo
  undoBtn.addEventListener('click', () => undo(saveCurrentPageData));
  redoBtn.addEventListener('click', () => redo(saveCurrentPageData));

  function syncHistoryButtons() {
    undoBtn.disabled = !canUndo();
    redoBtn.disabled = !canRedo();
  }
  syncHistoryButtons();
  document.addEventListener('historychange', syncHistoryButtons);

  function syncZoom({ detail: { scale } }) {
    zoomFit.textContent = `${Math.round(scale * 100)}%`;
  }
  document.addEventListener('zoomchange', syncZoom);
  zoomOut.addEventListener('click', () => {
    setCanvasZoom(Math.max(0.1, getCanvasDisplayScale() - 0.1));
  });
  zoomIn.addEventListener('click', () => {
    setCanvasZoom(Math.min(2.5, getCanvasDisplayScale() + 0.1));
  });
  zoomFit.addEventListener('click', () => fitCanvas());

  function applyTheme(theme, persist = true) {
    const selected = SUPPORTED_THEMES.has(theme) ? theme : 'pearl';
    document.body.dataset.theme = selected;
    document.querySelectorAll('.theme-opt').forEach((option) => {
      option.classList.toggle('active', option.dataset.theme === selected);
      option.setAttribute('aria-pressed', String(option.dataset.theme === selected));
    });
    if (persist) {
      try { localStorage.setItem(THEME_KEY, selected); } catch { /* private mode */ }
    }
  }

  try {
    applyTheme(localStorage.getItem(THEME_KEY) || 'pearl', false);
  } catch {
    applyTheme('pearl', false);
  }
  document.querySelectorAll('.theme-opt').forEach((option) => {
    option.addEventListener('click', () => applyTheme(option.dataset.theme));
  });

  // Ctrl/Cmd+Z undo, Ctrl/Cmd+Shift+Z or Ctrl+Y redo. Skipped while a text
  // field (e.g. the page-rename input) has focus so its native undo still works.
  document.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || isDrawing) return;
    const el = document.activeElement;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
    const key = e.key.toLowerCase();
    if (key === 'z' && !e.shiftKey) {
      e.preventDefault();
      undo(saveCurrentPageData);
    } else if ((key === 'z' && e.shiftKey) || key === 'y') {
      e.preventDefault();
      redo(saveCurrentPageData);
    }
  });

  // Export button — composite CSS bg + canvas strokes into a single image
  document.getElementById('export-btn').addEventListener('click', () => {
    if (!canMutateCanvas()) return;
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = canvas.width;
    tempCanvas.height = canvas.height;
    const tCtx = tempCanvas.getContext('2d');
    tCtx.fillStyle = currentBgColor;
    tCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
    tCtx.drawImage(canvas, 0, 0);
    const link = document.createElement('a');
    link.download = `roughpaper-${Date.now()}.png`;
    link.href = tempCanvas.toDataURL('image/png');
    link.click();
  });

  // About panel toggle
  const aboutBtn   = document.getElementById('about-btn');
  const aboutPanel = document.getElementById('about-panel');
  const aboutClose = document.getElementById('about-close');

  const aboutModal = createModalController(aboutPanel, {
    open: () => aboutPanel.classList.add('open'),
    close: () => aboutPanel.classList.remove('open'),
    isOpen: () => aboutPanel.classList.contains('open'),
    initialFocus: () => aboutClose,
  });
  aboutBtn.addEventListener('click', () => aboutModal.open());
  aboutClose.addEventListener('click', () => aboutModal.close());
  aboutPanel.addEventListener('click', (e) => {
    if (e.target === aboutPanel) aboutModal.close();
  });

  // Close floating panels on outside click
  document.addEventListener('click', (e) => {
    if (!colorPanel.contains(e.target) && e.target !== colorBtn) {
      colorPanel.classList.remove('open');
    }
    if (!penPanel.contains(e.target) && e.target !== penBtn) {
      penPanel.classList.remove('open');
    }
    if (!paperPanel.contains(e.target) && e.target !== paperBtn) {
      paperPanel.classList.remove('open');
    }
  });

  // Sync bg-chip and paper-size active state when page switches
  document.addEventListener('pageloaded', ({ detail: { page } }) => {
    document.querySelectorAll('.bg-chip').forEach((c) => {
      c.classList.toggle('active', c.dataset.color === page.bgColor);
    });
    fitCanvas();
    syncPaperPanel();
  });
}
