import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { reduce, initialState } from '../tui/reducer.mjs';
import { render } from '../tui/render.mjs';
import { runBoard, decodeKeys } from '../tui/shell.mjs';
import { copyToClipboard, clipboardCommands, osc52Sequence } from '../tui/clipboard.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const ESC = String.fromCharCode(27);

function task(id, status, mtimeMs, dependsOn = []) {
  return { id, title: `Title ${id}`, status, type: 'feature', context: 'alpha', path: `x/${id}.md`, mtimeMs, dependsOn };
}
// backlog: b-1 ; todo: t-1 t-2 t-3 (ready) t-4 (depends on an unfinished doing card);
// doing: w-1 ; done: d-1
function tree() {
  return {
    root: '/x', layout: 'board', migrationPending: false, project: { name: 'Demo' },
    locations: {}, warnings: [],
    contexts: [{
      name: 'alpha',
      lifecycle: {
        backlog: [task('b-1', 'backlog', 9)],
        todo: [task('t-1', 'todo', 40), task('t-2', 'todo', 30), task('t-3', 'todo', 20, ['d-1']), task('t-4', 'todo', 10, ['w-1'])],
        doing: [task('w-1', 'doing', 5)],
        done: [task('d-1', 'done', 1)],
      },
    }],
  };
}
const key = (k) => ({ type: 'key', key: k });
const press = (s, ...ks) => {
  const effects = [];
  let st = s;
  for (const k of ks) {
    const r = reduce(st, key(k));
    st = r.state;
    effects.push(...r.effects);
  }
  return { state: st, effects };
};

function fakeTty() {
  const stdin = new EventEmitter();
  stdin.raw = null;
  stdin.setRawMode = (v) => { stdin.raw = v; };
  stdin.resume = () => {};
  stdin.pause = () => {};
  const stdout = new EventEmitter();
  stdout.columns = 120;
  stdout.rows = 30;
  stdout.buf = '';
  stdout.write = (s) => { stdout.buf += s; return true; };
  return { stdin, stdout, proc: new EventEmitter() };
}
const noWatch = () => ({ close() {} });
function recSpawn(status = 0) {
  const calls = [];
  const fn = (cmd, args, opts) => { calls.push({ cmd, args, opts }); return { status }; };
  fn.calls = calls;
  return fn;
}
// backlog b-1 selected, then whole todo column selected -> 5 selected, 3 eligible
const FIVE = ['space', 'right', 'column'];

test('5 selected with 3 eligible: exactly one work effect carrying exactly those 3 ids; the 2 ineligible stay selected', () => {
  const s0 = initialState({ tree: tree(), cols: 120, rows: 30 });
  const { state, effects } = press(s0, ...FIVE, 'work');
  assert.equal(state.selection.length, 2, 'eligible ids leave the selection');
  assert.deepEqual([...state.selection].sort(), ['b-1', 't-4']);
  assert.equal(effects.length, 1);
  assert.equal(effects[0].type, 'launch');
  assert.equal(effects[0].action, 'work');
  assert.deepEqual([...effects[0].ids].sort(), ['t-1', 't-2', 't-3']);
  assert.equal(effects[0].command, `/agentheim:work ${effects[0].ids.join(' ')}`);
});

test('action line shows how many of the selection the work action applies to', () => {
  const s0 = initialState({ tree: tree(), cols: 120, rows: 30 });
  const { state } = press(s0, ...FIVE);
  const lines = render(state, { color: false });
  assert.match(lines[lines.length - 1], /5 selected\s+work 3 of 5/);
});

test('through the shell: one clipboard spawn carries the command with exactly the eligible ids', async () => {
  const t = fakeTty();
  const spawn = recSpawn(0);
  const p = runBoard({ root: '/x', ...t, buildTree: () => tree(), watch: noWatch, env: {}, platform: 'darwin', spawn });
  for (const ch of [' ', ARROW_RIGHT, 'a', 'w']) t.stdin.emit('data', ch);
  assert.equal(spawn.calls.length, 1);
  assert.equal(spawn.calls[0].cmd, 'pbcopy');
  assert.equal(spawn.calls[0].opts.input, '/agentheim:work t-1 t-2 t-3');
  assert.equal(spawn.calls[0].opts.windowsHide, true);
  assert.ok(t.stdout.buf.includes('copied (native): /agentheim:work t-1 t-2 t-3'));
  t.stdin.emit('data', 'q');
  await p;
});
const ARROW_RIGHT = ESC + '[C';

test('zero eligible: no effect, no spawn, and the screen says why', async () => {
  const s0 = initialState({ tree: tree(), cols: 120, rows: 30 });
  const r = press(s0, 'space', 'work'); // only b-1 (backlog) selected
  assert.deepEqual(r.effects, []);
  assert.match(r.state.message, /no selected card is ready/);
  assert.deepEqual(r.state.selection, ['b-1']);

  const t = fakeTty();
  const spawn = recSpawn(0);
  const p = runBoard({ root: '/x', ...t, buildTree: () => tree(), watch: noWatch, env: {}, platform: 'linux', spawn });
  t.stdin.emit('data', ' ');
  t.stdin.emit('data', 'w');
  assert.equal(spawn.calls.length, 0);
  assert.ok(t.stdout.buf.includes('no selected card is ready'));
  t.stdin.emit('data', 'q');
  await p;
});

test('nothing selected: work applies to the highlighted card', () => {
  const s0 = initialState({ tree: tree(), cols: 120, rows: 30 });
  const { effects } = press(s0, 'right', 'work'); // highlight t-1
  assert.equal(effects.length, 1);
  assert.deepEqual(effects[0].ids, ['t-1']);
  assert.equal(effects[0].command, '/agentheim:work t-1');
});

test('refine, promote and dismiss carry exactly one id even with several selected', () => {
  const s0 = initialState({ tree: tree(), cols: 120, rows: 30 });
  const many = press(s0, 'space', 'right', 'column').state; // b-1 + 4 todo selected
  const refine = reduce(press(many, 'left').state, key('refine'));
  assert.deepEqual(refine.effects.map((e) => [e.action, e.ids, e.command]),
    [['refine', ['b-1'], '/agentheim:modeling refine b-1']]);
  const promote = reduce(press(many, 'left').state, key('promote'));
  assert.deepEqual(promote.effects.map((e) => [e.ids, e.command]), [[['b-1'], '/agentheim:modeling promote b-1']]);
  const dismiss = reduce(many, key('dismiss')); // highlighted = t-1 in todo
  assert.deepEqual(dismiss.effects.map((e) => [e.ids, e.command]), [[['t-1'], '/agentheim:modeling dismiss t-1']]);
  // an ineligible highlighted card (a done card) emits nothing
  const onDone = press(s0, 'right', 'right', 'right');
  assert.deepEqual(reduce(onDone.state, key('refine')).effects, []);
});

test('space toggles, column selects then clears, escape clears; selection survives a live refresh by id', async () => {
  const s0 = initialState({ tree: tree(), cols: 120, rows: 30 });
  const on = press(s0, 'right', 'space').state;
  assert.deepEqual(on.selection, ['t-1']);
  assert.deepEqual(press(on, 'space').state.selection, []);
  const col = press(s0, 'right', 'column').state;
  assert.equal(col.selection.length, 4);
  assert.deepEqual(press(col, 'column').state.selection, []);
  assert.deepEqual(press(col, 'escape').state.selection, []);

  // refresh: a new card arrives above t-1 and a selected card vanishes
  const t2 = tree();
  t2.contexts[0].lifecycle.todo = [task('t-9', 'todo', 99), task('t-1', 'todo', 40), task('t-2', 'todo', 30)];
  const refreshed = reduce(col, { type: 'tree', tree: t2 }).state;
  assert.deepEqual([...refreshed.selection].sort(), ['t-1', 't-2']);

  // and through the shell: a lone Esc byte clears
  const t = fakeTty();
  const p = runBoard({ root: '/x', ...t, buildTree: () => tree(), watch: noWatch, env: {}, spawn: recSpawn() });
  t.stdin.emit('data', ' ');
  assert.ok(t.stdout.buf.includes('1 selected'));
  const before = t.stdout.buf.length;
  t.stdin.emit('data', ESC);
  assert.ok(!t.stdout.buf.slice(before).includes('1 selected'));
  t.stdin.emit('data', 'q');
  await p;
  assert.deepEqual(decodeKeys(ESC), ['escape']);
  assert.deepEqual(decodeKeys(ESC + '[A'), ['up']);
});

test('a selected card is marked with a glyph, distinct from the highlight, with colour off', () => {
  const s0 = initialState({ tree: tree(), cols: 120, rows: 30 });
  const { state } = press(s0, 'right', 'space', 'down'); // t-1 selected, t-2 highlighted
  const body = render(state, { color: false }).join('\n');
  const line = (id) => body.split('\n').map((l) => l.slice(30, 60)).find((l) => l.includes(`Title ${id}`));
  assert.match(line('t-1'), /^ \*Title t-1/);
  assert.match(line('t-2'), /^> Title t-2/);
  assert.match(line('t-3'), /^ {2}Title t-3/);
  const both = press(state, 'space').state; // highlighted AND selected
  const l = render(both, { color: false }).join('\n').split('\n').map((x) => x.slice(30, 60)).find((x) => x.includes('Title t-2'));
  assert.match(l, /^>\*Title t-2/);
});

test('clipboard interpreter picks the command per platform (injected platform and spawn)', () => {
  const expect = {
    win32: ['powershell.exe'],
    darwin: ['pbcopy'],
    linux: ['wl-copy'],
  };
  for (const [platform, [first]] of Object.entries(expect)) {
    const spawn = recSpawn(0);
    const r = copyToClipboard('/agentheim:work a', { platform, spawn });
    assert.equal(r.via, 'native');
    assert.equal(spawn.calls.length, 1);
    assert.equal(spawn.calls[0].cmd, first);
    assert.equal(spawn.calls[0].opts.input, '/agentheim:work a');
    assert.equal(spawn.calls[0].opts.windowsHide, true);
  }
  assert.match(clipboardCommands('win32')[0].args.join(' '), /Set-Clipboard/);
});

test('clipboard fallbacks: linux tries wl-copy, xclip, xsel; then OSC 52; then the status line', () => {
  const tried = [];
  const failAll = (cmd) => { tried.push(cmd); return { status: 1 }; };
  const noSeq = [];
  const r1 = copyToClipboard('hello', { platform: 'linux', spawn: failAll, osc52: (s) => { noSeq.push(s); return true; } });
  assert.deepEqual(tried, ['wl-copy', 'xclip', 'xsel']);
  assert.equal(r1.via, 'osc52');
  assert.deepEqual(noSeq, [osc52Sequence('hello')]);
  assert.equal(osc52Sequence('hello'), ESC + ']52;c;aGVsbG8=' + String.fromCharCode(7));

  // a missing binary (spawn error / throw) also falls through; xclip then works
  const seen = [];
  const r2 = copyToClipboard('x', {
    platform: 'linux',
    spawn: (cmd) => { seen.push(cmd); if (cmd === 'wl-copy') throw new Error('ENOENT'); return { status: cmd === 'xclip' ? 0 : 1 }; },
  });
  assert.deepEqual(seen, ['wl-copy', 'xclip']);
  assert.deepEqual(r2, { via: 'native', cmd: 'xclip' });

  // OSC 52 unavailable -> status line
  assert.equal(copyToClipboard('x', { platform: 'darwin', spawn: failAll, osc52: () => false }).via, 'status');
  assert.equal(copyToClipboard('x', { platform: 'darwin', spawn: failAll }).via, 'status');
});

test('through the shell: failed native copy reaches OSC 52 on a tty, else prints the command in the status line', async () => {
  const tty = fakeTty();
  tty.stdout.isTTY = true;
  const p1 = runBoard({ root: '/x', ...tty, buildTree: () => tree(), watch: noWatch, env: {}, platform: 'linux', spawn: recSpawn(1) });
  tty.stdin.emit('data', ARROW_RIGHT);
  tty.stdin.emit('data', 'w');
  assert.ok(tty.stdout.buf.includes(osc52Sequence('/agentheim:work t-1')));
  assert.ok(tty.stdout.buf.includes('copied (osc52)'));
  tty.stdin.emit('data', 'q');
  await p1;

  const plain = fakeTty();
  const p2 = runBoard({ root: '/x', ...plain, buildTree: () => tree(), watch: noWatch, env: {}, platform: 'linux', spawn: recSpawn(1) });
  plain.stdin.emit('data', ARROW_RIGHT);
  plain.stdin.emit('data', 'w');
  assert.ok(!plain.stdout.buf.includes(ESC + ']52'));
  assert.ok(plain.stdout.buf.includes('copy failed - run: /agentheim:work t-1'));
  plain.stdin.emit('data', 'q');
  await p2;
});

test('selecting and launching writes nothing under .agentheim/ and the tui sources have no file-write APIs', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tui-sel-'));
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
  const { buildTree } = await import('../tree.mjs');
  const t = fakeTty();
  const spawn = recSpawn(0);
  const p = runBoard({ root, ...t, buildTree, watch: noWatch, env: {}, platform: 'linux', spawn });
  for (const ch of [ARROW_RIGHT, ' ', 'w', 'x', 'p', 'r']) t.stdin.emit('data', ch);
  assert.ok(spawn.calls.length >= 1, 'the launch path actually ran');
  t.stdin.emit('data', 'q');
  await p;
  assert.deepEqual(snap(), before);
  const src = ['reducer.mjs', 'shell.mjs', 'clipboard.mjs', 'render.mjs']
    .map((f) => fs.readFileSync(path.join(here, '..', 'tui', f), 'utf8')).join('\n');
  assert.doesNotMatch(src, /writeFile|appendFile|mkdirSync|renameSync|rmSync|unlinkSync|node:fs/);
  fs.rmSync(root, { recursive: true, force: true });
});
