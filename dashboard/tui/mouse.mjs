// Mouse layer for the terminal board (infrastructure-d060v). Pure: SGR 1006 report
// parsing and click / wheel hit-testing against the tabbed one-column layout.
// Left click and wheel only; right-click (Herdr swallows it) is ignored, and no
// action is reachable only by a mouse button (ADR-0086 amendment 2026-11-10).
import { COLUMN_ORDER } from './model.mjs';
import { layoutColumn } from './layout.mjs';
import { reduce, bodyHeight, visibleTickets } from './reducer.mjs';
import { tabRanges, actionBarRanges } from './render.mjs';

export const MOUSE_ON = '\x1b[?1000h\x1b[?1006h';
export const MOUSE_OFF = '\x1b[?1006l\x1b[?1000l';

export const WHEEL_STEP = 3;
const TAB_ROW = 1; // 0-based screen row of the tab bar
const BODY_TOP = 3; // title, tab bar, rule

/**
 * Split a stdin chunk into SGR mouse events and the remaining (keyboard) text.
 * A malformed or truncated report is swallowed (no event, nothing leaks into
 * the keyboard text). Coordinates in events are 0-based.
 */
export function extractMouse(chunk) {
  const s = String(chunk);
  const events = [];
  const re = /\x1b\[<([0-9;]*)([A-Za-z]?)/g;
  const rest = s.replace(re, (_m, params, term) => {
    const p = params.split(';');
    if ((term === 'M' || term === 'm') && p.length === 3 && p.every((n) => /^[0-9]+$/.test(n))) {
      const [b, x, y] = p.map(Number);
      const kind = b & 64 ? 'wheel' : b & 32 ? 'motion' : 'button';
      events.push({
        type: 'mouse', kind, button: b & 3, down: term === 'M',
        dir: kind === 'wheel' ? ((b & 1) ? 'down' : 'up') : null,
        x: Math.max(0, x - 1), y: Math.max(0, y - 1),
      });
    }
    return '';
  });
  return { events, rest };
}

const none = (state) => ({ state, effects: [] });

/** Reduce one parsed mouse event. Returns { state, effects } like `reduce`. */
export function reduceMouse(state, ev) {
  if (!ev || ev.type !== 'mouse') return none(state);
  if (state.input || state.help) return none(state);
  if (ev.kind === 'wheel') return wheel(state, ev.dir);
  if (ev.kind !== 'button' || !ev.down || ev.button !== 0) return none(state); // right/middle/release/motion
  if (state.reader) return none(state);
  return click(state, ev.x, ev.y);
}

function wheel(state, dir) {
  const sign = dir === 'up' ? -1 : 1;
  if (state.reader) {
    let r = { state, effects: [] };
    for (let i = 0; i < WHEEL_STEP; i++) r = reduce(r.state, { type: 'key', key: sign < 0 ? 'up' : 'down' });
    return r;
  }
  const name = COLUMN_ORDER[state.col];
  const lines = layoutColumn(visibleTickets(state, name));
  const max = Math.max(0, lines.length - bodyHeight(state));
  const scroll = Math.max(0, Math.min(max, (state.scroll[name] || 0) + sign * WHEEL_STEP));
  if (scroll === (state.scroll[name] || 0)) return none(state);
  return { state: { ...state, scroll: { ...state.scroll, [name]: scroll } }, effects: [] };
}

function click(state, x, y) {
  const { cols, rows } = state.size;
  if (y === TAB_ROW) {
    const hit = tabRanges(state, cols).findIndex((r) => x >= r.start && x < r.end);
    return hit >= 0 && hit !== state.col ? { state: { ...state, col: hit, message: null }, effects: [] } : none(state);
  }
  if (y >= BODY_TOP && y < BODY_TOP + bodyHeight(state)) {
    const name = COLUMN_ORDER[state.col];
    const line = layoutColumn(visibleTickets(state, name))[(state.scroll[name] || 0) + y - BODY_TOP];
    if (!line || line.kind !== 'card') return none(state);
    if (line.idx !== state.rows[name]) return { state: { ...state, message: null, rows: { ...state.rows, [name]: line.idx } }, effects: [] };
    return reduce(state, { type: 'key', key: 'space' }); // click on the highlighted card toggles selection
  }
  if (y === rows - 1 && !state.selection.length) {
    const btn = actionBarRanges(state, cols).find((r) => x >= r.start && x < r.end);
    return btn ? reduce(state, { type: 'key', key: btn.verb }) : none(state);
  }
  return none(state);
}
