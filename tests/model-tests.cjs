'use strict';
/* Model, solver and puzzle-data checks. Run with: node tests/model-tests.cjs
   Failure messages name puzzles by id and fish counts only; they never print a route. */
const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const M = require('../js/model.js');
const S = require('../js/solver.js');
const B = require('../js/boards.js');
const C = require('../js/calendar.js');
const lessons = require('../js/ladder.js');
let checks = 0;
function ok(c, message) { checks++; assert.ok(c, message); }
function equal(a, b, message) { checks++; assert.deepEqual(a, b, message); }
function throws(fn, pattern, message) { checks++; assert.throws(fn, pattern, message); }
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const play = (board, line) => line.reduce((s, id) => M.trade(board, s, id), M.start(board));
const lots = stall => Array.isArray(stall.give) ? stall.give : [stall.give];

/* ---------- Trade rules on small boards worked out by hand ---------- */

// Buy: 1 fish -> 3 bread (twice). Sell: 2 bread -> 2 fish (three times). Basket holds 4 non-fish goods.
const shop = { home: 'fish', start: { fish: 3 }, cap: 4, stalls: [
  { id: 'buy', name: 'Buy', give: { good: 'fish', qty: 1 }, get: { good: 'bread', qty: 3 }, times: 2 },
  { id: 'sell', name: 'Sell', give: { good: 'bread', qty: 2 }, get: { good: 'fish', qty: 2 }, times: 3 }
] };
let s = M.start(shop);
equal(s.holdings, { fish: 3, bread: 0 }, 'Start holds the start basket and zero of every other good on the board');
equal(M.blocked(shop, s, 'sell'), 'Need 2 bread, you have 0', 'A trade without enough goods is blocked with the shortfall');
throws(() => M.trade(shop, s, 'sell'), /Need 2 bread/, 'A blocked trade throws instead of going negative');
const before = JSON.stringify(s);
s = M.trade(shop, s, 'buy');
equal(JSON.stringify(M.start(shop)), before, 'Trading does not change the earlier state');
equal(s.holdings, { fish: 2, bread: 3 }, 'A trade gives the whole lot and receives the whole lot');
equal(M.basket(shop, s), 3, 'The basket counts goods other than fish');
equal(M.blocked(shop, s, 'buy'), 'Basket full (max 4)', 'A trade that would take the basket past its capacity is blocked');
s = M.trade(shop, s, 'sell');
equal(s.holdings, { fish: 4, bread: 1 }, 'Selling bread for fish frees basket space');
equal(M.blocked(shop, s, 'buy'), null, 'Filling the basket exactly to capacity is allowed');
s = M.trade(shop, s, 'buy');
equal(M.basket(shop, s), 4, 'Basket is exactly at capacity');
equal(M.blocked(shop, s, 'buy'), 'Sold out', 'A stall cannot trade more than its stated number of times');
s = M.trade(shop, M.trade(shop, s, 'sell'), 'sell');
equal(s.holdings, { fish: 7, bread: 0 }, 'Hand-worked line ends with 7 fish');
equal(s.log, ['buy', 'sell', 'buy', 'sell', 'sell'], 'The log records each trade in order');
equal(s.used, { buy: 2, sell: 3 }, 'Each stall counts its own trades');
equal(M.blocked(shop, s, 'sell'), 'Sold out', 'A stall runs out after its last trade');
throws(() => M.blocked(shop, s, 'cook'), /Unknown stall/, 'An unknown stall is an error');
// Fish = 3 - buys + 2 * sells. With one buy, at most one sell (3 bread): 2 or 4.
// With two buys, the cap forces a sell between them, then up to three sells: 3, 5 or 7.
// So the reachable finals are {2, 3, 4, 5, 7}; 7 is the best and 5 the runner-up.
let r = S.solve(shop);
equal([r.best, r.reachable, r.runnerUp], [7, [2, 3, 4, 5, 7], 5], 'Solver finds the hand-worked best and every reachable final');
equal(play(shop, r.line).holdings.fish, 7, 'Solver line plays through the model to its best');
const open = Object.assign({}, shop); delete open.cap;
// Without the cap, buying twice before selling becomes possible: 1 fish is now reachable.
equal(S.solve(open).reachable, [1, 2, 3, 4, 5, 7], 'Removing the cap only adds the buy-twice-first final');
throws(() => S.solve(shop, { maxStates: 2 }), /state limit exceeded/, 'Solver fails at its state limit instead of guessing');
throws(() => S.solve(shop, { maxStates: 0 }), /Invalid state limit/, 'Solver rejects a zero state limit');

// A two-ingredient trade takes both goods at once, and receiving fish never counts against the basket.
const dyer = { home: 'fish', start: { fish: 2, salt: 1 }, cap: 2, stalls: [
  { id: 'baker', name: 'Baker', give: { good: 'fish', qty: 1 }, get: { good: 'bread', qty: 1 }, times: 1 },
  { id: 'dyer', name: 'Dyer', give: [{ good: 'bread', qty: 1 }, { good: 'salt', qty: 1 }], get: { good: 'wool', qty: 1 }, times: 1 },
  { id: 'shepherd', name: 'Shepherd', give: { good: 'wool', qty: 1 }, get: { good: 'fish', qty: 5 }, times: 1 }
] };
s = M.start(dyer);
equal(M.blocked(dyer, s, 'dyer'), 'Need 1 bread, you have 0', 'A mixed trade needs every ingredient');
s = M.trade(dyer, s, 'baker');
equal(M.basket(dyer, s), 2, 'Basket holds the salt and the bread');
s = M.trade(dyer, s, 'dyer');
equal(s.holdings, { fish: 1, salt: 0, bread: 0, wool: 1 }, 'A mixed trade consumes both ingredients');
s = M.trade(dyer, s, 'shepherd');
equal([s.holdings.fish, M.basket(dyer, s)], [6, 0], 'Fish received does not fill the basket');
equal(M.score(dyer, s), { final: 6, start: 2, best: undefined, perfect: false, wasted: {} }, 'Score reports the final fish');
equal(M.score(dyer, M.trade(dyer, M.start(dyer), 'baker')).wasted, { salt: 1, bread: 1 }, 'Score lists goods left over at close');
equal(M.blocked(Object.assign({}, dyer, { cap: 1 }), M.start(dyer), 'baker'), 'Basket full (max 1)', 'Capacity counts goods already carried');

/* ---------- Board validation ---------- */

const variant = change => { const b = JSON.parse(JSON.stringify(shop)); change(b); return b; };
equal(M.validate(variant(() => {})).cap, 4, 'A valid board passes validation');
const invalid = [
  ['an unknown good', b => { b.stalls[0].get.good = 'gold'; }, /Invalid trade good/],
  ['an unknown good in the start basket', b => { b.start.gold = 1; }, /Invalid starting goods/],
  ['a zero-sized lot', b => { b.stalls[0].give.qty = 0; }, /Invalid trade good/],
  ['a fractional lot', b => { b.stalls[0].get.qty = 1.5; }, /Invalid trade good/],
  ['a lot over 100', b => { b.stalls[0].get.qty = 101; }, /Invalid trade good/],
  ['the same ingredient twice', b => { b.stalls[1].give = [{ good: 'bread', qty: 1 }, { good: 'bread', qty: 1 }]; }, /Duplicate trade ingredient/],
  ['a stall that never trades', b => { b.stalls[0].times = 0; }, /Invalid stall/],
  ['a stall trading more than 8 times', b => { b.stalls[0].times = 9; }, /Invalid stall/],
  ['two stalls with one id', b => { b.stalls[1].id = 'buy'; }, /Invalid stall/],
  ['more than seven stalls', b => { for (let i = 0; i < 6; i++) b.stalls.push(Object.assign({}, b.stalls[0], { id: 'extra' + i })); }, /Invalid board/],
  ['a home good other than fish', b => { b.home = 'bread'; }, /Invalid board/],
  ['no starting fish', b => { b.start.fish = 0; }, /Invalid board/],
  ['a start basket over capacity', b => { b.start.salt = 5; }, /over capacity/],
  ['a zero capacity', b => { b.cap = 0; }, /Invalid basket capacity/]
];
for (const [what, change, pattern] of invalid) throws(() => M.validate(variant(change)), pattern, 'Validation rejects ' + what);
equal(M.normalize(shop).stalls[0].give, [{ good: 'fish', qty: 1 }], 'normalize turns a single cost written as an object into a list');
equal(shop.stalls[0].give, { good: 'fish', qty: 1 }, 'normalize leaves the original board unchanged');

/* ---------- An independent exhaustive search, written from the rules in README.md ---------- */
// Whole lots only, each stall at most `times` trades, and goods other than fish never above `cap`.
// It shares no code with js/model.js or js/solver.js.
const GOODS = ['fish', 'bread', 'salt', 'wool'];
function finals(p) {
  const stalls = p.stalls.map(st => ({
    give: lots(st).map(l => [GOODS.indexOf(l.good), l.qty]), get: [GOODS.indexOf(st.get.good), st.get.qty], times: st.times }));
  const first = { h: GOODS.map(g => p.start[g] || 0), u: stalls.map(() => 0) };
  const seen = new Set([JSON.stringify(first)]), stack = [first], out = new Set();
  while (stack.length) {
    const { h, u } = stack.pop();
    out.add(h[0]);
    stalls.forEach((st, i) => {
      if (u[i] >= st.times || st.give.some(([g, q]) => h[g] < q)) return;
      const nh = h.slice(), nu = u.slice();
      st.give.forEach(([g, q]) => { nh[g] -= q; });
      nh[st.get[0]] += st.get[1]; nu[i]++;
      if (p.cap !== undefined && nh[1] + nh[2] + nh[3] > p.cap) return;
      const key = JSON.stringify({ h: nh, u: nu });
      if (!seen.has(key)) { seen.add(key); stack.push({ h: nh, u: nu }); }
    });
  }
  return Array.from(out).sort((a, b) => a - b);
}
equal(finals(shop), [2, 3, 4, 5, 7], 'Independent search agrees with the hand-worked finals');
equal(finals(open), [1, 2, 3, 4, 5, 7], 'Independent search agrees without the cap');

/* ---------- Every puzzle: practice boards and the published daily schedule ---------- */

const goodIds = B.goods.map(g => g.id);
function checkPuzzle(p, label) {
  const b = M.normalize(p);
  ok(p.home === 'fish', label + ': fish is the home good');
  ok(Object.keys(p.start).every(g => goodIds.includes(g)), label + ': start basket uses only goods the game can show');
  ok(p.stalls.every(st => lots(st).concat([st.get]).every(l => goodIds.includes(l.good))), label + ': stalls trade only goods the game can show');
  const supplied = new Set(Object.keys(p.start).filter(g => p.start[g] > 0).concat(p.stalls.map(st => st.get.good)));
  ok(p.stalls.every(st => lots(st).every(l => supplied.has(l.good))), label + ': every good a stall asks for is in the start basket or sold by a stall');
  ok(new Set(p.stalls.map(st => st.name)).size === p.stalls.length, label + ': stall names are distinct');
  const carried = h => Object.keys(h).filter(g => g !== 'fish').reduce((n, g) => n + h[g], 0);
  if (p.cap !== undefined) ok(carried(p.start) <= p.cap, label + ': start basket is within capacity');

  const solved = S.solve(b), independent = finals(p);
  ok(solved.best === p.best, label + ': solver best ' + solved.best + ' equals stored best ' + p.best);
  ok(same(solved.reachable, independent), label + ': solver and independent search reach the same finals');
  ok(independent[independent.length - 1] === p.best, label + ': independent search best equals stored best ' + p.best);
  ok(p.trap < p.best && independent.includes(p.trap), label + ': trap ' + p.trap + ' is a reachable final below best');

  for (const [which, line] of [['stored', p.line], ['solver', solved.line]]) {
    let state = M.start(b), legal = true, inCap = true;
    for (const id of line) {
      if (M.blocked(b, state, id)) { legal = false; break; }
      state = M.trade(b, state, id);
      if (p.cap !== undefined && carried(state.holdings) > p.cap) inCap = false;
    }
    ok(legal, label + ': ' + which + ' route is legal move by move');
    ok(inCap, label + ': ' + which + ' route never overfills the basket');
    ok(state.holdings.fish === p.best, label + ': ' + which + ' route ends with best ' + p.best + ' (got ' + state.holdings.fish + ')');
  }
  return b;
}

// Practice boards: the solution prose is hand-written, so only the route and best are checked.
equal(B.boards.map(p => p.id), ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], 'One practice board per weekday');
for (const p of B.boards) checkPuzzle(p, 'practice ' + p.id);
// Ladder boards have their own links and saves. Check the published routes against both searches.
const lessonIds = new Set(B.boards.map(p => p.id));
for (const p of lessons) {
  const label = 'lesson ' + p.id;
  ok(!lessonIds.has(p.id), label + ': separate progress key');
  lessonIds.add(p.id);
  const url = new URL(C.link('https://market.test/?puzzle=2026-10-19', 'practice', p.id));
  equal(C.selection(url.search, '2026-10-19', lessons), {kind: 'practice', id: p.id}, label + ': share link round trip');
  const solved = S.solve(checkPuzzle(p, label));
  ok(p.best > p.start.fish, label + ': rewards trading');
  ok(!solved.metrics.deadStalls.length, label + ': every stall can trade');
  ok(p.line.length === solved.line.length, label + ': no shorter winning route');
  ok(p.title && p.note && p.why, label + ': has a title, prompt and explanation');
}
ok(C.selection('?practice=lesson-0', '2026-10-19', lessons).error, 'An unknown lesson is unavailable');

// Practice Monday by hand: only the Fishmonger pays fish (1 wool -> 3). Bread route: 4 fish -> 6 bread ->
// 2 wool -> 6 fish, +2. Salt route: 3 fish -> 6 salt -> 1 wool -> 3 fish, +0. Best 6 + 2 = 8.
equal(B.board('mon').best, 8, 'Practice Monday best matches the hand count');

// Daily schedule: manifest, month files and labels agree.
const dataDir = path.join(__dirname, '..', 'data');
const manifest = JSON.parse(fs.readFileSync(path.join(dataDir, 'manifest.json'), 'utf8'));
const monthFiles = fs.readdirSync(dataDir).filter(f => /^\d{4}-\d{2}\.json$/.test(f)).sort();
const daily = [];
for (const f of monthFiles) {
  const puzzles = JSON.parse(fs.readFileSync(path.join(dataDir, f), 'utf8')).puzzles;
  ok(Array.isArray(puzzles), f + ' has a puzzles array');
  for (const p of puzzles) { ok(p.date.slice(0, 7) + '.json' === f, p.id + ' is in the file for its month'); daily.push(p); }
}
const expectedDates = [];
for (let t = Date.parse(manifest.first + 'T12:00:00Z'); t <= Date.parse(manifest.last + 'T12:00:00Z'); t += 86400000) expectedDates.push(new Date(t).toISOString().slice(0, 10));
equal(manifest.dates, expectedDates, 'Manifest lists every day from first to last, once, in order');
equal(daily.map(p => p.date).sort(), expectedDates, 'Month files hold exactly one puzzle for each manifest date');

const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const practiceFor = Object.fromEntries(B.boards.map(p => [p.day, p]));
const step = /^(.+?)(?: ×(\d+))?: give (.+?), get (.+?)\. Now carrying (.+?)\.$/;
const amounts = text => Object.fromEntries(text.split(/ \+ |, /).map(part => { const [q, g] = part.split(' '); return [g, Number(q)]; }));
let routeTrades = 0;
for (const p of daily) {
  const label = 'daily ' + p.id;
  ok(p.id === p.date, label + ': id is its date');
  const day = weekdays[new Date(p.date + 'T12:00:00Z').getUTCDay()];
  ok(p.day === day && p.short === day.slice(0, 3), label + ': day label is ' + day);
  ok(p.difficulty === practiceFor[day].difficulty && p.template.startsWith(practiceFor[day].id + '-'), label + ': difficulty and template match ' + day);
  ok(typeof p.version === 'string' && p.version && Number.isSafeInteger(p.best), label + ': has the version and integer best the app requires');
  const b = checkPuzzle(p, label);
  routeTrades += p.line.length;

  // The walkthrough players see: each step names a stall, its repeat count, the goods moved and what is carried after.
  ok(p.solution.every(t => typeof t === 'string' && step.test(t)), label + ': every walkthrough step has the standard form');
  let state = M.start(b), names = [], textOk = true;
  for (const text of p.solution) {
    const [, name, times, give, get, carrying] = text.match(step);
    const stall = b.stalls.find(st => st.name === name), n = Number(times || 1);
    if (!stall) { textOk = false; break; }
    const gave = {}; stall.give.forEach(l => { gave[l.good] = l.qty * n; });
    if (!same(amounts(give), gave) || !same(amounts(get), { [stall.get.good]: stall.get.qty * n })) textOk = false;
    for (let i = 0; i < n; i++) { names.push(stall.id); if (!M.blocked(b, state, stall.id)) state = M.trade(b, state, stall.id); else textOk = false; }
    const held = {}; Object.keys(state.holdings).forEach(g => { if (g === 'fish' || state.holdings[g] > 0) held[g] = state.holdings[g]; });
    const said = amounts(carrying);
    if (!same(Object.keys(said).sort(), Object.keys(held).sort()) || Object.keys(held).some(g => said[g] !== held[g])) textOk = false;
  }
  ok(textOk, label + ': walkthrough amounts and "Now carrying" totals agree with the model');
  ok(same(names, p.line), label + ': walkthrough steps follow the stored route');
}

console.log(JSON.stringify({ checks, failures: 0, practiceBoards: B.boards.length, dailyPuzzles: daily.length,
  first: manifest.first, last: manifest.last, routeTradesReplayed: routeTrades }, null, 2));
