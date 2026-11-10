// infrastructure-mqbhr: shell wiring + launcher selection (bridge kind).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { selectLauncher } from '../tui/index.mjs';
import { runBoard } from '../tui/shell.mjs';

const ESC = String.fromCharCode(27);

function home(bridge) {
  const h = fs.mkdtempSync(path.join(os.tmpdir(), 'mqbhr-'));
  if (bridge) {
    fs.mkdirSync(path.join(h, '.config', 'agentheim'), { recursive: true });
    fs.writeFileSync(path.join(h, '.config', 'agentheim', 'config.json'), JSON.stringify({ schema: 1, bridge }));
  }
  return h;
}

test('a non-Herdr bridge selection (vscode, none, unset) selects no launcher: clipboard', () => {
  for (const b of ['vscode', 'none', null]) {
    assert.equal(selectLauncher('/r', { homedir: home(b), env: {}, resolve: () => ({ path: 'herdr' }) }), undefined);
  }
});

test('herdr bridge selects a launcher; an unresolvable binary falls back to clipboard', () => {
  assert.ok(selectLauncher('/r', { homedir: home('herdr'), env: { HERDR_PANE_ID: 'p' }, resolve: () => ({ path: 'herdr' }) }));
  assert.equal(selectLauncher('/r', { homedir: home('herdr'), env: {}, resolve: () => ({ path: null }) }), undefined);
});

test('the shell routes a launch effect to the launcher and shows its later status', async () => {
  const handlers = {};
  const stdin = { setRawMode() {}, resume() {}, pause() {}, on: (e, f) => { handlers[e] = f; }, off() {} };
  const out = [];
  const stdout = { columns: 100, rows: 30, isTTY: false, write: (s) => out.push(s), on() {}, off() {} };
  const task = (id, status) => ({ id, title: id, status, type: 'feature', context: 'alpha', path: 'x/' + id + '.md', mtimeMs: 1, dependsOn: [] });
  const tree = { root: '/x', layout: 'board', migrationPending: false, project: { name: 'Demo' }, locations: {}, warnings: [],
    contexts: [{ name: 'alpha', lifecycle: { backlog: [task('b-1', 'backlog')], todo: [task('t-1', 'todo')], doing: [], done: [] } }] };
  const seen = [];
  let report;
  const launcher = { launch(command, r) { seen.push(command); report = r; return 'launching'; } };
  const p = runBoard({ root: '/x', stdin, stdout, buildTree: () => tree, watch: () => ({ close() {} }), env: {}, launcher });
  for (const ch of [' ', ESC + '[C', 'a', 'w']) handlers.data(ch);
  assert.equal(seen.length, 1);
  assert.match(seen[0], /^\/agentheim:work /);
  report('launched, blocked - unblock it in the pane: x');
  assert.match(out.join(''), /blocked - unblock it in the pane/);
  handlers.data('q');
  await p;
});
