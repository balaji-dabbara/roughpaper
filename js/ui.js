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
