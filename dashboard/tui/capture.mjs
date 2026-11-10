// Capture prompt line for the terminal board (infrastructure-m70rr): a one-line
// input whose Enter emits ONE `/agentheim:modeling <text>` launch effect through
// the web board's own builder, so the command text is identical on both boards.
import { modelingCommandFor } from '../app/modeling-command.js';
import { cellWidth, fitCells } from './layout.mjs';

export const emptyInput = () => ({ text: '', cursor: 0 });

/** Reduce one event while the input line is open. Returns { state, effects }. */
export function reduceInput(state, ev) {
  const { text, cursor } = state.input;
  const set = (input) => ({ state: { ...state, input }, effects: [] });
  if (ev.type === 'text') {
    return set({ text: text.slice(0, cursor) + ev.text + text.slice(cursor), cursor: cursor + ev.text.length });
  }
  switch (ev.key) {
    case 'escape':
      return { state: { ...state, input: null }, effects: [] };
    case 'enter': {
      if (!text.trim()) return { state, effects: [] }; // an empty line emits nothing
      return {
        state: { ...state, input: null, message: 'capture: launching' },
        effects: [{ type: 'launch', action: 'capture', ids: [], command: modelingCommandFor(text) }],
      };
    }
    case 'backspace':
      return cursor ? set({ text: text.slice(0, cursor - 1) + text.slice(cursor), cursor: cursor - 1 }) : { state, effects: [] };
    case 'delete':
      return set({ text: text.slice(0, cursor) + text.slice(cursor + 1), cursor });
    case 'left': return set({ text, cursor: Math.max(0, cursor - 1) });
    case 'right': return set({ text, cursor: Math.min(text.length, cursor + 1) });
    case 'home': return set({ text, cursor: 0 });
    case 'end': return set({ text, cursor: text.length });
    default: return { state, effects: [] };
  }
}

/** The footer line shown while the input is open (caret drawn as `|`). */
export function inputLine(input) {
  return ` capture> ${input.text.slice(0, input.cursor)}|${input.text.slice(input.cursor)}   (enter send, esc cancel)`;
}

const HINT = '   (enter send, esc cancel)';

/**
 * The footer rows while the input is open, wrapped to `cols` cells (display only: the
 * text itself is never altered). The caret row is always included; when more rows are
 * needed than `maxRows`, the window of `maxRows` rows ending at/around the caret is shown.
 * Every row is exactly `cols` cells wide.
 */
export function inputRows(input, cols, maxRows = Infinity) {
  const full = ` capture> ${input.text.slice(0, input.cursor)}|${input.text.slice(input.cursor)}`;
  const rows = [];
  let cur = '';
  let w = 0;
  let caretRow = 0;
  let seen = 0; // characters consumed, to locate the caret
  const caretAt = ` capture> ${input.text.slice(0, input.cursor)}`.length;
  for (const ch of full) {
    const cw = Math.max(1, cellWidth(ch));
    if (w + cw > cols && cur) { rows.push(cur); cur = ''; w = 0; }
    if (seen === caretAt) caretRow = rows.length;
    cur += ch; w += cw; seen += ch.length;
  }
  rows.push(cur);
  if (w + cellWidth(HINT) <= cols) rows[rows.length - 1] = cur + HINT;
  const cap = Math.max(1, Math.min(maxRows, rows.length));
  let start = Math.max(0, rows.length - cap);
  if (caretRow < start) start = caretRow;
  if (caretRow >= start + cap) start = caretRow - cap + 1;
  return rows.slice(start, start + cap).map((r) => fitCells(r, cols));
}

const SEQ = {
  '\x1b[C': 'right', '\x1b[D': 'left', '\x1bOC': 'right', '\x1bOD': 'left',
  '\x1b[H': 'home', '\x1b[F': 'end', '\x1b[1~': 'home', '\x1b[4~': 'end', '\x1bOH': 'home', '\x1bOF': 'end',
  '\x1b[3~': 'delete',
};

/** Decode a stdin chunk while the input is open: printable runs become text events. */
export function decodeInputEvents(chunk) {
  const s = String(chunk);
  const out = [];
  let run = '';
  const flush = () => { if (run) out.push({ type: 'text', text: run }); run = ''; };
  for (let i = 0; i < s.length; ) {
    const c = s[i];
    if (c === '\x1b') {
      flush();
      const m = /^\x1b(?:\[[0-9;?]*[A-Za-z~]|O[A-Za-z])/.exec(s.slice(i));
      if (!m) { if (i === s.length - 1) out.push({ type: 'key', key: 'escape' }); i += 1; continue; }
      if (SEQ[m[0]]) out.push({ type: 'key', key: SEQ[m[0]] });
      i += m[0].length;
    } else if (c === '\r' || c === '\n') { flush(); out.push({ type: 'key', key: 'enter' }); i += 1; }
    else if (c === '\x7f' || c === '\b') { flush(); out.push({ type: 'key', key: 'backspace' }); i += 1; }
    else if (c >= ' ') { run += c; i += 1; }
    else i += 1;
  }
  flush();
  return out;
}
