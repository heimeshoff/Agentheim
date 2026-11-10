import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { reduce, initialState, selectedTicket } from '../tui/reducer.mjs';
import { render } from '../tui/render.mjs';
import { runBoard, decodeKeys } from '../tui/shell.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const SNAP_DIR = path.join(here, 'fixtures', 'tui-snapshots');
const ESC = String.fromCharCode(27);
const SGR = new RegExp(ESC + '\\[[0-9;]*m');
const stripSgr = (l) => l.replace(new RegExp(ESC + '\\[[0-9;]*m', 'g'), '');
// colour SGR: 30-37, 90-97, 40-47, 100-107, 38;... and 48;... (never allowed under NO_COLOR)
const COLOUR_SGR = new RegExp(ESC + '\\[(?:[0-9;]*;)?(?:3[0-7]|9[0-7]|4[0-7]|10[0-7]|38|48)(?:;[0-9;]*)?m');
const REVERSE_SGR = new RegExp(ESC + '\\[(?:[0-9;]*;)?7(?:;[0-9;]*)?m');

function task(id, title, folder, context, mtimeMs) {
  return { id, title, status: folder, type: 'feature', context, path: `x/${id}.md`, mtimeMs };
}
function fixtureTree(extraDone = []) {
  const bc = (name, lifecycle) => ({ name, lifecycle });
  return {
    root: '/x', layout: 'board', migrationPending: false, project: { name: 'Demo' },
    locations: {}, warnings: [],
    contexts: [
      bc('alpha', {
        backlog: [task('a-1', 'Alpha backlog one', 'backlog', 'alpha', 10), task('a-2', 'Alpha backlog two with a very long title that must be truncated', 'backlog', 'alpha', 20)],
        todo: [task('a-3', 'Alpha todo', 'todo', 'alpha', 30)],
        doing: [],
        done: [task('a-4', 'Alpha done old', 'done', 'alpha', 1), task('a-5', 'Alpha done new', 'done', 'alpha', 99)],
      }),
      bc('beta', {
        backlog: [task('b-1', 'Beta backlog', 'backlog', 'beta', 5)],
        todo: [],
        doing: [task('b-2', 'Beta doing', 'doing', 'beta', 7)],
        done: extraDone,
      }),
    ],
  };
}
const manyDone = Array.from({ length: 40 }, (_, i) => task(`d-${i}`, `Done ${i}`, 'done', 'beta', i));
const key = (k) => ({ type: 'key', key: k });
const press = (s, ...ks) => ks.reduce((st, k) => reduce(st, key(k)).state, s);

for (const [cols, rows] of [[80, 24], [120, 40]]) {
  test(`render snapshot ${cols}x${rows}`, () => {
    const s = initialState({ tree: fixtureTree(), cols, rows });
    const raw = render(s, { cols, rows, color: false });
    assert.ok(raw.some((l) => REVERSE_SGR.test(l)), 'highlight is reverse video even with colour off');
    assert.ok(!raw.some((l) => COLOUR_SGR.test(l)), 'no colour SGR with colour off');
    const lines = raw.map(stripSgr);
    assert.equal(lines.length, rows);
    for (const l of lines) assert.equal(l.length, cols);
    const out = lines.join('\n') + '\n';
    const file = path.join(SNAP_DIR, `board-${cols}x${rows}.txt`);
    if (process.env.UPDATE_SNAPSHOTS || !fs.existsSync(file)) {
      fs.mkdirSync(SNAP_DIR, { recursive: true });
      fs.writeFileSync(file, out);
    }
    assert.equal(out, fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'));
  });
}

test('done column is grouped by BC, newest first', () => {
  const s = initialState({ tree: fixtureTree(), cols: 80, rows: 24 });
  assert.deepEqual(s.cols.done.map((t) => t.id), ['a-5', 'a-4']);
});

test('reducer: vertical navigation clamps at both ends', () => {
  let s = initialState({ tree: fixtureTree(), cols: 80, rows: 24 });
  assert.equal(selectedTicket(s).id, 'a-2');
  s = press(s, 'up');
  assert.equal(selectedTicket(s).id, 'a-2');
  s = press(s, 'down', 'down', 'down', 'down');
  assert.equal(selectedTicket(s).id, 'b-1');
  assert.equal(s.rows.backlog, 2);
});

test('reducer: horizontal navigation clamps and may enter an empty column', () => {
  let s = initialState({ tree: fixtureTree(), cols: 80, rows: 24 });
  s = press(s, 'left');
  assert.equal(s.col, 0);
  s = press(s, 'right', 'right');
  assert.equal(selectedTicket(s).id, 'b-2');
  s = press(s, 'right', 'right');
  assert.equal(s.col, 3);

  const t = fixtureTree();
  t.contexts[1].lifecycle.doing = [];
  let z = press(initialState({ tree: t, cols: 80, rows: 24 }), 'right', 'right');
  assert.equal(z.col, 2);
  assert.equal(selectedTicket(z), null);
  z = press(z, 'down', 'up');
  assert.equal(z.rows.doing, 0);
  assert.equal(press(z, 'left').col, 1);
});

test('key decoding: arrows, quit; vim movement keys are gone, h is help', () => {
  assert.deepEqual(decodeKeys('jkl'), []);
  assert.deepEqual(decodeKeys('h'), ['help']);
  assert.deepEqual(decodeKeys(ESC + '[A' + ESC + '[B' + ESC + '[C' + ESC + '[D'), ['up', 'down', 'right', 'left']);
  assert.deepEqual(decodeKeys('q\u0003'), ['quit', 'quit']);
});

test('reducer: q emits a quit effect', () => {
  const s = initialState({ tree: fixtureTree() });
  assert.deepEqual(reduce(s, key('quit')).effects, [{ type: 'quit' }]);
});

test('a long column scrolls to keep the highlight visible', () => {
  let s = initialState({ tree: fixtureTree(manyDone), cols: 80, rows: 12 });
  s = press(s, 'right', 'right', 'right');
  for (let i = 0; i < 30; i++) s = press(s, 'down');
  assert.ok(s.scroll.done > 0);
  const out = render(s, { cols: 80, rows: 12, color: false }).map(stripSgr).join('\n');
  assert.ok(out.includes(selectedTicket(s).title));
  assert.ok(out.includes('     ' + selectedTicket(s).id) && !out.includes('[ ]  ' + selectedTicket(s).id), 'done cards carry no checkbox');
  assert.ok(!out.includes('>  ' + selectedTicket(s).id), 'no cursor chevron');
  for (let i = 0; i < 60; i++) s = press(s, 'up');
  assert.equal(s.scroll.done, 0);
});

test('NO_COLOR output has no colour SGR codes but keeps reverse video; colour output has colour', () => {
  const s = initialState({ tree: fixtureTree(), cols: 80, rows: 24 });
  assert.doesNotMatch(render(s, { color: false }).join('\n'), COLOUR_SGR);
  assert.match(render(s, { color: false }).join('\n'), REVERSE_SGR);
  assert.match(render(s, { color: true }).join('\n'), COLOUR_SGR, 'the detector detects colour');
  assert.match(render(s, { color: true }).join('\n'), SGR);
});

function fakeTty() {
  const stdin = new EventEmitter();
  stdin.raw = null;
  stdin.setRawMode = (v) => { stdin.raw = v; };
  stdin.resume = () => {};
  stdin.pause = () => {};
  const stdout = new EventEmitter();
  stdout.columns = 80;
  stdout.rows = 24;
  stdout.buf = '';
  stdout.write = (s) => { stdout.buf += s; return true; };
  return { stdin, stdout, proc: new EventEmitter() };
}
const noWatch = () => ({ close() {} });

function assertRestored({ stdin, stdout, proc }) {
  assert.equal(stdin.raw, false);
  assert.ok(stdout.buf.endsWith(ESC + '[?25h' + ESC + '[?1049l'));
  assert.equal(stdin.listenerCount('data'), 0);
  assert.equal(proc.listenerCount('uncaughtException'), 0);
}

test('shell restores the terminal on q', async () => {
  const t = fakeTty();
  const p = runBoard({ root: '/x', ...t, buildTree: () => fixtureTree(), watch: noWatch, env: {} });
  assert.equal(t.stdin.raw, true);
  assert.ok(t.stdout.buf.includes(ESC + '[?1049h'));
  t.stdin.emit('data', ESC + '[B');
  t.stdin.emit('data', 'q');
  await p;
  assertRestored(t);
});

test('shell restores the terminal on Ctrl-C', async () => {
  const t = fakeTty();
  const p = runBoard({ root: '/x', ...t, buildTree: () => fixtureTree(), watch: noWatch, env: {} });
  t.stdin.emit('data', '\u0003');
  await p;
  assertRestored(t);
});

test('shell restores the terminal on an uncaught error', async () => {
  const t = fakeTty();
  const p = runBoard({ root: '/x', ...t, buildTree: () => fixtureTree(), watch: noWatch, env: {} });
  t.proc.emit('uncaughtException', new Error('boom'));
  await assert.rejects(p, /boom/);
  assertRestored(t);
});

test('shell restores the terminal when a handler throws', async () => {
  const t = fakeTty();
  let n = 0;
  const p = runBoard({
    root: '/x', ...t,
    buildTree: () => { if (n++ > 0) throw new Error('tree-fail'); return fixtureTree(); },
    watch: (r, cb) => { t.fire = cb; return { close() {} }; },
    env: {},
  });
  t.fire({ type: 'tree-changed', path: '.agentheim/x' });
  await assert.rejects(p, /tree-fail/);
  assertRestored(t);
});

test('an injected watcher event rebuilds the tree and re-renders', async () => {
  const t = fakeTty();
  let builds = 0;
  let tree = fixtureTree();
  const p = runBoard({
    root: '/x', ...t,
    buildTree: () => { builds++; return tree; },
    watch: (r, cb) => { t.fire = cb; return { close() {} }; },
    env: {},
  });
  assert.equal(builds, 1);
  t.stdin.emit('data', ESC + '[C'); // the todo tab
  assert.ok(!t.stdout.buf.includes('Brand new task'));
  tree = fixtureTree();
  tree.contexts[0].lifecycle.todo.push(task('a-9', 'Brand new task', 'todo', 'alpha', 500));
  const before = t.stdout.buf.length;
  t.fire({ type: 'tree-changed', path: '.agentheim/board/x' });
  assert.equal(builds, 2);
  assert.ok(t.stdout.buf.slice(before).includes('Brand new task'));
  t.stdin.emit('data', 'q');
  await p;
});

test('the verb opens no HTTP listener and writes nothing under .agentheim/', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tui-ro-'));
  const base = path.join(root, '.agentheim');
  fs.mkdirSync(path.join(base, 'board', 'infra', 'todo'), { recursive: true });
  fs.mkdirSync(path.join(base, 'knowledge', 'contexts', 'infra'), { recursive: true });
  fs.writeFileSync(path.join(base, 'board', 'infra', 'todo', 'infra-1-x.md'),
    '---\nid: infra-1\ntitle: Real task\nstatus: todo\ntype: feature\ncontext: infra\n---\n');
  fs.writeFileSync(path.join(base, 'knowledge', 'contexts', 'infra', 'README.md'), '# infra\n');
  const snap = () => {
    const out = [];
    const walk = (d) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) walk(p);
        else out.push(p + ':' + fs.statSync(p).mtimeMs + ':' + fs.readFileSync(p, 'utf8'));
      }
    };
    walk(base);
    return out.sort();
  };
  const before = snap();
  const listens = [];
  const orig = net.Server.prototype.listen;
  net.Server.prototype.listen = function (...a) { listens.push(a); return orig.apply(this, a); };
  try {
    const { buildTree } = await import('../tree.mjs');
    const t = fakeTty();
    const p = runBoard({ root, ...t, buildTree, watch: noWatch, env: {} });
    t.stdin.emit('data', ESC + '[C'); // the todo tab holds the task
    assert.ok(t.stdout.buf.includes('Real task'));
    t.stdin.emit('data', 'q');
    await p;
  } finally {
    net.Server.prototype.listen = orig;
  }
  assert.equal(listens.length, 0);
  assert.deepEqual(snap(), before);
  const src = ['index.mjs', 'shell.mjs', 'reducer.mjs', 'render.mjs', 'model.mjs']
    .map((f) => fs.readFileSync(path.join(here, '..', 'tui', f), 'utf8')).join('\n');
  assert.doesNotMatch(src, /node:http|server\.mjs|serve\.mjs|writeFile|mkdirSync|renameSync/);
  fs.rmSync(root, { recursive: true, force: true });
});

test('launch.mjs dispatches the board and tui verbs', () => {
  const src = fs.readFileSync(path.join(here, '..', 'launch.mjs'), 'utf8');
  assert.match(src, /cmd === 'board' \|\| cmd === 'tui'/);
});

test('runBoard honours NO_COLOR: no SGR in stdout; without it SGR is emitted', async () => {
  for (const [env, expectSgr] of [[{ NO_COLOR: '1' }, false], [{}, true]]) {
    const t = fakeTty();
    const p = runBoard({ root: '/x', ...t, buildTree: () => fixtureTree(), watch: noWatch, env });
    t.stdin.emit('data', ESC + '[B');
    t.stdin.emit('data', 'q');
    await p;
    assert.equal(COLOUR_SGR.test(t.stdout.buf), expectSgr);
    assert.ok(REVERSE_SGR.test(t.stdout.buf), 'reverse video present with or without NO_COLOR');
  }
});

test('colorEnabled: unset and empty NO_COLOR allow colour, set disables it', async () => {
  const { colorEnabled } = await import('../tui/palette.mjs');
  assert.equal(colorEnabled({}), true);
  assert.equal(colorEnabled({ NO_COLOR: '' }), true);
  assert.equal(colorEnabled({ NO_COLOR: '1' }), false);
});
