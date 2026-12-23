// Smoke test: node tests/smoke.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert';

const ctx = vm.createContext({});
vm.runInContext(readFileSync(new URL('../engine.js', import.meta.url), 'utf8') + '\nglobalThis.SolitaireEngine = SolitaireEngine;', ctx);
const E = ctx.SolitaireEngine;
assert.ok(E, 'engine loads');

const expected = {
  'klondike-1': { total: 52, tableau: 7, stock: 24 },
  'klondike-3': { total: 52, tableau: 7, stock: 24 },
  freecell: { total: 52, tableau: 8, stock: 0 },
  'spider-1': { total: 104, tableau: 10, stock: 50 },
  'spider-2': { total: 104, tableau: 10, stock: 50 },
  'spider-4': { total: 104, tableau: 10, stock: 50 },
};
for (const [id, exp] of Object.entries(expected)) {
  const s = E.dealGame(id);
  const count = s.stock.length + s.waste.length +
    [...s.tableau, ...s.foundations, ...s.freeCells].reduce((a, p) => a + p.length, 0);
  assert.equal(count, exp.total, `${id} card count`);
  assert.equal(s.tableau.length, exp.tableau, `${id} tableau columns`);
  assert.equal(s.stock.length, exp.stock, `${id} stock`);
  const ids = new Set([...s.stock, ...s.tableau.flat()].map(c => c.id));
  assert.equal(ids.size, exp.total, `${id} unique card ids`);
}
// Klondike deal shape: column i has i+1 cards, only top face up
const k = E.dealGame('klondike-1');
k.tableau.forEach((col, i) => {
  assert.equal(col.length, i + 1);
  assert.ok(col[col.length - 1].faceUp);
  assert.ok(col.slice(0, -1).every(c => !c.faceUp));
});
// Foundation accepts ace, rejects king on empty
const rs = E.RULESETS['klondike-1'];
assert.ok(rs.canDropOnFoundation({ rank: 1, suit: 'spades', faceUp: true }, []));
assert.ok(!rs.canDropOnFoundation({ rank: 13, suit: 'spades', faceUp: true }, []));
// Tableau: red 6 on black 7 ok, red 6 on red 7 not; only King to empty
const black7 = [{ rank: 7, suit: 'spades', color: 'black', faceUp: true }];
assert.ok(rs.canDropOnTableau({ rank: 6, suit: 'hearts', color: 'red', faceUp: true }, black7));
assert.ok(!rs.canDropOnTableau({ rank: 6, suit: 'clubs', color: 'black', faceUp: true }, black7));
assert.ok(rs.canDropOnTableau({ rank: 13, suit: 'hearts', color: 'red', faceUp: true }, []));
assert.ok(!rs.canDropOnTableau({ rank: 12, suit: 'hearts', color: 'red', faceUp: true }, []));
// Spider stock deal blocked with empty column
const sp = E.dealGame('spider-1');
sp.tableau[0] = [];
assert.equal(E.RULESETS['spider-1'].onStockClick(sp), 'EMPTY_COL');
// FreeCell supermove: 4 empty cells, 0 empty cols => 5
const fc = E.dealGame('freecell');
fc.tableau = fc.tableau.map(c => c.slice(0, 1));
assert.equal(E.getMaxSupermove(fc), 5);

console.log('smoke: all assertions passed');
