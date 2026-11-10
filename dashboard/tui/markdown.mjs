// Small markdown-to-lines renderer for the terminal reader (infrastructure-zxv5y,
// ADR-0086). Pure: renderMarkdown(text, width) -> [{ text, style }] where every
// text is at most `width` ASCII-ish cells and style is a palette name or null.
// Supports headings, lists (nested), checkboxes, code fences, blockquotes, rules,
// emphasis (markers dropped), inline code and links ("label (url)").

/** Strip inline markdown to plain text. */
export function inline(s) {
  return String(s)
    .replace(/!?\[([^\]]*)\]\(([^)]*)\)/g, (_, t, u) => (t && u ? `${t} (${u})` : t || u))
    .replace(/`([^`]*)`/g, '$1')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/(^|[^\w*])\*([^*\s][^*]*?)\*(?!\w)/g, '$1$2')
    .replace(/(^|[^\w_])_([^_\s][^_]*?)_(?!\w)/g, '$1$2')
    .replace(/~~(.+?)~~/g, '$1');
}

/** Greedy word wrap; first line gets `first` prefix, the rest `rest`. */
export function wrap(text, width, first = '', rest = '') {
  const out = [];
  const words = String(text).split(/\s+/).filter(Boolean);
  let prefix = first;
  let line = '';
  const room = () => Math.max(1, width - prefix.length);
  const flush = () => {
    out.push(prefix + line);
    prefix = rest;
    line = '';
  };
  for (let w of words) {
    while (w.length > room()) {
      if (line) flush();
      line = w.slice(0, room());
      w = w.slice(room());
      flush();
    }
    if (!w) continue;
    if (line && line.length + 1 + w.length > room()) flush();
    line = line ? line + ' ' + w : w;
  }
  if (line || out.length === 0) out.push(prefix + line);
  return out;
}

export function renderMarkdown(text, width) {
  width = Math.max(8, width | 0);
  const src = String(text).replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let para = [];
  const flushPara = () => {
    if (!para.length) return;
    for (const l of wrap(inline(para.join(' ')), width)) out.push({ text: l, style: null });
    para = [];
  };
  const blank = () => {
    if (out.length && out[out.length - 1].text !== '') out.push({ text: '', style: null });
  };
  let fence = null;
  for (const raw of src) {
    const fm = /^\s*(```|~~~)/.exec(raw);
    if (fence) {
      if (fm && fm[1] === fence) { fence = null; continue; }
      for (let i = 0; i < Math.max(1, Math.ceil(raw.length / (width - 2))); i++) {
        out.push({ text: '  ' + raw.slice(i * (width - 2), (i + 1) * (width - 2)), style: 'dim' });
      }
      continue;
    }
    if (fm) { flushPara(); fence = fm[1]; continue; }
    let m;
    if (/^\s*$/.test(raw)) { flushPara(); blank(); continue; }
    if ((m = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(raw))) {
      flushPara(); blank();
      for (const l of wrap(inline(m[2]), width)) out.push({ text: l, style: 'title' });
      if (m[1].length === 1) out.push({ text: '='.repeat(Math.min(width, 20)), style: 'title' });
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(raw)) { flushPara(); out.push({ text: '-'.repeat(width), style: 'dim' }); continue; }
    if ((m = /^(\s*)([-*+]|\d+[.)])\s+(\[[ xX]\]\s+)?(.*)$/.exec(raw))) {
      flushPara();
      const indent = ' '.repeat(Math.min(Math.floor(m[1].replace(/\t/g, '  ').length / 2) * 2, Math.floor(width / 2)));
      const bullet = /^\d/.test(m[2]) ? m[2] : '-';
      const box = m[3] ? (/[xX]/.test(m[3]) ? '[x] ' : '[ ] ') : '';
      const first = `${indent}${bullet} ${box}`;
      for (const l of wrap(inline(m[4]), width, first, ' '.repeat(first.length))) out.push({ text: l, style: null });
      continue;
    }
    if ((m = /^\s*>\s?(.*)$/.exec(raw))) {
      flushPara();
      for (const l of wrap(inline(m[1]), width, '| ', '| ')) out.push({ text: l, style: 'dim' });
      continue;
    }
    para.push(raw.trim());
  }
  flushPara();
  while (out.length && out[out.length - 1].text === '') out.pop();
  return out;
}
