import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { resolveDocFile } from '../doc-resolve.mjs';
import { renderMarkdown } from '../tui/markdown.mjs';
import { reduce, initialState, selectedTicket } from '../tui/reducer.mjs';
import { render } from '../tui/render.mjs';
import { runBoard, decodeKeys } from '../tui/shell.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const SNAP_DIR = path.join(here, 'fixtures', 'tui-snapshots');
const ESC = String.fromCharCode(27);
const TICK = String.fromCharCode(96);
const FENCE = TICK.repeat(3);

function snap(name, lines) {
  const file = path.join(SNAP_DIR, name);
  const got = lines.join('\n') + '\n';
  if (process.env.UPDATE_SNAPSHOTS || !fs.existsSync(file)) {
    fs.mkdirSync(SNAP_DIR, { recursive: true });
    fs.writeFileSync(file, got);
  }
  assert.equal(got, fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'));
}

// ---- shared resolver ----
test('resolveDocFile rejects a .. escape and an outside path, and reports missing files', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'zxv5y-'));
  try {
    fs.mkdirSync(path.join(root, '.agentheim'));
    fs.writeFileSync(path.join(root, '.agentheim', 'a.md'), '# a');
    assert.equal(resolveDocFile(root, '../../etc/passwd').status, 403);
    assert.equal(resolveDocFile(root, '.agentheim/../../outside.md').status, 403);
    assert.equal(resolveDocFile(root, '').status, 400);
    assert.equal(resolveDocFile(root, '.agentheim/missing.md').status, 404);
    const ok = resolveDocFile(root, '.agentheim/a.md');
    assert.equal(ok.status, 200);
    assert.equal(ok.target, path.join(root, '.agentheim', 'a.md'));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---- markdown renderer ----
const MD = [
  '# Big heading',
  '',
  'A paragraph with **bold**, *italic*, ' + TICK + 'inline code' + TICK + ' and a [link](https://example.com/x) that wraps across the pane width nicely.',
  '',
  '## Sub heading',
  '',
  '- first item',
  '- second item that is long enough to need wrapping at narrow widths',
  '  - nested item',
  '1. numbered one',
  '',
  '- [ ] open checkbox',
  '- [x] done checkbox',
  '',
  '> quoted words that wrap as well when the pane is narrow',
  '',
  FENCE,
  'const code = "a long code line that cannot wrap by words so it hard wraps";',
  FENCE,
  '',
  '---',
  'tail',
].join('\n');

test('markdown elements render as plain terminal lines', () => {
  const txt = renderMarkdown(MD, 60).map((l) => l.text).join('\n');
  assert.match(txt, /^Big heading\n=+/);
  assert.match(txt, /Sub heading/);
  assert.match(txt, /- first item/);
  assert.match(txt, /\n {2}- nested item/);
  assert.match(txt, /1\. numbered one/);
  assert.match(txt, /- \[ \] open checkbox/);
  assert.match(txt, /- \[x\] done checkbox/);
  assert.match(txt, /bold, italic, inline code and a link\s\(https:\/\/example\.com\/x\)/);
  assert.ok(!txt.includes('**') && !txt.includes(TICK));
  assert.match(txt, /\| quoted words/);
  assert.match(txt, /\n {2}const code/);
});

for (const w of [40, 60]) {
  test('markdown snapshot at width ' + w + ', every line fits', () => {
    const lines = renderMarkdown(MD, w);
    for (const l of lines) assert.ok(l.text.length <= w, 'line too wide: ' + l.text);
    snap('reader-md-' + w + '.txt', lines.map((l) => l.text));
  });
}

// ---- reducer ----
function task(id, status, mtimeMs, p) {
  return { id, title: 'Title ' + id, status, type: 'feature', context: 'alpha', path: p || 'x/' + id + '.md', mtimeMs };
}
function tree() {
  return {
    root: '/x', layout: 'board', migrationPending: false, project: { name: 'Demo' }, locations: {}, warnings: [],
    contexts: [{ name: 'alpha', lifecycle: {
      backlog: [task('b-1', 'backlog', 9)],
      todo: [task('t-1', 'todo', 40), task('t-2', 'todo', 30)],
      doing: [], done: [],
    } }],
  };
}
const key = (k) => ({ type: 'key', key: k });
const press = (s, ...ks) => {
  const effects = [];
  let st = s;
  for (const k of ks) { const r = reduce(st, key(k)); st = r.state; effects.push(...r.effects); }
  return { state: st, effects };
};
const DOC = ['---', 'id: t-1', 'type: feature', 'status: todo', 'depends_on: [a-1]', 'tags: [x]', '---', '', '# Why', ''].concat(
  Array.from({ length: 60 }, (_, i) => 'Line number ' + i + ' of the body.\n')).join('\n');

test('enter opens the reader for the highlighted card and asks the shell to read its file', () => {
  const s0 = initialState({ tree: tree(), cols: 50, rows: 12 });
  const { state, effects } = press(s0, 'right', 'enter');
  assert.deepEqual(effects, [{ type: 'open-doc', path: 'x/t-1.md' }]);
  assert.equal(state.reader.id, 't-1');
  assert.equal(state.reader.text, null);
  const loaded = reduce(state, { type: 'doc', path: 'x/t-1.md', text: DOC }).state;
  const lines = render(loaded, { cols: 50, rows: 12, color: false });
  assert.equal(lines.length, 12);
  assert.match(lines[0], /Title t-1/);
  assert.match(lines[1], /^id: t-1/);
  assert.ok(lines.some((l) => /^type: feature/.test(l)) && lines.some((l) => /^depends_on: \[a-1\]/.test(l)));
  assert.ok(!lines.some((l) => /^---|^tags:/.test(l)), 'no raw YAML');
  assert.match(lines[11], /esc\/q back/);
});

test('reader scrolls with arrows, page keys, home/end and clamps at both ends', () => {
  const s0 = initialState({ tree: tree(), cols: 50, rows: 12 });
  let st = press(s0, 'right', 'enter').state;
  st = reduce(st, { type: 'doc', path: 'x/t-1.md', text: DOC }).state;
  const sc = (...ks) => press(st, ...ks).state.reader.scroll;
  assert.equal(sc('up'), 0);
  assert.equal(sc('down', 'down'), 2);
  assert.equal(sc('pagedown'), 9);
  assert.equal(sc('pagedown', 'pageup'), 0);
  const end = sc('end');
  assert.ok(end > 20);
  assert.equal(sc('end', 'down'), end);
  assert.equal(sc('end', 'home'), 0);
  const last = render(press(st, 'end').state, { cols: 50, rows: 12, color: false });
  assert.match(last.join('\n'), /Line number 59/);
  assert.match(last[11], /100%/);
});

test('Esc and q close the reader; highlight and selection are intact after the round trip', () => {
  const s0 = initialState({ tree: tree(), cols: 50, rows: 12 });
  const sel = press(s0, 'space', 'right', 'down', 'space').state;
  assert.deepEqual(sel.selection, ['b-1', 't-2']);
  for (const closer of ['escape', 'quit']) {
    const { state, effects } = press(sel, 'enter', closer);
    assert.equal(state.reader, null);
    assert.deepEqual(effects.filter((e) => e.type === 'quit'), [], closer + ' returns to the board, does not exit');
    assert.deepEqual(state.selection, ['b-1', 't-2']);
    assert.equal(selectedTicket(state).id, 't-2');
    assert.equal(state.col, 1);
  }
  // while open, board keys do not leak: space does not toggle selection
  const open = press(sel, 'enter', 'space', 'column', 'right').state;
  assert.deepEqual(open.selection, ['b-1', 't-2']);
});

test('an unreadable file shows an error in the reader instead of crashing', () => {
  const s0 = initialState({ tree: tree(), cols: 50, rows: 12 });
  let st = press(s0, 'enter').state;
  st = reduce(st, { type: 'doc', path: 'x/b-1.md', error: 'file not found' }).state;
  assert.match(render(st, { cols: 50, rows: 12, color: false }).join('\n'), /Cannot read: file not found/);
});

// ---- shell ----
test('decodeKeys maps Enter, PageUp/PageDown, Home and End', () => {
  assert.deepEqual(decodeKeys('\r'), ['enter']);
  assert.deepEqual(decodeKeys(ESC + '[5~' + ESC + '[6~' + ESC + '[H' + ESC + '[F'), ['pageup', 'pagedown', 'home', 'end']);
});

function fakeTty() {
  const stdin = new EventEmitter();
  stdin.setRawMode = () => {};
  stdin.resume = () => {};
  stdin.pause = () => {};
  const stdout = new EventEmitter();
  stdout.columns = 80;
  stdout.rows = 20;
  stdout.buf = '';
  stdout.write = (s) => { stdout.buf += s; return true; };
  return { stdin, stdout, proc: new EventEmitter() };
}

test('shell: Enter reads the real file, q goes back to the board; an escaping path is refused; Ctrl-C exits', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'zxv5y-sh-'));
  const secret = path.join(path.dirname(root), 'zxv5y-secret.md');
  try {
    fs.mkdirSync(path.join(root, 'd'));
    fs.writeFileSync(path.join(root, 'd', 'real.md'), '---\nid: b-1\n---\n\n# Hello reader\n\n- point one\n');
    fs.writeFileSync(secret, 'SECRET');
    const tr = tree();
    tr.contexts[0].lifecycle.backlog = [task('b-1', 'backlog', 9, 'd/real.md')];
    tr.contexts[0].lifecycle.todo = [task('t-1', 'todo', 5, '../zxv5y-secret.md')];
    const tty = fakeTty();
    const done = runBoard({ root, ...tty, buildTree: () => tr, watch: () => ({ close() {} }), env: { NO_COLOR: '1' } });
    tty.stdin.emit('data', '\r');
    assert.match(tty.stdout.buf, /Hello reader/);
    assert.match(tty.stdout.buf, /- point one/);
    tty.stdout.buf = '';
    tty.stdin.emit('data', 'q');
    assert.match(tty.stdout.buf, /Backlog 1/, 'back on the board');
    tty.stdin.emit('data', '\x1b[C');
    tty.stdout.buf = '';
    tty.stdin.emit('data', '\r');
    assert.match(tty.stdout.buf, /Cannot read: path outside the project root/);
    assert.ok(!tty.stdout.buf.includes('SECRET'));
    tty.stdin.emit('data', '\x03');
    await done;
  } finally {
    fs.rmSync(secret, { force: true });
    fs.rmSync(root, { recursive: true, force: true });
  }
});
