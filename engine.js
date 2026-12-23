/* =========================================================
   Headless Multi-Game Solitaire Engine
   Supports Klondike (1/3), FreeCell, Spider (1/2/4 suits)
   ========================================================= */

const SolitaireEngine = (() => {
  const ALL_SUITS = ['hearts', 'diamonds', 'clubs', 'spades'];

  function isRed(suit) {
    return suit === 'hearts' || suit === 'diamonds';
  }

  function createMultiDeck(ruleset) {
    const deck = [];
    for (let d = 0; d < ruleset.decks; d++) {
      for (const suit of ruleset.suits) {
        for (let rank = 1; rank <= 13; rank++) {
          deck.push({
            id: `${d}-${suit}-${rank}-${deck.length}`,
            suit,
            rank,
            color: isRed(suit) ? 'red' : 'black',
            faceUp: false,
          });
        }
      }
    }
    return deck;
  }

  function shuffle(deck) {
    const arr = [...deck];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function isDescendingAltColor(cards) {
    if (!cards.length || !cards[0].faceUp) return false;
    for (let i = 0; i < cards.length - 1; i++) {
      const a = cards[i];
      const b = cards[i + 1];
      if (!b.faceUp || a.color === b.color || a.rank !== b.rank + 1) return false;
    }
    return true;
  }

  function isDescendingSameSuit(cards) {
    if (!cards.length || !cards[0].faceUp) return false;
    for (let i = 0; i < cards.length - 1; i++) {
      const a = cards[i];
      const b = cards[i + 1];
      if (!b.faceUp || a.suit !== b.suit || a.rank !== b.rank + 1) return false;
    }
    return true;
  }

  function getMaxSupermove(state, isDroppingOnEmptyColumn = false) {
    const emptyCells = state.freeCells.filter((c) => c.length === 0).length;
    let emptyCols = state.tableau.filter((c) => c.length === 0).length;
    if (isDroppingOnEmptyColumn && emptyCols > 0) emptyCols -= 1;
    return (emptyCells + 1) * Math.pow(2, emptyCols);
  }

  function clearCompletedSpiderRuns(state) {
    let cleared = 0;
    for (const col of state.tableau) {
      if (col.length < 13) continue;
      const top13 = col.slice(-13);
      if (top13[0].rank === 13 && top13[12].rank === 1 && isDescendingSameSuit(top13)) {
        const suit = top13[0].suit;
        col.splice(-13, 13);
        state.clearedRuns.push(suit);
        state.score += 100;
        cleared += 1;
        if (col.length > 0 && !col[col.length - 1].faceUp) {
          col[col.length - 1].faceUp = true;
        }
      }
    }
    return cleared;
  }

  function klondikeFoundationDrop(card, pile) {
    if (!card || !card.faceUp) return false;
    if (pile.length === 0) return card.rank === 1;
    const top = pile[pile.length - 1];
    return card.suit === top.suit && card.rank === top.rank + 1;
  }

  function makeKlondike(drawCount) {
    return {
      id: `klondike-${drawCount}`,
      name: `Klondike`,
      subtitle: `Draw ${drawCount}`,
      family: 'klondike',
      decks: 1,
      suits: ALL_SUITS,
      piles: { tableau: 7, foundations: 4, freeCells: 0, hasStock: true, hasWaste: true },
      drawCount,
      deal(deck, state) {
        for (let col = 0; col < 7; col++) {
          for (let row = 0; row <= col; row++) {
            const card = deck.pop();
            card.faceUp = row === col;
            state.tableau[col].push(card);
          }
        }
        state.stock = deck;
      },
      canPickupStack: (cards) => isDescendingAltColor(cards),
      canDropOnTableau(leadCard, target) {
        if (!leadCard || !leadCard.faceUp) return false;
        if (target.length === 0) return leadCard.rank === 13;
        const top = target[target.length - 1];
        return top.faceUp && leadCard.color !== top.color && leadCard.rank === top.rank - 1;
      },
      canDropOnFoundation: klondikeFoundationDrop,
      onStockClick(state) {
        if (state.stock.length > 0) {
          const n = Math.min(this.drawCount, state.stock.length);
          for (let i = 0; i < n; i++) {
            const card = state.stock.pop();
            card.faceUp = true;
            state.waste.push(card);
          }
          return true;
        }
        if (state.waste.length > 0) {
          state.stock = state.waste.reverse().map((c) => ({ ...c, faceUp: false }));
          state.waste = [];
          state.score = Math.max(0, state.score - (this.drawCount === 1 ? 15 : 0));
          return true;
        }
        return false;
      },
      scoreMove(sourceRef, targetRef, flipped) {
        let delta = 0;
        if (targetRef.type === 'foundations') delta += 10;
        else if (sourceRef.type === 'foundations' && targetRef.type === 'tableau') delta -= 15;
        else if (sourceRef.type === 'waste' && targetRef.type === 'tableau') delta += 5;
        if (flipped) delta += 5;
        return delta;
      },
      isWon: (state) => state.foundations.every((p) => p.length === 13),
      canAutoFinish: (state) =>
        state.stock.length === 0 &&
        state.waste.length === 0 &&
        state.tableau.every((col) => col.every((c) => c.faceUp)),
    };
  }

  function makeSpider(suitCount) {
    const suits =
      suitCount === 1
        ? ['spades', 'spades', 'spades', 'spades']
        : suitCount === 2
        ? ['spades', 'spades', 'hearts', 'hearts']
        : ALL_SUITS;

    return {
      id: `spider-${suitCount}`,
      name: 'Spider',
      subtitle: `${suitCount} Suit${suitCount > 1 ? 's' : ''}`,
      family: 'spider',
      decks: 2,
      suits,
      piles: { tableau: 10, foundations: 0, freeCells: 0, hasStock: true, hasWaste: false },
      deal(deck, state) {
        for (let col = 0; col < 10; col++) {
          const count = col < 4 ? 6 : 5;
          for (let row = 0; row < count; row++) {
            const card = deck.pop();
            card.faceUp = row === count - 1;
            state.tableau[col].push(card);
          }
        }
        state.stock = deck;
        state.score = 500;
      },
      canPickupStack: (cards) => isDescendingSameSuit(cards),
      canDropOnTableau(leadCard, target) {
        if (!leadCard || !leadCard.faceUp) return false;
        if (target.length === 0) return true;
        const top = target[target.length - 1];
        return top.faceUp && leadCard.rank === top.rank - 1;
      },
      onStockClick(state) {
        if (state.stock.length < 10) return false;
        if (state.tableau.some((col) => col.length === 0)) {
          return 'EMPTY_COL';
        }
        for (const col of state.tableau) {
          const card = state.stock.pop();
          card.faceUp = true;
          col.push(card);
        }
        clearCompletedSpiderRuns(state);
        return true;
      },
      onAfterMove: (state) => clearCompletedSpiderRuns(state),
      scoreMove: () => -1,
      isWon: (state) => state.clearedRuns.length === 8,
      canAutoFinish: () => false,
    };
  }

  const RULESETS = {
    'klondike-1': makeKlondike(1),
    'klondike-3': makeKlondike(3),
    freecell: {
      id: 'freecell',
      name: 'FreeCell',
      subtitle: '4 Cells',
      family: 'freecell',
      decks: 1,
      suits: ALL_SUITS,
      piles: { tableau: 8, foundations: 4, freeCells: 4, hasStock: false, hasWaste: false },
      deal(deck, state) {
        let col = 0;
        while (deck.length > 0) {
          const card = deck.pop();
          card.faceUp = true;
          state.tableau[col].push(card);
          col = (col + 1) % 8;
        }
      },
      canPickupStack: (cards, state, isTargetEmptyCol) =>
        cards.length <= getMaxSupermove(state, isTargetEmptyCol) && isDescendingAltColor(cards),
      canDropOnTableau(leadCard, target) {
        if (!leadCard) return false;
        if (target.length === 0) return true;
        const top = target[target.length - 1];
        return leadCard.color !== top.color && leadCard.rank === top.rank - 1;
      },
      canDropOnFoundation: klondikeFoundationDrop,
      scoreMove(sourceRef, targetRef) {
        if (targetRef.type === 'foundations') return 10;
        if (sourceRef.type === 'foundations') return -10;
        return 0;
      },
      isWon: (state) => state.foundations.every((p) => p.length === 13),
      canAutoFinish: (state) =>
        state.tableau.every((col) => {
          for (let i = 0; i < col.length - 1; i++) {
            if (col[i].rank < col[i + 1].rank) return false;
          }
          return true;
        }),
    },
    'spider-1': makeSpider(1),
    'spider-2': makeSpider(2),
    'spider-4': makeSpider(4),
  };

  function dealGame(variantId) {
    const ruleset = RULESETS[variantId] || RULESETS['klondike-1'];
    const deck = shuffle(createMultiDeck(ruleset));
    const state = {
      variantId: ruleset.id,
      stock: [],
      waste: [],
      foundations: Array.from({ length: ruleset.piles.foundations }, () => []),
      freeCells: Array.from({ length: ruleset.piles.freeCells }, () => []),
      tableau: Array.from({ length: ruleset.piles.tableau }, () => []),
      clearedRuns: [],
      moves: 0,
      score: 0,
      elapsedSeconds: 0,
      won: false,
    };
    ruleset.deal(deck, state);
    return state;
  }

  function getPile(state, ref) {
    if (!ref) return null;
    if (ref.type === 'stock') return state.stock;
    if (ref.type === 'waste') return state.waste;
    return state[ref.type]?.[ref.index] ?? null;
  }

  function canMove(state, ruleset, sourceRef, startIndex, targetRef) {
    const source = getPile(state, sourceRef);
    const target = getPile(state, targetRef);
    if (!source || !target || source === target) return false;

    const moving = source.slice(startIndex);
    if (moving.length === 0) return false;

    const isTargetEmptyTableau = targetRef.type === 'tableau' && target.length === 0;
    if (sourceRef.type === 'tableau') {
      if (!ruleset.canPickupStack(moving, state, isTargetEmptyTableau)) return false;
    } else if (moving.length > 1) {
      return false;
    }

    const lead = moving[0];
    if (targetRef.type === 'tableau') {
      return ruleset.canDropOnTableau(lead, target, state);
    }
    if (targetRef.type === 'foundations') {
      return moving.length === 1 && Boolean(ruleset.canDropOnFoundation?.(lead, target, state));
    }
    if (targetRef.type === 'freeCells') {
      return moving.length === 1 && target.length === 0;
    }
    return false;
  }

  function tryMove(state, ruleset, sourceRef, startIndex, targetRef) {
    if (!canMove(state, ruleset, sourceRef, startIndex, targetRef)) return false;

    const source = getPile(state, sourceRef);
    const target = getPile(state, targetRef);
    const moved = source.splice(startIndex);
    target.push(...moved);

    let flipped = false;
    if (sourceRef.type === 'tableau' && source.length > 0 && !source[source.length - 1].faceUp) {
      source[source.length - 1].faceUp = true;
      flipped = true;
    }

    state.moves += 1;
    if (typeof ruleset.scoreMove === 'function') {
      state.score = Math.max(0, state.score + ruleset.scoreMove(sourceRef, targetRef, flipped));
    }
    if (typeof ruleset.onAfterMove === 'function') {
      ruleset.onAfterMove(state);
    }
    if (ruleset.isWon(state)) {
      state.won = true;
    }
    return true;
  }

  function findBestMoveForCard(state, ruleset, sourceRef, startIndex) {
    const source = getPile(state, sourceRef);
    if (!source) return null;
    const isTop = startIndex === source.length - 1;

    // 1. Prefer foundation
    if (isTop && ruleset.piles.foundations > 0) {
      for (let i = 0; i < state.foundations.length; i++) {
        const ref = { type: 'foundations', index: i };
        if (canMove(state, ruleset, sourceRef, startIndex, ref)) return ref;
      }
    }
    // 2. Non-empty tableau
    for (let i = 0; i < state.tableau.length; i++) {
      if (sourceRef.type === 'tableau' && sourceRef.index === i) continue;
      if (state.tableau[i].length === 0) continue;
      const ref = { type: 'tableau', index: i };
      if (canMove(state, ruleset, sourceRef, startIndex, ref)) return ref;
    }
    // 3. Empty tableau
    for (let i = 0; i < state.tableau.length; i++) {
      if (sourceRef.type === 'tableau' && sourceRef.index === i) continue;
      if (state.tableau[i].length > 0) continue;
      const ref = { type: 'tableau', index: i };
      if (canMove(state, ruleset, sourceRef, startIndex, ref)) return ref;
    }
    // 4. Empty free cell
    if (isTop && ruleset.piles.freeCells > 0) {
      for (let i = 0; i < state.freeCells.length; i++) {
        const ref = { type: 'freeCells', index: i };
        if (canMove(state, ruleset, sourceRef, startIndex, ref)) return ref;
      }
    }
    return null;
  }

  function findHint(state, ruleset) {
    // Check waste -> foundation/tableau
    if (state.waste.length > 0) {
      const idx = state.waste.length - 1;
      const src = { type: 'waste', index: 0 };
      const dst = findBestMoveForCard(state, ruleset, src, idx);
      if (dst && dst.type !== 'freeCells') return { sourceRef: src, startIndex: idx, targetRef: dst };
    }
    // Check tableau -> foundation first
    if (ruleset.piles.foundations > 0) {
      for (let c = 0; c < state.tableau.length; c++) {
        const col = state.tableau[c];
        if (!col.length) continue;
        const src = { type: 'tableau', index: c };
        const idx = col.length - 1;
        for (let f = 0; f < state.foundations.length; f++) {
          const dst = { type: 'foundations', index: f };
          if (canMove(state, ruleset, src, idx, dst)) return { sourceRef: src, startIndex: idx, targetRef: dst };
        }
      }
    }
    // Check tableau -> tableau (avoid pointless King-to-empty or same-suit swaps)
    for (let c = 0; c < state.tableau.length; c++) {
      const col = state.tableau[c];
      for (let r = 0; r < col.length; r++) {
        if (!col[r].faceUp) continue;
        const src = { type: 'tableau', index: c };
        const moving = col.slice(r);
        if (!ruleset.canPickupStack(moving, state, false)) continue;

        for (let t = 0; t < state.tableau.length; t++) {
          if (t === c) continue;
          const target = state.tableau[t];
          if (target.length === 0 && r === 0) continue; // Don't suggest moving bottom card to another empty col
          if (r > 0 && col[r - 1].faceUp && target.length > 0 && target[target.length - 1].rank === col[r - 1].rank) continue;
          const dst = { type: 'tableau', index: t };
          if (canMove(state, ruleset, src, r, dst)) return { sourceRef: src, startIndex: r, targetRef: dst };
        }
      }
    }
    // Suggest free cells -> foundation/tableau
    for (let i = 0; i < state.freeCells.length; i++) {
      if (!state.freeCells[i].length) continue;
      const src = { type: 'freeCells', index: i };
      const dst = findBestMoveForCard(state, ruleset, src, 0);
      if (dst && dst.type !== 'freeCells') return { sourceRef: src, startIndex: 0, targetRef: dst };
    }
    // Suggest clicking stock
    if (state.stock.length > 0 || state.waste.length > 0) {
      return { sourceRef: { type: 'stock', index: 0 }, startIndex: 0, targetRef: null };
    }
    return null;
  }

  return { RULESETS, dealGame, getPile, canMove, tryMove, findBestMoveForCard, findHint, getMaxSupermove };
})();
