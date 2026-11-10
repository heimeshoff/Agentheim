import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { reduce, initialState } from '../tui/reducer.mjs';
import { render } from '../tui/render.mjs';
import { runBoard } from '../tui/shell.mjs';
import { decodeInputEvents } from '../tui/capture.mjs';
import { modelingCommandFor } from '../app/modeling-command.js';

function tree() {
  const t = (id, status) => ({ id, title: `Title ${id}`, status, type: 'feature', context: 'alpha', path: `x/${id}.md`, mtimeMs: 1, dependsOn: [] });
  return { root: '/x', layout: 'board', migrationPending: false, project: { name: 'Demo' }, locations: {}, warnings: [],
    contexts: [{ name: 'alpha', lifecycle: { backlog: [t('b-1', 'backlog')], todo: [t('t-1', 'todo')], doing: [], done: [] } }] };
}
const open = () => reduce(initialState({ tree: tree(), cols: 100, rows: 20 }), { type: 'key', key: 'capture' });
const typeText = (s, text) => reduce(s, { type: 'text', text });
const key = (s, k) => reduce(s, { type: 'key', key: k });

test('typing, backspace, cursor movement, delete and Esc edit the line', () => {
  let r = open();
  assert.deepEqual(r.state.input, { text: '', cursor: 0 });
  r = typeText(r.state, 'abc');
  r = key(r.state, 'left'); r = key(r.state, 'left');
  r = typeText(r.state, 'X');
  assert.deepEqual(r.state.input, { text: 'aXbc', cursor: 2 });
  r = key(r.state, 'backspace');
  assert.deepEqual(r.state.input, { text: 'abc', cursor: 1 });
  r = key(r.state, 'delete');
  assert.deepEqual(r.state.input, { text: 'ac', cursor: 1 });
  r = key(r.state, 'home'); assert.equal(r.state.input.cursor, 0);
  r = key(r.state, 'backspace'); assert.equal(r.state.input.text, 'ac');
  r = key(r.state, 'end'); assert.equal(r.state.input.cursor, 2);
  r = key(r.state, 'right'); assert.equal(r.state.input.cursor, 2);
  assert.match(render(r.state, { cols: 100, rows: 20, color: false }).join('\n'), /capture> ac\|/);
  r = key(r.state, 'escape');
  assert.equal(r.state.input, null);
  assert.deepEqual(r.effects, []);
});

test('Enter emits exactly one capture effect with the typed text verbatim, identical to the web board command', () => {
  const text = `fix "the board" and 'it' --now`;
  let r = typeText(open().state, text);
  r = key(r.state, 'enter');
  assert.equal(r.effects.length, 1);
  assert.equal(r.effects[0].type, 'launch');
  assert.equal(r.effects[0].command, modelingCommandFor(text));
  assert.equal(r.effects[0].command, `/agentheim:modeling ${text}`);
  assert.equal(r.state.input, null);
});

test('an empty (or blank) line emits nothing and stays open', () => {
  for (const t of ['', '   ']) {
    const r = key(typeText(open().state, t).state, 'enter');
    assert.deepEqual(r.effects, []);
    assert.ok(r.state.input);
  }
});

test('q and space in the input are text: no quit, no selection toggle; board keys are not interpreted', () => {
  let r = typeText(open().state, 'q w');
  assert.deepEqual(r.effects, []);
  assert.equal(r.state.input.text, 'q w');
  assert.deepEqual(r.state.selection, []);
  for (const k of ['quit', 'space', 'work', 'column']) {
    const x = key(r.state, k);
    assert.deepEqual(x.effects, []);
    assert.deepEqual(x.state.selection, []);
    assert.equal(x.state.input.text, 'q w');
  }
});

test('shell: c opens the line, q/space are typed, Enter copies the command, board keys work again', async () => {
  const stdin = new EventEmitter(); stdin.setRawMode = () => {}; stdin.resume = () => {}; stdin.pause = () => {};
  const stdout = new EventEmitter(); stdout.columns = 100; stdout.rows = 20; stdout.buf = '';
  stdout.write = (s) => { stdout.buf += s; return true; };
  const calls = [];
  const spawn = (cmd, args, opts) => { calls.push([cmd, args]); return { status: 0, stdin: { end() {} } }; };
  const done = runBoard({ root: '/x', stdin, stdout, proc: new EventEmitter(), buildTree: tree, watch: () => ({ close() {} }), env: { NO_COLOR: '1' }, spawn });
  stdin.emit('data', 'c');
  stdin.emit('data', 'q a"b" c');
  assert.match(stdout.buf, /capture> q a"b" c\|/);
  stdin.emit('data', '\x7f');
  stdin.emit('data', '\r');
  assert.match(stdout.buf, /\/agentheim:modeling q a"b" /);
  stdin.emit('data', 'q');
  await done;
});

test('decodeInputEvents splits printable runs from editing keys', () => {
  assert.deepEqual(decodeInputEvents('ab\x1b[D\x7f\r'), [
    { type: 'text', text: 'ab' }, { type: 'key', key: 'left' }, { type: 'key', key: 'backspace' }, { type: 'key', key: 'enter' }]);
});

// --- infrastructure-epa4a: the capture line wraps onto further footer rows ---
import { cellWidth } from '../tui/layout.mjs';
import { bodyHeight, selectedTicket } from '../tui/reducer.mjs';

function manyTree(n) {
  const t = (i) => ({ id: `t-${i}`, title: `Title ${i}`, status: 'todo', type: 'feature', context: 'alpha', path: `x/${i}.md`, mtimeMs: 1, dependsOn: [] });
  return { root: '/x', layout: 'board', migrationPending: false, project: { name: 'Demo' }, locations: {}, warnings: [],
    contexts: [{ name: 'alpha', lifecycle: { backlog: [], todo: Array.from({ length: n }, (_, i) => t(i)), doing: [], done: [] } }] };
}
const openAt = (cols, rows, n = 3) => reduce(initialState({ tree: manyTree(n), cols, rows }), { type: 'key', key: 'capture' }).state;
const rowsOf = (s, cols, rows) => render(s, { cols, rows, color: false }).map((r) => r.replace(/[[0-9;]*m/g, ''));

test('a long prompt wraps over consecutive footer rows, nothing cut, every row full width', () => {
  const text = 'abcdefghij'.repeat(5); // 50 chars at 20 cols -> several rows
  for (const [cols, rows] of [[80, 20], [30, 20], [20, 20]]) {
    const s = reduce(openAt(cols, rows), { type: 'text', text }).state;
    const out = rowsOf(s, cols, rows);
    assert.equal(out.length, rows);
    for (const r of out) assert.equal(cellWidth(r), cols);
    const tail = out.slice(-Math.ceil((text.length + 11) / cols)).join('');
    assert.ok(tail.includes(text.slice(0, 5)) || cols === 80);
    assert.ok(!out.slice(4).join('').includes('…'));
    assert.ok(out.join('\n').includes('|'));
  }
  const s = reduce(openAt(20, 20), { type: 'text', text }).state;
  const joined = rowsOf(s, 20, 20).slice(-5).map((r) => r.trimEnd()).join('');
  assert.ok(joined.replace('|', '').includes(text.slice(0, 5)));
  assert.ok(joined.includes(text.slice(-10) + '|'));
});

test('the caret stays on screen after Home and mid-text, and the body shrinks then recovers', () => {
  const cols = 20, rows = 20;
  let s = reduce(openAt(cols, rows), { type: 'text', text: 'abcdefghij'.repeat(5) }).state;
  assert.ok(bodyHeight(s) < rows - 5);
  s = reduce(s, { type: 'key', key: 'home' }).state;
  assert.ok(rowsOf(s, cols, rows).join('\n').includes(' capture> |'));
  s = reduce(s, { type: 'key', key: 'right' }).state;
  assert.ok(rowsOf(s, cols, rows).join('\n').includes('a|b'));
  s = reduce(s, { type: 'key', key: 'escape' }).state;
  assert.equal(bodyHeight(s), rows - 5);
  assert.equal(rowsOf(s, cols, rows).length, rows);
});

test('wide characters count by cell width; rows stay exactly cols wide', () => {
  const s = reduce(openAt(21, 20), { type: 'text', text: '日本語日本語日本語日本語日本語日本語' }).state;
  const out = rowsOf(s, 21, 20);
  assert.equal(out.length, 20);
  for (const r of out) assert.equal(cellWidth(r), 21);
});

test('footer is capped on a tiny terminal and shows the caret rows; highlighted card stays in view', () => {
  const s = reduce(openAt(20, 8, 10), { type: 'text', text: 'x'.repeat(200) }).state;
  const out = rowsOf(s, 20, 8);
  assert.equal(out.length, 8);
  assert.ok(bodyHeight(s) >= 1);
  assert.ok(out[0].includes('agent'));
  assert.ok(out.join('\n').includes('|'));
});

test('resize while the input is open re-wraps; Enter sends the unwrapped text', () => {
  const text = 'hello world '.repeat(6).trim();
  let s = reduce(openAt(80, 20), { type: 'text', text }).state;
  const h80 = bodyHeight(s);
  s = reduce(s, { type: 'resize', cols: 20, rows: 20 }).state;
  assert.ok(bodyHeight(s) < h80);
  const r = reduce(s, { type: 'key', key: 'enter' });
  assert.equal(r.effects.length, 1);
  assert.equal(r.effects[0].command, modelingCommandFor(text));
});

test('highlighted card stays in the body while the wrapped input is open and after Esc', () => {
  const cols = 30, rows = 14;
  let s = openAt(cols, rows, 30);
  s = { ...s, input: null };
  s = reduce(s, { type: 'key', key: 'right' }).state;
  // move the highlight to a card near the bottom of the column
  for (let i = 0; i < 12; i++) s = reduce(s, { type: 'key', key: 'down' }).state;
  const sel = s.rows.todo;
  assert.ok(sel >= 10);
  const title = selectedTicket(s).title;
  const has = (st) => rowsOf(st, cols, rows).slice(3, 3 + bodyHeight(st)).some((r) => r.includes(title));
  assert.ok(has(s));
  s = reduce(s, { type: 'key', key: 'capture' }).state;
  s = reduce(s, { type: 'text', text: 'abcdefghij'.repeat(8) }).state;
  assert.ok(bodyHeight(s) < rows - 5);
  assert.ok(has(s), 'highlight visible while input open');
  s = reduce(s, { type: 'key', key: 'escape' }).state;
  assert.ok(has(s), 'highlight visible after Esc');
});

test('exact cols width and rows height with 1, 2 and 3+ footer rows', () => {
  const cols = 20, rows = 16;
  for (const [text, expectFooter] of [['hi', 1], ['x'.repeat(20), 2], ['x'.repeat(50), 3]]) {
    const s = reduce(openAt(cols, rows), { type: 'text', text }).state;
    assert.ok(rows - 4 - bodyHeight(s) >= expectFooter, `footer rows >= ${expectFooter}`);
    const out = rowsOf(s, cols, rows);
    assert.equal(out.length, rows);
    for (const r of out) assert.equal(cellWidth(r), cols);
  }
  const two = reduce(openAt(cols, rows), { type: 'text', text: 'x'.repeat(20) }).state;
  assert.equal(rows - 4 - bodyHeight(two), 2);
});
