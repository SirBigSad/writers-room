/* Writers Room — polish: script-aware spell check, title page designs, writing stats over time,
   dark paper, and the Android home-screen widget. */

/* ---------- spell check that knows your script ----------
   A small Hunspell-style lookup: a word is known if it's in the dictionary, or is a dictionary word
   plus an ending the dictionary allows (walk → walked, walking). Character names, places and your own
   added words are always fine. */
let DICT = null; const condRe = {};
function dict() { if (DICT) return DICT; DICT = new Map(); for (const line of DICT_WORDS.split('\n')) { const k = line.indexOf('/'); if (k < 0) DICT.set(line, ''); else DICT.set(line.slice(0, k), line.slice(k + 1)); } return DICT; }
function cond(c, kind) { const k = kind + c; return condRe[k] || (condRe[k] = new RegExp(kind === 'S' ? c + '$' : '^' + c)); }
function stemOK(w, allowP = true) {
  const D = dict(); if (D.has(w)) return true;
  for (const [f, strip, add, c] of DICT_RULES.S) { if (add && !w.endsWith(add)) continue; const base = w.slice(0, w.length - add.length) + strip; if (!base) continue; const fl = D.get(base); if (fl !== undefined && fl.includes(f) && cond(c, 'S').test(base)) return true; }
  if (allowP) for (const [f, strip, add, c] of DICT_RULES.P) {
    if (add && !w.startsWith(add)) continue; const base = strip + w.slice(add.length); if (!base) continue;
    const fl = D.get(base); if (fl !== undefined && fl.includes(f) && cond(c, 'P').test(base)) return true;
    // prefix and suffix together (un+lock+ed)
    if (DICT_CROSS[f]) for (const [f2, s2, a2, c2] of DICT_RULES.S) { if (a2 && !base.endsWith(a2)) continue; const b2 = base.slice(0, base.length - a2.length) + s2; const fl2 = D.get(b2); if (fl2 !== undefined && fl2.includes(f) && fl2.includes(f2) && DICT_CROSS[f2] && cond(c2, 'S').test(b2)) return true; }
  }
  return false;
}
function ignoreSet() {
  const s = new Set((DB.dictAdd || []).map(w => w.toLowerCase()));
  Object.keys(cast(P, true)).forEach(n => n.split(/[^A-Z']+/).forEach(t => t && s.add(t.toLowerCase())));
  locations().forEach(l => l.split(/[^A-Z']+/).forEach(t => t && s.add(t.toLowerCase())));
  P.blocks.forEach(b => { if (b.t === 'a') for (const m of b.x.matchAll(/\b([A-Z][A-Z'.\-]+(?:\s+[A-Z][A-Z'.\-]+)*)\s*\(\d/g)) m[1].split(/[^A-Z']+/).forEach(t => t && s.add(t.toLowerCase())); });
  ['mr', 'mrs', 'ms', 'dr', 'st', 'jr', 'sr', 'vs', 'etc', 'int', 'ext', 'cont', 'contd', "cont'd", 'os', 'vo', 'oc', 'pov', 'ok', 'okay', 'yeah', 'uh', 'um', 'hmm', 'gonna', 'wanna', 'gotta', 'kinda', 'sorta', 'ya', 'nah', 'whoa', 'huh', 'mm', 'ugh', 'shh', 'ow', 'aw', 'oops', 'yay', 'woo', 'pfft', 'tv', 'hey'].forEach(w => s.add(w));
  return s;
}
function isWord(w, ign) {
  w = w.toLowerCase().replace(/[‘’]/g, "'").replace(/^'+|'+$/g, '');
  if (w.length < 2 || ign.has(w)) return true;
  if (stemOK(w)) return true;
  if (/'s$/.test(w) && (stemOK(w.slice(0, -2)) || ign.has(w.slice(0, -2)))) return true;
  if (/-/.test(w)) return w.split('-').every(p => !p || isWord(p, ign));
  if (/(in'|in)$/.test(w) && stemOK(w.replace(/in'?$/, 'ing'))) return true; // talkin'
  return false;
}
function suggest(w, ign) {
  w = w.toLowerCase(); const a = 'abcdefghijklmnopqrstuvwxyz', out = new Set();
  const tryW = c => { if (out.size < 5 && c.length > 1 && !out.has(c) && isWord(c, ign)) out.add(c); };
  for (let i = 0; i <= w.length; i++) {
    if (i < w.length) tryW(w.slice(0, i) + w.slice(i + 1));
    if (i < w.length - 1) tryW(w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2));
    for (const ch of a) { if (i < w.length) tryW(w.slice(0, i) + ch + w.slice(i + 1)); tryW(w.slice(0, i) + ch + w.slice(i)); }
  }
  return [...out];
}
function spellScan() {
  const ign = ignoreSet(), found = {};
  P.blocks.forEach(b => { if (b.t === 'n') return; for (const m of b.x.matchAll(/[A-Za-z][A-Za-z'’-]*/g)) { const w = m[0]; if (!isWord(w, ign)) { const k = w.toLowerCase(); (found[k] = found[k] || { w, n: 0, ids: [] }).n++; if (found[k].ids.length < 20) found[k].ids.push(b.id); } } });
  return Object.values(found).sort((a, z) => z.n - a.n);
}
function spellHTML() {
  const list = spellScan(), ign = ignoreSet();
  return `<p class="mute">Checks the whole script against an English dictionary, but knows your character names, places and slang like "gonna". Add your own made-up words once and they're fine everywhere.</p>
  <label class="chip" style="margin-bottom:12px"><input type="checkbox" id="sysSpell" ${DB.settings.sysSpell !== false ? 'checked' : ''}> Show the phone's red underlines while I type</label>
  ${list.length ? `<div class="card">${list.slice(0, 80).map(x => `<div class="iss"><div class="tx"><b>${esc(x.w)}</b>${x.n > 1 ? ` <span class="small mute">× ${x.n}</span>` : ''}<div class="row" style="margin-top:6px">${suggest(x.w, ign).map(s => `<button class="chip" data-fix="${esc(x.w)}" data-to="${esc(matchCase(s, x.w))}">${esc(matchCase(s, x.w))}</button>`).join('') || '<span class="small mute">No suggestions</span>'}</div></div>
    <div style="display:grid;gap:4px"><button class="btn sm" data-goto="${x.ids[0]}">Show</button><button class="btn sm ghost" data-addw="${esc(x.w)}">Add word</button></div></div>`).join('')}</div>` : '<div class="card"><p style="margin:0">No spelling problems found.</p></div>'}
  ${(DB.dictAdd || []).length ? `<details class="guide"><summary>Your words (${DB.dictAdd.length})</summary><div class="gb row">${DB.dictAdd.map(w => `<button class="chip" data-delw="${esc(w)}">${esc(w)} ✕</button>`).join('')}</div></details>` : ''}`;
}
const matchCase = (s, like) => like === like.toUpperCase() ? s.toUpperCase() : like[0] === like[0].toUpperCase() ? s[0].toUpperCase() + s.slice(1) : s;
function bindSpell(v) {
  const sys = $('#sysSpell'); if (sys) sys.onchange = () => { DB.settings.sysSpell = sys.checked; save(); };
  v.addEventListener('click', e => {
    const f = e.target.closest('[data-fix]');
    if (f) { pushUndo(true); const re = new RegExp('\\b' + f.dataset.fix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'g'); let n = 0; P.blocks.forEach(b => { b.x = b.x.replace(re, () => { n++; return f.dataset.to; }); }); save(); toast(`Fixed ${n}`); renderCoach(); return; }
    const a = e.target.closest('[data-addw]'); if (a) { DB.dictAdd = DB.dictAdd || []; DB.dictAdd.push(a.dataset.addw.toLowerCase()); save(); renderCoach(); return; }
    const d = e.target.closest('[data-delw]'); if (d) { DB.dictAdd = DB.dictAdd.filter(w => w !== d.dataset.delw); save(); renderCoach(); }
  });
}

/* ---------- writing stats over time ---------- */
function historyHTML() {
  const L = DB.log || {}, days = [...Array(30)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 29 + i); const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); return [k, L[k] || 0, d]; });
  const max = Math.max(goalWords() || 1, ...days.map(d => d[1])), total = days.reduce((n, d) => n + d[1], 0), active = days.filter(d => d[1]).length;
  const H = DB.hours || {}, hmax = Math.max(1, ...Object.values(H)), best = Object.entries(H).sort((a, z) => z[1] - a[1])[0];
  const allTime = Object.values(L).reduce((n, v) => n + v, 0);
  const snaps = (P.snaps || []).slice().reverse();
  return `<div class="card"><h3>Your writing</h3><div class="stats"><div><b>${total.toLocaleString()}</b><small>words, 30 days</small></div><div><b>${active}</b><small>days written</small></div><div><b>${streak()}</b><small>day streak</small></div><div><b>${allTime.toLocaleString()}</b><small>all time</small></div></div>
    <div class="dbars">${days.map(([k, n, d]) => `<div title="${k}: ${n} words"><i style="height:${n / max * 100}%;background:${goalWords() && n >= goalWords() ? 'var(--green)' : 'var(--blue)'}"></i></div>`).join('')}</div>
    <div class="row small mute" style="justify-content:space-between"><span>${days[0][2].toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span><span>Today</span></div>
    ${goalWords() ? `<p class="small mute" style="margin:6px 0 0">Green days hit your ${goalWords()}-word goal.</p>` : ''}</div>
  <div class="card"><h3>When you write</h3>${best ? `<p class="small mute">Most words around ${hourName(+best[0])}.</p>` : '<p class="small mute">Write a little and your busiest hours show up here.</p>'}
    <div class="hbars">${[...Array(24)].map((_, h) => `<div title="${hourName(h)}: ${H[h] || 0} words"><i style="height:${(H[h] || 0) / hmax * 100}%"></i>${h % 6 === 0 ? `<span>${hourName(h)}</span>` : ''}</div>`).join('')}</div></div>
  ${snaps.length ? `<div class="card"><h3>Pages per draft</h3>${snaps.concat([{ label: 'Now', pages: layout().pages }]).map(s => `<div class="row small" style="margin:5px 0"><span style="width:40%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(s.label)}</span><span class="grow bar" style="margin:0"><i style="width:${Math.min(100, (s.pages || 0) / Math.max(1, ...snaps.map(x => x.pages || 0), layout().pages) * 100)}%"></i></span><span style="width:48px;text-align:right">${(s.pages || 0).toFixed(1)}</span></div>`).join('')}</div>` : ''}`;
}
const hourName = h => h === 0 ? '12am' : h < 12 ? h + 'am' : h === 12 ? '12pm' : (h - 12) + 'pm';

/* ---------- title page designs ---------- */
const TP_STYLES = [['classic', 'Classic', 'Centered Courier, the industry standard'], ['bold', 'Bold', 'A bigger title, still Courier'], ['modern', 'Modern', 'Clean sans-serif title, left aligned']];
const tpd = (p = P) => p.tpd || (p.tpd = { style: 'classic', showDraft: true, showContact: true, showDate: false, logo: null });
function titleDesignHTML() {
  const T = tpd();
  return `<label class="f">Title page design</label><div class="fmt">${TP_STYLES.map(([k, l, d]) => `<button data-tps="${k}" class="${T.style === k ? 'on' : ''}"><b>${l}</b><span class="small mute">${d}</span></button>`).join('')}</div>
    <div class="row"><label class="chip"><input type="checkbox" data-tpo="showDraft" ${T.showDraft ? 'checked' : ''}> Draft</label><label class="chip"><input type="checkbox" data-tpo="showDate" ${T.showDate ? 'checked' : ''}> Today's date</label><label class="chip"><input type="checkbox" data-tpo="showContact" ${T.showContact ? 'checked' : ''}> Contact</label></div>
    <div class="row" style="margin-top:10px">${T.logo ? `<img data-img="${esc(T.logo)}" alt="Logo" style="height:56px;border-radius:6px;background:#fff">` : ''}<button class="btn sm" data-tplogo="1">${T.logo ? 'Change logo' : '+ Logo or artwork'}</button>${T.logo ? '<button class="btn sm ghost" data-tplogo="del">Remove</button>' : ''}</div>`;
}
function bindTitleDesign(root) {
  hydrateImgs(root);
  root.addEventListener('click', async e => {
    const s = e.target.closest('[data-tps]'); if (s) { tpd().style = s.dataset.tps; save(); renderBible(); return; }
    const l = e.target.closest('[data-tplogo]'); if (!l) return;
    if (l.dataset.tplogo === 'del') { IMG.del(tpd().logo); tpd().logo = null; save(); renderBible(); return; }
    const v = await pickImage(900); if (!v) return; if (tpd().logo) IMG.del(tpd().logo); tpd().logo = await IMG.put(v); save(); renderBible();
  });
  root.addEventListener('change', e => { const o = e.target.dataset.tpo; if (o) { tpd()[o] = e.target.checked; save(); } });
}
/* export with an optional watermark and the logo loaded */
async function exportPDFDlg() {
  dialog(`<h3>Export PDF</h3><label class="f">Watermark <span>Optional. Printed faintly across every page, e.g. a reader's name or CONFIDENTIAL</span></label><input class="in" id="wmT" value="${esc(P.wm || '')}" placeholder="FOR JOHN ONLY">`,
    [['Cancel', null, 'ghost'], ['Save PDF', d => ({ wm: $('#wmT', d).value.trim() })]]).then(async r => {
      if (!r) return; P.wm = r.wm; save(); flush();
      let logo = null; const T = tpd();
      if (T.logo) { const url = await IMG.get(T.logo); if (url && url.startsWith('data:image/jpeg')) { const im = new Image(); await new Promise(ok => { im.onload = ok; im.onerror = ok; im.src = url; }); if (im.naturalWidth) logo = { bin: atob(url.split(',')[1]), w: im.naturalWidth, h: im.naturalHeight }; } }
      const res = buildPDF(P, { watermark: r.wm, logo });
      saveBinary(safeName(P.title) + (r.wm ? '_' + safeName(r.wm) : '') + '.pdf', 'application/pdf', res.data);
    });
}

/* ---------- Android home-screen widget ---------- */
let widgetT = 0;
function pushWidget() {
  if (!(window.Android && Android.setWidget)) return;
  if (Date.now() - widgetT < 15000) return; widgetT = Date.now();
  const recent = DB.projects.slice().sort((a, z) => z.updated - a.updated)[0];
  try { Android.setWidget(JSON.stringify({ today: (DB.log || {})[today()] || 0, goal: goalWords(), streak: streak(), title: recent ? projName(recent) : '', pages: recent ? layout(recent).pages.toFixed(1) : '0' })); } catch (e) { }
}
