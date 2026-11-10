// TUI palette (ADR-0086 §7): maps board semantics to 16-colour SGR, owned by the
// TUI (not forked from the browser styleguide). NO_COLOR (https://no-color.org)
// disables every SGR sequence; the layout then carries the highlight with text
// markers alone, so the board stays readable.

const CODES = {
  backlog: 90, // bright black (grey)
  todo: 36, // cyan
  doing: 33, // yellow
  done: 32, // green
  bc: 35, // magenta
  dim: 90,
  title: 1,
  select: 7, // reverse video
  blocker: 31, // red: holds up the highlighted card
  dependent: 94, // bright blue: waits on the highlighted card
  blocked: 95, // bright magenta: blocked by something not done
};

const COLOURLESS = new Set(['select']);

/** True when colour output is allowed for the given environment. */
export function colorEnabled(env = process.env) {
  const v = env && env.NO_COLOR;
  return !(v !== undefined && v !== '');
}

/** Wrap `text` in the named style; identity when colour is off. */
export function paint(text, style, color) {
  // NO_COLOR suppresses colour only: reverse video stays so the highlight is visible.
  const names = (Array.isArray(style) ? style : [style]).filter((s) => color || COLOURLESS.has(s));
  const codes = names.map((s) => CODES[s]).filter((c) => c !== undefined);
  if (codes.length === 0) return text;
  return `\x1b[${codes.join(';')}m${text}\x1b[0m`;
}
