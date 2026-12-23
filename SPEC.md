# Solitaire — Spec

Zero-build, client-only solitaire suite for 718labs. Public repo `718labs/solitaire`, GitHub Pages from `main`/root, live at https://718labs.github.io/solitaire/. Originally built by Gemini; deployed Dec 2026.

## Variants
- Klondike Draw 1 and Draw 3 (stock recycle, waste fan on Draw 3)
- FreeCell (4 free cells, supermove capacity from empty cells/columns)
- Spider 1, 2, and 4 suits (two decks, completed K→A same-suit runs clear, stock deal blocked while a column is empty)

## Features
- Stylized SVG cards: pip layouts A–10, geometric court crests for J/Q/K, themed card backs
- Pointer Events drag-and-drop plus tap-to-move (tap tries best move: foundation, then tableau, then free cell)
- Hints, undo (last 50 moves), auto-finish when the position is fully open
- How-to-play explanations: ? button opens a rules modal for the current variant family (Klondike/FreeCell/Spider goal, stacking, empty-column and stock rules, plus a tip)
- Moves/time/score HUD; per-variant played/won/best-score/best-time stats
- localStorage persistence: active game + undo stack, stats, theme/sound preferences
- Three themes (Emerald Felt, Midnight Slate, Royal Burgundy), Web Audio sound effects with mute
- Mobile-first responsive board; card size derives from column count (`--cols`)

## Structure
- `index.html` — shell, HUD, modals
- `styles.css` — design system and themes
- `cards.js` — `CardSVG.face/back`
- `engine.js` — headless rules engine (`SolitaireEngine`: RULESETS, dealGame, canMove, tryMove, findHint)
- `app.js` — controller: render, drag/tap, persistence, timer, stats
- `tests/smoke.mjs` — engine smoke test, run `node tests/smoke.mjs`

## Deployment rules
- No build step; GitHub Pages serves repo root. `.nojekyll` present.
- Favicons: PNG + ICO + Apple-touch (not SVG-only).
- **Asset versioning:** CSS/JS URLs in `index.html` carry `?v=YYYYMMDD-<short-sha>`. Bump the version on every CSS/JS change, or returning browsers will serve stale cached assets (learned on Five Dice, Dec 22, 2026).
- Responsive, modern, clean, gamey — rounded corners, good spacing, no boxy developer design.
- Verify live in a real browser after pushing; phone-width check matters (Spider is 10 columns).

## Known notes
- Auto-finish requires an empty waste in Klondike, so a fully-open tableau with waste cards left won't offer Finish.
- Saved-game restore trusts localStorage shape; a corrupted save could break boot (clear site data to recover).

## PWA (installable)
- `manifest.webmanifest`: standalone display, theme/background from game
  tokens, 192/512 `any` icons + 512 `maskable` icon (safe-zone padded).
- `sw.js`: precaches the app shell (index, versioned CSS/JS, manifest,
  icons); cache-first static assets, network-first navigation with cache
  fallback; `skipWaiting`/`clients.claim`; old caches deleted on activate.
- Cache name is tied to the asset version (`?v=20261223-48348dd` in
  `index.html`): **bump the asset version and the `sw.js` CACHE name
  together** on every CSS/JS change, or installed PWAs keep stale assets.
- Install affordance:
- Rules/help includes permanent “Install on your phone” instructions
  (Android, iPhone/iPad Safari, desktop Chrome/Edge). `beforeinstallprompt` button where supported; iOS
  Share → Add to Home Screen hint. Dismissible, remembered in
  localStorage; hidden when already running standalone.
