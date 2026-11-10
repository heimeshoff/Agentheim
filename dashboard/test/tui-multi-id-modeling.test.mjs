import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reduce, initialState } from '../tui/reducer.mjs';
import { render } from '../tui/render.mjs';

function task(id, status, mtimeMs) {
  return { id, title: `Title ${id}`, status, type: 'feature', context: 'alpha', path: `x/${id}.md`, mtimeMs, dependsOn: [] };
}
// backlog b-1 b-2 b-3 ; todo t-1 t-2 ; done d-1
function tree() {
  return {
    root: '/x', layout: 'board', migrationPending: false, project: { name: 'Demo' }, locations: {}, warnings: [],
    contexts: [{ name: 'alpha', lifecycle: {
      backlog: [task('b-1', 'backlog', 9), task('b-2', 'backlog', 8), task('b-3', 'backlog', 7)],
      todo: [task('t-1', 'todo', 40), task('t-2', 'todo', 30)],
      doing: [], done: [task('d-1', 'done', 1)],
    } }],
  };
}
const key = (k) => ({ type: 'key', key: k });
const press = (s, ...ks) => {
  let st = s;
  for (const k of ks) st = reduce(st, key(k)).state;
  return st;
};
// select b-1..b-3 (column), then t-1, t-2 -> 5 selected: 3 backlog + 2 todo
function five() {
  const s0 = initialState({ tree: tree(), cols: 160, rows: 30 });
  return press(s0, 'column', 'right', 'column');
}

test('5 selected: promote emits exactly one multi-id command over the 3 backlog cards', () => {
  const s = five();
  assert.equal(s.selection.length, 5);
  const r = reduce(s, key('promote'));
  assert.equal(r.effects.length, 1);
  assert.deepEqual(r.effects[0].ids, ['b-1', 'b-2', 'b-3']);
  assert.equal(r.effects[0].command, '/agentheim:modeling promote b-1 b-2 b-3');
});

test('refine over the same selection emits one command for its eligible set', () => {
  const r = reduce(five(), key('refine'));
  assert.equal(r.effects.length, 1);
  assert.equal(r.effects[0].command, '/agentheim:modeling refine b-1 b-2 b-3');
});

test('dismiss uses its own eligibility (backlog and todo) in one command', () => {
  const s = press(five(), 'left', 'left'); // irrelevant move; selection unchanged
  const withDone = press({ ...s, col: 3 }, 'space'); // also select d-1 (ineligible for dismiss)
  const r = reduce(withDone, key('dismiss'));
  assert.equal(r.effects.length, 1);
  assert.equal(r.effects[0].command, '/agentheim:modeling dismiss b-1 b-2 b-3 t-1 t-2');
  assert.deepEqual(r.effects[0].ids, ['b-1', 'b-2', 'b-3', 't-1', 't-2']);
});

test('ineligible cards stay selected after a modeling launch', () => {
  const r = reduce(five(), key('promote'));
  assert.deepEqual(r.state.selection.sort(), ['t-1', 't-2']);
  assert.match(r.state.message, /2 not eligible, still selected/);
});

test('the action line shows a count per verb', () => {
  const lines = render(five(), { cols: 160, rows: 30, color: false });
  const foot = lines[lines.length - 1];
  assert.match(foot, /5 selected/);
  assert.match(foot, /work 2 of 5/);
  assert.match(foot, /refine 3 of 5/);
  assert.match(foot, /promote 3 of 5/);
  assert.match(foot, /dismiss 5 of 5/);
});
