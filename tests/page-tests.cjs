'use strict';
/* Keyboard focus and screen-reader messages, checked on the real index.html and js/ files.
   Run with: node tests/page-tests.cjs
   A small stand-in plays the browser, so this needs only Node. The leaderboard is off, or answered by a fake; no route is printed. */
const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
let checks = 0;
function ok(c, message) { checks++; assert.ok(c, message); }
function equal(a, b, message) { checks++; assert.deepEqual(a, b, message); }

/* ---------- The stand-in browser: only the parts this page uses ---------- */

class El {
  constructor(page, tag) { Object.assign(this, { page, tag, kids: [], parent: null, attrs: {}, on: {}, dataset: {}, style: { setProperty() {} } }); }
  get children() { return this.kids.filter(k => k instanceof El); }
  get all() { return this.children.flatMap(k => [k, ...k.all]); }
  get path() { return this.parent ? [this, ...this.parent.path] : [this]; }
  append(...kids) { kids.forEach(k => { if (k instanceof El) { k.remove(); k.parent = this; } this.kids.push(k); }); }
  appendChild(kid) { this.append(kid); }
  remove() { if (this.parent) { this.page.blur(this); this.parent.kids = this.parent.kids.filter(k => k !== this); this.parent = null; } }
  replaceChildren(...kids) { this.children.forEach(k => k.remove()); this.kids = []; this.append(...kids); }
  querySelector(css) { return this.all.find(n => n.className.split(' ').includes(css.slice(1))); }
  get isConnected() { return this.path.includes(this.page.root); }
  contains(node) { return !!node && node.path.includes(this); }
  get textContent() { return this.kids.map(k => k instanceof El ? k.textContent : k).join(''); }
  set textContent(text) { this.replaceChildren(String(text)); }
  setAttribute(name, value) { this.attrs[name] = String(value); }
  removeAttribute(name) { delete this.attrs[name]; }
  getAttribute(name) { return name in this.attrs ? this.attrs[name] : null; }
  get classList() {
    const set = (name, on) => { this.className = this.className.split(' ').filter(c => c && c !== name).concat(on ? name : []).join(' '); };
    return { add: name => set(name, true), remove: name => set(name, false), toggle: set };
  }
  addEventListener(type, fn) { (this.on[type] = this.on[type] || []).push(fn); }
  fire(type) { (this.on[type] || []).forEach(fn => fn.call(this, { preventDefault() {} })); }
  get shown() { return this.path.includes(this.page.root) && !this.path.some(n => n.hidden); }
  focus() {
    const takesFocus = /^(a|button|input|select|summary)$/.test(this.tag) || this.tabIndex !== undefined || this.attrs.tabindex;
    if (takesFocus && this.shown && !this.disabled) this.page.focused = this;
  }
}
for (const [prop, name] of [['id', 'id'], ['className', 'class']])
  Object.defineProperty(El.prototype, prop, { get() { return this.attrs[name] || ''; }, set(v) { this.attrs[name] = v; } });
for (const flag of ['hidden', 'disabled'])
  Object.defineProperty(El.prototype, flag, { get() { return flag in this.attrs; }, set(on) { if (on) { this.attrs[flag] = ''; this.page.blur(this); } else delete this.attrs[flag]; } });

function build(page, html) {
  let at = page.root = new El(page, '#document');
  for (const [, close, tag, attrs, text] of html.replace(/<!.*?>/g, '').matchAll(/<(\/?)(\w+)([^>]*)>|([^<]+)/g)) {
    if (text) { at.append(text); continue; }
    if (close) { at = at.parent; continue; }
    const node = new El(page, tag); at.append(node);
    for (const [, name, value] of attrs.matchAll(/([\w-]+)(?:="([^"]*)")?/g)) node.setAttribute(name, value || '');
    if (!/^(meta|link|img|br)$/.test(tag)) at = node;
  }
}

const BOARD = 'https://leaderboard.test';

/* Opens the page at a moment in time. `network(url)` may throw (offline) or return a promise to wait for (slow).
   `board(path)` turns the leaderboard on and gives its replies; nothing leaves this file. */
async function visit({ at, query = '', storage = true, saved = new Map(), network = () => {}, board }) {
  const page = { focused: null, network }, html = read('index.html'), timers = new Map();
  let now = Date.parse(at), timerId = 0;
  // A browser drops focus to <body> when the focused element is removed, hidden or disabled.
  page.blur = node => { if (page.focused && page.focused.path.includes(node)) page.focused = null; };
  build(page, html);
  const $ = page.$ = id => page.root.all.find(n => n.id === id);

  const urls = ['https://market.test/' + query], location = {}, listeners = new El(page, 'window');
  let entry = 0;
  const go = i => { entry = i; const url = new URL(urls[i]); location.href = url.href; location.search = url.search; };
  const push = url => { urls.splice(entry + 1, urls.length, url); go(entry + 1); };
  go(0);

  const later = (fn, ms, every) => { timers.set(++timerId, { fn, due: now + ms, every }); return timerId; };
  const settle = () => new Promise(setImmediate);
  // Runs the page's own clock forward, firing its timers in order.
  page.wait = async ms => {
    for (const end = now + ms; ; ) {
      await settle();
      const next = Array.from(timers).filter(([, t]) => t.due <= end).sort((a, b) => a[1].due - b[1].due)[0];
      if (!next) { now = end; return; }
      const [id, t] = next; now = t.due;
      if (t.every) t.due += t.every; else timers.delete(id);
      t.fn();
    }
  };

  const window = { crypto: require('crypto').webcrypto,
    location, URL, URLSearchParams, navigator: {},
    document: {
      title: '', hidden: false, documentElement: page.root.children[0], getElementById: $, addEventListener: (type, fn) => listeners.addEventListener(type, fn),
      createElement: tag => new El(page, tag), createElementNS: (ns, tag) => new El(page, tag),
      querySelector: () => board ? { content: BOARD } : null, // asked only for the leaderboard's address; without one the page leaves it off
      get activeElement() { return page.focused; }
    },
    Date: class extends Date { constructor(...a) { super(...(a.length ? a : [now])); } },
    setTimeout: (fn, ms) => later(fn, ms), setInterval: (fn, ms) => later(fn, ms, ms), clearTimeout: id => timers.delete(id),
    localStorage: storage ? { getItem: k => saved.has(k) ? saved.get(k) : null, setItem: (k, v) => saved.set(k, v) } : {},
    fetch: async url => {
      if (url.startsWith(BOARD)) return board(url.slice(BOARD.length));
      const reply = await page.network(url);
      return { ok: true, json: async () => reply && reply.fixture || JSON.parse(read(url)) }; },
    history: { pushState: (state, title, url) => push(url) },
    addEventListener: (type, fn) => listeners.addEventListener(type, fn)
  };
  window.window = window.self = window;

  page.press = async node => {
    node.focus(); assert.ok(page.focused === node, 'Cannot press a control that cannot take focus');
    node.fire('click'); await page.wait(100);
  };
  page.resume = async at => {
    const delta = Date.parse(at) - now;
    timers.forEach(t => { t.due += delta; });
    now += delta; listeners.fire('visibilitychange'); await page.wait(100);
  };
  page.back = async () => { go(entry - 1); listeners.fire('popstate'); await page.wait(100); };
  // Following a #fragment link adds a history entry, fires popstate and focuses the target.
  page.skip = async () => {
    const target = page.root.querySelector('.skip-link').getAttribute('href');
    push(new URL(target, location.href).href); listeners.fire('popstate'); $(target.slice(1)).focus(); await page.wait(100);
  };
  page.day = i => $('days').children[i];
  page.stall = ready => $('stalls').children.find(s => !s.getAttribute('aria-disabled') === ready);
  page.at = () => page.focused ? page.focused.id : 'nowhere';
  page.title = () => window.document.title;
  page.said = () => $('announce').textContent;
  page.market = () => $('puzzle-heading').textContent;
  page.trades = () => $('log-count').textContent;

  vm.createContext(window);
  for (const [, src] of html.matchAll(/<script src="([^"]+)"/g)) vm.runInContext(read(src), window, { filename: src });
  await page.wait(100);
  return page;
}
const offline = pattern => url => { if (pattern.test(url)) throw new Error('offline'); };
function slow(pattern) { let arrive; const wait = new Promise(r => { arrive = r; }); return { network: url => pattern.test(url) ? wait : null, arrive }; }

(async () => {
  // Wednesday in Chicago, at noon and a minute before midnight.
  const noon = '2026-10-28T17:00:00Z', late = '2026-10-29T04:59:00Z', wednesday = 'Wednesday, Oct 28, 2026';
  let page, link;

  /* ---------- The skip link moves focus and leaves the market alone ---------- */

  link = slow(/manifest/);
  page = await visit({ at: noon, network: link.network });
  await page.skip(); link.arrive(); await page.wait(100);
  ok(page.$('play-area').shown && !page.$('unavailable').shown, 'Skipping before the schedule has loaded still opens today’s market');
  equal(page.at(), 'market', 'The skip link lands on the market');

  page = await visit({ at: noon, query: '?practice=mon', storage: false });
  await page.press(page.stall(true)); await page.skip();
  equal(page.trades(), '1', 'Skipping keeps a game that this browser cannot save');

  page = await visit({ at: late });
  await page.press(page.stall(true)); await page.wait(120000);
  ok(page.$('new-market').shown, 'The new market is offered after midnight');
  await page.skip();
  equal([page.market(), page.trades()], [wednesday, '1'], 'Skipping after midnight stays in the game being played');

  page = await visit({ at: noon, query: '?practice=mon' });
  await page.press(page.day(1)); await page.skip(); await page.back();
  equal(page.market(), 'Tuesday practice', 'Back over the skip link stays in the same market');
  await page.back();
  equal([page.market(), page.at()], ['Monday practice', 'puzzle-heading'], 'Back to another market opens it and moves focus there');

  /* ---------- A market that cannot be opened says so ---------- */

  for (const [when, options, reason] of [
    ['the schedule does not load', { network: offline(/manifest/) }, /^This market could not be opened\. Try again/],
    ['the month does not load', { network: offline(/2026-10/) }, /^This market could not be opened\. Try again/],
    ['the link is to a later date', { query: '?puzzle=2026-10-30' }, /^That market has not opened yet\./],
    ['the link is to no such practice market', { query: '?practice=noon' }, /^That practice market does not exist\./]
  ]) {
    page = await visit(Object.assign({ at: noon }, options));
    ok(page.$('unavailable').shown && reason.test(page.$('unavailable-message').textContent), 'The page gives the reason when ' + when);
    equal(page.said(), page.$('unavailable-message').textContent, 'The reason is announced when ' + when);
    equal([page.title(), page.at()], ['Market Day · Market unavailable', 'nowhere'], 'The title says so, and focus is left alone, when ' + when);
  }

  page = await visit({ at: noon, query: '?practice=mon', network: offline(/2026-10/) });
  await page.press(page.$('today'));
  equal([page.at(), page.title()], ['unavailable-heading', 'Market Day · Market unavailable'], 'Choosing a market that fails moves focus to the message and renames the page');

  page = await visit({ at: noon, query: '?puzzle=2026-10-30' });
  await page.press(page.$('practice')); await page.back();
  equal([page.market(), page.at()], [wednesday, 'puzzle-heading'], 'Back to a link that cannot open shows today’s market');
  ok(page.$('toast').shown, 'Back to a link that cannot open shows the reason');
  equal([page.$('toast').textContent, page.said()], Array(2).fill('That market has not opened yet.'), 'That reason is on screen and announced');

  /* ---------- Rebuilding the day buttons keeps keyboard focus ---------- */

  page = await visit({ at: late });
  page.day(1).focus();
  const before = page.focused; await page.wait(120000);
  ok(page.focused === page.day(1) && page.focused !== before, 'Focus stays on Tuesday when the day changes');

  page = await visit({ at: '2026-11-02T05:59:00Z' }); // Sunday, a minute before midnight
  page.day(6).focus(); await page.wait(120000);
  ok(page.day(6).disabled && page.focused === page.day(0), 'In a new week, focus moves from Sunday to the day that is open');

  page = await visit({ at: late });
  page.day(1).focus(); page.network = offline(/manifest/); await page.wait(60100);
  ok(page.focused === page.day(1) && !page.day(3).disabled, 'Failed refresh preserves schedule and focus');
  ok(!page.$('new-market').shown && !/new market/i.test(page.said()), 'Failed refresh makes no announcement');
  page.network = () => {}; await page.wait(30100);
  ok(page.$('new-market').shown && /new market/i.test(page.said()), 'A successful retry confirms availability');

  page = await visit({ at: late });
  const schedule = JSON.parse(read('data/manifest.json'));
  page.network = () => ({ fixture: { ...schedule, dates: [] } });
  page.day(2).focus(); await page.wait(60100);
  ok(page.focused === page.day(2) && !page.$('new-market').shown, 'Malformed refresh preserves focus without an offer');

  // An old response must not overwrite a newer week or announce a stale date.
  page = await visit({ at: late });
  link = slow(/manifest/);
  page.network = async url => {
    await link.network(url);
    return { fixture: { ...schedule, dates: [schedule.first], last: schedule.first } };
  };
  await page.wait(60100); page.network = () => {};
  await page.resume('2026-11-02T18:00:00Z');
  await page.press(page.$('today')); link.arrive(); await page.wait(100);
  await page.press(page.$('archive'));
  ok(!page.day(0).disabled && !page.$('new-market').shown, 'Newest schedule wins');

  // Last published Sunday ends at Chicago midnight. No puzzle fetch or reopening.
  const end = '2027-04-05T04:59:30Z';
  page = await visit({ at: end, storage: false });
  await page.press(page.stall(true));
  const heading = page.$('puzzle-heading'), requests = [];
  page.network = url => requests.push(url);
  page.day(6).focus(); await page.wait(29799);
  ok(!page.day(6).disabled && !page.$('new-market').shown, 'Sunday remains available just before midnight');
  await page.wait(101);
  equal(requests, ['data/manifest.json'], 'Only the schedule is refreshed');
  ok(!page.$('new-market').shown && !/new market/i.test(page.said()), 'No offer beyond the schedule');
  ok(page.$('days').children.every(b => b.disabled && /unavailable/.test(b.getAttribute('aria-description'))),
    'Unpublished dates do not promise to open');
  equal(page.at(), 'today', 'No open date in the new week');
  ok(heading === page.$('puzzle-heading') && page.trades() === '1', 'Unsaved game is untouched');
  await page.press(page.$('today'));
  ok(/not been posted/.test(page.said()), 'Today explains the gap');
  await page.press(page.$('retry'));
  ok(/not been posted/.test(page.said()) && !page.$('new-market').shown, 'Retry respects the boundary');

  page = await visit({ at: noon, network: offline(/manifest/) });
  page.network = () => {};
  await page.press(page.$('retry'));
  equal(page.market(), wednesday, 'Retry recovers from an initial failure');

  page = await visit({ at: noon, network: offline(/manifest/) });
  link = slow(/manifest/); page.network = link.network;
  await page.press(page.$('retry')); await page.press(page.$('practice'));
  await page.press(page.stall(true));
  const practiceHeading = page.$('puzzle-heading');
  link.arrive(); await page.wait(100);
  ok(practiceHeading === page.$('puzzle-heading') && page.trades() === '1', 'Late retry cannot reopen a game');

  // Resume next Thursday. Tuesday's old column now belongs to a different date.
  page = await visit({ at: noon });
  page.day(1).focus(); await page.resume('2026-11-05T18:00:00Z');
  ok(page.focused === page.day(3), 'A missing date falls back to the latest open date');
  await page.press(page.$('today'));
  ok(!page.$('new-market').shown, 'Opening today dismisses the offer');

  page = await visit({ at: late });
  link = slow(/manifest/); page.network = link.network;
  await page.wait(60100);
  ok(!page.$('new-market').shown, 'Wait for confirmation before announcing');
  await page.press(page.$('today')); link.arrive(); await page.wait(100);
  ok(!page.$('new-market').shown && !/new market/i.test(page.said()), 'No redundant offer after choosing today');



  link = slow(/manifest/);
  page = await visit({ at: noon, network: link.network });
  await page.press(page.$('practice')); page.day(2).focus(); link.arrive(); await page.wait(100);
  ok(page.focused && page.focused === page.day(2), 'Focus stays on a practice day when the schedule arrives late');

  link = slow(/2026-10/);
  page = await visit({ at: noon, query: '?practice=mon', network: link.network });
  await page.press(page.$('today')); await page.press(page.day(1));
  ok(page.$('loading').shown && page.focused === page.day(1), 'Focus stays on the chosen day while its market loads');
  link.arrive(); await page.wait(100);
  equal([page.market(), page.at()], ['Tuesday, Oct 27, 2026', 'puzzle-heading'], 'Focus moves to the market once it is open');

  /* ---------- The leaderboard form, with faked replies ---------- */

  const reply = (ok, data) => ({ ok, json: async () => data });
  const standings = { date: '2026-10-28', count: 1, entries: [], you: { rank: 1 } };
  let answer, posts = 0;
  page = await visit({ at: noon, board: path => {
    if (path !== '/submit') return reply(true, { ...standings, count: 0 });
    posts++; return new Promise(r => { answer = r; });
  } });
  await page.press(page.$('close'));
  const form = page.root.all.find(n => n.className === 'post-form'), post = form.querySelector('.primary'), nickname = page.$('leaderboard-name');
  nickname.value = '<>'; nickname.focus(); form.fire('submit'); await page.wait(100);
  const problem = page.$('leaderboard-name-error');
  ok(problem.shown && problem.getAttribute('role') === 'alert' && posts === 0, 'A nickname that breaks the rules is announced and not posted');
  nickname.value = 'Tester'; post.focus(); form.fire('submit'); await page.wait(100); form.fire('submit'); await page.wait(100);
  ok(posts === 1 && page.focused === post, 'While posting, focus stays on the button and a second press is ignored');
  answer(reply(false, { error: 'Try again.' })); await page.wait(100);
  ok(page.focused === post && !post.getAttribute('aria-disabled'), 'After a failed post, focus is still on the button, ready to try again');
  form.fire('submit'); await page.wait(100); answer(reply(true, standings)); await page.wait(100);
  equal([posts, form.isConnected, page.at()], [2, false, 'leaderboard-heading'], 'After posting, focus moves to the Leaderboard heading');

  /* ---------- Practice ladder ---------- */
  page = await visit({ at: noon, query: '?practice=mon', network: offline(/manifest/),
    board: () => { throw new Error('Practice must not contact the leaderboard'); } });
  ok(page.$('ladder').shown && page.day(0).getAttribute('aria-current'), 'Weekday practice still opens first');
  await page.press(page.$('lesson-1'));
  equal([page.market(), page.at()], ['Lesson 1 · Fresh Bread', 'puzzle-heading'], 'Opening a lesson focuses its heading');
  ok(!page.$('result').shown && page.$('lesson-1').getAttribute('aria-current'), 'The route stays hidden while playing');
  await page.press(page.$('stall-baker'));
  await page.press(page.day(0));
  equal(page.trades(), '0', 'Monday has a separate trade log');
  await page.back();
  equal(page.trades(), '1', 'Back restores the lesson');
  await page.press(page.$('stall-cook'));
  await page.press(page.$('close'));
  equal(page.at(), 'result-heading', 'Closing moves to the result');
  ok(page.$('share-text').textContent.includes('?practice=lesson-1'), 'Share link goes to the same lesson');
  ok(page.$('result').querySelector('.solution').textContent.includes('why it works'), 'Explanation is available after closing');
  ok(page.$('lesson-1').getAttribute('aria-label').includes('perfect'), 'Perfect result is announced in the picker');
  await page.press(page.$('result').querySelector('.next-lesson'));
  equal([page.market(), page.at(), page.trades()], ['Lesson 2 · Salt Again', 'puzzle-heading', '0'], 'Next lesson starts fresh');
  await page.back();
  ok(page.$('result').shown, 'Back restores the closed lesson');
  await page.press(page.$('today'));
  ok(!page.$('ladder').shown, 'Daily markets stay separate');

  const shared = new Map();
  page = await visit({ at: noon, saved: shared });
  await page.press(page.$('practice'));
  ok(page.focused === page.day(0), 'Practice starts keyboard navigation at the weekday choices');
  await page.press(page.$('lesson-1'));
  const stale = await visit({ at: noon, saved: shared, query: '?practice=lesson-1' });
  const direct = await visit({ at: noon, saved: shared, query: '?practice=lesson-1' });
  const other = await visit({ at: noon, saved: shared, query: '?practice=lesson-2' });
  await page.press(page.$('close'));
  await other.press(other.stall(true));
  page = await visit({ at: noon, saved: shared, query: '?practice=lesson-2' });
  ok(page.$('lesson-1').getAttribute('aria-label').includes('completed'), 'Trading in another tab keeps previous lesson results');

  await stale.press(stale.stall(true));
  page = await visit({ at: noon, saved: shared, query: '?practice=lesson-1' });
  ok(page.$('lesson-1').getAttribute('aria-label').includes('completed'), 'A trade in a stale tab keeps the same lesson completed');
  await page.press(page.$('close'));
  ok(page.$('result').textContent.includes('Your first result: 3 fish.'), 'The first score survives a different trade and reload');
  await direct.press(direct.$('close'));
  ok(direct.$('result').textContent.includes('This attempt is a replay'), 'Closing directly in another tab also counts as a replay');

  /* ---------- Already right before these fixes: keep it that way ---------- */

  page = await visit({ at: noon, query: '?practice=mon' });
  const stall = page.stall(true).id;
  await page.press(page.stall(true));
  equal(page.at(), stall, 'A trade keeps focus on its stall');
  ok(/^Gave .+ for .+\. Now carrying .+\.$/.test(page.said()), 'A trade is announced');
  await page.press(page.stall(false));
  ok(/^(Need|Basket full|Sold out)/.test(page.said()), 'A stall that cannot trade says why');
  await page.press(page.$('undo'));
  equal([page.at(), /^Undid the last trade/.test(page.said())], ['reset', true], 'Undoing the only trade moves focus to Reset and is announced');
  await page.press(page.$('reset'));
  equal([page.at(), page.said()], ['puzzle-heading', 'Market reset.'], 'Reset moves focus to the market and is announced');
  await page.press(page.$('close'));
  equal([page.at(), /^Market closed\. \d+ of \d+ fish\.$/.test(page.said())], ['result-heading', true], 'Closing moves focus to the result and is announced');

  console.log(JSON.stringify({ checks, failures: 0 }, null, 2));
})().catch(error => { console.error(error); process.exitCode = 1; });
