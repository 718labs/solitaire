/* =========================================================
   Solitaire App Controller
   Pointer Events drag-and-drop + tap-to-move + localStorage
   ========================================================= */

(() => {
  const STORAGE_KEY = 'solitaire_suite_save_v1';
  const STATS_KEY = 'solitaire_suite_stats_v1';
  const PREFS_KEY = 'solitaire_suite_prefs_v1';
  const THEMES = ['emerald', 'midnight', 'burgundy'];

  let state = null;
  let ruleset = null;
  let undoStack = [];
  let timerHandle = null;
  let selected = null; // { sourceRef, startIndex }
  let activeHint = null;
  let drag = null;
  let audioCtx = null;
  let toastTimeout = null;
  let autoFinishing = false;

  const prefs = loadJSON(PREFS_KEY, { theme: 'emerald', sound: true });
  const stats = loadJSON(STATS_KEY, {});

  // DOM refs
  const boardEl = document.getElementById('board');
  const gameLabelEl = document.getElementById('current-game-label');
  const statMovesEl = document.getElementById('stat-moves');
  const statTimeEl = document.getElementById('stat-time');
  const statScoreEl = document.getElementById('stat-score');
  const btnUndo = document.getElementById('btn-undo');
  const btnAuto = document.getElementById('btn-auto');
  const toastEl = document.getElementById('toast');

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore quota errors
    }
  }

  function saveGame() {
    saveJSON(STORAGE_KEY, { state, undoStack: undoStack.slice(-50) });
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => toastEl.classList.add('hidden'), 1800);
  }

  function playTone(freq, dur = 0.06, type = 'triangle', gainVal = 0.05) {
    if (!prefs.sound) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(gainVal, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + dur);
    } catch {
      // Audio unavailable
    }
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    prefs.theme = theme;
    saveJSON(PREFS_KEY, prefs);
  }

  function applySoundUI() {
    document.getElementById('sound-icon-on').classList.toggle('hidden', !prefs.sound);
    document.getElementById('sound-icon-off').classList.toggle('hidden', prefs.sound);
  }

  function recordGameStart(variantId) {
    if (!stats[variantId]) stats[variantId] = { played: 0, won: 0, bestScore: 0, bestTime: null };
    stats[variantId].played += 1;
    saveJSON(STATS_KEY, stats);
  }

  function recordGameWin() {
    const id = state.variantId;
    if (!stats[id]) stats[id] = { played: 1, won: 0, bestScore: 0, bestTime: null };
    stats[id].won += 1;
    if (state.score > stats[id].bestScore) stats[id].bestScore = state.score;
    if (stats[id].bestTime === null || state.elapsedSeconds < stats[id].bestTime) {
      stats[id].bestTime = state.elapsedSeconds;
    }
    saveJSON(STATS_KEY, stats);
  }

  function startTimer() {
    stopTimer();
    timerHandle = setInterval(() => {
      if (state && !state.won && state.moves > 0) {
        state.elapsedSeconds += 1;
        statTimeEl.textContent = formatTime(state.elapsedSeconds);
        if (state.elapsedSeconds % 5 === 0) saveGame();
      }
    }, 1000);
  }

  function stopTimer() {
    if (timerHandle) {
      clearInterval(timerHandle);
      timerHandle = null;
    }
  }

  function startNewGame(variantId) {
    autoFinishing = false;
    selected = null;
    activeHint = null;
    undoStack = [];
    ruleset = SolitaireEngine.RULESETS[variantId] || SolitaireEngine.RULESETS['klondike-1'];
    state = SolitaireEngine.dealGame(ruleset.id);
    recordGameStart(ruleset.id);
    updateVariantUI();
    render();
    saveGame();
    startTimer();
    playTone(320, 0.08);
  }

  function updateVariantUI() {
    document.documentElement.style.setProperty('--cols', String(ruleset.piles.tableau));
    gameLabelEl.textContent = ruleset.name;
    document.querySelectorAll('.variant-option').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.variant === ruleset.id);
    });
  }

  function updateHUD() {
    statMovesEl.textContent = String(state.moves);
    statTimeEl.textContent = formatTime(state.elapsedSeconds);
    statScoreEl.textContent = String(state.score);
    btnUndo.disabled = undoStack.length === 0 || state.won || autoFinishing;
    btnAuto.classList.toggle('hidden', !ruleset.canAutoFinish(state) || state.won);
  }

  function getCardOffsets(col) {
    const isNarrow = window.innerWidth < 520;
    const isSpider = ruleset.family === 'spider';
    const baseDown = isSpider ? (isNarrow ? 6 : 8) : (isNarrow ? 8 : 11);
    const baseUp = isSpider ? (isNarrow ? 15 : 22) : (isNarrow ? 20 : 27);
    // Compress slightly if a column grows very tall
    const totalRaw = col.reduce((acc, c, i) => (i === col.length - 1 ? acc : acc + (c.faceUp ? baseUp : baseDown)), 0);
    const maxColH = Math.max(240, window.innerHeight * 0.56);
    const scale = totalRaw > maxColH ? maxColH / totalRaw : 1;

    const offsets = [];
    let y = 0;
    for (let i = 0; i < col.length; i++) {
      offsets.push(y);
      y += (col[i].faceUp ? baseUp : baseDown) * scale;
    }
    // --card-w is a min()/calc() expression, so measure a rendered slot instead of parsing it.
    const cardW = boardEl.querySelector('.pile-slot')?.offsetWidth || 60;
    return { offsets, totalHeight: y + cardW * 1.4 };
  }

  function createCardEl(card, sourceRef, startIndex, zIndex, yPx, isInteractive) {
    const el = document.createElement('div');
    el.className = `card${card.faceUp ? '' : ' face-down'}`;
    el.style.setProperty('--y', `${yPx}px`);
    el.style.zIndex = String(zIndex);
    el.dataset.cardId = card.id;
    el.dataset.pileType = sourceRef.type;
    el.dataset.pileIndex = String(sourceRef.index);
    el.dataset.cardIndex = String(startIndex);
    el.innerHTML = card.faceUp ? CardSVG.face(card) : CardSVG.back();

    if (
      selected &&
      selected.sourceRef.type === sourceRef.type &&
      selected.sourceRef.index === sourceRef.index &&
      startIndex >= selected.startIndex
    ) {
      el.classList.add('selected');
    }

    if (
      activeHint &&
      activeHint.sourceRef.type === sourceRef.type &&
      activeHint.sourceRef.index === sourceRef.index &&
      startIndex >= activeHint.startIndex
    ) {
      el.classList.add('hint-source');
    }

    if (isInteractive && card.faceUp) {
      el.addEventListener('pointerdown', (e) => onCardPointerDown(e, sourceRef, startIndex));
    }

    return el;
  }

  function markSlotDataset(el, ref) {
    el.dataset.dropType = ref.type;
    el.dataset.dropIndex = String(ref.index);
    if (
      activeHint &&
      activeHint.targetRef &&
      activeHint.targetRef.type === ref.type &&
      activeHint.targetRef.index === ref.index
    ) {
      el.classList.add('hint-target');
    }
  }

  function render() {
    boardEl.innerHTML = '';

    // Top row layout depends on variant
    const topRow = document.createElement('div');
    topRow.className = 'top-row';

    if (ruleset.family === 'klondike') {
      // Stock
      const stockSlot = document.createElement('div');
      stockSlot.className = 'pile-slot stock-slot';
      stockSlot.innerHTML = state.stock.length ? '' : '↻';
      if (activeHint && activeHint.sourceRef.type === 'stock') stockSlot.classList.add('hint-target');
      if (state.stock.length > 0) {
        const back = document.createElement('div');
        back.className = 'card face-down';
        back.innerHTML = CardSVG.back();
        stockSlot.appendChild(back);
      }
      stockSlot.addEventListener('click', handleStockClick);
      topRow.appendChild(stockSlot);

      // Waste
      const wasteSlot = document.createElement('div');
      wasteSlot.className = 'pile-slot';
      wasteSlot.style.borderStyle = 'solid';
      wasteSlot.style.borderColor = 'transparent';
      wasteSlot.style.background = 'transparent';
      const showCount = Math.min(ruleset.drawCount === 3 ? 3 : 1, state.waste.length);
      const startW = state.waste.length - showCount;
      for (let i = startW; i < state.waste.length; i++) {
        const card = state.waste[i];
        const isTop = i === state.waste.length - 1;
        const cEl = createCardEl(card, { type: 'waste', index: 0 }, i, 10 + i, 0, isTop);
        const offsetX = (i - startW) * (window.innerWidth < 500 ? 11 : 16);
        cEl.style.transform = `translate3d(${offsetX}px, 0, 0)`;
        wasteSlot.appendChild(cEl);
      }
      topRow.appendChild(wasteSlot);

      // Spacer
      const spacer = document.createElement('div');
      topRow.appendChild(spacer);

      // 4 Foundations
      const suitIcons = ['♥', '♦', '♣', '♠'];
      for (let i = 0; i < 4; i++) {
        const ref = { type: 'foundations', index: i };
        const fSlot = document.createElement('div');
        fSlot.className = 'pile-slot';
        fSlot.textContent = suitIcons[i];
        markSlotDataset(fSlot, ref);
        const pile = state.foundations[i];
        if (pile.length > 0) {
          const top = pile[pile.length - 1];
          fSlot.appendChild(createCardEl(top, ref, pile.length - 1, 10, 0, true));
        }
        fSlot.addEventListener('click', () => onSlotTap(ref));
        topRow.appendChild(fSlot);
      }
    } else if (ruleset.family === 'freecell') {
      // 4 Free Cells
      for (let i = 0; i < 4; i++) {
        const ref = { type: 'freeCells', index: i };
        const slot = document.createElement('div');
        slot.className = 'pile-slot';
        markSlotDataset(slot, ref);
        if (state.freeCells[i].length > 0) {
          slot.appendChild(createCardEl(state.freeCells[i][0], ref, 0, 10, 0, true));
        }
        slot.addEventListener('click', () => onSlotTap(ref));
        topRow.appendChild(slot);
      }
      // 4 Foundations
      const suitIcons = ['♥', '♦', '♣', '♠'];
      for (let i = 0; i < 4; i++) {
        const ref = { type: 'foundations', index: i };
        const fSlot = document.createElement('div');
        fSlot.className = 'pile-slot';
        fSlot.textContent = suitIcons[i];
        markSlotDataset(fSlot, ref);
        const pile = state.foundations[i];
        if (pile.length > 0) {
          fSlot.appendChild(createCardEl(pile[pile.length - 1], ref, pile.length - 1, 10, 0, true));
        }
        fSlot.addEventListener('click', () => onSlotTap(ref));
        topRow.appendChild(fSlot);
      }
    } else if (ruleset.family === 'spider') {
      const clearedArea = document.createElement('div');
      clearedArea.className = 'spider-cleared-area';
      const iconMap = { spades: '♠', hearts: '♥', diamonds: '♦', clubs: '♣' };
      for (let i = 0; i < 8; i++) {
        const b = document.createElement('div');
        b.className = 'mini-run-badge' + (i < state.clearedRuns.length ? ' filled' : '');
        const s = state.clearedRuns[i];
        b.textContent = s ? iconMap[s] : '';
        if (s === 'hearts' || s === 'diamonds') b.style.color = '#d9264a';
        clearedArea.appendChild(b);
      }
      topRow.appendChild(clearedArea);

      const stockInfo = document.createElement('div');
      stockInfo.className = 'spider-stock-info';
      const dealsLeft = Math.floor(state.stock.length / 10);
      const stockBtn = document.createElement('div');
      stockBtn.className = 'pile-slot stock-slot';
      stockBtn.style.borderStyle = dealsLeft > 0 ? 'solid' : 'dashed';
      if (dealsLeft > 0) {
        const back = document.createElement('div');
        back.className = 'card face-down';
        back.innerHTML = CardSVG.back();
        stockBtn.appendChild(back);
        const badge = document.createElement('div');
        badge.style.cssText = 'position:absolute;bottom:4px;right:5px;z-index:20;background:rgba(15,23,42,0.88);color:#fff;font-size:10px;font-weight:800;padding:1px 5px;border-radius:999px;';
        badge.textContent = String(dealsLeft);
        stockBtn.appendChild(badge);
      } else {
        stockBtn.textContent = '0';
      }
      stockBtn.addEventListener('click', handleStockClick);
      stockInfo.appendChild(stockBtn);
      topRow.appendChild(stockInfo);
    }

    boardEl.appendChild(topRow);

    // Tableau row
    const tabRow = document.createElement('div');
    tabRow.className = 'tableau-row';
    for (let c = 0; c < ruleset.piles.tableau; c++) {
      const ref = { type: 'tableau', index: c };
      const col = state.tableau[c];
      const colEl = document.createElement('div');
      colEl.className = 'tableau-col';
      markSlotDataset(colEl, ref);

      const baseSlot = document.createElement('div');
      baseSlot.className = 'pile-slot';
      markSlotDataset(baseSlot, ref);
      baseSlot.addEventListener('click', () => onSlotTap(ref));
      colEl.appendChild(baseSlot);

      const { offsets, totalHeight } = getCardOffsets(col);
      colEl.style.height = `${Math.max(110, totalHeight)}px`;

      for (let r = 0; r < col.length; r++) {
        const card = col[r];
        const cardEl = createCardEl(card, ref, r, 10 + r, offsets[r], card.faceUp);
        colEl.appendChild(cardEl);
      }
      tabRow.appendChild(colEl);
    }
    boardEl.appendChild(tabRow);
    updateHUD();
  }

  function handleStockClick() {
    if (autoFinishing || state.won) return;
    selected = null;
    activeHint = null;
    if (typeof ruleset.onStockClick !== 'function') return;
    const snap = structuredClone(state);
    const res = ruleset.onStockClick(state);
    if (res === 'EMPTY_COL') {
      showToast('Fill empty columns before dealing!');
      playTone(180, 0.1, 'sawtooth', 0.04);
      return;
    }
    if (res) {
      undoStack.push(snap);
      state.moves += 1;
      if (ruleset.isWon(state)) handleWin();
      playTone(440, 0.05);
      render();
      saveGame();
    }
  }

  function executeMove(sourceRef, startIndex, targetRef) {
    const snap = structuredClone(state);
    const ok = SolitaireEngine.tryMove(state, ruleset, sourceRef, startIndex, targetRef);
    if (!ok) return false;
    undoStack.push(snap);
    selected = null;
    activeHint = null;
    playTone(targetRef.type === 'foundations' ? 660 : 500, 0.06);
    render();
    saveGame();
    if (state.won) handleWin();
    return true;
  }

  function onSlotTap(targetRef) {
    if (!selected || autoFinishing || state.won) return;
    if (executeMove(selected.sourceRef, selected.startIndex, targetRef)) return;
    selected = null;
    render();
  }

  function handleWin() {
    stopTimer();
    recordGameWin();
    playTone(523, 0.12);
    setTimeout(() => playTone(659, 0.12), 110);
    setTimeout(() => playTone(784, 0.25), 220);
    document.getElementById('win-subtitle').textContent = `${ruleset.name} • ${ruleset.subtitle}`;
    document.getElementById('win-score').textContent = String(state.score);
    document.getElementById('win-moves').textContent = String(state.moves);
    document.getElementById('win-time').textContent = formatTime(state.elapsedSeconds);
    openModal('modal-win');
  }

  // ---------------- Pointer Events Drag & Drop + Tap ----------------
  function onCardPointerDown(e, sourceRef, startIndex) {
    if (e.button !== 0 || autoFinishing || state.won) return;
    const sourcePile = SolitaireEngine.getPile(state, sourceRef);
    if (!sourcePile) return;

    const movingCards = sourcePile.slice(startIndex);
    if (sourceRef.type === 'tableau') {
      if (!ruleset.canPickupStack(movingCards, state, true)) {
        // Still allow shake/feedback if invalid stack
        playTone(180, 0.08, 'sawtooth', 0.03);
        return;
      }
    } else if (movingCards.length > 1) {
      return;
    }

    e.preventDefault();
    e.stopPropagation();

    const draggedEls = [];
    const selector = `[data-pile-type="${sourceRef.type}"][data-pile-index="${sourceRef.index}"]`;
    document.querySelectorAll(selector).forEach((el) => {
      if (Number(el.dataset.cardIndex) >= startIndex && el.classList.contains('card')) {
        draggedEls.push({ el, baseY: parseFloat(el.style.getPropertyValue('--y')) || 0 });
      }
    });

    drag = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
      sourceRef,
      startIndex,
      draggedEls,
      hoverEl: null,
    };

    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
  }

  function onPointerMove(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > 6) {
      drag.moved = true;
      drag.draggedEls.forEach(({ el }) => el.classList.add('dragging'));
    }
    if (!drag.moved) return;
    e.preventDefault();

    for (const { el, baseY } of drag.draggedEls) {
      el.style.transform = `translate3d(${dx}px, ${baseY + dy}px, 0)`;
    }

    // Highlight valid drop target under pointer
    const targetRef = findDropTargetUnderPoint(e.clientX, e.clientY);
    if (drag.hoverEl) drag.hoverEl.classList.remove('drop-target');
    drag.hoverEl = null;
    if (targetRef && SolitaireEngine.canMove(state, ruleset, drag.sourceRef, drag.startIndex, targetRef)) {
      const slot = document.querySelector(`[data-drop-type="${targetRef.type}"][data-drop-index="${targetRef.index}"]`);
      if (slot) {
        slot.classList.add('drop-target');
        drag.hoverEl = slot;
      }
    }
  }

  function findDropTargetUnderPoint(x, y) {
    const els = document.elementsFromPoint(x, y);
    for (const el of els) {
      const slot = el.closest('[data-drop-type]');
      if (slot) {
        return { type: slot.dataset.dropType, index: Number(slot.dataset.dropIndex) };
      }
    }
    return null;
  }

  function onPointerUp(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);

    const d = drag;
    const dropTarget = d.moved ? findDropTargetUnderPoint(e.clientX, e.clientY) : null;
    drag = null;
    if (d.hoverEl) d.hoverEl.classList.remove('drop-target');
    d.draggedEls.forEach(({ el }) => el.classList.remove('dragging'));

    if (d.moved) {
      if (dropTarget && executeMove(d.sourceRef, d.startIndex, dropTarget)) return;
      // Snap back
      render();
      return;
    }

    // It was a tap/click — try smart auto-move first
    const best = SolitaireEngine.findBestMoveForCard(state, ruleset, d.sourceRef, d.startIndex);
    if (best && best.type !== 'freeCells') {
      executeMove(d.sourceRef, d.startIndex, best);
      return;
    }
    // Otherwise if we had another card selected, try moving it onto this card's pile
    if (selected && (selected.sourceRef.type !== d.sourceRef.type || selected.sourceRef.index !== d.sourceRef.index)) {
      if (executeMove(selected.sourceRef, selected.startIndex, d.sourceRef)) return;
    }
    if (best) {
      executeMove(d.sourceRef, d.startIndex, best);
      return;
    }
    // Toggle selection
    if (
      selected &&
      selected.sourceRef.type === d.sourceRef.type &&
      selected.sourceRef.index === d.sourceRef.index &&
      selected.startIndex === d.startIndex
    ) {
      selected = null;
    } else {
      selected = { sourceRef: d.sourceRef, startIndex: d.startIndex };
    }
    render();
  }

  // ---------------- Auto-Finish ----------------
  function runAutoFinish() {
    if (autoFinishing || state.won || !ruleset.canAutoFinish(state)) return;
    autoFinishing = true;
    updateHUD();
    const step = () => {
      if (state.won) {
        autoFinishing = false;
        return;
      }
      let moved = false;
      for (let c = 0; c < state.tableau.length; c++) {
        const col = state.tableau[c];
        if (!col.length) continue;
        for (let f = 0; f < state.foundations.length; f++) {
          if (SolitaireEngine.tryMove(state, ruleset, { type: 'tableau', index: c }, col.length - 1, { type: 'foundations', index: f })) {
            moved = true;
            playTone(620 + f * 40, 0.04);
            break;
          }
        }
        if (moved) break;
      }
      if (!moved) {
        for (let i = 0; i < state.freeCells.length; i++) {
          if (!state.freeCells[i].length) continue;
          for (let f = 0; f < state.foundations.length; f++) {
            if (SolitaireEngine.tryMove(state, ruleset, { type: 'freeCells', index: i }, 0, { type: 'foundations', index: f })) {
              moved = true;
              break;
            }
          }
          if (moved) break;
        }
      }
      render();
      saveGame();
      if (state.won) {
        autoFinishing = false;
        handleWin();
      } else if (moved) {
        setTimeout(step, 85);
      } else {
        autoFinishing = false;
        updateHUD();
      }
    };
    step();
  }

  // ---------------- Modals & Controls ----------------
  function openModal(id) {
    document.getElementById(id).classList.remove('hidden');
  }
  function closeModal(id) {
    document.getElementById(id).classList.add('hidden');
  }

  document.querySelectorAll('[data-close]').forEach((el) => {
    el.addEventListener('click', () => closeModal(el.dataset.close));
  });

  document.getElementById('game-menu-btn').addEventListener('click', () => openModal('modal-games'));
  document.querySelectorAll('.variant-option').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeModal('modal-games');
      startNewGame(btn.dataset.variant);
    });
  });

  const RULES_GUIDE = {
    klondike: {
      title: 'Klondike Rules',
      subtitle: 'Draw 1 & Draw 3 • Classic',
      items: [
        '<strong>Goal:</strong> Move all 52 cards to the 4 foundation piles (top right), building each suit from <strong>Ace → King</strong>.',
        '<strong>Tableau (7 columns):</strong> Stack cards <strong>descending</strong> (K down to A) in <strong>alternating colors</strong> (red on black, black on red).',
        '<strong>Empty columns:</strong> Only a <strong>King</strong> (or a valid run starting with a King) can fill an empty column.',
        '<strong>Stock pile:</strong> Tap to flip 1 card (or 3 cards in Draw 3). When empty, tap again to recycle the waste pile.',
      ],
      tip: 'Tap a card once to auto-move it to the best open spot, or drag a card or valid stack directly.',
    },
    freecell: {
      title: 'FreeCell Rules',
      subtitle: '4 Free Cells • Strategy',
      items: [
        '<strong>Goal:</strong> Build all 4 foundation piles (top right) from <strong>Ace → King</strong> by suit.',
        '<strong>All cards face-up:</strong> There is no stock pile—every card is visible from the start.',
        '<strong>Free Cells (4 slots, top left):</strong> Hold <strong>1 temporary card</strong> each so you can uncover cards beneath.',
        '<strong>Tableau (8 columns):</strong> Stack <strong>descending</strong> in <strong>alternating colors</strong>. <em>Any</em> card can fill an empty column.',
        '<strong>Moving stacks:</strong> The number of cards you can drag at once scales with empty cells and empty columns: <code>(emptyCells + 1) × 2^emptyCols</code>.',
      ],
      tip: 'Keep at least 1–2 free cells open whenever possible so you don’t get locked out.',
    },
    spider: {
      title: 'Spider Rules',
      subtitle: '1, 2, or 4 Suits • 2 Decks (104 Cards)',
      items: [
        '<strong>Goal:</strong> Clear <strong>8 complete runs</strong> of <strong>King → Ace in the same suit</strong>. Complete 13-card same-suit runs clear automatically.',
        '<strong>Tableau (10 columns):</strong> Drop a card on any card that is <strong>1 rank higher</strong>, regardless of suit or color.',
        '<strong>Moving stacks:</strong> You can only drag a group of cards together if they are <strong>descending AND the same suit</strong>.',
        '<strong>Empty columns:</strong> Any card or valid same-suit run can go there.',
        '<strong>Stock pile:</strong> Deals 1 card to every column at once—all 10 columns must have at least 1 card first.',
      ],
      tip: 'Try to expose face-down cards early, and build same-suit sequences whenever you can.',
    },
  };

  document.getElementById('rules-btn').addEventListener('click', () => {
    const info = RULES_GUIDE[ruleset.family] || RULES_GUIDE.klondike;
    document.getElementById('modal-rules-title').textContent = info.title;
    const container = document.getElementById('rules-content');
    container.innerHTML = `
      <p class="rules-subtitle">${info.subtitle}</p>
      <ul class="rules-list">${info.items.map((item) => `<li>${item}</li>`).join('')}</ul>
      <div class="rules-tip"><strong>Tip:</strong> ${info.tip}</div>
      <h3 style="margin:8px 0 0;font-size:14px;">Install on your phone</h3>
      <ul class="rules-list">
        <li><strong>Android:</strong> Tap <strong>Install app</strong> when it appears, or open the browser menu and choose <strong>Install app</strong>.</li>
          <li><strong>iPhone / iPad (Safari):</strong> Tap the <strong>Share</strong> button, then <strong>Add to Home Screen</strong>.</li>
          <li><strong>Desktop Chrome / Edge:</strong> Click the install icon in the address bar.</li>
      </ul>
      <p style="margin:0;color:var(--text-muted);">Installed, the game opens full-screen and works offline. Your stats stay on this device.</p>
    `;
    openModal('modal-rules');
  });

  document.getElementById('theme-btn').addEventListener('click', () => {
    const idx = (THEMES.indexOf(prefs.theme) + 1) % THEMES.length;
    applyTheme(THEMES[idx]);
    showToast(`Theme: ${THEMES[idx][0].toUpperCase() + THEMES[idx].slice(1)}`);
  });

  document.getElementById('sound-btn').addEventListener('click', () => {
    prefs.sound = !prefs.sound;
    saveJSON(PREFS_KEY, prefs);
    applySoundUI();
    if (prefs.sound) playTone(520, 0.05);
  });

  document.getElementById('btn-new').addEventListener('click', () => startNewGame(ruleset.id));
  document.getElementById('btn-play-again').addEventListener('click', () => {
    closeModal('modal-win');
    startNewGame(ruleset.id);
  });

  btnUndo.addEventListener('click', () => {
    if (!undoStack.length || autoFinishing) return;
    state = undoStack.pop();
    selected = null;
    activeHint = null;
    playTone(300, 0.05);
    render();
    saveGame();
  });

  document.getElementById('btn-hint').addEventListener('click', () => {
    if (state.won || autoFinishing) return;
    activeHint = SolitaireEngine.findHint(state, ruleset);
    if (!activeHint) {
      showToast('No obvious moves found — try Undo!');
    } else if (activeHint.sourceRef.type === 'stock') {
      showToast('Try dealing from the stock pile');
    }
    render();
  });

  btnAuto.addEventListener('click', runAutoFinish);

  document.getElementById('btn-stats').addEventListener('click', () => {
    const container = document.getElementById('stats-content');
    container.innerHTML = '';
    Object.values(SolitaireEngine.RULESETS).forEach((rs) => {
      const s = stats[rs.id] || { played: 0, won: 0, bestScore: 0, bestTime: null };
      const pct = s.played ? Math.round((s.won / s.played) * 100) : 0;
      const row = document.createElement('div');
      row.className = 'stat-row';
      row.innerHTML = `
        <div>
          <div class="stat-row-title">${rs.name} (${rs.subtitle})</div>
          <div class="stat-row-meta">Best score: ${s.bestScore}${s.bestTime !== null ? ` • Best time: ${formatTime(s.bestTime)}` : ''}</div>
        </div>
        <div class="stat-row-meta">${s.won}/${s.played} (${pct}%)</div>
      `;
      container.appendChild(row);
    });
    openModal('modal-stats');
  });

  document.getElementById('btn-reset-stats').addEventListener('click', () => {
    Object.keys(stats).forEach((k) => delete stats[k]);
    saveJSON(STATS_KEY, stats);
    closeModal('modal-stats');
    showToast('Statistics reset');
  });

  window.addEventListener('resize', () => {
    if (state) render();
  });

  // ---------------- Boot ----------------
  applyTheme(prefs.theme);
  applySoundUI();

  const saved = loadJSON(STORAGE_KEY, null);
  if (saved && saved.state && SolitaireEngine.RULESETS[saved.state.variantId]) {
    state = saved.state;
    ruleset = SolitaireEngine.RULESETS[state.variantId];
    undoStack = Array.isArray(saved.undoStack) ? saved.undoStack : [];
    updateVariantUI();
    render();
    if (!state.won) startTimer();
  } else {
    startNewGame('klondike-1');
  }
})();
