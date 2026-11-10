import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { reduce, initialState } from '../tui/reducer.mjs';
import { render } from '../tui/render.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const ESC = String.fromCharCode(27);
const key = (k) => ({ type: 'key', key: k });

function task(id, title, folder, context, mtimeMs, dependsOn = [], blocks = []) {
  return { id, title, status: folder, type: 'feature', context, path: `x/${id}.md`, mtimeMs, dependsOn, blocks };
}
function tree(lifecycle) {
  return { root: '/x', layout: 'board', migrationPending: false, project: { name: 'Demo' }, locations: {}, warnings: [],
    contexts: [{ name: 'alpha', lifecycle: { backlog: [], todo: [], doing: [], done: [], ...lifecycle } }] };
}
const base = () => tree({
  // mtime-desc: Blocked(30) first, Blocker(20), Free(10)
  todo: [task('t-blocked', 'Blocked card', 'todo', 'alpha', 30, ['t-blocker']), task('t-blocker', 'Blocking card', 'todo', 'alpha', 20), task('t-free', 'Free card', 'todo', 'alpha', 10)],
});
const lines = (s, color = false) => render(s, { cols: 120, rows: 24, color });
const find = (ls, t) => ls.find((l) => l.includes(t));

test('snapshot: blocked, blocking and independent cards differ by glyph; legend present', () => {
  const s = reduce(initialState({ tree: base(), cols: 120, rows: 24 }), key('right')).state; // highlight 'Blocked card'
  const o = lines(s);
  assert.match(find(o, 'Blocked card'), /Blocked card\s*!/, 'blocked marker');
  assert.match(find(o, 'Blocking card'), /Blocking card\s*<(\s|$)/, 'blocker marker');
  assert.doesNotMatch(find(o, 'Free card'), /Free card\s*[!<)]/, 'independent unmarked');
  assert.ok(o.some((l) => l.includes('! blocked') && l.includes('<') && l.includes(')')), 'legend line');
  const file = path.join(here, 'fixtures', 'tui-snapshots', 'dependency-cues-120x24.txt');
  const out = o.join('\n') + '\n';
  if (process.env.UPDATE_SNAPSHOTS || !fs.existsSync(file)) fs.writeFileSync(file, out);
  assert.equal(out, fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'));
});

test('highlighting the blocker marks its dependent', () => {
  let s = initialState({ tree: base(), cols: 120, rows: 24 });
  s = reduce(s, key('right')).state; // todo column
  s = reduce(s, key('down')).state; // Blocking card
  const o = lines(s);
  assert.match(find(o, 'Blocked card'), /Blocked card\s*\)/);
});

test('colour off: no SGR yet cues stay as glyphs; colour on still carries them', () => {
  let s = initialState({ tree: base(), cols: 120, rows: 24 });
  s = reduce(s, key('right')).state;
  assert.ok(!lines(s, false).join('').includes(ESC));
  assert.match(find(lines(s, false), 'Blocking card'), /<\s*$|<\s/);
});

test('dangling depends_on shows as blocked; done dependency does not', () => {
  const t = tree({
    todo: [task('t-dangle', 'Dangling card', 'todo', 'alpha', 30, ['nope']), task('t-ok', 'Satisfied card', 'todo', 'alpha', 20, ['d-1'])],
    done: [task('d-1', 'Done one', 'done', 'alpha', 1)],
  });
  const s = reduce(initialState({ tree: t, cols: 120, rows: 24 }), key('right')).state;
  const o = lines(s);
  assert.match(find(o, 'Dangling card'), /Dangling card\s*!/);
  assert.doesNotMatch(find(o, 'Satisfied card'), /Satisfied card\s*[!<)]/);
});

test('off-screen related card shows a +n indicator on its column header', () => {
  const many = Array.from({ length: 30 }, (_, i) => task(`t-${i}`, `Filler ${i}`, 'todo', 'alpha', 1000 - i));
  const t = tree({ todo: [...many, task('t-last', 'Last dep', 'todo', 'alpha', 1, ['t-0'])] });
  let s = reduce(initialState({ tree: t, cols: 120, rows: 12 }), key('right')).state; // highlight t-0 (top)
  const header = render(s, { cols: 120, rows: 12, color: false })[1];
  assert.match(header, /TODO 31[^A-Z]*\+1/);
});

test('dependency logic is imported from app/board-dependencies.js, not re-implemented', () => {
  const src = fs.readFileSync(path.join(here, '..', 'tui', 'dependencies.mjs'), 'utf8');
  assert.match(src, /import \{[^}]*resolveHoverDependencies[^}]*\} from '\.\.\/app\/board-dependencies\.js'/);
  assert.doesNotMatch(src, /function resolveHoverDependencies/);
});
