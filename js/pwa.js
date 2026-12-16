// PWA helper: register service worker and present a custom install modal
import { createModalController, showToast } from './ui.js';

let deferredPrompt = null;
let installModal;

function getInstallDismissed() {
  try {
    return localStorage.getItem('pwa-install-dismissed');
  } catch {
    return null;
  }
}

function setInstallDismissed() {
  try {
    localStorage.setItem('pwa-install-dismissed', '1');
  } catch { /* private mode */ }
}

function clearInstallDismissed() {
  try {
    localStorage.removeItem('pwa-install-dismissed');
  } catch { /* private mode */ }
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  // don't annoy users who dismissed before
  if (getInstallDismissed()) return;
  showInstallModal();
});

function showInstallModal() {
  const modal = document.getElementById('install-modal');
  if (!modal) return;

  const installBtn = document.getElementById('install-btn');
  const dismissBtn = document.getElementById('dismiss-btn');
  const closeBtn = document.getElementById('install-close');

  const doHide = (dismiss) => {
    installModal.close();
    if (dismiss) setInstallDismissed();
  };

  installModal = createModalController(modal, {
    open: () => { modal.hidden = false; },
    close: () => { modal.hidden = true; },
    isOpen: () => !modal.hidden,
    initialFocus: () => installBtn,
  });
  installModal.open();

  const onInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    doHide(choice.outcome !== 'accepted');
    deferredPrompt = null;
  };

  installBtn.addEventListener('click', onInstall, { once: true });
  dismissBtn.addEventListener('click', () => doHide(true), { once: true });
  closeBtn.addEventListener('click', () => doHide(true), { once: true });
}

// Clean up when app is installed
window.addEventListener('appinstalled', () => {
  clearInstallDismissed();
  const modal = document.getElementById('install-modal');
  if (modal) installModal?.close();
  console.log('Rough Paper installed');
});

// Register service worker
if ('serviceWorker' in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  if (hadController) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      showToast('A new Rough Paper version is ready.', {
        label: 'Reload',
        clearOnHistoryChange: false,
        timeout: 12000,
        run: () => window.location.reload(),
      });
    });
  }
  navigator.serviceWorker.register('/sw.js').then(reg => {
    console.log('Service worker registered', reg.scope);
  }).catch(err => {
    console.warn('Service worker registration failed', err);
  });
}
