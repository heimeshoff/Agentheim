// Pure reducer: reduce(state, event) -> { state, effects }. No I/O.
// Events: {type:'key', key}  key in up|down|left|right|quit
//         {type:'tree', tree} {type:'resize', cols, rows}
// Effects: {type:'quit'}
import { COLUMN_ORDER, columnsFromTree, columnLines } from './model.mjs';

/** Rows available to a column body: total minus title, column header, footer. */
export function bodyHeight(state) {
  return Math.max(1, state.size.rows - 3);
}

function selectedLine(lines, row) {
  return lines.findIndex((l) => l.kind === 'card' && l.idx === row);
}

/** Adjust one column's scroll so its selected card stays in view. */
function ensureVisible(state, name) {
  const tickets = state.cols[name];
  const lines = columnLines(tickets);
  const h = bodyHeight(state);
  let scroll = state.scroll[name] || 0;
  const sel = tickets.length ? selectedLine(lines, state.rows[name]) : -1;
  if (sel >= 0) {
    if (sel < scroll) scroll = sel;
    if (sel >= scroll + h) scroll = sel - h + 1;
    // keep the BC header visible when it sits directly above the first card shown
    if (scroll === sel && sel > 0 && lines[sel - 1].kind === 'bc' && h > 1) scroll = sel - 1;
  }
  scroll = Math.max(0, Math.min(scroll, Math.max(0, lines.length - h)));
  if (scroll === state.scroll[name]) return state;
  return { ...state, scroll: { ...state.scroll, [name]: scroll } };
}

function ensureAll(state) {
  let s = state;
  for (const c of COLUMN_ORDER) s = ensureVisible(s, c);
  return s;
}

export function initialState({ tree = null, cols = 80, rows = 24 } = {}) {
  const base = {
    cols: { backlog: [], todo: [], doing: [], done: [] },
    col: 0,
    rows: { backlog: 0, todo: 0, doing: 0, done: 0 },
    scroll: { backlog: 0, todo: 0, doing: 0, done: 0 },
    size: { cols, rows },
    projectName: null,
    migrationPending: false,
  };
  return tree ? applyTree(base, tree) : base;
}

function applyTree(state, tree) {
  const cols = columnsFromTree(tree);
  const rows = { ...state.rows };
  for (const c of COLUMN_ORDER) {
    const prev = state.cols[c][state.rows[c]];
    const found = prev ? cols[c].findIndex((t) => t.id === prev.id) : -1;
    rows[c] = found >= 0 ? found : Math.max(0, Math.min(state.rows[c], cols[c].length - 1));
  }
  return ensureAll({
    ...state,
    cols,
    rows,
    projectName: (tree && tree.project && tree.project.name) || null,
    migrationPending: !!(tree && tree.migrationPending),
  });
}

export function reduce(state, event) {
  switch (event.type) {
    case 'tree':
      return { state: applyTree(state, event.tree), effects: [] };
    case 'resize':
      return { state: ensureAll({ ...state, size: { cols: event.cols, rows: event.rows } }), effects: [] };
    case 'key':
      return reduceKey(state, event.key);
    default:
      return { state, effects: [] };
  }
}

function reduceKey(state, key) {
  const name = COLUMN_ORDER[state.col];
  switch (key) {
    case 'quit':
      return { state, effects: [{ type: 'quit' }] };
    case 'left':
    case 'right': {
      const next = Math.max(0, Math.min(COLUMN_ORDER.length - 1, state.col + (key === 'left' ? -1 : 1)));
      if (next === state.col) return { state, effects: [] };
      return { state: { ...state, col: next }, effects: [] };
    }
    case 'up':
    case 'down': {
      const len = state.cols[name].length;
      if (len === 0) return { state, effects: [] };
      const row = Math.max(0, Math.min(len - 1, state.rows[name] + (key === 'up' ? -1 : 1)));
      if (row === state.rows[name]) return { state, effects: [] };
      const s = { ...state, rows: { ...state.rows, [name]: row } };
      return { state: ensureVisible(s, name), effects: [] };
    }
    default:
      return { state, effects: [] };
  }
}

/** The ticket under the highlight, or null (empty column). */
export function selectedTicket(state) {
  const name = COLUMN_ORDER[state.col];
  return state.cols[name][state.rows[name]] || null;
}
