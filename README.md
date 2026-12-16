# Rough Paper ✏️

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)
[![Live](https://img.shields.io/badge/Live-roughpaper.online-4361ee)](https://www.roughpaper.online/)

A minimal, browser-based freehand drawing canvas — like a digital rough paper or notepad you can scribble on.

🌐 **Live app:** [roughpaper.online](https://www.roughpaper.online/)

## Features

- 🖊️ Freehand drawing (mouse + touch)
- 🎨 10 pen colours and 4 brush sizes
- 🧹 Eraser, clear, export-as-PNG
- ↩️ Undo / redo (Ctrl+Z, Ctrl+Shift+Z) — including undoing a clear
- 📄 Multi-page support with auto-save to localStorage
- 📐 A3, A4, A5, Letter, Legal, custom and infinite canvas sizes
- 🔎 Fit-to-view and manual canvas zoom without changing export resolution
- 🪟 Glassy, fluent-inspired Pearl, Warm, Midnight and Mint workspace themes
- 📱 Responsive desktop page rail and mobile bottom toolbar
- ✅ Installable PWA with offline support (service worker + manifest)

## Project structure (high level)

```
roughpaper/
├── index.html
├── style.css
├── assets/
│   └── icons/
│       ├── icon.png
│       ├── icon-192.png
│       └── icon-512.png
├── js/
│   ├── main.js       ← entry point
│   ├── pwa.js        ← service worker register & install modal
│   ├── canvas.js     ← canvas setup, resize & pen/eraser styles
│   ├── drawing.js    ← draw/erase logic & input events
│   ├── toolbar.js    ← colour, size, eraser & clear controls
│   ├── pages.js      ← multi-page state & per-page persistence
│   ├── print.js     ← print compositing
│   ├── storage.js    ← localStorage helpers
│   ├── ui.js        ← reusable toast notifications
│   └── tabs.js       ← page sidebar UI rendering
├── pwa/
│   └── manifest.json
└── sw.js            ← service worker (caching/offline)
```

## PWA & icons

- Manifest: `pwa/manifest.json`
- Service worker: `sw.js` (registered from `js/pwa.js`)
- Icons: `assets/icons/icon-192.png`, `assets/icons/icon-512.png` (used in manifest and apple-touch-icon)

Notes:
- Service worker enables offline caching and faster loads.
- Install prompt: a custom modal is shown using the `beforeinstallprompt` event; users can install via that modal or the browser UI.

## Running & testing PWA locally

Service workers and the install flow require HTTPS OR `localhost`. Recommended steps:

1. Serve the repo with a local server (Live Server, `python -m http.server`, or `npx serve`).
2. Open DevTools → Application:
   - Manifest: verify icons and display: standalone
   - Service Workers: confirm `/sw.js` is registered and active
3. Confirm Service Workers shows `/sw.js` as active. When an installed app receives an update, use the in-app **Reload** prompt when ready.
4. To test offline: enable "Offline" in DevTools → Network and reload — app should still load from cache.
5. To test install flow: either accept the browser install prompt or click the app's install button (modal will appear when `beforeinstallprompt` fires).

## Automated browser tests

The Playwright suite validates drawing history, multi-page persistence, themes, mobile canvas scaling, and PWA metadata.

```bash
npm ci
npx playwright install chromium
npm test
```

Use `npm run test:headed` to watch the tests in a browser. The CI workflow runs the same suite for pull requests and pushes to `main`.

## Developer notes

- This repo is primarily client-side; Node is not required to run the app in the browser.
- A small Node helper used for icon resizing was removed. To regenerate icons programmatically later, add a script and reinstall dependencies.
- Keep `APP_VERSION` in `sw.js` and `version` in `pwa/manifest.json` aligned when releasing. Bump both whenever cached application assets change.

## Release notes

### 2.0.1

- Added a custom glassy, fluent-inspired visual system with Pearl, Warm, Midnight and Mint themes. The app uses native HTML, CSS and JavaScript; it does not depend on a Fluent UI package.
- Redesigned desktop and mobile workspaces, including a frosted page rail, glass panels and a mobile bottom toolbar.
- Added fit-to-view scaling and manual zoom while retaining full-resolution PNG export and printing.
- Corrected drawing coordinates when the canvas is visually scaled and enabled two-axis panning.
- Hardened undo/redo so restoration is atomic and destructive operations cannot race an active restore.
- Added clear-with-undo feedback, storage warnings, page-load guards, safer saved-page validation and delete confirmation.
- Removed the unused image-processing dependency and its vulnerable transitive packages.
- Fixed tablet header overlap, corrupt saved-page normalization, accessible page controls and modal keyboard behavior.
- Updated the PWA release to `2.0.1`, with network-first application assets and an explicit reload prompt after an installed app receives a new service worker.

## Contributing

Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE) © 2026 Balaji Dabbara
