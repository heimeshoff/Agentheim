// Column layout for the terminal board (infrastructure-k7w2r). Pure. Turns a
// column's tickets into display lines at a given column width: BC headers, cards
// wrapped onto as many lines as their title needs, and one blank gap line between
// consecutive cards. A card is one navigation stop spanning `first..last` lines.

/** Four equal column widths; the last takes the remainder. */
export function columnWidths(cols) {
  const base = Math.floor(cols / 4);
  return [base, base, base, cols - base * 3];
}

/** Cells reserved at a card's start: cursor `>`, select `*`, dependency mark. */
export const PREFIX = 5; // "[ ]" checkbox, one dependency-mark cell, one space

/** Width available to title text inside a column of `width` cells (1 trailing spare). */
export function textWidth(width) {
  return Math.max(1, width - PREFIX - 1);
}

/** Word-wrap `text` to `width`; a word longer than the width is hard-broken. Never loses characters. */
export function wrapText(text, width) {
  const w = Math.max(1, width);
  const words = String(text).replace(/[\r\n\t]/g, ' ').split(/ +/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (let word of words) {
    while (word.length > w) {
      if (cur) { lines.push(cur); cur = ''; }
      lines.push(word.slice(0, w));
      word = word.slice(w);
    }
    if (!cur) cur = word;
    else if (cur.length + 1 + word.length <= w) cur += ' ' + word;
    else { lines.push(cur); cur = word; }
  }
  if (cur || lines.length === 0) lines.push(cur);
  return lines;
}

/**
 * Flatten one column into display lines for a column of `width` cells.
 * kind: 'bc' | 'gap' | 'card' (first line, `first: true`) | 'card' continuation (`first: false`).
 */
export function layoutColumn(tickets, width) {
  const lines = [];
  let last = null;
  let prevCard = false;
  tickets.forEach((t, idx) => {
    if (t.context !== last) {
      lines.push({ kind: 'bc', bc: t.context || '(none)' });
      last = t.context;
      prevCard = false;
    }
    if (prevCard) lines.push({ kind: 'gap' });
    wrapText(t.title || t.id, textWidth(width)).forEach((text, n) => {
      lines.push({ kind: 'card', idx, ticket: t, text, first: n === 0 });
    });
    prevCard = true;
  });
  return lines;
}

/** [first, last] line indexes of card `idx` in a layout, or null. */
export function cardSpan(lines, idx) {
  const first = lines.findIndex((l) => l.kind === 'card' && l.idx === idx);
  if (first < 0) return null;
  let end = first;
  while (end + 1 < lines.length && lines[end + 1].kind === 'card' && lines[end + 1].idx === idx) end++;
  return [first, end];
}
