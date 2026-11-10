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
