// Pure renderer: render(state, {cols, rows, color}) -> string[] (exactly `rows`
// lines, each `cols` visible cells wide). No I/O. Unicode-aware cell math
// (layout.mjs): tab bar, one full-width column of one-row cards, dependency rule,
// action bar. The tab and action-bar cell ranges are exposed as pure helpers so
// a later mouse layer can hit-test them (infrastructure-d060v).
import { COLUMN_ORDER } from './model.mjs';
import { layoutColumn, columnMetrics, cardText, fitCells, cellWidth, truncateCells } from './layout.mjs';
import { helpBox } from './help.mjs';
import { CHROME_ROWS, bodyHeight, selectedTicket, visibleTickets } from './reducer.mjs';
import { paint } from './palette.mjs';
import { renderReader } from './reader-render.mjs';
import { verbCountsHint } from './modeling-actions.mjs';
import { inputRows } from './capture.mjs';
import { dependencyCues, needsText } from './dependencies.mjs';
import { eligibleFor } from '../app/selection-actions.js';

export const TAB_SEP = ' │ ';
const RULE = '─';
const label = (c) => c[0].toUpperCase() + c.slice(1);

/** Related cards of the highlight that sit outside the scroll window of the active tab. */
function hiddenRelated(state, lines, cues, h) {
  const name = COLUMN_ORDER[state.col];
  const scroll = state.scroll[name] || 0;
  return lines.filter((l, n) => l.kind === 'card' && cues.related.has(l.ticket.id) && (n < scroll || n >= scroll + h)).length;
}

/** Tab texts in COLUMN_ORDER: "Backlog 10" (+ " +n" on the active tab). Counts reflect the BC filter. */
function tabTexts(state, hidden) {
  return COLUMN_ORDER.map((c, i) => {
    const n = visibleTickets(state, c).length;
    return `${label(c)} ${n}` + (i === state.col && hidden ? ` +${hidden}` : '');
  });
}

function activeHidden(state, cols) {
  const st = { ...state, size: { cols, rows: state.size.rows } };
  const lines = layoutColumn(visibleTickets(st, COLUMN_ORDER[st.col]));
  const cues = dependencyCues(COLUMN_ORDER.flatMap((c) => st.cols[c]), selectedTicket(st));
  return hiddenRelated(st, lines, cues, bodyHeight(st));
}

/** Cell ranges [start, end) of every tab on the tab bar row (line index 1). Hit-test helper. */
export function tabRanges(state, cols) {
  const texts = tabTexts(state, activeHidden(state, cols));
  let x = 0;
  return COLUMN_ORDER.map((name, i) => {
    const start = x;
    x += cellWidth(texts[i]) + cellWidth(TAB_SEP);
    return { name, start, end: start + cellWidth(texts[i]) };
  });
}

const VERBS = [['refine', 'Refine'], ['promote', 'Promote'], ['work', 'Work']];
const HELP_HINT = '? help';

/** Verbs that apply to the selection (or the highlighted card when nothing is selected). */
export function actionVerbs(state) {
  const all = COLUMN_ORDER.flatMap((c) => state.cols[c]);
  const hl = selectedTicket(state);
  const ids = state.selection.length ? state.selection : hl ? [hl.id] : [];
  return VERBS.filter(([v]) => eligibleFor(v, ids, all).eligible.length > 0).map(([verb, text]) => ({ verb, text: `[${text}]` }));
}

function actionItems(state) {
  return [...actionVerbs(state), { verb: 'help', text: HELP_HINT }];
}

/** Cell ranges of the action bar's buttons (and the help hint) on the footer row, right-aligned. */
export function actionBarRanges(state, cols) {
  const items = actionItems(state);
  const total = items.reduce((n, it) => n + cellWidth(it.text), 0) + (items.length - 1);
  let x = Math.max(0, cols - 1 - total); // one trailing spare cell
  return items.map((it) => {
    const start = x;
    x += cellWidth(it.text) + 1;
    return { verb: it.verb, start, end: start + cellWidth(it.text) };
  });
}

function actionBarLine(state, cols) {
  const items = actionItems(state);
  const [first] = actionBarRanges(state, cols);
  return fitCells(' '.repeat(first.start) + items.map((it) => it.text).join(' '), cols);
}

export function render(state, { cols, rows, color = true } = {}) {
  cols = cols ?? state.size.cols;
  rows = rows ?? state.size.rows;
  const st = { ...state, size: { cols, rows } };
  if (state.reader) return renderReader(st, { cols, rows, color });
  const h = bodyHeight(st);
  const out = [];
  const name = COLUMN_ORDER[state.col];

  // title line: project on the left, BC filter on the right
  const left = state.migrationPending
    ? 'Layout migration pending - run the migration, then reopen the board'
    : `agentheim · ${state.projectName || 'Agentheim'}`;
  const right = `BC: ${state.bc == null ? 'all' : state.bc} (b)`;
  const rightW = Math.min(cellWidth(right), Math.max(0, cols - 3));
  const leftW = Math.max(0, cols - rightW - 3);
  out.push(paint(fitCells(' ' + fitCells(left, leftW) + ' ' + fitCells(right, rightW) + ' ', cols), 'title', color));

  const all = COLUMN_ORDER.flatMap((c) => state.cols[c]);
  const hl = selectedTicket(st);
  const cues = dependencyCues(all, hl);
  const tickets = visibleTickets(st, name);
  const lines = layoutColumn(tickets);
  const scroll = state.scroll[name] || 0;

  // tab bar (clipped, never overflowing, on a very narrow terminal)
  const texts = tabTexts(st, hiddenRelated(st, lines, cues, h));
  let bar = '';
  let used = 0;
  COLUMN_ORDER.forEach((c, i) => {
    const t = truncateCells(texts[i], Math.max(0, cols - used));
    bar += paint(t, i === state.col ? ['select', 'title'] : [c, 'title'], color);
    used += cellWidth(t);
    if (i < COLUMN_ORDER.length - 1) {
      const sep = truncateCells(TAB_SEP, Math.max(0, cols - used));
      bar += paint(sep, 'dim', color);
      used += cellWidth(sep);
    }
  });
  out.push(bar + ' '.repeat(Math.max(0, cols - used)));
  out.push(paint(RULE.repeat(cols), 'dim', color));

  // body: only the active tab, one row per card
  const m = columnMetrics(tickets, cols);
  for (let r = 0; r < h; r++) {
    const line = lines[scroll + r];
    if (!line) { out.push(' '.repeat(cols)); continue; }
    if (line.kind === 'bc') { out.push(paint(fitCells(line.bc, cols), ['bc', 'title'], color)); continue; }
    const t = line.ticket;
    const cell = cardText(t, { selected: state.selection.includes(t.id), done: name === 'done', cue: cues.cueFor(t) }, m, cols);
    const kind = cues.kindOf(t);
    out.push(line.idx === state.rows[name] ? paint(cell, 'select', color) : kind ? paint(cell, kind, color) : cell);
  }

  // dependency rule: the highlighted card's dependencies, or a plain rule
  const needs = needsText(hl, all);
  let rule = RULE.repeat(cols);
  if (needs) {
    const text = RULE + RULE + ' ' + truncateCells(needs, Math.max(0, cols - 4)) + ' ';
    rule = text + RULE.repeat(Math.max(0, cols - cellWidth(text)));
  }
  out.push(paint(fitCells(rule, cols), 'dim', color));

  // footer: input / status / selection line take over; otherwise the action bar
  let foot;
  if (state.input) {
    for (const r of inputRows(state.input, cols, Math.max(1, rows - CHROME_ROWS))) out.push(paint(r, 'dim', color));
    foot = null;
  } else if (state.message) foot = ` ${state.message}`;
  else if (state.selection.length) foot = ` ${state.selection.length} selected  ${verbCountsHint(state)}`;
  else foot = actionBarLine(st, cols);
  if (foot != null) out.push(paint(fitCells(foot, cols), 'dim', color));

  while (out.length < rows) out.push(' '.repeat(cols));
  const screen = out.slice(0, rows);
  return state.help ? overlayHelp(state, st, { cols, rows, color }) : screen;
}

/** Centre the help box over the (plain) board; the box itself is painted. */
function overlayHelp(state, st, { cols, rows, color }) {
  // strip SGR (reverse video survives colour-off) so the box can be sliced in by column
  const plain = render({ ...st, help: false }, { cols, rows, color: false }).map((l) => l.replace(/\x1b\[[0-9;]*m/g, ''));
  const box = helpBox(cols, rows);
  const top = Math.max(0, Math.floor((rows - box.length) / 2));
  const left = Math.max(0, Math.floor((cols - box[0].length) / 2));
  return plain.map((line, r) => {
    const b = box[r - top];
    if (b === undefined) return line;
    const right = line.slice(left + b.length);
    return line.slice(0, left) + paint(b, 'title', color) + right;
  });
}
