// infrastructure-mqbhr: the terminal board's "beside the board" Herdr launcher,
// every herdr call through an injected seam (never a real herdr).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createBoardHerdrLauncher } from '../herdr-launch.mjs';

const BOARD = 'p-board';
const ROOT = '/proj';

function fake({ dead = [], neighbour = null, agentStart = { ok: true } } = {}) {
  const calls = [];
  const asyncCalls = [];
  let n = 0;
  const exec = (bin, args) => {
    calls.push(args);
    const [a, b] = args;
    if (a === 'pane' && b === 'split') return JSON.stringify({ result: { pane: { pane_id: `p-${++n}` } } });
    if (a === 'pane' && b === 'get') {
      if (dead.includes(args[3])) { const e = new Error('exit 1'); e.stdout = JSON.stringify({ error: { code: 'pane_not_found' } }); throw e; }
      return JSON.stringify({ result: { pane: { pane_id: args[3] } } });
    }
    if (a === 'pane' && b === 'neighbor') {
      return JSON.stringify({ result: { neighbor: neighbour ? { neighbor_pane_id: neighbour } : {} } });
    }
    if (a === 'agent' && b === 'list') return JSON.stringify({ result: { agents: [] } });
    throw new Error(`unexpected ${args.join(' ')}`);
  };
  const execAsync = (bin, args, opts, cb) => {
    asyncCalls.push(args);
    if (agentStart.code) { const e = new Error('exit 1'); e.stdout = JSON.stringify({ error: { code: agentStart.code } }); cb(e, e.stdout); }
    else cb(null, '{}');
  };
  return { calls, asyncCalls, exec, execAsync };
}
const make = (f, over = {}) => createBoardHerdrLauncher({ binaryPath: 'herdr', root: ROOT, boardPaneId: BOARD, exec: f.exec, execAsync: f.execAsync, ...over });
const splits = (f) => f.calls.filter((a) => a[0] === 'pane' && a[1] === 'split');
const arg = (a, flag) => a[a.indexOf(flag) + 1];

test('launch 1 splits the board pane right; launch 2 stacks down on the first session pane', () => {
  const f = fake(); const l = make(f); const msgs = [];
  l.launch('/agentheim:work a', (m) => msgs.push(m));
  l.launch('/agentheim:work b', (m) => msgs.push(m));
  l.launch('/agentheim:work c', (m) => msgs.push(m));
  const [s1, s2, s3] = splits(f);
  assert.equal(arg(s1, '--pane'), BOARD); assert.equal(arg(s1, '--direction'), 'right');
  assert.equal(arg(s2, '--pane'), 'p-1'); assert.equal(arg(s2, '--direction'), 'down');
  assert.equal(arg(s3, '--pane'), 'p-2'); // anchor advanced
  for (const s of [s2, s3]) assert.notEqual(arg(s, '--pane'), BOARD);
  for (const s of [s1, s2, s3]) {
    assert.equal(arg(s, '--cwd'), ROOT);
    assert.ok(s.includes('--no-focus')); assert.ok(!s.includes('--focus'));
  }
  assert.equal(f.asyncCalls.length, 3);
  assert.equal(arg(f.asyncCalls[0], '--pane'), 'p-1');
  assert.deepEqual(msgs.map((m) => /^launched in Herdr/.test(m)), [true, true, true]);
});

test('a closed anchor falls back to the board neighbour; no neighbour id restarts with the first-launch rule', () => {
  let f = fake({ dead: ['p-1'], neighbour: 'p-side' }); let l = make(f);
  l.launch('/agentheim:work a'); l.launch('/agentheim:work b');
  assert.deepEqual(f.calls.find((a) => a[1] === 'neighbor' && a.includes(BOARD)), ['pane', 'neighbor', '--pane', BOARD, '--direction', 'right']);
  const s = splits(f)[1];
  assert.equal(arg(s, '--pane'), 'p-side'); assert.equal(arg(s, '--direction'), 'down');

  f = fake({ dead: ['p-1'], neighbour: null }); l = make(f);
  l.launch('/agentheim:work a'); l.launch('/agentheim:work b');
  const s2 = splits(f)[1];
  assert.equal(arg(s2, '--pane'), BOARD); assert.equal(arg(s2, '--direction'), 'right');
});

test('unset HERDR_PANE_ID takes the ADR-0082 topology (api snapshot, not a board split)', () => {
  const calls = [];
  const exec = (bin, args) => {
    calls.push(args);
    if (args[0] === 'api') return JSON.stringify({ result: { snapshot: { panes: [{ pane_id: 'x', cwd: ROOT, workspace_id: 'w' }] } } });
    if (args[0] === 'pane') return JSON.stringify({ result: { pane: { pane_id: 'p-9' } } });
    return JSON.stringify({ result: { agents: [] } });
  };
  const asyncCalls = [];
  const l = createBoardHerdrLauncher({ binaryPath: 'herdr', root: ROOT, exec, execAsync: (b, a, o, cb) => { asyncCalls.push(a); cb(null, '{}'); } });
  l.launch('/agentheim:work a');
  assert.deepEqual(calls[0], ['api', 'snapshot']);
  assert.equal(arg(asyncCalls[0], '--pane'), 'p-9');
});

test('agent_not_ready is "launched, blocked", never a failure, and issues no close/retry', () => {
  const f = fake({ agentStart: { code: 'agent_not_ready' } }); const msgs = [];
  make(f).launch('/agentheim:work a', (m) => msgs.push(m));
  assert.equal(msgs.length, 1);
  assert.match(msgs[0], /launched, blocked - unblock it in the pane/);
  assert.doesNotMatch(msgs[0], /failed/);
  assert.equal(f.asyncCalls.length, 1);
  assert.ok(!f.calls.some((a) => a.includes('close')));
});

test('another agent start failure is reported as a failed launch', () => {
  const f = fake({ agentStart: { code: 'boom' } }); const msgs = [];
  make(f).launch('/agentheim:work a', (m) => msgs.push(m));
  assert.match(msgs[0], /launch failed/);
});

test('no TUI launch path reads focus from pane list', () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const src = fs.readFileSync(path.join(here, '..', 'herdr-launch.mjs'), 'utf8');
  const tui = src.slice(src.indexOf('export function createBoardHerdrLauncher'));
  assert.doesNotMatch(tui, /'list'\]|\.focused\b|focused_pane_id/);
  const f = fake(); make(f).launch('/agentheim:work a');
  assert.ok(!f.calls.some((a) => a[0] === 'pane' && a[1] === 'list'));
});
