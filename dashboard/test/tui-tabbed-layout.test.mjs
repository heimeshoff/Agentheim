// infrastructure-sbk04: tab bar over one full-width column of one-row cards, BC
// filter (b), dependency rule, context-sensitive action bar, Unicode-aware widths.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reduce, initialState, selectedTicket, visibleTickets } from '../tui/reducer.mjs';
import { render, tabRanges, actionBarRanges, actionVerbs } from '../tui/render.mjs';
import { decodeKeys } from '../tui/shell.mjs';
import { cellWidth, truncateCells, columnMetrics, CHAIN } from '../tui/layout.mjs';
import { needsText } from '../tui/dependencies.mjs';

const ESC = String.fromCharCode(27);
const SGR_G = new RegExp(ESC + '\\[[0-9;]*m', 'g');
const COLOUR_SGR = new RegExp(ESC + '\\[(?:[0-9;]*;)?(?:3[0-7]|9[0-7]|4[0-7]|10[0-7]|38|48)(?:;[0-9;]*)?m');
const key = (k) => ({ type: 'key', key: k });
const press = (s, ...ks) => ks.reduce((st, k) => reduce(st, key(k)).state, s);
const strip = (ls) => ls.map((l) => l.replace(SGR_G, ''));

function task(id, title, status, context, mtimeMs, dependsOn = [], type = 'feature') {
  return { id, title, status, type, context, path: `x/${id}.md`, mtimeMs, dependsOn, blocks: [] };
}
function tree(byBc) {
  return {
    root: '/x', layout: 'board', migrationPending: false, project: { name: 'Demo' }, locations: {}, warnings: [],
    contexts: Object.entries(byBc).map(([name, lifecycle]) => ({ name, lifecycle: { backlog: [], todo: [], doing: [], done: [], ...lifecycle } })),
  };
}
const fixture = () => tree({
  alpha: {
    backlog: [task('alpha-aaa', 'Alpha backlog card', 'backlog', 'alpha', 30, [], 'refactor'), task('alpha-b', 'Another', 'backlog', 'alpha', 20, ['beta-done', 'gone-1'], 'bug')],
    todo: [task('alpha-t', 'Alpha todo', 'todo', 'alpha', 10, ['beta-done'])],
    done: [task('alpha-d', 'Alpha done', 'done', 'alpha', 1)],
  },
  beta: {
    backlog: [task('beta-1', 'Beta backlog', 'backlog', 'beta', 5)],
    todo: [task('beta-t', 'Beta todo (blocked)', 'todo', 'beta', 9, ['alpha-t'])],
    done: [task('beta-done', 'Beta done', 'done', 'beta', 2)],
  },
});
const init = (cols = 100, rows = 24) => initialState({ tree: fixture(), cols, rows });

test('line 1 is the title, line 2 the tab bar listing every column with its count; the active tab is reverse video', () => {
  const raw = render(init(), { cols: 100, rows: 24, color: false });
  const o = strip(raw);
  assert.match(o[0], /^ agentheim · Demo +BC: all \(b\) $/);
  assert.equal(o[1].trimEnd(), 'Backlog 3 │ Todo 2 │ Doing 0 │ Done 2');
  assert.match(o[2], /^─+$/);
  assert.ok(raw[1].includes(ESC + '[7') && raw[1].indexOf(ESC + '[7') < raw[1].indexOf('Todo'), 'Backlog (active) is reverse video');
  const todoActive = render(press(init(), 'right'), { cols: 100, rows: 24, color: false });
  assert.match(todoActive[1], new RegExp(ESC + '\\[7[;0-9]*mTodo 2'));
});

test('Left/Right switch tabs; each tab keeps its own highlighted row and scroll', () => {
  const many = Array.from({ length: 30 }, (_, i) => task(`t-${i}`, `Todo ${i}`, 'todo', 'alpha', 1000 - i));
  let s = initialState({ tree: tree({ alpha: { backlog: [task('b-1', 'B1', 'backlog', 'alpha', 9), task('b-2', 'B2', 'backlog', 'alpha', 8)], todo: many } }), cols: 80, rows: 12 });
  s = press(s, 'down'); // backlog row 1
  s = press(s, 'right', ...Array(20).fill('down')); // todo row 20, scrolled
  const todoScroll = s.scroll.todo;
  assert.ok(todoScroll > 0);
  s = press(s, 'left');
  assert.equal(s.col, 0);
  assert.equal(selectedTicket(s).id, 'b-2');
  s = press(s, 'right');
  assert.equal(selectedTicket(s).id, 't-20');
  assert.equal(s.scroll.todo, todoScroll);
  assert.equal(press(s, 'left', 'left').col, 0, 'clamps at the first tab');
});

test('only the active tab renders: one row per card with checkbox, mark, id, type, title in order, id and type aligned', () => {
  const o = strip(render(init(), { cols: 100, rows: 24, color: false }));
  assert.ok(!o.join('\n').includes('Alpha todo'), 'other tabs are not rendered');
  const cards = o.filter((l) => l.startsWith('['));
  assert.equal(cards.length, 3);
  assert.match(cards[0], /^\[ \]  alpha-aaa {1,}refactor {2}Alpha backlog card/);
  assert.match(cards[1], /^\[ \]! alpha-b {3,}bug {2,}Another/);
  const idCol = cards.map((l) => l.indexOf('  ', 5));
  const typeCol = cards.map((l) => /feature|refactor|bug/.exec(l.slice(5)).index);
  assert.equal(new Set(typeCol).size, 1, 'type column is aligned');
  assert.ok(idCol.every((x) => x > 5));
  // BC header lines group the cards, one per BC
  assert.deepEqual(o.filter((l) => /^(alpha|beta) +$/.test(l)).map((l) => l.trim()), ['alpha', 'beta']);
});

test('a long title is truncated with an ellipsis and a card never spans more than one line', () => {
  const long = 'Word '.repeat(60);
  const s = initialState({ tree: tree({ alpha: { backlog: [task('a-1', long, 'backlog', 'alpha', 9, ['x'])] } }), cols: 70, rows: 14 });
  const o = strip(render(s, { cols: 70, rows: 14, color: false }));
  assert.equal(o.filter((l) => l.startsWith('[')).length, 1);
  const row = o.find((l) => l.startsWith('['));
  assert.match(row, /Word.*… +⛓ 1 $/);
  assert.equal(cellWidth(row), 70);
});

test('a card with N depends_on ids shows the chain glyph and N at its right edge; none shows nothing', () => {
  const o = strip(render(init(), { cols: 100, rows: 24, color: false }));
  const row = (id) => o.find((l) => l.startsWith('[') && l.includes(id));
  assert.match(row('alpha-b'), new RegExp(`${CHAIN} 2 $`));
  assert.doesNotMatch(row('alpha-aaa'), new RegExp(CHAIN));
  assert.doesNotMatch(row('beta-1'), new RegExp(CHAIN));
});

test('the dependency rule lists the highlighted card dependencies: done id with a check, open id plain, dangling id as missing', () => {
  const s = press(init(), 'down'); // alpha-b depends on beta-done (done) and gone-1 (dangling)
  assert.equal(selectedTicket(s).id, 'alpha-b');
  const o = strip(render(s, { cols: 100, rows: 24, color: false }));
  const rule = o[o.length - 2];
  assert.match(rule, /^── ▲ needs: ✓ beta-done {2}\? gone-1 \(missing\) ─+$/);
  assert.equal(cellWidth(rule), 100);
  const todo = press(init(), 'right', 'down'); // beta-t needs alpha-t, which is not done
  assert.equal(selectedTicket(todo).id, 'beta-t');
  assert.match(strip(render(todo, { cols: 100, rows: 24, color: false })).at(-2), /▲ needs: alpha-t /);
  assert.match(strip(render(init(), { cols: 100, rows: 24, color: false })).at(-2), /^─+$/, 'plain rule without dependencies');
  assert.equal(needsText({ dependsOn: [] }, []), '');
});

test('the action bar lists only the verbs eligibleFor allows, then ? help', () => {
  const foot = (s) => strip(render(s, { cols: 100, rows: 24, color: false })).at(-1).trim();
  assert.equal(foot(init()), '[Refine] [Promote] ? help');
  const ready = press(init(), 'right', 'down', 'up'); // alpha-t: ready todo (its dependency is done)
  assert.equal(selectedTicket(ready).id, 'alpha-t');
  assert.equal(foot(ready), '[Work] ? help');
  const blocked = press(init(), 'right', 'down'); // beta-t is blocked: not ready
  assert.equal(foot(blocked), '? help');
  const done = press(init(), 'right', 'right', 'right');
  assert.equal(foot(done), '? help');
  assert.deepEqual(actionVerbs(init()).map((v) => v.verb), ['refine', 'promote']);
  // right-aligned within the line, and exposed as cell ranges for hit-testing
  const line = strip(render(init(), { cols: 100, rows: 24, color: false })).at(-1);
  const ranges = actionBarRanges(init(), 100);
  assert.deepEqual(ranges.map((r) => r.verb), ['refine', 'promote', 'help']);
  for (const r of ranges) assert.equal(cellWidth(line.slice(r.start, r.end)) > 0, true);
  assert.equal(line.slice(ranges[0].start, ranges[0].end), '[Refine]');
  assert.equal(line.slice(ranges[2].start, ranges[2].end), '? help');
});

test('with a selection the action bar follows the selection, and the count line still takes over the footer', () => {
  const s = press(init(), 'right', 'down', 'space'); // beta-t selected (blocked)
  const foot = strip(render(s, { cols: 100, rows: 24, color: false })).at(-1);
  assert.match(foot, /1 selected/);
  assert.deepEqual(actionVerbs(s).map((v) => v.verb), []);
});

test('tab ranges expose each tab cell range on line 2', () => {
  const ranges = tabRanges(init(), 100);
  const bar = strip(render(init(), { cols: 100, rows: 24, color: false }))[1];
  assert.deepEqual(ranges.map((r) => r.name), ['backlog', 'todo', 'doing', 'done']);
  assert.equal(bar.slice(ranges[0].start, ranges[0].end), 'Backlog 3');
  assert.equal(bar.slice(ranges[3].start, ranges[3].end), 'Done 2');
});

test('b cycles the BC filter all -> each BC alphabetically -> all; title, body and tab counts follow it; selection survives', () => {
  let s = press(init(), 'space'); // select alpha-aaa
  assert.deepEqual(s.selection, ['alpha-aaa']);
  const title = (st) => strip(render(st, { cols: 100, rows: 24, color: false }))[0];
  assert.match(title(s), /BC: all \(b\)/);
  s = press(s, 'filter');
  assert.equal(s.bc, 'alpha');
  assert.match(title(s), /BC: alpha \(b\)/);
  let o = strip(render(s, { cols: 100, rows: 24, color: false }));
  assert.equal(o[1].trimEnd(), 'Backlog 2 │ Todo 1 │ Doing 0 │ Done 1');
  assert.ok(!o.join('\n').includes('beta-1'));
  s = press(s, 'filter');
  assert.equal(s.bc, 'beta');
  o = strip(render(s, { cols: 100, rows: 24, color: false }));
  assert.equal(o[1].trimEnd(), 'Backlog 1 │ Todo 1 │ Doing 0 │ Done 1');
  assert.deepEqual(s.selection, ['alpha-aaa'], 'a hidden selected card stays selected');
  assert.match(o.at(-1), /1 selected/, 'and still counts');
  assert.equal(selectedTicket(s).id, 'beta-1');
  s = press(s, 'filter');
  assert.equal(s.bc, null);
  assert.match(title(s), /BC: all \(b\)/);
  assert.equal(visibleTickets(s, 'backlog').length, 3);
});

test('the filter keeps the highlight on the same card when it is still visible, and a vanished BC drops the filter on refresh', () => {
  let s = press(init(), 'right', 'down'); // beta-t
  s = press(s, 'filter', 'filter'); // beta
  assert.equal(selectedTicket(s).id, 'beta-t');
  const t2 = fixture();
  t2.contexts = t2.contexts.filter((c) => c.name !== 'beta');
  const r = reduce(s, { type: 'tree', tree: t2 }).state;
  assert.equal(r.bc, null);
});

test('b and ? are decoded; the help box documents both', async () => {
  assert.deepEqual(decodeKeys('b?'), ['filter', 'help']);
  const { helpLines } = await import('../tui/help.mjs');
  const text = helpLines().join('\n');
  assert.match(text, /^b - /m);
  assert.match(text, /\? - show/m);
  assert.match(text, /Left \/ Right - switch tabs/);
});

for (const [cols, rows] of [[80, 24], [140, 30], [40, 12]]) {
  test(`every line is exactly ${cols} cells wide with the non-ASCII glyphs (${cols}x${rows})`, () => {
    let s = initialState({ tree: fixture(), cols, rows });
    for (const k of [[], ['down'], ['right', 'down'], ['filter']]) {
      const st = press(s, ...k);
      for (const color of [false, true]) {
        const raw = render(st, { cols, rows, color });
        assert.equal(raw.length, rows);
        for (const l of raw) assert.equal(cellWidth(l.replace(SGR_G, '')), cols, JSON.stringify(l));
      }
      const help = render(press(st, 'help'), { cols, rows, color: false });
      for (const l of help) assert.equal(cellWidth(l), cols);
    }
  });
}

test('wide (CJK / emoji) title characters count two cells and still fit the row', () => {
  assert.equal(cellWidth('日本'), 4);
  assert.equal(cellWidth('·│─…▲✓'), 6);
  assert.equal(cellWidth(CHAIN), 1);
  assert.equal(cellWidth(truncateCells('日本語日本語', 7)), 7);
  const s = initialState({ tree: tree({ alpha: { backlog: [task('a-1', '日本語のタイトルがとても長い場合でも一行に収まる'.repeat(3), 'backlog', 'alpha', 9, ['x'])] } }), cols: 60, rows: 12 });
  for (const l of strip(render(s, { cols: 60, rows: 12, color: false }))) assert.equal(cellWidth(l), 60);
});

test('NO_COLOR: no colour SGR, yet the active tab and the highlight stay reverse video and every mark is text', () => {
  const s = press(init(), 'down'); // alpha-b: blocked, has dependencies
  const raw = render(s, { cols: 100, rows: 24, color: false });
  assert.doesNotMatch(raw.join('\n'), COLOUR_SGR);
  assert.match(raw[1], new RegExp(ESC + '\\[7'));
  assert.ok(raw.slice(3).some((l) => l.includes(ESC + '[7m') && l.includes('alpha-b')));
  const plain = strip(raw).join('\n');
  assert.match(plain, /\[ \]! alpha-b/);
  assert.match(plain, new RegExp(`${CHAIN} 2`));
  assert.match(plain, /▲ needs:/);
});

test('live refresh keeps the highlight on the same card by id; a resize re-lays-out without losing it', () => {
  let s = press(init(), 'down'); // alpha-b
  const t2 = fixture();
  t2.contexts[0].lifecycle.backlog.unshift(task('alpha-new', 'Brand new', 'backlog', 'alpha', 999));
  s = reduce(s, { type: 'tree', tree: t2 }).state;
  assert.equal(selectedTicket(s).id, 'alpha-b');
  s = reduce(s, { type: 'resize', cols: 50, rows: 10 }).state;
  assert.equal(selectedTicket(s).id, 'alpha-b');
  const o = strip(render(s, { color: false }));
  assert.equal(o.length, 10);
  assert.ok(o.some((l) => l.startsWith('[ ]!') && l.includes('alpha-b')));
});

test('columnMetrics pads id and type to the widest value on the tab and keeps the title room', () => {
  const m = columnMetrics(visibleTickets(init(), 'backlog'), 100);
  assert.equal(m.idW, 'alpha-aaa'.length);
  assert.equal(m.typeW, 'refactor'.length);
  assert.equal(m.depW, 3);
});
