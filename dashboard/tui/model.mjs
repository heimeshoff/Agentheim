// Pure board model for the terminal board (ADR-0086 §1/§5): projects the
// /api/tree read model into four columns of tickets grouped by BC, and flattens
// a column into display lines. Reuses the web board's framework-free modules.
import { COLUMN_ORDER, treeToColumns } from '../app/board-data.js';
import { sortTickets } from '../app/board-sort.js';

export { COLUMN_ORDER };

/** Group a column's tickets by BC (alphabetical), newest-modified first inside a BC. */
export function groupByContext(tickets) {
  const byBc = new Map();
  for (const t of tickets) {
    const k = t.context || '';
    if (!byBc.has(k)) byBc.set(k, []);
    byBc.get(k).push(t);
  }
  const out = [];
  for (const bc of [...byBc.keys()].sort()) out.push(...sortTickets(byBc.get(bc), 'mtime-desc'));
  return out;
}

/** tree -> { backlog, todo, doing, done } arrays of tickets, BC-grouped. */
export function columnsFromTree(tree) {
  const raw = treeToColumns(tree);
  const cols = {};
  for (const c of COLUMN_ORDER) cols[c] = groupByContext(raw[c]);
  return cols;
}

/** Flatten one column into display lines: BC headers interleaved with cards. */
export function columnLines(tickets) {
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
