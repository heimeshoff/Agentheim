// Thin tty shell (ADR-0086 §1): raw mode, alternate screen, key decoding,
// watcher-driven rebuilds, guaranteed restore. Everything effectful is injected
// so tests drive it with a fake tty and no pty. Read-only (ADR-0017): it never
// writes under .agentheim/ and never opens an HTTP listener (ADR-0086 §2/§4).
import { reduce, initialState } from './reducer.mjs';
import { render } from './render.mjs';
import { colorEnabled } from './palette.mjs';
import { copyToClipboard } from './clipboard.mjs';
import { decodeInputEvents } from './capture.mjs';
import { loadDoc } from './reader.mjs';
import { extractMouse, reduceMouse, MOUSE_ON, MOUSE_OFF } from './mouse.mjs';

const ENTER_ALT = '\x1b[?1049h\x1b[?25l' + MOUSE_ON;
const LEAVE_ALT = MOUSE_OFF + '\x1b[?25h\x1b[?1049l';

export const SEQ_KEYS = {
  '\x1b[A': 'up', '\x1b[B': 'down', '\x1b[C': 'right', '\x1b[D': 'left',
  '\x1b[5~': 'pageup', '\x1b[6~': 'pagedown', '\x1b[H': 'home', '\x1b[F': 'end',
  '\x1b[1~': 'home', '\x1b[4~': 'end', '\x1bOH': 'home', '\x1bOF': 'end',
  '\x1bOA': 'up', '\x1bOB': 'down', '\x1bOC': 'right', '\x1bOD': 'left',
};
export const CHAR_KEYS = { h: 'help', '?': 'help', b: 'filter', q: 'quit', '\x03': 'quit',
  ' ': 'space', '\r': 'enter', '\n': 'enter', a: 'column', w: 'work', r: 'refine', p: 'promote', x: 'dismiss', c: 'capture' };

/** Decode one stdin chunk into key names (unknown input is dropped). */
export function decodeKeys(chunk) {
  const s = String(chunk);
  const keys = [];
  for (let i = 0; i < s.length; ) {
    if (s[i] === '\x1b') {
      const m = /^\x1b(?:\[[0-9;?]*[A-Za-z~]|O[A-Za-z])/.exec(s.slice(i));
      if (!m) {
        if (i === s.length - 1) keys.push('escape'); // a lone Esc keypress
        i += 1;
        continue;
      }
      const k = SEQ_KEYS[m[0]];
      if (k) keys.push(k);
      i += m[0].length;
    } else {
      const k = CHAR_KEYS[s[i]];
      if (k) keys.push(k);
      i += 1;
    }
  }
  return keys;
}

/**
 * Run the board until quit. Resolves on q / Ctrl-C; rejects with the error after
 * restoring the terminal when a handler throws or an uncaught error fires.
 */
export function runBoard({ root, stdin, stdout, buildTree, watch, env = process.env, proc = process, platform = process.platform, spawn, launcher }) {
  return new Promise((resolve, reject) => {
    const color = colorEnabled(env);
    let state = initialState({
      tree: buildTree(root),
      cols: stdout.columns || 80,
      rows: stdout.rows || 24,
    });
    let finished = false;
    let watcher = null;

    const paintScreen = () => {
      const lines = render(state, { cols: state.size.cols, rows: state.size.rows, color });
      stdout.write('\x1b[H' + lines.join('\x1b[K\r\n') + '\x1b[K');
    };

    function restore() {
      try { if (watcher) watcher.close(); } catch { /* best effort */ }
      stdin.off('data', onData);
      stdout.off('resize', onResize);
      proc.off('uncaughtException', onFatal);
      try { stdin.setRawMode(false); } catch { /* not a tty */ }
      stdin.pause();
      stdout.write(LEAVE_ALT);
    }
    function finish(err) {
      if (finished) return;
      finished = true;
      restore();
      if (err) reject(err); else resolve();
    }
    function dispatch(event) {
      const r = event.type === 'mouse' ? reduceMouse(state, event) : reduce(state, event);
      state = r.state;
      for (const eff of r.effects) if (eff.type === 'quit') return finish();
      let status = null;
      for (const eff of r.effects) {
        if (eff.type === 'launch') status = interpretLaunch(eff);
        if (eff.type === 'open-doc') openDoc(eff.path);
      }
      if (status) state = reduce(state, { type: 'status', message: status }).state;
      paintScreen();
    }
    // No-bridge launch interpreter (ADR-0086): copy the command; launching into
    // Herdr is a later slice. The board never moves a task file (ADR-0017).
    function interpretLaunch(eff) {
      // Herdr selected: launch beside the board (lib/herdr-launch.mjs); later outcomes arrive as status.
      if (launcher) return launcher.launch(eff.command, reportStatus);
      const r = copyToClipboard(eff.command, {
        platform,
        spawn,
        osc52: (seq) => (stdout.isTTY ? (stdout.write(seq), true) : false),
      });
      if (r.via === 'status') return `copy failed - run: ${eff.command}`;
      return `copied (${r.via}): ${eff.command}`;
    }
    function reportStatus(message) {
      if (finished) return;
      state = reduce(state, { type: 'status', message }).state;
      paintScreen();
    }
    // Reader view: read the task file through the shared root-confined resolver
    // (same guard as /api/doc); read-only, never writes (ADR-0017).
    function openDoc(relPath) {
      state = reduce(state, loadDoc(root, relPath)).state;
    }
    function guarded(fn) {
      return (...a) => {
        if (finished) return;
        try { fn(...a); } catch (e) { finish(e); }
      };
    }
    const onData = guarded((raw) => {
      const { events: mouse, rest: chunk } = extractMouse(raw);
      for (const ev of mouse) { if (finished) return; dispatch(ev); }
      if (!chunk && mouse.length) return;
      // Ctrl-C always exits, even from the reader where q means back
      if ((state.reader || state.help) && String(chunk).includes('\x03')) return finish();
      if (state.input) {
        if (String(chunk).includes('')) return finish();
        for (const ev of decodeInputEvents(chunk)) {
          if (finished) return;
          dispatch(ev);
        }
        return;
      }
      for (const key of decodeKeys(chunk)) {
        if (finished) return;
        dispatch({ type: 'key', key });
      }
    });
    const onResize = guarded(() =>
      dispatch({ type: 'resize', cols: stdout.columns || 80, rows: stdout.rows || 24 }));
    const onFatal = (e) => finish(e);

    stdin.setRawMode(true);
    stdin.resume();
    stdout.write(ENTER_ALT);
    stdin.on('data', onData);
    stdout.on('resize', onResize);
    proc.on('uncaughtException', onFatal);
    try {
      watcher = watch(root, guarded(() => dispatch({ type: 'tree', tree: buildTree(root) })));
      paintScreen();
    } catch (e) {
      finish(e);
    }
  });
}
