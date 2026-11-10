// Reader view model (infrastructure-zxv5y, ADR-0086): pure projection of one task
// file's text into terminal lines. Frontmatter shows as a compact header (id,
// type, status, depends_on), never raw YAML; the body goes through markdown.mjs.
import { readFileSync } from 'node:fs';
import { renderMarkdown, wrap } from './markdown.mjs';
import { resolveDocFile } from '../doc-resolve.mjs';

/** Read one task file through the shared root-confined resolver -> a `doc` event. */
export function loadDoc(root, relPath) {
  const res = resolveDocFile(root, relPath);
  if (res.status !== 200) {
    return { type: 'doc', path: relPath, error: res.status === 403 ? 'path outside the project root' : 'file not found' };
  }
  try {
    return { type: 'doc', path: relPath, text: readFileSync(res.target, 'utf8') };
  } catch (e) {
    return { type: 'doc', path: relPath, error: e.message };
  }
}

/** Split `---` frontmatter off a document: { fm: {key: value}, body }. */
export function splitFrontmatter(text) {
  const s = String(text).replace(/\r\n?/g, '\n');
  const m = /^---\n([\s\S]*?)\n---[ \t]*(?:\n|$)/.exec(s);
  if (!m) return { fm: {}, body: s };
  const fm = {};
  for (const l of m[1].split('\n')) {
    const kv = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(l);
    if (kv) fm[kv[1]] = kv[2].trim();
  }
  return { fm, body: s.slice(m[0].length) };
}

/** All reader lines for `reader` ({ id, text, error }) at the given width. */
export function readerLines(reader, width) {
  if (!reader || reader.text == null) {
    return [{ text: reader && reader.error ? `Cannot read: ${reader.error}` : 'Loading...', style: 'dim' }];
  }
  const { fm, body } = splitFrontmatter(reader.text);
  const lines = [];
  const head = [['id', fm.id], ['type', fm.type], ['status', fm.status], ['depends_on', fm.depends_on]];
  const shown = head.filter(([, v]) => v !== undefined && v !== '' && v !== '[]');
  for (const [k, v] of shown) for (const l of wrap(`${k}: ${v}`, width, '', '  ')) lines.push({ text: l, style: 'dim' });
  if (shown.length) lines.push({ text: '', style: null });
  lines.push(...renderMarkdown(body, width));
  return lines;
}

/** Rows available to the reader body: total minus title and footer. */
export function readerHeight(size) {
  return Math.max(1, size.rows - 2);
}

/** Largest legal scroll offset. */
export function readerMaxScroll(reader, size) {
  return Math.max(0, readerLines(reader, size.cols).length - readerHeight(size));
}
