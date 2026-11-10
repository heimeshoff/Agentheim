// infrastructure-d060v: SGR mouse (click / wheel), hit-testing on the tabbed
// one-column layout, resize, and mouse-off on every exit path.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { reduce, initialState, selectedTicket } from '../tui/reducer.mjs';
import { tabRanges, actionBarRanges } from '../tui/render.mjs';
import { extractMouse, reduceMouse } from '../tui/mouse.mjs';
import { runBoard } from '../tui/shell.mjs';

const ESC = String.fromCharCode(27);
const sgr = (b, x, y, term = 'M') => `${ESC}[<${b};${x};${y}${term}`; // 1-based
const key = (k) => ({ type: 'key', key: k });
// 0-based cell -> mouse event via the real parser
const click = (x, y, b = 0) => extractMouse(sgr(b, x + 1, y + 1)).events[0];
const press = (s, ...ks) => ks.reduce((st, k) => reduce(st, key(k)).state, s);

function task(id, title, status, context, mtimeMs, dependsOn = []) {
  return { id, title, status, type: 'feature', context, path: `x/${id}.md`, mtimeMs, dependsOn, blocks: [] };
}
function tree(byBc) {
  return {
    root: '/x', layout: 'board', migrationPending: false, project: { name: 'Demo' }, locations: {}, warnings: [],
    contexts: Object.entries(byBc).map(([name, lifecycle]) => ({ name, lifecycle: { backlog: [], todo: [], doing: [], done: [], ...lifecycle } })),
  };
}
const fixture = () => tree({
  alpha: {
    backlog: [task('alpha-aaa', 'Alpha one', 'backlog', 'alpha', 30), task('alpha-b', 'Alpha two', 'backlog', 'alpha', 20)],
    todo: [task('alpha-t', 'Alpha todo', 'todo', 'alpha', 10)],
  },
  beta: { backlog: [task('beta-1', 'Beta one', 'backlog', 'beta', 5)] },
});
const init = (cols = 100, rows = 24) => initialState({ tree: fixture(), cols, rows });
const id = (s) => selectedTicket(s).id;

test('SGR parser: left press, release, right press, wheel, malformed and truncated reports', () => {
  assert.deepEqual(extractMouse(sgr(0, 5, 4)).events.map((e) => [e.kind, e.button, e.down, e.x, e.y]), [['button', 0, true, 4, 3]]);
  assert.equal(extractMouse(sgr(0, 5, 4, 'm')).events[0].down, false);
  assert.equal(extractMouse(sgr(2, 5, 4)).events[0].button, 2);
  assert.equal(extractMouse(sgr(64, 5, 4)).events[0].dir, 'up');
  assert.equal(extractMouse(sgr(65, 5, 4)).events[0].dir, 'down');
  for (const bad of [`${ESC}[<0;5`, `${ESC}[<0;5;`, `${ESC}[<0;5;4X`, `${ESC}[<`, `${ESC}[<0;1;2;3M`]) {
    const r = extractMouse(bad);
    assert.deepEqual(r.events, [], JSON.stringify(bad));
    assert.equal(r.rest, '', 'nothing leaks into keyboard text');
  }
  assert.equal(extractMouse(`j${sgr(0, 1, 1)}k`).rest, 'jk');
});

test('click on a card highlights it; click on the highlighted card toggles selection (two layouts)', () => {
  for (const [cols, rows] of [[100, 24], [60, 12]]) {
    let s = init(cols, rows); // rows: 3 alpha hdr, 4 alpha-aaa, 5 alpha-b, 6 beta hdr, 7 beta-1
    assert.equal(id(s), 'alpha-aaa');
    s = reduceMouse(s, click(10, 7)).state;
    assert.equal(id(s), 'beta-1');
    assert.deepEqual(s.selection, []);
    s = reduceMouse(s, click(10, 7)).state;
    assert.deepEqual(s.selection, ['beta-1']);
    s = reduceMouse(s, click(10, 7)).state;
    assert.deepEqual(s.selection, []);
    s = reduceMouse(s, click(10, 5)).state;
    assert.equal(id(s), 'alpha-b');
    const before = s;
    assert.equal(reduceMouse(s, click(10, 3)).state, before, 'BC header row is inert');
    assert.equal(reduceMouse(s, click(10, 9)).state, before, 'blank body row is inert');
  }
});

test('click on a card honours the scroll offset of a long tab', () => {
  const many = Array.from({ length: 30 }, (_, i) => task(`t-${i}`, `Todo ${i}`, 'todo', 'alpha', 1000 - i));
  let s = initialState({ tree: tree({ alpha: { todo: many } }), cols: 80, rows: 12 });
  s = press(s, 'right', ...Array(20).fill('down'));
  const scroll = s.scroll.todo;
  assert.ok(scroll > 0);
  s = reduceMouse(s, click(5, 3 + 2)).state; // second body row = line scroll+2
  assert.equal(id(s), `t-${scroll + 2 - 1}`); // minus the BC header line
});

test('click on a tab switches to it', () => {
  let s = init();
  const r = tabRanges(s, 100);
  s = reduceMouse(s, click(r[1].start + 1, 1)).state;
  assert.equal(s.col, 1);
  s = reduceMouse(s, click(r[3].start, 1)).state;
  assert.equal(s.col, 3);
  const same = reduceMouse(s, click(r[1].end + 1, 1)).state; // separator
  assert.equal(same.col, 3);
});

test('click on an action-bar button fires the same effect as its key', () => {
  const s = init();
  const bar = actionBarRanges(s, 100);
  const refine = bar.find((b) => b.verb === 'refine');
  assert.ok(refine);
  const viaMouse = reduceMouse(s, click(refine.start + 1, 23));
  const viaKey = reduce(s, key('refine'));
  assert.deepEqual(viaMouse, viaKey);
  assert.equal(viaMouse.effects[0].type, 'launch');
  const help = bar.find((b) => b.verb === 'help');
  assert.equal(reduceMouse(s, click(help.start, 23)).state.help, true);
});

test('wheel scrolls the active tab without moving the highlight; clamped at both ends', () => {
  const many = Array.from({ length: 30 }, (_, i) => task(`t-${i}`, `Todo ${i}`, 'todo', 'alpha', 1000 - i));
  let s = initialState({ tree: tree({ alpha: { todo: many } }), cols: 80, rows: 12 });
  s = press(s, 'right');
  const down = click(5, 5, 65);
  s = reduceMouse(s, down).state;
  assert.equal(s.scroll.todo, 3);
  assert.equal(id(s), 't-0');
  for (let i = 0; i < 30; i++) s = reduceMouse(s, down).state;
  assert.equal(s.scroll.todo, 31 - 7); // 31 lines (BC header + 30), 7 body rows
  for (let i = 0; i < 30; i++) s = reduceMouse(s, click(5, 5, 64)).state;
  assert.equal(s.scroll.todo, 0);
});

test('right-click press and release change nothing and throw nothing; no action is right-click-only', () => {
  const s = init();
  for (const [x, y] of [[10, 4], [10, 1], [90, 23]]) {
    for (const term of ['M', 'm']) {
      const ev = extractMouse(sgr(2, x + 1, y + 1, term)).events[0];
      const r = reduceMouse(s, ev);
      assert.equal(r.state, s);
      assert.deepEqual(r.effects, []);
    }
  }
  // left-click (cards, tabs, buttons) and the keyboard reach every action
  assert.equal(reduceMouse(s, click(10, 4)).state.selection.length, 1);
});

test('malformed mouse event objects are ignored; keyboard keeps working', () => {
  const s = init();
  for (const ev of [undefined, null, { type: 'mouse' }, { type: 'mouse', kind: 'button', down: true, button: 0, x: NaN, y: NaN }]) {
    assert.doesNotThrow(() => reduceMouse(s, ev));
  }
  assert.equal(extractMouse(`${ESC}[<0;5j`).rest, '', 'truncated report is swallowed');
  assert.equal(press(s, 'right').col, 1);
});

test('mouse is inert while capturing input or showing help', () => {
  const cap = press(init(), 'capture');
  assert.equal(reduceMouse(cap, click(10, 5)).state, cap);
  const help = press(init(), 'help');
  assert.equal(reduceMouse(help, click(10, 5)).state, help);
  assert.equal(reduceMouse(help, click(10, 5, 65)).state, help);
});

test('resize re-lays-out at the new size and keeps the highlight on the same card', () => {
  let s = press(init(100, 24), 'down');
  assert.equal(id(s), 'alpha-b');
  s = reduce(s, { type: 'resize', cols: 50, rows: 8 }).state;
  assert.deepEqual(s.size, { cols: 50, rows: 8 });
  assert.equal(id(s), 'alpha-b');
});

function fakeTty() {
  const stdin = new EventEmitter();
  stdin.setRawMode = (v) => { stdin.raw = v; };
  stdin.resume = () => {};
  stdin.pause = () => {};
  const stdout = new EventEmitter();
  stdout.columns = 80; stdout.rows = 24; stdout.buf = '';
  stdout.write = (s) => { stdout.buf += s; return true; };
  return { stdin, stdout, proc: new EventEmitter() };
}
const noWatch = () => ({ close() {} });
const ON = ESC + '[?1000h' + ESC + '[?1006h';
const OFF = ESC + '[?1006l' + ESC + '[?1000l';
const run = (t) => runBoard({ root: '/x', ...t, buildTree: fixture, watch: noWatch, env: {} });

test('shell enables mouse reporting on entry and disables it on q, Ctrl-C, uncaught error', async () => {
  for (const exit of [(t) => t.stdin.emit('data', 'q'), (t) => t.stdin.emit('data', '\u0003'), (t) => t.proc.emit('uncaughtException', new Error('boom'))]) {
    const t = fakeTty();
    const p = run(t);
    assert.ok(t.stdout.buf.includes(ON));
    exit(t);
    await p.catch(() => {});
    assert.ok(t.stdout.buf.endsWith(OFF + ESC + '[?25h' + ESC + '[?1049l'));
  }
});

test('shell routes SGR clicks to the reducer and survives garbage mixed with keys', async () => {
  const t = fakeTty();
  const p = run(t);
  const plain = (s) => s.replace(/\x1b\[[0-9;?<]*[A-Za-z]/g, '');
  t.stdin.emit('data', sgr(0, 3, 6)); // alpha-b row (y=5 0-based)
  t.stdin.emit('data', sgr(0, 3, 6)); // toggles selection
  assert.match(plain(t.stdout.buf.split(ESC + '[H').pop()), /\[\*\]/);
  t.stdin.emit('data', `${ESC}[<0;5`); // truncated
  t.stdin.emit('data', 'q');
  await p;
});
