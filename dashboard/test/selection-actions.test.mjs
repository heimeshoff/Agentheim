import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  refineCommandFor, promoteCommandFor, dismissCommandFor, workCommandFor,
} from '../app/modeling-command.js';
import { eligibleFor, isReady } from '../app/selection-actions.js';
import { applyTaskMove } from '../../lib/task-lifecycle.mjs';

test('single-string builder output is unchanged for every action', () => {
  assert.equal(workCommandFor('a'), '/agentheim:work a');
  assert.equal(workCommandFor(' a '), '/agentheim:work a');
  assert.equal(workCommandFor(''), '/agentheim:work');
  assert.equal(refineCommandFor('a'), '/agentheim:modeling refine a');
  assert.equal(refineCommandFor(), '/agentheim:modeling refine');
  assert.equal(promoteCommandFor('a'), '/agentheim:modeling promote a');
  assert.equal(promoteCommandFor(null), '/agentheim:modeling promote');
  assert.equal(dismissCommandFor('a'), '/agentheim:modeling dismiss a');
  assert.equal(dismissCommandFor('  '), '/agentheim:modeling dismiss');
});

test('builders accept an id array', () => {
  assert.equal(workCommandFor(['a', 'b']), '/agentheim:work a b');
  assert.equal(refineCommandFor(['a', 'b']), '/agentheim:modeling refine a b');
  assert.equal(promoteCommandFor(['a', ' b ']), '/agentheim:modeling promote a b');
  assert.equal(dismissCommandFor(['a']), '/agentheim:modeling dismiss a');
  assert.equal(workCommandFor([]), '/agentheim:work');
});

test('eligibleFor promote over 5 with 3 in backlog', () => {
  const tickets = ['a', 'b', 'c'].map((id) => ({ id, status: 'backlog' }))
    .concat([{ id: 'd', status: 'todo' }, { id: 'e', status: 'done' }]);
  const r = eligibleFor('promote', ['a', 'b', 'c', 'd', 'e'], tickets);
  assert.equal(r.hint, 'promote 3 of 5');
  assert.deepEqual(r.eligible, ['a', 'b', 'c']);
  assert.deepEqual(r.ineligible, ['d', 'e']);
});

test('eligibleFor refine, work, dismiss rules', () => {
  const tickets = [
    { id: 'b1', status: 'backlog' },
    { id: 'dn', status: 'done' },
    { id: 't1', status: 'todo', dependsOn: ['dn'] },
    { id: 't2', status: 'todo', dependsOn: ['b1'] },
    { id: 'dk', status: 'doing' },
  ];
  const sel = ['b1', 'dn', 't1', 't2', 'dk', 'missing'];
  assert.deepEqual(eligibleFor('refine', sel, tickets).eligible, ['b1']);
  assert.deepEqual(eligibleFor('work', sel, tickets).eligible, ['t1']);
  assert.deepEqual(eligibleFor('dismiss', sel, tickets).eligible, ['b1', 't1', 't2']);
});

test('isReady agrees with the lifecycle readiness rule (pinned)', () => {
  const BC = 'bc';
  const root = mkdtempSync(path.join(tmpdir(), 'vfdhc-'));
  try {
    const bcDir = path.join(root, '.agentheim', 'board', BC);
    for (const f of ['backlog', 'todo', 'doing', 'done']) mkdirSync(path.join(bcDir, f), { recursive: true });
    const put = (folder, id, deps = []) => writeFileSync(path.join(bcDir, folder, `${id}.md`),
      `---\nid: ${id}\ntitle: t\nstatus: ${folder}\ntype: feature\ncontext: ${BC}\ncreated: 2026-01-01\ncompleted:\ncommit:\ndepends_on: [${deps.join(', ')}]\nblocks: []\ntags: []\n---\n\nbody\n`);
    put('done', 'bc-done');
    put('todo', 'bc-open');
    const fixtures = [
      ['bc-nodeps', []], ['bc-met', ['bc-done']], ['bc-unmet', ['bc-open']],
      ['bc-mixed', ['bc-done', 'bc-open']], ['bc-dangling', ['bc-ghost']],
    ];
    for (const [id, deps] of fixtures) put('backlog', id, deps);
    const byId = new Map([
      ['bc-done', { id: 'bc-done', status: 'done' }],
      ['bc-open', { id: 'bc-open', status: 'todo' }],
    ]);
    const outcomes = [];
    for (const [id, deps] of fixtures) {
      const lifecycleOk = applyTaskMove(root, id, 'backlog', 'todo', { context: BC }).ok;
      outcomes.push(lifecycleOk);
      assert.equal(isReady({ id, status: 'todo', dependsOn: deps }, byId), lifecycleOk, id);
    }
    assert.deepEqual(outcomes, [true, true, false, false, false]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('modules import nothing from node: and touch no DOM', () => {
  for (const f of ['modeling-command.js', 'selection-actions.js']) {
    const src = readFileSync(new URL(`../app/${f}`, import.meta.url), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '');
    assert.ok(!/from\s+['"]node:/.test(src) && !/require\(/.test(src), f);
    assert.ok(!/\b(document|window)\./.test(src), f);
  }
});
