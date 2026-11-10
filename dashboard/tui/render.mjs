// Pure renderer: render(state, {cols, rows, color}) -> string[] (exactly `rows`
// lines, each `cols` visible cells wide). No I/O. ASCII-only cell math.
import { COLUMN_ORDER, columnLines } from './model.mjs';
import { bodyHeight } from './reducer.mjs';
import { paint } from './palette.mjs';

function fit(text, width) {
  const s = String(text).replace(/[\r\n\t]/g, ' ');
  if (s.length > width) return width > 1 ? s.slice(0, width - 1) + '~' : s.slice(0, width);
  return s + ' '.repeat(width - s.length);
}

export function render(state, { cols, rows, color = true } = {}) {
  cols = cols ?? state.size.cols;
  rows = rows ?? state.size.rows;
  const st = { ...state, size: { cols, rows } };
  const h = bodyHeight(st);
  const out = [];

  const title = state.migrationPending
    ? ' Layout migration pending - run the migration, then reopen the board'
    : ` ${state.projectName || 'Agentheim'} - board`;
  out.push(paint(fit(title, cols), 'title', color));

  const base = Math.floor(cols / 4);
  const widths = COLUMN_ORDER.map((_, i) => (i === 3 ? cols - base * 3 : base));
  const lineSets = COLUMN_ORDER.map((c) => columnLines(state.cols[c]));

  out.push(
    COLUMN_ORDER.map((c, i) => {
      const scroll = state.scroll[c] || 0;
      const more = (scroll > 0 ? '^' : '') + (scroll + h < lineSets[i].length ? 'v' : '');
      const label = ` ${c.toUpperCase()} ${state.cols[c].length}${more ? ' ' + more : ''}`;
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
      const cell = fit(`${selected ? '>' : ' '} ${line.ticket.title || line.ticket.id}`, w);
      row += selected ? paint(cell, 'select', color) : cell;
    });
    out.push(row);
  }

  out.push(paint(fit(' arrows/hjkl move   q quit', cols), 'dim', color));
  while (out.length < rows) out.push(' '.repeat(cols));
  return out.slice(0, rows);
}
