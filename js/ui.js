let lastToastTime = 0;

export function showToast(message, action) {
  const region = document.getElementById('toast-region');
  if (!region) return;

  const now = Date.now();
  if (now - lastToastTime < 1200 && region.childElementCount) return;
  lastToastTime = now;

  region.replaceChildren();
  const toast = document.createElement('div');
  toast.className = 'toast glass-surface';

  const label = document.createElement('span');
  label.textContent = message;
  toast.appendChild(label);

  if (action) {
    const removeAfterHistoryChange = () => toast.remove();
    if (action.clearOnHistoryChange !== false) {
      document.addEventListener('historychange', removeAfterHistoryChange, { once: true });
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = action.label;
    button.addEventListener('click', () => {
      document.removeEventListener('historychange', removeAfterHistoryChange);
      action.run();
      toast.remove();
    });
    toast.appendChild(button);
  }

  region.appendChild(toast);
  window.setTimeout(() => toast.remove(), action?.timeout ?? 4200);
}

export function createModalController(modal, { open, close, isOpen, initialFocus }) {
  let previousFocus = null;

  function focusableElements() {
    return [...modal.querySelectorAll(
      'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
    )].filter(element => element.offsetParent !== null);
  }

  function handleKeydown(event) {
    if (!isOpen()) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      controller.close();
      return;
    }
    if (event.key !== 'Tab') return;

    const focusable = focusableElements();
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  const controller = {
    open() {
      previousFocus = document.activeElement;
      open();
      requestAnimationFrame(() => (initialFocus?.() || focusableElements()[0])?.focus());
    },
    close() {
      close();
      previousFocus?.focus();
      previousFocus = null;
    },
  };

  document.addEventListener('keydown', handleKeydown);
  return controller;
}
