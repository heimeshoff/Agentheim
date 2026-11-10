// Pure reducer: reduce(state, event) -> { state, effects }. No I/O.
// Events: {type:'key', key}  key in up|down|left|right|quit
//         {type:'tree', tree} {type:'resize', cols, rows}
//         key also: space (toggle select) column (select/clear column) escape (clear)
//         work refine promote dismiss;  {type:'status', message}
// Effects: {type:'quit'} | {type:'launch', action, ids, command}
// Selection is a list of ticket ids (survives live refresh by id). Command text and
// eligibility come from the shared web-board modules (ADR-0071 grammar).
import { COLUMN_ORDER, columnsFromTree } from './model.mjs';
import { columnWidths, layoutColumn, cardSpan } from './layout.mjs';
import { eligibleFor } from '../app/selection-actions.js';
import { readerMaxScroll, readerHeight } from './reader.mjs';
import { reduceInput, emptyInput } from './capture.mjs';
import { workCommandFor, refineCommandFor, promoteCommandFor, dismissCommandFor } from '../app/modeling-command.js';

const COMMANDS = {
  work: workCommandFor,
  refine: refineCommandFor,
  promote: promoteCommandFor,
  dismiss: dismissCommandFor,
};

function allTickets(state) {
  return COLUMN_ORDER.flatMap((c) => state.cols[c]);
}

/** Action-line counts for the work action over the current selection. */
export function workCounts(state) {
  return eligibleFor('work', state.selection, allTickets(state));
}

/** Rows available to a column body: total minus title, column header, footer line. */
export function bodyHeight(state) {
  return Math.max(1, state.size.rows - 3);
}

/** Adjust one column's scroll so its whole highlighted card stays in view (when it fits). */
function ensureVisible(state, name) {
  const tickets = state.cols[name];
  const width = columnWidths(state.size.cols)[COLUMN_ORDER.indexOf(name)];
  const lines = layoutColumn(tickets, width);
  const h = bodyHeight(state);
  let scroll = state.scroll[name] || 0;
  const span = tickets.length ? cardSpan(lines, state.rows[name]) : null;
  if (span) {
    const [first, last] = span;
    if (last >= scroll + h) scroll = last - h + 1;
    if (first < scroll) scroll = first;
    // keep the BC header visible when it sits directly above the first card shown
    if (scroll === first && first > 0 && lines[first - 1].kind === 'bc' && h > 1 && last - (first - 1) < h) scroll = first - 1;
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
    selection: [],
    message: null,
    reader: null,
    input: null,
    help: false,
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
  const present = new Set(COLUMN_ORDER.flatMap((c) => cols[c].map((t) => t.id)));
  return ensureAll({
    ...state,
    selection: state.selection.filter((id) => present.has(id)),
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
    case 'text':
      return state.input ? reduceInput(state, event) : { state, effects: [] };
    case 'key':
      return reduceKey({ ...state, message: null }, event.key);
    case 'doc': {
      // the reader's file text (or error) arrives from the shell's open-doc effect
      if (!state.reader || state.reader.path !== event.path) return { state, effects: [] };
      return { state: { ...state, reader: { ...state.reader, text: event.text ?? null, error: event.error || null } }, effects: [] };
    }
    case 'status':
      return { state: { ...state, message: event.message || null }, effects: [] };
    default:
      return { state, effects: [] };
  }
}

function reduceReaderKey(state, key) {
  const r = state.reader;
  const max = readerMaxScroll(r, state.size);
  const page = Math.max(1, readerHeight(state.size) - 1);
  const to = (n) => ({ state: { ...state, reader: { ...r, scroll: Math.max(0, Math.min(max, n)) } }, effects: [] });
  switch (key) {
    case 'escape':
    case 'quit':
      return { state: { ...state, reader: null }, effects: [] };
    case 'up': return to(r.scroll - 1);
    case 'down': return to(r.scroll + 1);
    case 'pageup': return to(r.scroll - page);
    case 'pagedown': return to(r.scroll + page);
    case 'home': return to(0);
    case 'end': return to(max);
    default: return { state, effects: [] };
  }
}

function reduceKey(state, key) {
  if (state.input) return reduceInput(state, { type: 'key', key });
  if (state.reader) return reduceReaderKey(state, key);
  if (state.help) {
    // the help box swallows every key but its closers
    return key === 'escape' || key === 'quit' || key === 'help' ? { state: { ...state, help: false }, effects: [] } : { state, effects: [] };
  }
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
    case 'space': {
      const t = selectedTicket(state);
      if (!t) return { state, effects: [] };
      const on = state.selection.includes(t.id);
      const selection = on ? state.selection.filter((id) => id !== t.id) : [...state.selection, t.id];
      return { state: { ...state, selection }, effects: [] };
    }
    case 'column': {
      const ids = state.cols[name].map((t) => t.id);
      if (ids.length === 0) return { state, effects: [] };
      const all = ids.every((id) => state.selection.includes(id));
      const selection = all
        ? state.selection.filter((id) => !ids.includes(id))
        : [...state.selection, ...ids.filter((id) => !state.selection.includes(id))];
      return { state: { ...state, selection }, effects: [] };
    }
    case 'enter': {
      const t = selectedTicket(state);
      if (!t || !t.path) return { state, effects: [] };
      return {
        state: { ...state, reader: { id: t.id, title: t.title || t.id, path: t.path, text: null, error: null, scroll: 0 } },
        effects: [{ type: 'open-doc', path: t.path }],
      };
    }
    case 'help':
      return { state: { ...state, help: true }, effects: [] };
    case 'capture':
      return { state: { ...state, input: emptyInput() }, effects: [] };
    case 'escape':
      return { state: { ...state, selection: [] }, effects: [] };
    case 'work':
    case 'refine':
    case 'promote':
    case 'dismiss':
      return reduceAction(state, key);
    default:
      return { state, effects: [] };
  }
}

function reduceAction(state, action) {
  const hl = selectedTicket(state);
  // work acts on the selection (or the highlighted card when nothing is selected);
  // refine/promote/dismiss do the same and emit ONE multi-id command (ADR-0087).
  const ids = state.selection.length ? state.selection : hl ? [hl.id] : [];
  if (ids.length === 0) return { state: { ...state, message: `${action}: nothing to act on` }, effects: [] };
  const { eligible, ineligible } = eligibleFor(action, ids, allTickets(state));
  if (eligible.length === 0) {
    const why = action === 'work' ? 'no selected card is ready (todo with every dependency done)' : `the card is not eligible for ${action}`;
    return { state: { ...state, message: `${action}: ${why}` }, effects: [] };
  }
  const command = COMMANDS[action](eligible);
  const selection = state.selection.filter((id) => !eligible.includes(id));
  const note = ineligible.length ? ` (${ineligible.length} not eligible, still selected)` : '';
  return {
    state: { ...state, selection, message: `${action}: launching ${eligible.length}${note}` },
    effects: [{ type: 'launch', action, ids: eligible, command }],
  };
}

/** The ticket under the highlight, or null (empty column). */
export function selectedTicket(state) {
  const name = COLUMN_ORDER[state.col];
  return state.cols[name][state.rows[name]] || null;
}
