// infrastructure-t4v8n: done cards cannot be selected and show no checkbox.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reduce, initialState } from '../tui/reducer.mjs';
import { render } from '../tui/render.mjs';
import { HELP_ITEMS, MARK_ITEMS } from '../tui/help.mjs';

const task = (id, status, mtimeMs, dependsOn = []) => ({ id, title: `Title ${id}`, status, type: 'feature', context: 'alpha', path: `x/${id}.md`, mtimeMs, dependsOn });
function tree(done = [task('d-1', 'done', 1), task('d-2', 'done', 2)], doing = [task('w-1', 'doing', 5)]) {
  return {
    root: '/x', layout: 'board', migrationPending: false, project: { name: 'Demo' }, locations: {}, warnings: [],
    contexts: [{ name: 'alpha', lifecycle: { backlog: [task('b-1', 'backlog', 9)], todo: [task('t-1', 'todo', 40)], doing, done } }],
  };
}
const press = (s, ...ks) => ks.reduce((st, k) => reduce(st, { type: 'key', key: k }).state, s);
const strip = (s) => s.replace(/\u001b\[[0-9;]*m/g, '');

test('space on a highlighted done card leaves the selection unchanged', () => {
  const st = press(initialState({ tree: tree(), cols: 100, rows: 30 }), 'right', 'right', 'right', 'space');
  assert.deepEqual(st.selection, []);
});

test('the column key on the done tab leaves the selection unchanged', () => {
  const st = press(initialState({ tree: tree(), cols: 100, rows: 30 }), 'space', 'right', 'right', 'right', 'column');
  assert.deepEqual(st.selection, ['b-1']);
});

test('a done card renders no checkbox and keeps its columns aligned', () => {
  const rows = (s) => render(s, { cols: 100, rows: 30, color: false }).map(strip);
  const s0 = initialState({ tree: tree(), cols: 100, rows: 30 });
  const todoRow = rows(press(s0, 'right')).find((l) => l.includes('t-1'));
  const doneRow = rows(press(s0, 'right', 'right', 'right')).find((l) => l.includes('d-1'));
  assert.ok(!/\[[ *]\]/.test(doneRow), doneRow);
  assert.ok(/\[ \]/.test(todoRow), todoRow);
  assert.equal(doneRow.indexOf('d-1'), todoRow.indexOf('t-1'));
});

test('a done card can still be highlighted and opened in the reader', () => {
  const st = press(initialState({ tree: tree(), cols: 100, rows: 30 }), 'right', 'right', 'right', 'down', 'enter');
  assert.equal(st.rows.done, 1);
  assert.ok(st.reader, 'reader opened');
});

test('a selected task that becomes done drops out of the selection on refresh', () => {
  const s0 = press(initialState({ tree: tree(), cols: 100, rows: 30 }), 'right', 'right', 'space'); // todo t-1? col 2 = doing w-1
  assert.ok(s0.selection.length === 1);
  const id = s0.selection[0];
  const moved = tree([task('d-1', 'done', 1), task(id, 'done', 9)], []);
  const st = reduce(s0, { type: 'tree', tree: moved }).state;
  assert.ok(!st.selection.includes(id));
});

test('the help box says done cards have no checkbox', () => {
  assert.ok(MARK_ITEMS.some((t) => /done cards have no checkbox/i.test(t)));
  assert.ok(HELP_ITEMS.length > 0);
});

test('mouse: a click on a done card moves the highlight; a second click does not select it', async () => {
  const { extractMouse, reduceMouse } = await import('../tui/mouse.mjs');
  const ESC = String.fromCharCode(27);
  const click = (x, y) => extractMouse(`${ESC}[<0;${x + 1};${y + 1}M`).events[0];
  const s0 = press(initialState({ tree: tree(), cols: 100, rows: 30 }), 'right', 'right', 'right');
  assert.equal(s0.rows.done, 0);
  // rows: 0 title, 1 tabs, 2 rule, 3 BC header, 4 d-1, 5 d-2
  const s1 = reduceMouse(s0, click(10, 5)).state;
  assert.equal(s1.rows.done, 1, 'first click highlights the clicked done card');
  assert.deepEqual(s1.selection, []);
  const s2 = reduceMouse(s1, click(10, 5)).state;
  assert.equal(s2.rows.done, 1);
  assert.deepEqual(s2.selection, [], 'second click does not select a done card');
});
