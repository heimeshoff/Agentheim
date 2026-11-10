// Pure renderer: render(state, {cols, rows, color}) -> string[] (exactly `rows`
// lines, each `cols` visible cells wide). No I/O. ASCII-only cell math.
import { COLUMN_ORDER, columnLines } from './model.mjs';
import { bodyHeight, workCounts } from './reducer.mjs';
import { paint } from './palette.mjs';
import { renderReader } from './reader-render.mjs';
import { verbCountsHint } from './modeling-actions.mjs';
import { inputLine } from './capture.mjs';
import { dependencyCues, LEGEND } from './dependencies.mjs';
import { selectedTicket } from './reducer.mjs';

function fit(text, width) {
  const s = String(text).replace(/[\r\n\t]/g, ' ');
  if (s.length > width) return width > 1 ? s.slice(0, width - 1) + '~' : s.slice(0, width);
  return s + ' '.repeat(width - s.length);
}

export function render(state, { cols, rows, color = true } = {}) {
  cols = cols ?? state.size.cols;
  rows = rows ?? state.size.rows;
  const st = { ...state, size: { cols, rows } };
  if (state.reader) return renderReader(st, { cols, rows, color });
  const h = bodyHeight(st);
  const out = [];

  const title = state.migrationPending
    ? ' Layout migration pending - run the migration, then reopen the board'
    : ` ${state.projectName || 'Agentheim'} - board`;
  out.push(paint(fit(title, cols), 'title', color));

  const base = Math.floor(cols / 4);
  const widths = COLUMN_ORDER.map((_, i) => (i === 3 ? cols - base * 3 : base));
  const cues = dependencyCues(COLUMN_ORDER.flatMap((c) => state.cols[c]), selectedTicket(st));
  const lineSets = COLUMN_ORDER.map((c) => columnLines(state.cols[c]));

  out.push(
    COLUMN_ORDER.map((c, i) => {
      const scroll = state.scroll[c] || 0;
      const more = (scroll > 0 ? '^' : '') + (scroll + h < lineSets[i].length ? 'v' : '');
      const hidden = lineSets[i].filter((l, n) => l.kind === 'card' && cues.related.has(l.ticket.id) && (n < scroll || n >= scroll + h)).length;
      const label = ` ${c.toUpperCase()} ${state.cols[c].length}${more ? ' ' + more : ''}${hidden ? ' +' + hidden : ''}`;
      const cell = fit(label, widths[i]);
      return paint(cell, i === state.col ? [c, 'title', 'select'] : [c, 'title'], color);
    }).join('')
  );

  for (let r = 0; r < h; r++) {
    let row = '';
    COLUMN_ORDER.forEach((c, i) => {
      const w = widths[i];
      const line = lineSets[i][(state.scroll[c] || 0) + r];
      if (!line) {
        row += ' '.repeat(w);
        return;
      }
      if (line.kind === 'bc') {
        row += paint(fit(` ${line.bc}`, w), 'bc', color);
        return;
      }
      const selected = i === state.col && line.idx === state.rows[c];
      const cell = fit(`${selected ? '>' : ' '}${state.selection.includes(line.ticket.id) ? '*' : ' '}${line.ticket.title || line.ticket.id}`, w - 1) + cues.cueFor(line.ticket);
      row += selected ? paint(cell, 'select', color) : cell;
    });
    out.push(row);
  }

  let foot = ' move  spc sel  a col  esc clr  w work  r refine  p promote  x dismiss  c capture  q quit';
  if (state.input) foot = inputLine(state.input);
  else if (state.message) foot = ` ${state.message}`;
  else if (state.selection.length) foot = ` ${state.selection.length} selected  ${verbCountsHint(state)}`;
  out.push(paint(fit(LEGEND, cols), 'dim', color));
  out.push(paint(fit(foot, cols), 'dim', color));
  while (out.length < rows) out.push(' '.repeat(cols));
  return out.slice(0, rows);
}
