// Layout for the terminal board (infrastructure-sbk04). Pure. The board is a tab
// bar over ONE full-width column: BC header lines and exactly one display row per
// card (no wrapping, no gap lines). A card is one navigation stop on one line.
// Cell math is Unicode-aware: every glyph the board draws is a single-cell BMP
// character; titles may carry wide (CJK / emoji) characters, which count as two.

/** Cells reserved at a card's start: "[ ]" checkbox, one dependency-mark cell, one space. */
export const PREFIX = 5;

/** The dependency-count glyph (single-cell BMP; the builder's mock-up uses it). */
export const CHAIN = '⛓';

/** Terminal cell width of one code point (0 combining, 2 wide, else 1). */
function cpWidth(cp) {
  if (cp < 32 || (cp >= 0x7f && cp < 0xa0)) return 0;
  if ((cp >= 0x300 && cp <= 0x36f) || (cp >= 0x200b && cp <= 0x200f) || (cp >= 0xfe00 && cp <= 0xfe0f)) return 0;
  if (
    (cp >= 0x1100 && cp <= 0x115f) || (cp >= 0x2e80 && cp <= 0xa4cf) || (cp >= 0xac00 && cp <= 0xd7a3) ||
    (cp >= 0xf900 && cp <= 0xfaff) || (cp >= 0xfe30 && cp <= 0xfe6f) || (cp >= 0xff00 && cp <= 0xff60) ||
    (cp >= 0xffe0 && cp <= 0xffe6) || (cp >= 0x1f300 && cp <= 0x1faff) || (cp >= 0x20000 && cp <= 0x3fffd)
  ) return 2;
  return 1;
}

/** Visible cell width of a string. */
export function cellWidth(s) {
  let w = 0;
  for (const ch of String(s)) w += cpWidth(ch.codePointAt(0));
  return w;
}

/** Collapse control whitespace so one logical line stays one line. */
const flat = (s) => String(s ?? '').replace(/[\r\n\t]/g, ' ');

/** Truncate to at most `width` cells, ending in an ellipsis when something was cut. */
export function truncateCells(text, width) {
  const s = flat(text);
  if (width <= 0) return '';
  if (cellWidth(s) <= width) return s;
  let out = '';
  let w = 0;
  for (const ch of s) {
    const cw = cpWidth(ch.codePointAt(0));
    if (w + cw > width - 1) break;
    out += ch;
    w += cw;
  }
  return out + '…';
}

/** Truncate (with ellipsis) or right-pad `text` to exactly `width` cells. */
export function fitCells(text, width) {
  const s = truncateCells(text, width);
  return s + ' '.repeat(Math.max(0, width - cellWidth(s)));
}

/** Left-pad `text` (after truncation) so it ends flush right within `width` cells. */
export function alignRight(text, width) {
  const s = truncateCells(text, width);
  return ' '.repeat(Math.max(0, width - cellWidth(s))) + s;
}

/** Number of depends_on ids on a ticket (0 when none). */
export function dependencyCount(t) {
  return t && Array.isArray(t.dependsOn) ? t.dependsOn.length : 0;
}

/**
 * Flatten one tab's tickets into display lines: a `bc` header whenever the BC
 * changes, then one `card` line per ticket. Exactly one line per card.
 * kind: 'bc' | 'card' (`idx` = index into `tickets`).
 */
export function layoutColumn(tickets) {
  const lines = [];
  let last = null;
  tickets.forEach((t, idx) => {
    if (t.context !== last) {
      lines.push({ kind: 'bc', bc: t.context || '(none)' });
      last = t.context;
    }
    lines.push({ kind: 'card', idx, ticket: t });
  });
  return lines;
}

/** [first, last] line indexes of card `idx` in a layout (always one line), or null. */
export function cardSpan(lines, idx) {
  const first = lines.findIndex((l) => l.kind === 'card' && l.idx === idx);
  return first < 0 ? null : [first, first];
}

/**
 * Shared column metrics for one tab's cards at `cols` cells: the id and type
 * columns are padded to the widest value (id capped so the title keeps room),
 * the title takes the rest, and a right-hand zone holds the dependency count.
 */
export function columnMetrics(tickets, cols) {
  const typeW = tickets.reduce((m, t) => Math.max(m, cellWidth(t.type || '')), 0);
  const maxId = tickets.reduce((m, t) => Math.max(m, cellWidth(t.id || '')), 0);
  const maxDeps = tickets.reduce((m, t) => Math.max(m, dependencyCount(t)), 0);
  const depW = maxDeps > 0 ? 2 + String(maxDeps).length : 0; // "⛓ N"
  const depZone = depW ? depW + 1 : 0;
  const fixedNoId = PREFIX + 2 + typeW + 2 + 1; // prefix, gaps, type, one trailing spare
  const idW = Math.max(1, Math.min(maxId, cols - fixedNoId - depZone - 10));
  const titleW = Math.max(1, cols - fixedNoId - idW - depZone);
  return { idW, typeW, depW, titleW };
}

/** One card's plain row (exactly `cols` cells): [ ]X id  type  title … ⛓ N */
export function cardText(ticket, { selected, cue, done }, m, cols) {
  const deps = dependencyCount(ticket);
  const dep = m.depW ? ' ' + alignRight(deps > 0 ? `${CHAIN} ${deps}` : '', m.depW) : '';
  const row =
    `${done ? '   ' : `[${selected ? '*' : ' '}]`}${cue} ` +
    fitCells(ticket.id || '', m.idW) + '  ' +
    fitCells(ticket.type || '', m.typeW) + '  ' +
    fitCells(ticket.title || ticket.id || '', m.titleW) +
    dep + ' ';
  return fitCells(row, cols);
}
