// Help box for the terminal board (infrastructure-k7w2r): one item per line, plain
// words, every board key and every dependency mark. `keys` names the reducer key
// events an item documents, so a test can assert no handled key goes undocumented.
import { CUE } from './dependencies.mjs';
import { CHAIN } from './layout.mjs';

export const HELP_ITEMS = [
  { keys: ['up', 'down', 'left', 'right'], text: 'Up / Down - move between cards;  Left / Right - switch tabs' },
  { keys: ['space'], text: 'Space - select / unselect the card' },
  { keys: ['column'], text: 'a - select / unselect the whole column' },
  { keys: ['escape'], text: 'Esc - clear the selection (closes this box or the reader first)' },
  { keys: ['enter'], text: 'Enter - read the task' },
  { keys: ['work'], text: 'w - start a work session for the selected tasks' },
  { keys: ['refine'], text: 'r - refine the selected tasks' },
  { keys: ['promote'], text: 'p - promote the selected tasks' },
  { keys: ['dismiss'], text: 'x - dismiss the selected tasks' },
  { keys: ['capture'], text: 'c - capture a new idea' },
  { keys: ['filter'], text: 'b - filter by BC: press to cycle all, then each BC' },
  { keys: ['help'], text: 'h or ? - show / hide this help' },
  { keys: ['quit'], text: 'q - quit (Ctrl-C also quits)' },
];

export const MARK_ITEMS = [
  `${CUE.blocked} - this task is blocked: something it depends on is not done`,
  `${CUE.blocker} - the highlighted task depends on this one`,
  `${CUE.dependent} - this task depends on the highlighted one`,
  '+n - n related tasks are scrolled out of view (shown on the active tab)',
  `${CHAIN} n - this task depends on n others (right edge of the row)`,
  'The rule above the bottom line lists what the highlighted task needs',
  '[ ] - a card has a checkbox; [*] means it is selected. Done cards have no checkbox and cannot be selected',
  'The highlighted card is shown in reverse video (light block), no marker',
];

/** All help lines in display order (keys, a blank line, then marks). */
export function helpLines() {
  return ['Keys', ...HELP_ITEMS.map((i) => i.text), '', 'Marks (on a card row)', ...MARK_ITEMS, '', 'Esc, q, h or ? closes this box'];
}

/** Bordered box lines (each the same width), sized to fit inside cols x rows. */
export function helpBox(cols, rows) {
  const lines = helpLines();
  const inner = Math.max(1, Math.min(cols - 4, Math.max(...lines.map((l) => l.length))));
  const maxBody = Math.max(1, rows - 2);
  const body = lines.slice(0, maxBody).map((l) => '| ' + (l.length > inner ? l.slice(0, inner) : l + ' '.repeat(inner - l.length)) + ' |');
  const edge = '+' + '-'.repeat(inner + 2) + '+';
  return [edge, ...body, edge];
}
