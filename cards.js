/* =========================================================
   Stylized Modern Vector Playing Cards (SVG)
   Crisp pips for A–10 + geometric royal crests for J, Q, K
   ========================================================= */

const CardSVG = (() => {
  const RANK_LABELS = {
    1: 'A', 2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7',
    8: '8', 9: '9', 10: '10', 11: 'J', 12: 'Q', 13: 'K',
  };

  const SUIT_PATHS = {
    hearts: 'M0,12 C-12,2 -18,-8 -10,-15 C-4,-20 0,-12 0,-10 C0,-12 4,-20 10,-15 C18,-8 12,2 0,12 Z',
    diamonds: 'M0,-16 L13,0 L0,16 L-13,0 Z',
    spades: 'M0,-16 C12,-4 16,6 9,12 C5,15 2,12 1,9 L5,16 L-5,16 L-1,9 C-2,12 -5,15 -9,12 C-16,6 -12,-4 0,-16 Z',
    clubs: 'M0,-14 C5,-14 8,-10 8,-6 C8,-4 7,-2 6,-1 C11,-2 15,2 15,7 C15,11 11,14 7,13 C5,13 3,11 2,9 L5,16 L-5,16 L-2,9 C-3,11 -5,13 -7,13 C-11,14 -15,11 -15,7 C-15,2 -11,-2 -6,-1 C-7,-2 -8,-4 -8,-6 C-8,-10 -5,-14 0,-14 Z',
  };

  const PIP_LAYOUTS = {
    1: [[50, 70, 1.55, false]],
    2: [[50, 38, 0.9, false], [50, 102, 0.9, true]],
    3: [[50, 34, 0.85, false], [50, 70, 0.85, false], [50, 106, 0.85, true]],
    4: [[32, 36, 0.82, false], [68, 36, 0.82, false], [32, 104, 0.82, true], [68, 104, 0.82, true]],
    5: [[32, 36, 0.8, false], [68, 36, 0.8, false], [50, 70, 0.8, false], [32, 104, 0.8, true], [68, 104, 0.8, true]],
    6: [[32, 34, 0.78, false], [68, 34, 0.78, false], [32, 70, 0.78, false], [68, 70, 0.78, false], [32, 106, 0.78, true], [68, 106, 0.78, true]],
    7: [[32, 34, 0.74, false], [68, 34, 0.74, false], [50, 52, 0.74, false], [32, 70, 0.74, false], [68, 70, 0.74, false], [32, 106, 0.74, true], [68, 106, 0.74, true]],
    8: [[32, 32, 0.72, false], [68, 32, 0.72, false], [50, 51, 0.72, false], [32, 70, 0.72, false], [68, 70, 0.72, false], [50, 89, 0.72, true], [32, 108, 0.72, true], [68, 108, 0.72, true]],
    9: [[32, 30, 0.68, false], [68, 30, 0.68, false], [32, 56, 0.68, false], [68, 56, 0.68, false], [50, 70, 0.68, false], [32, 84, 0.68, true], [68, 84, 0.68, true], [32, 110, 0.68, true], [68, 110, 0.68, true]],
    10: [[32, 29, 0.64, false], [68, 29, 0.64, false], [50, 44, 0.64, false], [32, 58, 0.64, false], [68, 58, 0.64, false], [32, 82, 0.64, true], [68, 82, 0.64, true], [50, 96, 0.64, true], [32, 111, 0.64, true], [68, 111, 0.64, true]],
  };

  function getColor(suit) {
    return suit === 'hearts' || suit === 'diamonds' ? '#d9264a' : '#182230';
  }

  function renderCourtArt(rank, suit, color) {
    const gold = '#d4a03a';
    const softBg = suit === 'hearts' || suit === 'diamonds' ? '#fff1f4' : '#f1f5f9';
    const path = SUIT_PATHS[suit];

    // Stylized geometric crown/emblem per royal rank
    let emblem = '';
    if (rank === 11) {
      // Jack: sleek chevron crest & feather plume
      emblem = `
        <path d="M32 62 L50 38 L68 62 L62 68 L50 53 L38 68 Z" fill="${gold}" stroke="${color}" stroke-width="1.6"/>
        <circle cx="50" cy="36" r="4" fill="${color}"/>
        <path d="M35 84 Q50 72 65 84 L58 102 L42 102 Z" fill="${color}"/>
        <g transform="translate(50 88) scale(0.5)"><path d="${path}" fill="#ffffff"/></g>
        <path d="M28 73 L72 73" stroke="${gold}" stroke-width="2" stroke-linecap="round"/>
      `;
    } else if (rank === 12) {
      // Queen: radiant tiara + jewel + balanced royal collar
      emblem = `
        <path d="M30 62 L35 42 L44 54 L50 36 L56 54 L65 42 L70 62 Z" fill="${gold}" stroke="${color}" stroke-width="1.5" stroke-linejoin="round"/>
        <circle cx="50" cy="52" r="3.2" fill="${color}"/>
        <path d="M34 69 Q50 61 66 69 L60 102 L40 102 Z" fill="${color}"/>
        <g transform="translate(50 85) scale(0.52)"><path d="${path}" fill="${gold}"/></g>
        <circle cx="50" cy="36" r="2.5" fill="${color}"/>
      `;
    } else {
      // King: bold royal crown + shield & suit core
      emblem = `
        <path d="M28 60 L28 40 L40 50 L50 34 L60 50 L72 40 L72 60 Z" fill="${gold}" stroke="${color}" stroke-width="1.6" stroke-linejoin="round"/>
        <rect x="28" y="57" width="44" height="5" rx="2" fill="${color}"/>
        <path d="M32 68 L68 68 L68 88 Q68 104 50 110 Q32 104 32 88 Z" fill="${color}"/>
        <path d="M36 72 L64 72 L64 87 Q64 99 50 104 Q36 99 36 87 Z" fill="${softBg}"/>
        <g transform="translate(50 86) scale(0.75)"><path d="${path}" fill="${color}"/></g>
      `;
    }

    return `
      <rect x="20" y="24" width="60" height="92" rx="7" fill="${softBg}" stroke="${color}" stroke-width="1.5" stroke-opacity="0.3"/>
      <rect x="23" y="27" width="54" height="86" rx="5" fill="none" stroke="${gold}" stroke-width="1" stroke-opacity="0.7"/>
      ${emblem}
    `;
  }

  function face(card) {
    const label = RANK_LABELS[card.rank];
    const color = getColor(card.suit);
    const suitPath = SUIT_PATHS[card.suit];
    const rankX = label === '10' ? 13 : 11;
    const rankSize = label === '10' ? 16 : 19;

    let center = '';
    if (card.rank >= 11) {
      center = renderCourtArt(card.rank, card.suit, color);
    } else {
      const pips = PIP_LAYOUTS[card.rank];
      center = pips
        .map(([x, y, s, flip]) =>
          `<g transform="translate(${x} ${y}) scale(${s})${flip ? ' rotate(180)' : ''}"><path d="${suitPath}" fill="${color}"/></g>`
        )
        .join('');
    }

    return `
      <svg viewBox="0 0 100 140" xmlns="http://www.w3.org/2000/svg" aria-label="${label} of ${card.suit}">
        <rect x="0.75" y="0.75" width="98.5" height="138.5" rx="7" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>
        <!-- Top-left corner -->
        <text x="${rankX}" y="21" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-size="${rankSize}" font-weight="800" fill="${color}">${label}</text>
        <g transform="translate(84 15) scale(0.48)"><path d="${suitPath}" fill="${color}"/></g>
        <!-- Center artwork / pips -->
        ${center}
        <!-- Subtle bottom-right index -->
        <g transform="rotate(180 50 70)">
          <text x="${rankX}" y="21" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-size="${rankSize}" font-weight="800" fill="${color}" opacity="0.92">${label}</text>
        </g>
      </svg>
    `;
  }

  function back() {
    return `
      <svg viewBox="0 0 100 140" xmlns="http://www.w3.org/2000/svg" aria-label="Card back">
        <defs>
          <pattern id="diag-grid" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <path d="M 12 0 L 0 0 0 12" fill="none" stroke="var(--card-back-accent)" stroke-width="1.2" stroke-opacity="0.32"/>
          </pattern>
        </defs>
        <rect x="1" y="1" width="98" height="138" rx="7" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>
        <rect x="6" y="6" width="88" height="128" rx="4.5" fill="var(--card-back-1)"/>
        <rect x="6" y="6" width="88" height="128" rx="4.5" fill="url(#diag-grid)"/>
        <rect x="11" y="11" width="78" height="118" rx="3" fill="none" stroke="var(--card-back-accent)" stroke-width="1.3" stroke-opacity="0.65"/>
        <circle cx="50" cy="70" r="16" fill="var(--card-back-2)" stroke="var(--card-back-accent)" stroke-width="1.5"/>
        <path d="M50 59 L58 70 L50 81 L42 70 Z" fill="var(--card-back-accent)" opacity="0.85"/>
      </svg>
    `;
  }

  return { face, back, SUIT_PATHS };
})();
