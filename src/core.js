/* Writers Room — state, saving, shared helpers, script analysis (pages, scenes, cast). */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const U = s => String(s || '').toUpperCase();
const KEY = 'writersroom_v1';

let DB = { projects: [], shows: [], tomb: {}, log: {}, settings: { view: 'comfort', sceneNums: true, open: null, tab: 'script' } };
let P = null; // the open project

function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) { const d = JSON.parse(raw); if (d && Array.isArray(d.projects)) DB = Object.assign(DB, d, { settings: Object.assign(DB.settings, d.settings || {}) }); } } catch (e) { console.warn('load failed', e); }
}
let saveT = null, dirty = false;
function save(now) {
  dirty = true; clearTimeout(saveT);
  if (now) return flush();
  saveT = setTimeout(flush, 600);
}
function flush() {
  clearTimeout(saveT); if (!dirty) return; dirty = false;
  if (P) P.updated = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(DB)); if (typeof savedPill === 'function' && P) savedPill(true); }
  catch (e) { toast('Could not save: storage is full. Save a backup and delete old drafts.'); if (typeof savedPill === 'function') savedPill(false); }
  if (typeof Sync !== 'undefined') Sync.schedule();
  if (typeof pushWidget === 'function') pushWidget();
}
window.appSave = flush;
window.addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

function toast(msg) { const t = $('#toast'); t.classList.remove('act'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600); }
window.appToast = toast;

/* dialog: html string, returns a promise resolved with the clicked button's value */
let dlgResolve = null;
function dialog(html, buttons = [['Close', null]]) {
  const d = $('#dlg');
  d.onclick = d.oninput = d.onchange = null;
  d.innerHTML = html + '<div class="acts">' + buttons.map(([l, v, cls], i) => `<button class="btn ${cls || (i === buttons.length - 1 ? 'pri' : '')}" data-dv="${i}">${esc(l)}</button>`).join('') + '</div>';
  d.hidden = false; $('#scrim').hidden = false;
  growAll(d);
  const f = d.querySelector('input.in,textarea.in'); if (f && matchMedia('(min-width:641px)').matches) setTimeout(() => f.focus(), 30);
  return new Promise(res => {
    dlgResolve = res;
    d.querySelectorAll('[data-dv]').forEach(b => b.onclick = () => { const v = buttons[+b.dataset.dv][1]; closeDlg(typeof v === 'function' ? v(d) : v); });
  });
}
function grow(t) { t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; }
function growAll(root) { requestAnimationFrame(() => (root || document).querySelectorAll('textarea').forEach(t => { if (t.offsetParent) grow(t); })); }
function closeDlg(v) { $('#dlg').hidden = true; $('#scrim').hidden = true; const r = dlgResolve; dlgResolve = null; if (r) r(v); }
function confirmDlg(msg, yes = 'Yes') { return dialog(`<p>${esc(msg)}</p>`, [['Cancel', false, 'ghost'], [yes, true]]); }
function menu(items) {
  return dialog('<div class="menu">' + items.map((it, i) => !it ? '<hr style="border:0;border-top:1px solid var(--line);margin:4px 0">' : it[0][0] === '#' && !it[1] ? `<div class="mh">${esc(it[0].slice(1))}</div>` : `<button data-mi="${i}">${it[3] ? ic(it[3]) : ''}<span>${esc(it[0])}${it[2] ? `<small>${esc(it[2])}</small>` : ''}</span></button>`).join('') + '</div>', [['Close', null, 'ghost']]).then(() => {});
}
document.addEventListener('click', e => {
  const m = e.target.closest('[data-mi]'); if (!m || !menu.items) return;
  const it = menu.items[+m.dataset.mi]; closeDlg(null); if (it && it[1]) setTimeout(it[1], 20);
});
const openMenu = items => { menu.items = items; menu(items); };

/* ---------- project model ---------- */
function newProject(title, format, structure) {
  const F = FORMATS[format];
  const p = {
    id: uid(), title: title || 'Untitled', format, structure: structure || F.structures[0], created: Date.now(), updated: Date.now(),
    titlePage: { writtenBy: '', contact: '', draft: 'First Draft', basedOn: '', episode: '' },
    blocks: F.template.map(([t, x]) => ({ id: uid(), t, x })),
    sceneMeta: {}, beats: {}, chars: {}, bible: {}, snaps: [], target: F.target
  };
  DB.projects.unshift(p); save(true); return p;
}
const fmt = p => FORMATS[(p || P).format] || FORMATS.film;
const struct = p => STRUCTURES[(p || P).structure] || STRUCTURES.three;
const blockIndex = id => P.blocks.findIndex(b => b.id === id);
const cleanName = s => U(s).replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim();
const fmtPages = n => n < 1 ? Math.max(1, Math.round(n * 8)) + '/8' : (Math.floor(n) + (Math.round((n % 1) * 8) ? ' ' + Math.round((n % 1) * 8) + '/8' : ''));
const isHeading = s => /^(INT|EXT|EST|INT\.?\/EXT|I\/E)[\. ]/i.test(s.trim());
const timeAgo = t => { const s = (Date.now() - t) / 1000; if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + ' min ago'; if (s < 86400) return Math.floor(s / 3600) + ' h ago'; return new Date(t).toLocaleDateString(); };

/* ---------- page math ----------
   A screenplay page holds about 54 lines. Widths in characters per element type. */
const LINES_PER_PAGE = 54;
const WIDTH = { h: 58, a: 60, c: 30, p: 24, d: 35, t: 30, s: 58, b: 40, n: 0 };
const SPACE_BEFORE = { h: 2, a: 1, c: 1, p: 0, d: 0, t: 1, s: 1, b: 2, n: 0 };
function wrapLines(text, w) {
  if (!w) return 0; let n = 0;
  for (const para of String(text || '').split('\n')) {
    if (!para.length) { n++; continue; }
    const words = para.split(/\s+/); let line = 0, c = 1;
    for (const wd of words) { const L = wd.length; if (line && line + 1 + L > w) { c++; line = L; } else line += (line ? 1 : 0) + L; while (line > w) { c++; line -= w; } }
    n += c;
  }
  return n;
}
/* Returns per-block {page, lines, top} plus total pages. Caches by content. */
let layoutCache = { key: '', res: null };
function layout(p = P) {
  const multi = !!FORMATS[p.format].multi;
  const key = p.id + multi + p.blocks.length + ':' + p.blocks.map(b => b.t + b.x.length).join(',');
  if (layoutCache.key === key) return layoutCache.res;
  let page = 1, line = 0; const per = {};
  p.blocks.forEach((b, i) => {
    if (b.t === 'n' || !b.x.trim()) { per[b.id] = { page, lines: 0 }; return; }
    let L = wrapLines(b.t === 'p' ? '(' + b.x + ')' : b.x, WIDTH[b.t]) || 1;
    if (multi && b.t === 'd') L *= 2;
    const sp = line === 0 ? 0 : SPACE_BEFORE[b.t];
    let brk = false;
    if (line + sp + L > LINES_PER_PAGE && line > 0) { page++; line = 0; brk = true; }
    // don't leave a character cue or heading alone at the bottom of a page
    else if ((b.t === 'c' || b.t === 'h') && line + sp + L + 2 > LINES_PER_PAGE && line > 0) { page++; line = 0; brk = true; }
    line += (brk ? 0 : sp) + L;
    per[b.id] = { page, lines: L + (brk ? 0 : sp), brk, top: line - L };
  });
  const total = p.blocks.length ? page - 1 + line / LINES_PER_PAGE : 0;
  layoutCache = { key, res: { per, pages: Math.max(total, 0), lastPage: page } };
  return layoutCache.res;
}

/* Scenes: each starts at a heading (or a section label starts a new act group) */
function scenes(p = P) {
  const L = layout(p), out = []; let cur = null, act = '';
  p.blocks.forEach((b, i) => {
    if (b.t === 'b') { act = U(b.x).replace(/^END OF .*/, '') || act; if (/^END OF/i.test(b.x)) act = act; cur = null; return; }
    if (b.t === 'h') {
      cur = { id: b.id, i, heading: U(b.x) || '(untitled scene)', act: act, page: L.per[b.id].page, lines: 0, chars: new Set(), mentions: new Set(), blocks: [b], words: 0 };
      out.push(cur); return;
    }
    if (!cur) return;
    cur.blocks.push(b); cur.lines += (L.per[b.id] || {}).lines || 0; cur.words += (b.x.match(/\S+/g) || []).length;
    if (b.t === 'c') { const n = cleanName(b.x); if (n) cur.chars.add(n); }
  });
  out.forEach((s, k) => { s.n = k + 1; s.len = (s.lines + 3) / LINES_PER_PAGE; s.meta = p.sceneMeta[s.id] || {}; });
  // find caps mentions in action for cast presence
  const names = Object.keys(cast(p, true));
  out.forEach(s => s.blocks.forEach(b => { if (b.t === 'a') { for (const n of names) if (new RegExp('\\b' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(b.x)) s.mentions.add(n); } }));
  return out;
}
/* Cast: speaking characters from cues plus anyone given a profile */
function cast(p = P, quick) {
  const L = quick ? null : layout(p); const out = {};
  const get = n => out[n] || (out[n] = { name: n, lines: 0, words: 0, speeches: 0, first: null, firstId: null, scenes: new Set() });
  let speaker = null, sceneId = null;
  p.blocks.forEach(b => {
    if (b.t === 'h') sceneId = b.id;
    if (b.t === 'c') { const n = cleanName(b.x); if (!n) { speaker = null; return; } speaker = get(n); speaker.speeches++; if (sceneId) speaker.scenes.add(sceneId); if (!speaker.firstId) { speaker.firstId = b.id; if (L) speaker.first = L.per[b.id].page; } }
    else if (b.t === 'd' && speaker) { speaker.lines++; speaker.words += (b.x.match(/\S+/g) || []).length; }
    else if (b.t !== 'p') speaker = null;
  });
  Object.keys(p.chars || {}).forEach(n => get(n));
  (p.epCast || []).forEach(n => get(n));
  return out;
}
const COLORS = ['#7fb2ff', '#ff5d4d', '#6fd3a0', '#ffcf5c', '#c49bff', '#ff9ad5', '#66d9e8', '#ffa94d'];
const colorFor = n => { let h = 0; for (const c of n) h = (h * 31 + c.charCodeAt(0)) >>> 0; return COLORS[h % COLORS.length]; };

/* An episode is named by its episode title; the show's name goes underneath */
function isEpisode(p) { return !!(p && FORMATS[p.format] && FORMATS[p.format].kind === 'tv' && (p.titlePage || {}).episode); }
function projName(p) { return isEpisode(p) ? p.titlePage.episode : (p.title || 'Untitled'); }
function epNumber(p) { const s = p.showId && (DB.shows || []).find(x => x.id === p.showId); if (!s) return 0; const i = s.eps.findIndex(e => e.id === p.epId || e.pid === p.id); return i + 1; }
function projSub(p) { if (!isEpisode(p)) return FORMATS[p.format].name; const n = epNumber(p); return (p.title || 'Untitled') + (n ? ' · Episode ' + n : ' · Episode'); }

/* snapshots: keep up to 20 versions per project */
function snapshot(label) {
  P.snaps = P.snaps || [];
  P.snaps.unshift({ at: Date.now(), label: label || 'Saved version', blocks: JSON.parse(JSON.stringify(P.blocks)), pages: layout().pages });
  P.snaps = P.snaps.slice(0, 20); save(true);
}
