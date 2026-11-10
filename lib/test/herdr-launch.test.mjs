// infrastructure-zvzed: lib/herdr-launch.mjs with every external seam injected.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import {
  buildClaudeArgv,
  deriveHerdrAgentName,
  cwdsMatch,
  openHerdrPane,
  startHerdrAgent,
  HerdrLaunchError,
} from '../herdr-launch.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const NAME_RE = /^[a-z][a-z0-9_-]{0,31}$/;

test('buildClaudeArgv keeps ADR-0018 order', () => {
  assert.deepEqual(buildClaudeArgv({ name: 'n', model: 'opus', skipPermissions: true, prompt: 'p' }), [
    '-n', 'n', '--model', 'opus', '--dangerously-skip-permissions', 'p',
  ]);
  assert.deepEqual(buildClaudeArgv({ name: 'n', model: '', skipPermissions: false, prompt: 'p' }), ['-n', 'n', 'p']);
});

test('deriveHerdrAgentName always matches the Herdr grammar', () => {
  const inputs = ['Hello World', '123 abc', '', null, undefined, '!!!', 'x'.repeat(100), 'Ünïcode ✓', 'a'];
  for (const i of inputs) assert.match(deriveHerdrAgentName(i), NAME_RE);
  const live = ['hello-world', 'hello-world-2'];
  assert.equal(deriveHerdrAgentName('Hello World', live), 'hello-world-3');
  const long = 'x'.repeat(40);
  const base = deriveHerdrAgentName(long);
  const dup = deriveHerdrAgentName(long, [base]);
  assert.match(dup, NAME_RE);
  assert.notEqual(dup, base);
});

test('cwdsMatch tolerates separator, trailing separator and win32 case', () => {
  assert.equal(cwdsMatch('C:/Proj/', 'c:/proj', 'win32'), true);
  assert.equal(cwdsMatch('/a/b', '/a/c', 'linux'), false);
  assert.equal(cwdsMatch('', '', 'linux'), false);
});

test('openHerdrPane splits when a cwd-matched pane exists, with windowsHide on every call', () => {
  const calls = [];
  const exec = (bin, args, opts) => {
    calls.push({ args, opts });
    if (args[0] === 'api') return JSON.stringify({ result: { snapshot: { panes: [{ pane_id: 'p1', workspace_id: 'w1', cwd: '/proj' }] } } });
    return JSON.stringify({ result: { pane: { pane_id: 'p2' } } });
  };
  const id = openHerdrPane({ binaryPath: 'herdr', root: '/proj', displayName: 'x', exec, platform: 'linux' });
  assert.equal(id, 'p2');
  assert.deepEqual(calls[1].args.slice(0, 3), ['pane', 'split', '--pane']);
  assert.ok(calls.every((c) => c.opts.windowsHide === true));
});

test('openHerdrPane creates a workspace when no pane matches', () => {
  const exec = (bin, args) =>
    args[0] === 'api'
      ? JSON.stringify({ result: { snapshot: { panes: [] } } })
      : JSON.stringify({ result: { root_pane: { pane_id: 'r1' } } });
  assert.equal(openHerdrPane({ binaryPath: 'h', root: '/proj', displayName: 'lbl', exec }), 'r1');
});

test('openHerdrPane reports the failing stage', () => {
  const stage = (exec) => {
    try {
      openHerdrPane({ binaryPath: 'h', root: '/p', displayName: 'x', exec, platform: 'linux' });
    } catch (e) {
      assert.ok(e instanceof HerdrLaunchError);
      return e.stage;
    }
  };
  assert.equal(stage(() => { throw new Error('boom'); }), 'snapshot');
  assert.equal(stage((b, a) => { if (a[0] === 'api') return '{"result":{"snapshot":{"panes":[]}}}'; throw new Error('x'); }), 'topology');
  assert.equal(stage((b, a) => (a[0] === 'api' ? '{"result":{"snapshot":{"panes":[]}}}' : '{"result":{}}')), 'pane-id');
});

test('startHerdrAgent spawns agent start with windowsHide via the injected spawn', () => {
  let seen;
  startHerdrAgent({
    binaryPath: 'herdr', paneId: 'p9', displayName: 'My Task', model: 'sonnet', skipPermissions: false, prompt: 'go',
    exec: () => '', listAgentNames: () => ['my-task'], timeoutMs: 1234,
    spawnFn: (bin, args, opts) => { seen = { bin, args, opts }; },
  });
  assert.deepEqual(seen.args, ['agent', 'start', 'my-task-2', '--kind', 'claude', '--pane', 'p9', '--timeout', '1234', '--', '-n', 'My Task', '--model', 'sonnet', 'go']);
  assert.equal(seen.opts.windowsHide, true);
  assert.equal(seen.opts.stdio, 'ignore');
});

test('dashboard/bridge-launch-api.mjs constructs no herdr argv itself', () => {
  const src = readFileSync(path.join(here, '..', '..', 'dashboard', 'bridge-launch-api.mjs'), 'utf8');
  assert.doesNotMatch(src, /\[\s*'api'\s*,\s*'snapshot'/);
  assert.doesNotMatch(src, /'agent'\s*,\s*'start'/);
  assert.doesNotMatch(src, /'split'|'create'/);
  assert.doesNotMatch(src, /child_process/);
});
