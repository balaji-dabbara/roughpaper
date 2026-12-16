import { canvas, ctx } from './canvas.js';
import {
  currentSize,
  isDrawing, isErasing, isPanning,
  lastX, lastY,
  setIsDrawing, setLastPos,
} from './state.js';
import { applyPenStyle, applyEraserStyle } from './canvas.js';
import { saveCurrentPageData, isPageLoading } from './pages.js';
import { pushHistory, isRestoring } from './history.js';

function getPos(e) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  if (e.touches) {
    return {
      x: (e.touches[0].clientX - rect.left) * scaleX,
      y: (e.touches[0].clientY - rect.top) * scaleY,
    };
  }
  return {
    x: (e.clientX - rect.left) * scaleX,
    y: (e.clientY - rect.top) * scaleY,
  };
}

function getRawPos(e) {
  if (e.touches) return { x: e.touches[0].clientX, y: e.touches[0].clientY };
  return { x: e.clientX, y: e.clientY };
}

function startDraw(e) {
  // A stroke started mid-restore would be painted over when the restore lands
  if (isRestoring() || isPageLoading()) return;
  setIsDrawing(true);
  if (isPanning) {
    const { x, y } = getRawPos(e);
    setLastPos(x, y);
    canvas.style.cursor = 'grabbing';
    return;
  }
  // After the pan early-return, so pan gestures don't use up undo steps
  pushHistory();
  const { x, y } = getPos(e);
  setLastPos(x, y);
  if (isErasing) {
    applyEraserStyle();
  } else {
    applyPenStyle();
  }
  // Paint a dot for a single click/tap with no drag
  ctx.beginPath();
  ctx.arc(x, y, isErasing ? currentSize * 2 : currentSize / 2, 0, Math.PI * 2);
  ctx.fill();
}

function draw(e) {
  if (!isDrawing) return;
  e.preventDefault();
  if (isPanning) {
    const { x, y } = getRawPos(e);
    canvas.parentElement.scrollLeft += lastX - x;
    canvas.parentElement.scrollTop += lastY - y;
    setLastPos(x, y);
    return;
  }
  const { x, y } = getPos(e);
  ctx.beginPath();
  ctx.moveTo(lastX, lastY);
  ctx.lineTo(x, y);
  ctx.stroke();
  setLastPos(x, y);
}

function endDraw() {
  if (!isDrawing) return;
  setIsDrawing(false);
  if (isPanning) {
    canvas.style.cursor = 'grab';
    return;
  }
  saveCurrentPageData();
}

export function registerDrawingEvents() {
  // Mouse
  canvas.addEventListener('mousedown', startDraw);
  canvas.addEventListener('mousemove', draw);
  canvas.addEventListener('mouseup', endDraw);
  canvas.addEventListener('mouseleave', endDraw);

  // Touch
  canvas.addEventListener('touchstart', (e) => { e.preventDefault(); startDraw(e); }, { passive: false });
  canvas.addEventListener('touchmove', draw, { passive: false });
  canvas.addEventListener('touchend', endDraw);
  canvas.addEventListener('touchcancel', endDraw);
}
