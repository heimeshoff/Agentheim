// infrastructure-k7w2r: h-for-help box, no vim movement, start-of-card dependency
// cues with colour, blank line between cards, wrapped multi-line card titles.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reduce, initialState, selectedTicket } from '../tui/reducer.mjs';
import { render } from '../tui/render.mjs';
import { decodeKeys, CHAR_KEYS, SEQ_KEYS } from '../tui/shell.mjs';
import { HELP_ITEMS } from '../tui/help.mjs';
import { wrapText, columnWidths, textWidth } from '../tui/layout.mjs';

const ESC = String.fromCharCode(27);
const key = (k) => ({ type: 'key', key: k });
const press = (s, ...ks) => ks.reduce((st, k) => reduce(st, key(k)).state, s);

function task(id, title, folder, mtimeMs, dependsOn = []) {
  return { id, title, status: folder, type: 'feature', context: 'alpha', path: `x/${id}.md`, mtimeMs, dependsOn, blocks: [] };
}
function tree(lifecycle) {
  return { root: '/x', layout: 'board', migrationPending: false, project: { name: 'Demo' }, locations: {}, warnings: [],
    contexts: [{ name: 'alpha', lifecycle: { backlog: [], todo: [], doing: [], done: [], ...lifecycle } }] };
}
const small = () => tree({
  todo: [task('t-1', 'First card', 'todo', 30), task('t-2', 'Second card', 'todo', 20), task('t-3', 'Third card', 'todo', 10)],
});
const SGR_G = new RegExp(String.fromCharCode(27) + '\\[[0-9;]*m', 'g');
// colour-off output keeps reverse video for the highlight; strip it for positional assertions
const stripped = (ls) => ls.map((l) => l.replace(SGR_G, ''));
const lines = (s, o = {}) => {
  const out = render(s, { cols: 120, rows: 30, color: false, ...o });
  return o.color ? out : stripped(out);
};

test('footer is exactly one line reading h for help; the legend and shortcut lines are gone', () => {
  const o = lines(initialState({ tree: small(), cols: 120, rows: 30 }));
  assert.equal(o[o.length - 1].trim(), 'h for help');
  assert.equal(o[o.length - 2].trim(), '', 'no legend line above the footer');
  const all = o.join('\n');
  assert.ok(!all.includes('held by highlight') && !all.includes('spc sel'));
});

test('h opens the help box listing keys and marks one per line; esc, q and h close it', () => {
  const s0 = initialState({ tree: small(), cols: 120, rows: 30 });
  const open = press(s0, 'help');
  assert.equal(open.help, true);
  const o = lines(open);
  for (const item of HELP_ITEMS) assert.ok(o.some((l) => l.includes(item.text)), item.text);
  for (const frag of ['! - this task is blocked', 'the highlighted task depends on this one', 'this task depends on the highlighted one', '+n - n related']) {
    assert.equal(o.filter((l) => l.includes(frag)).length, 1, frag);
  }
  assert.ok(o.every((l) => l.length === 120));
  for (const closer of ['escape', 'quit', 'help']) {
    const r = reduce(open, key(closer));
    assert.equal(r.state.help, false, closer + ' closes');
    assert.deepEqual(r.effects, [], closer + ' does not exit');
  }
});

test('while help is open board keys change nothing and emit no effect', () => {
  const open = press(initialState({ tree: small(), cols: 120, rows: 30 }), 'right', 'help');
  for (const k of ['space', 'work', 'refine', 'promote', 'dismiss', 'column', 'down', 'up', 'left', 'right', 'enter', 'capture']) {
    const r = reduce(open, key(k));
    assert.deepEqual(r.effects, [], k);
    assert.deepEqual(r.state, { ...open, message: null }, k);
  }
});

test('every decoder key is documented in the help box or proven a no-op in every state (fail closed)', () => {
  const names = new Set([...Object.values(CHAR_KEYS), ...Object.values(SEQ_KEYS)]);
  const documented = new Set(HELP_ITEMS.flatMap((i) => i.keys));
  const IGNORED = new Set(['pageup', 'pagedown', 'home', 'end']); // reader-only keys
  const base = initialState({ tree: tree({
    backlog: [task('b-1', 'Back one', 'backlog', 5)],
    todo: [task('t-1', 'First', 'todo', 30), task('t-2', 'Second', 'todo', 20)],
  }), cols: 120, rows: 30 });
  const states = [base, press(base, 'right'), press(base, 'right', 'down'), press(base, 'right', 'space'), press(base, 'right', 'down', 'space')];
  for (const k of names) {
    if (documented.has(k)) continue;
    assert.ok(IGNORED.has(k), k + ' is decoded but neither documented in HELP_ITEMS nor in the ignored set');
    for (const st of states) {
      const r = reduce(st, key(k));
      assert.deepEqual(r.effects, [], k);
      assert.deepEqual(r.state, { ...st, message: null }, k + ' must be a no-op');
    }
  }
  for (const k of ['escape', 'up', 'refine', 'promote', 'dismiss', 'work', 'column', 'enter', 'capture', 'help', 'quit', 'space']) {
    assert.ok(documented.has(k), k + ' documented');
  }
});

test('h, j, k, l no longer move; arrows still do', () => {
  assert.deepEqual(decodeKeys('jkl'), []);
  assert.deepEqual(decodeKeys('h'), ['help']);
  const s = initialState({ tree: small(), cols: 120, rows: 30 });
  assert.deepEqual(decodeKeys(ESC + '[C'), ['right']);
  assert.equal(press(s, 'right').col, 1);
  const moved = press(s, 'right', 'down');
  assert.equal(selectedTicket(moved).id, 't-2');
});

test('cue marks sit at the card start with distinct SGR colours; glyphs distinguish them under NO_COLOR', () => {
  const t = tree({ todo: [task('t-b', 'Blocked card', 'todo', 30, ['t-x']), task('t-x', 'Blocker card', 'todo', 20), task('t-f', 'Free card', 'todo', 10)] });
  const s = press(initialState({ tree: t, cols: 120, rows: 30 }), 'right'); // highlight Blocked card
  const plain = lines(s).join('\n');
  assert.match(plain, /^.{30}\[ \]! Blocked card/m);
  assert.match(plain, /< Blocker card/);
  const coloured = lines(s, { color: true }).join('\n');
  const sgr = (text) => {
    const m = new RegExp(ESC + '\\[([0-9;]*)m[^\\n]*?' + text).exec(coloured);
    return m && m[1];
  };
  assert.equal(sgr('Free card'), null, 'independent card is uncoloured');
  const down = press(s, 'down'); // highlight Blocker card: Blocked card is its dependent
  const c2 = lines(down, { color: true }).join('\n');
  const blockedCode = new RegExp(ESC + '\\[([0-9;]*)m[^\\n]*?Blocked card').exec(c2)[1];
  const blockerCodeFromFirst = new RegExp(ESC + '\\[([0-9;]*)m[^\\n]*?Blocker card').exec(coloured)[1];
  assert.notEqual(blockedCode, blockerCodeFromFirst, 'dependent and blocker carry distinct colours');
  assert.ok(blockedCode && blockerCodeFromFirst);
  // a plain blocked card (not highlighted, not related to the highlight) has its own colour
  const t2 = tree({ todo: [task('t-h', 'Highlight card', 'todo', 40), task('t-b', 'Plain blocked', 'todo', 30, ['t-gone'])] });
  const c3 = lines(press(initialState({ tree: t2, cols: 120, rows: 30 }), 'right'), { color: true }).join('\n');
  const plainBlocked = new RegExp(ESC + '\\[([0-9;]*)m[^\\n]*?Plain blocked').exec(c3)[1];
  assert.ok(plainBlocked);
  assert.notEqual(plainBlocked, blockerCodeFromFirst, 'blocked differs from blocker');
  assert.notEqual(plainBlocked, blockedCode, 'blocked differs from dependent');
});

test('consecutive cards are separated by one blank line', () => {
  const o = lines(initialState({ tree: small(), cols: 120, rows: 30 }));
  const at = (t) => o.findIndex((l) => l.includes(t));
  assert.equal(at('Second card') - at('First card'), 2);
  assert.equal(at('Third card') - at('Second card'), 2);
  assert.equal(o[at('First card') + 1].slice(30, 60).trim(), '');
});

test('a title longer than the column wraps with no characters lost; the card is one navigation stop', () => {
  const long = 'Alpha beta gamma delta epsilon zetaetaiotakappalambdamuxinuomicron pi rho';
  const t = tree({ todo: [task('t-1', long, 'todo', 30), task('t-2', 'Next', 'todo', 20)] });
  const cols = 60;
  const s = press(initialState({ tree: t, cols, rows: 30 }), 'right');
  const o = render(s, { cols, rows: 30, color: false });
  const w = columnWidths(cols)[1];
  const body = stripped(o).map((l) => l.slice(15, 15 + w));
  const first = body.findIndex((l) => l.startsWith('[ ]'));
  const parts = [];
  for (let i = first; i < body.length && body[i].trim() !== ''; i++) parts.push(body[i].slice(5).trim());
  assert.ok(parts.length > 2, 'wrapped onto several lines');
  assert.equal(parts.join('').replace(/ /g, ''), long.replace(/ /g, ''), 'no characters lost');
  assert.ok(body.slice(first + 1, first + parts.length).every((l) => l.startsWith('     ')), 'continuation lines indent under the title; only the first line carries the checkbox');
  assert.ok(!body.some((l) => l.startsWith('>')), 'no cursor chevron');
  assert.equal(selectedTicket(press(s, 'down')).id, 't-2', 'one down = next card, not next line');
  assert.deepEqual(wrapText('abcdefghij', 4), ['abcd', 'efgh', 'ij']);
  assert.ok(textWidth(columnWidths(cols)[0]) < columnWidths(cols)[0]);
});

test('the highlighted card and its whole wrapped body stay visible while scrolling a long column', () => {
  const many = Array.from({ length: 30 }, (_, i) => task(`t-${i}`, `Filler task number ${i} with a long enough title to wrap`, 'todo', 1000 - i));
  const cols = 60;
  const rows = 14;
  let s = press(initialState({ tree: tree({ todo: many }), cols, rows }), 'right');
  for (let i = 0; i < 29; i++) {
    s = press(s, 'down');
    const o = render(s, { cols, rows, color: false }).map((l) => l.slice(15, 30));
    const hl = o.findIndex((l, n) => n > 1 && l.includes(ESC + '[7m')); // row 1 is the column header
    assert.ok(hl > 1, 'highlight visible after ' + (i + 1) + ' downs');
    // the continuation line of the highlighted card must be visible too
    assert.ok(o[hl + 1] !== undefined && o[hl + 1].trim() !== '', 'whole wrapped card visible at step ' + i);
  }
  assert.ok(s.scroll.todo > 0);
  for (let i = 0; i < 40; i++) s = press(s, 'up');
  assert.equal(s.scroll.todo, 0);
});

test('the help box describes the checkbox, the highlight and the > < ! marks in plain words', async () => {
  const { helpLines } = await import('../tui/help.mjs');
  const text = helpLines().join('\n');
  assert.match(text, /\[ \]/);
  assert.match(text, /\[\*\]/);
  assert.match(text, /highlighted card.*reverse video/);
  assert.match(text, /^> - this task depends on the highlighted one/m);
  assert.match(text, /^< - the highlighted task depends on this one/m);
  assert.match(text, /^! - this task is blocked/m);
  assert.doesNotMatch(text, /^\) /m);
});
