// Reader view renderer (infrastructure-zxv5y): title row, wrapped markdown body,
// footer with scroll position. Pure; same contract as render().
import { paint } from './palette.mjs';
import { readerLines, readerHeight, readerMaxScroll } from './reader.mjs';

function fit(text, width) {
  const s = String(text).replace(/[\r\n\t]/g, ' ');
  if (s.length > width) return width > 1 ? s.slice(0, width - 1) + '~' : s.slice(0, width);
  return s + ' '.repeat(width - s.length);
}

export function renderReader(state, { cols, rows, color = true }) {
  const r = state.reader;
  const size = { cols, rows };
  const h = readerHeight(size);
  const lines = readerLines(r, cols);
  const max = readerMaxScroll(r, size);
  const scroll = Math.max(0, Math.min(max, r.scroll || 0));
  const out = [paint(fit(` ${r.title} - ${r.id}`, cols), 'title', color)];
  for (let i = 0; i < h; i++) {
    const l = lines[scroll + i];
    out.push(l ? paint(fit(l.text, cols), l.style, color) : ' '.repeat(cols));
  }
  const pct = max === 0 ? 100 : Math.round((scroll / max) * 100);
  out.push(paint(fit(` ${pct}%  esc/q back  up/dn pgup/pgdn home/end scroll`, cols), 'dim', color));
  while (out.length < rows) out.push(' '.repeat(cols));
  return out.slice(0, rows);
}
