#!/usr/bin/env node
// THROWAWAY spike probe (infrastructure-mg284, ADR-0086 residual unknowns 1 and 2). Node stdlib only.
// NOT shipped, NOT wired to any verb. Delete after the verdicts are recorded.
//
// Run it TWICE and compare the two printed verdict blocks:
//   (A) in plain Windows Terminal (no Herdr):   node scripts/spikes/tui-terminal-probe.mjs
//   (B) inside a Herdr pane (same command).
// It walks 4 stages. Follow the on-screen instruction of each stage; q aborts.
//   1 keys    - press: a, Enter, Esc, Tab, Up, Down, Left, Right, Ctrl+C is NOT used (press q to move on)
//   2 mouse   - click (left), scroll wheel up/down, click again with the middle/right button
//   3 resize  - resize the window / drag the Herdr split divider, then press q
//   4 osc52   - the probe copies a token to the clipboard; paste it into any editor and answer y/n
// At the end it prints a VERDICT block. Paste both blocks (A and B) into the findings note.

import os from 'node:os';

const out = (s) => process.stdout.write(s);
const env = (k) => process.env[k] ?? '(unset)';
const log = { keys: [], mouse: [], resize: [], osc52: null };
log.where = process.env.HERDR_PANE_ID ? `herdr pane ${process.env.HERDR_PANE_ID}` : 'NOT in a herdr pane';

if (!process.stdin.isTTY) { console.error('stdin is not a TTY - run this in a terminal.'); process.exit(2); }

const ESC = '\x1b';
const ENTER_ALT = `${ESC}[?1049h${ESC}[2J${ESC}[H`;
const LEAVE_ALT = `${ESC}[?1049l`;
const MOUSE_ON = `${ESC}[?1000h${ESC}[?1006h`;
const MOUSE_OFF = `${ESC}[?1006l${ESC}[?1000l`;

let stage = 0;
const stages = ['keys', 'mouse', 'resize', 'osc52'];
let rawBytes = [];

function header() {
  out(`${ESC}[2J${ESC}[H`);
  out(`tui-terminal-probe  where=${log.where}  TERM=${env('TERM')}  TERM_PROGRAM=${env('TERM_PROGRAM')}  WT_SESSION=${process.env.WT_SESSION ? 'set' : 'unset'}\r\n`);
  out(`size=${process.stdout.columns}x${process.stdout.rows}  node=${process.version}  ${os.platform()}\r\n`);
  out(`HERDR_PANE_ID=${env('HERDR_PANE_ID')} HERDR_TAB_ID=${env('HERDR_TAB_ID')} HERDR_WORKSPACE_ID=${env('HERDR_WORKSPACE_ID')}\r\n\r\n`);
}

const prompts = {
  keys: 'STAGE 1 KEYS: press a, Enter, Esc, Tab, arrows (Up/Down/Left/Right). Raw bytes are echoed below. Press q when done.',
  mouse: 'STAGE 2 MOUSE: left-click somewhere, scroll wheel up and down, right-click. Decoded SGR reports are echoed. Press q when done.',
  resize: 'STAGE 3 RESIZE: resize the window (or drag the Herdr split divider / split another pane). Each event is echoed. Press q when done.',
  osc52: 'STAGE 4 OSC52: token PROBE-OSC52-<time> was sent to the clipboard. Paste it into any editor. Did it paste? press y or n.',
};

function show() {
  header();
  out(prompts[stages[stage]] + '\r\n\r\n');
  if (stages[stage] === 'osc52') {
    const token = `PROBE-OSC52-${Date.now()}`;
    log.osc52 = { token, pasted: null };
    out(`${ESC}]52;c;${Buffer.from(token).toString('base64')}${ESC}\\`);
    out(`token=${token}\r\n`);
  }
}

function decodeMouse(s) {
  // SGR: CSI < b ; x ; y (M|m)
  const m = /\x1b\[<(\d+);(\d+);(\d+)([Mm])/g;
  const evs = [];
  let r;
  while ((r = m.exec(s))) {
    const b = +r[1];
    const kind = b & 64 ? (b & 1 ? 'wheel-down' : 'wheel-up') : ['left', 'middle', 'right'][b & 3] + (r[4] === 'M' ? '-press' : '-release');
    evs.push(`${kind}@${r[2]},${r[3]}`);
  }
  return evs;
}

function finish() {
  out(MOUSE_OFF + LEAVE_ALT);
  process.stdin.setRawMode(false);
  const mouseKinds = new Set(log.mouse.map((e) => e.split('@')[0]));
  const verdict = {
    where: log.where,
    TERM: env('TERM'),
    size_start: log.startSize,
    keys_seen_bytes: [...new Set(log.keys)].slice(0, 40),
    mouse_click_left: mouseKinds.has('left-press'),
    mouse_right_click: mouseKinds.has('right-press'),
    mouse_wheel: mouseKinds.has('wheel-up') && mouseKinds.has('wheel-down'),
    mouse_events_total: log.mouse.length,
    mouse_sample: log.mouse.slice(0, 8),
    resize_events: log.resize.length,
    resize_sizes: log.resize.slice(0, 8),
    osc52_pasted: log.osc52?.pasted ?? null,
  };
  console.log('\n===== VERDICT (copy everything between the markers) =====');
  console.log(JSON.stringify(verdict, null, 2));
  console.log('===== END VERDICT =====');
  console.log('\nVerdict template to fill in by hand:');
  console.log('  raw keys decode correctly:      yes/no   (compare keys_seen_bytes: Up should be \\x1b[A or \\x1bOA, Esc a lone \\x1b)');
  console.log('  SGR mouse click reports:        yes/no   (mouse_click_left / mouse_right_click)');
  console.log('  SGR wheel reports:              yes/no   (mouse_wheel)');
  console.log('  resize reaches the child:       yes/no   (resize_events > 0, sizes change)');
  console.log('  OSC 52 reaches the clipboard:   yes/no   (osc52_pasted)');
  process.exit(0);
}

log.startSize = `${process.stdout.columns}x${process.stdout.rows}`;
process.stdin.setRawMode(true);
process.stdin.resume();
out(ENTER_ALT + MOUSE_ON);
process.stdout.on('resize', () => {
  const sz = `${process.stdout.columns}x${process.stdout.rows}`;
  log.resize.push(sz);
  out(`resize -> ${sz}\r\n`);
});
process.stdin.on('data', (buf) => {
  const s = buf.toString('latin1');
  const pretty = JSON.stringify(s);
  const evs = decodeMouse(s);
  if (stages[stage] === 'osc52') {
    if (s === 'y' || s === 'n') { log.osc52.pasted = s === 'y'; stage++; return finish(); }
    return;
  }
  if (evs.length) {
    log.mouse.push(...evs);
    out(`mouse: ${evs.join(' ')}\r\n`);
    return;
  }
  if (s === 'q') { stage++; return show(); }
  if (stages[stage] === 'keys') log.keys.push(pretty);
  out(`bytes: ${pretty}\r\n`);
});
process.on('exit', () => { try { out(MOUSE_OFF + LEAVE_ALT); } catch {} });
show();
