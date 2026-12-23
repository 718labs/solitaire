# Solitaire Suite (Client-Only Web App)

A modern, mobile-first, zero-dependency Solitaire game built with vanilla HTML, CSS, and JavaScript.

## Included Variants
- **Klondike** (Draw 1 & Draw 3)
- **FreeCell** (4 free cells + supermove support)
- **Spider** (1 Suit, 2 Suits, and 4 Suits)

## Features
- **Stylized modern vector SVG cards** with crisp pip layouts (A–10) and custom geometric royal crests for J, Q, and K.
- **Unified mouse & touch input** powered by Pointer Events drag-and-drop plus smart tap-to-move.
- **60fps GPU-friendly animations** using `transform` and `opacity`.
- **Client-side persistence** (`localStorage`) for active game state, undo history (last 50 moves), theme/sound preferences, and per-variant win statistics.
- **3 built-in themes**: Emerald Felt, Midnight Slate, and Royal Burgundy.
- **Hints, Undo, Auto-Finish**, and subtle Web Audio sound effects.
- **How-to-play explanations** for each variant (tap the ? button).

## How to Run
Open `index.html` directly in any modern browser, or host the folder statically on any web host.

## Deployment (718labs)
GitHub Pages from `main`/root: https://718labs.github.io/solitaire/ — no build step.
CSS/JS asset URLs are versioned (`?v=YYYYMMDD-<short-sha>`); bump on every CSS/JS change. See SPEC.md.
Tests: `node tests/smoke.mjs`
