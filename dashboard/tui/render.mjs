// Pure renderer: render(state, {cols, rows, color}) -> string[] (exactly `rows`
// lines, each `cols` visible cells wide). No I/O. ASCII-only cell math.
import { COLUMN_ORDER } from './model.mjs';
import { columnWidths, layoutColumn, PREFIX } from './layout.mjs';
import { helpBox } from './help.mjs';
import { bodyHeight, workCounts } from './reducer.mjs';
import { paint } from './palette.mjs';
import { renderReader } from './reader-render.mjs';
import { verbCountsHint } from './modeling-actions.mjs';
import { inputLine } from './capture.mjs';
import { dependencyCues } from './dependencies.mjs';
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

  const widths = columnWidths(cols);
  const cues = dependencyCues(COLUMN_ORDER.flatMap((c) => state.cols[c]), selectedTicket(st));
  const lineSets = COLUMN_ORDER.map((c) => layoutColumn(state.cols[c], widths[COLUMN_ORDER.indexOf(c)]));

  out.push(
    COLUMN_ORDER.map((c, i) => {
      const scroll = state.scroll[c] || 0;
      const more = (scroll > 0 ? '^' : '') + (scroll + h < lineSets[i].length ? 'v' : '');
      const hidden = lineSets[i].filter((l, n) => l.kind === 'card' && l.first && cues.related.has(l.ticket.id) && (n < scroll || n >= scroll + h)).length;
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
      if (line.kind === 'gap') {
        row += ' '.repeat(w);
        return;
      }
      const t = line.ticket;
      const selected = i === state.col && line.idx === state.rows[c];
      const mark = line.first
        ? `[${state.selection.includes(t.id) ? '*' : ' '}]${cues.cueFor(t)} `
        : ' '.repeat(PREFIX);
      const cell = fit(mark + line.text, w);
      const kind = cues.kindOf(t);
      row += selected ? paint(cell, 'select', color) : kind ? paint(cell, kind, color) : cell;
    });
    out.push(row);
  }

  let foot = ' h for help';
  if (state.input) foot = inputLine(state.input);
  else if (state.message) foot = ` ${state.message}`;
  else if (state.selection.length) foot = ` ${state.selection.length} selected  ${verbCountsHint(state)}`;
  out.push(paint(fit(foot, cols), 'dim', color));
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
