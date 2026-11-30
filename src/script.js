/* Writers Room — the screenplay editor.
   Each block is its own contenteditable line. Enter makes the next logical element, Tab changes the element,
   the bar above the keyboard switches elements and offers names, places and times. */
let curId = null;      // focused block id
let pendingFocus = null;

const PH = { h: 'INT. PLACE - DAY', a: 'What we see and hear...', c: 'CHARACTER', p: 'beat', d: 'Dialogue...', t: 'CUT TO:', s: 'CLOSE ON', b: 'ACT ONE', n: 'A note to yourself (not printed)' };

function renderScript() {
  const v = $('#vScript');
  document.body.classList.toggle('pagemode', DB.settings.view === 'page');
  document.body.classList.toggle('multi', !!fmt().multi);
  document.body.classList.toggle('darkpaper', !!DB.settings.darkPaper);
  document.body.style.setProperty('--fs', (DB.settings.fs || 17) + 'px');
  v.innerHTML = `<div class="sbar" id="sbar"></div><div class="split"><div><div class="page" id="page">${P.blocks.map(blockHTML).join('')}</div></div>${wide() ? '<aside id="side" aria-label="Side panel"></aside>' : ''}</div>
  <div class="wrap scrhelp" style="padding:0 14px"><p class="mute small">Enter = next element · Tab = change element · Backspace on an empty line removes it. On a phone, use the bar above the keyboard.</p></div>`;
  marks(); if (wide()) sidePanel();
  if (pendingFocus) { const [id, pos] = pendingFocus; pendingFocus = null; focusBlock(id, pos); }
}
function blockHTML(b) {
  return `<div class="el t-${b.t}" data-id="${b.id}" contenteditable="${CE}" spellcheck="${DB.settings.sysSpell !== false}" data-ph="${esc(PH[b.t])}" autocapitalize="${EL[b.t].caps ? 'characters' : 'sentences'}">${esc(b.x)}</div>`;
}
const CE = (() => { const d = document.createElement('div'); d.contentEditable = 'plaintext-only'; return d.contentEditable === 'plaintext-only' ? 'plaintext-only' : 'true'; })();
const elOf = id => $(`#page .el[data-id="${id}"]`);
const blockOf = el => P.blocks.find(b => b.id === el.dataset.id);

/* page numbers, page breaks, scene numbers, status bar */
let marksT = null;
function marksSoon() { clearTimeout(marksT); marksT = setTimeout(() => { marks(); if (wide() && $('#side')) sidePanel(); }, 700); }
function marks() {
  const page = $('#page'); if (!page) return;
  const L = layout(), nums = sceneNums(); let dual = false;
  const cmIds = new Set((P.comments || []).filter(c => !c.done).map(c => c.block));
  for (const el of page.children) {
    const b = P.blocks.find(x => x.id === el.dataset.id); if (!b) continue;
    if (b.rev) { el.dataset.rev = REV[(b.rev - 1) % REV.length][0]; el.style.setProperty('--rc', REV[(b.rev - 1) % REV.length][1]); } else if (el.dataset.rev) { delete el.dataset.rev; el.style.removeProperty('--rc'); }
    if (b.t === 'c') dual = !!b.dual; else if (!/[pd]/.test(b.t)) dual = false;
    el.classList.toggle('dualc', dual && /[cpd]/.test(b.t));
    const mk = lineMarks(b); if (mk) el.dataset.mk = mk; else delete el.dataset.mk;
    el.classList.toggle('hascm', cmIds.has(b.id));
    const m = L.per[b.id] || {};
    el.classList.toggle('pbreak', !!m.brk);
    if (m.brk) el.dataset.pg = m.page + '.'; else delete el.dataset.pg;
    if (b.t === 'h') { if (DB.settings.sceneNums) el.dataset.sn = nums[b.id]; else delete el.dataset.sn; }
  }
  updateBar();
}
function updateBar() {
  const bar = $('#sbar'); if (!bar) return;
  const L = layout(), F = fmt();
  const cur = curId && L.per[curId] ? L.per[curId].page : null;
  const pages = L.pages, [lo, hi] = F.pages;
  const state = pages < lo ? 'mute' : pages > hi ? 'over' : 'ok';
  const sc = P.blocks.filter(b => b.t === 'h').length;
  bar.innerHTML = `<button class="nav" id="navBtn">☰ Scenes</button><span><b>${pages < 1 ? fmtPages(pages) : pages.toFixed(1)}</b> pages${cur ? ` · on p.${cur}` : ''}</span><span class="grow"></span><span style="color:${state === 'over' ? 'var(--red)' : state === 'ok' ? 'var(--green)' : 'var(--mute)'}">goal ${lo}–${hi}</span>`;
  $('#navBtn').onclick = sceneNavigator;
}

/* ---------- undo / redo ----------
   A snapshot of the blocks is taken before every structural change and at the start of each burst of typing. */
const UNDO = [], REDO = []; let lastPush = 0, lastPushId = null;
function pushUndo(force) {
  if (!P) return;
  const now = Date.now();
  if (!force && now - lastPush < 1500 && lastPushId === curId) { lastPush = now; return; }
  UNDO.push({ pid: P.id, blocks: JSON.stringify(P.blocks), cur: curId }); if (UNDO.length > 60) UNDO.shift();
  REDO.length = 0; lastPush = now; lastPushId = curId;
}
function undo(redo) {
  const from = redo ? REDO : UNDO, to = redo ? UNDO : REDO;
  let st; while ((st = from.pop()) && st.pid !== P.id);
  if (!st) return toast(redo ? 'Nothing to redo' : 'Nothing to undo');
  to.push({ pid: P.id, blocks: JSON.stringify(P.blocks), cur: curId });
  P.blocks = JSON.parse(st.blocks); lastPush = 0;
  const id = st.cur && P.blocks.some(b => b.id === st.cur) ? st.cur : (P.blocks[P.blocks.length - 1] || {}).id;
  if (id) pendingFocus = [id, 'end'];
  save(); renderScript();
}

/* ---------- caret helpers ---------- */
function caretPos(el) {
  const s = getSelection(); if (!s.rangeCount) return 0;
  const r = s.getRangeAt(0); if (!el.contains(r.startContainer)) return 0;
  const pre = r.cloneRange(); pre.selectNodeContents(el); pre.setEnd(r.startContainer, r.startOffset);
  return pre.toString().length;
}
function setCaret(el, pos) {
  el.focus(); const s = getSelection(), r = document.createRange();
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n, left = pos;
  while ((n = w.nextNode())) { if (left <= n.length) { r.setStart(n, left); r.collapse(true); s.removeAllRanges(); s.addRange(r); return; } left -= n.length; }
  r.selectNodeContents(el); r.collapse(false); s.removeAllRanges(); s.addRange(r);
}
function focusBlock(id, pos = 'end') {
  const el = elOf(id); if (!el) return;
  const len = el.textContent.length;
  setCaret(el, pos === 'end' ? len : clamp(pos, 0, len));
  if (DB.settings.typewriter || document.body.classList.contains('focus')) { requestAnimationFrame(() => typewriter(el)); return; }
  const r = el.getBoundingClientRect(), vh = window.visualViewport ? visualViewport.height : innerHeight;
  if (r.top < 60 || r.bottom > vh - 110) el.scrollIntoView({ block: 'center' });
}
const textOf = el => el.textContent.replace(/ /g, ' ');

/* ---------- editing ---------- */
function setType(b, t, el) {
  if (b.t !== t) { pushUndo(true); markRev(b); countEl(t); haptic(6); }
  b.t = t; el = el || elOf(b.id);
  if (el) { el.className = `el t-${t}`; el.dataset.ph = PH[t]; el.setAttribute('autocapitalize', EL[t].caps ? 'characters' : 'sentences'); }
  if (t === 'p') { b.x = b.x.replace(/^\(|\)$/g, ''); if (el) { el.textContent = b.x; setCaret(el, b.x.length); } }
  save(); marksSoon(); refreshKb();
}
function syncBlock(el) {
  const b = blockOf(el); if (!b) return;
  pushUndo();
  let x = textOf(el);
  if (x.includes('\n') && el.innerText !== undefined) x = x.replace(/\n+$/, '');
  if (x !== b.x) { logWords(b.x, x); markRev(b); }
  b.x = x;
  // smart conversions while typing
  if (b.t === 'a' && isHeading(x) && /[\. ]$|\.\w/.test(x)) setType(b, 'h', el);
  else if ((b.t === 'd' || b.t === 'a') && x === '(' ) { const prev = P.blocks[blockIndex(b.id) - 1]; if (b.t === 'd' || (prev && prev.t === 'c')) { b.x = ''; el.textContent = ''; setType(b, 'p', el); } }
  else if (b.t === 'a' && /^(CUT|SMASH CUT|MATCH CUT|DISSOLVE|FADE) TO:$/.test(x)) setType(b, 't', el);
  save(); marksSoon(); refreshSug();
}
function insertAfter(i, t, x = '') { const nb = { id: uid(), t, x }; markRev(nb); countEl(t); P.blocks.splice(i + 1, 0, nb); return nb; }

function doEnter(el) {
  pushUndo(true);
  const b = blockOf(el), i = blockIndex(b.id), text = textOf(el), pos = caretPos(el);
  const before = text.slice(0, pos), after = text.slice(pos);
  // empty dialogue-ish line: step out to action (like Final Draft)
  if (!text.trim() && (b.t === 'c' || b.t === 'd' || b.t === 'p')) { setType(b, 'a', el); return; }
  if (!text.trim() && b.t === 'a') { setType(b, 'h', el); return; }
  b.x = before;
  if (b.t === 'h' || b.t === 'c' || b.t === 't' || b.t === 's' || b.t === 'b') b.x = U(before);
  let nt = NEXT_ENTER[b.t];
  // an action line that is just a known character's name becomes their cue
  if (b.t === 'a' && !after && before.trim() && before.trim().length < 40 && cast(P, true)[cleanName(before)]) { b.t = 'c'; b.x = U(before.trim()); nt = 'd'; }
  if (b.t === 'a' && /TO:$/.test(before.trim()) && before === U(before)) { b.t = 't'; nt = 'h'; }
  if (pos === 0 && text) { const nb = insertAfter(i - 1, b.t, ''); b.x = text; pendingFocus = [b.id, 0]; renderScript(); save(); return; }
  const nb = insertAfter(i, nt, after);
  pendingFocus = [nb.id, 0];
  save(); renderScript();
}
function doBackspace(el) {
  const b = blockOf(el), i = blockIndex(b.id); if (i <= 0) return false;
  pushUndo(true);
  const prev = P.blocks[i - 1], text = textOf(el);
  if (!text) { P.blocks.splice(i, 1); pendingFocus = [prev.id, 'end']; renderScript(); save(); return true; }
  // caret at start: join with the line above
  const pl = prev.x.length; prev.x += text; P.blocks.splice(i, 1); pendingFocus = [prev.id, pl]; renderScript(); save(); return true;
}
function cycleType(el, back) {
  const b = blockOf(el);
  let t;
  if (back) { const k = EL_ORDER.indexOf(b.t); t = EL_ORDER[(k + EL_ORDER.length - 1) % EL_ORDER.length]; }
  else t = NEXT_TAB[b.t];
  setType(b, t, el);
}

function bindEditor() {
  const v = $('#vScript');
  v.addEventListener('beforeinput', e => {
    const el = e.target.closest && e.target.closest('.el'); if (!el) return;
    if (e.inputType === 'historyUndo' || e.inputType === 'historyRedo') { e.preventDefault(); undo(e.inputType === 'historyRedo'); return; }
    if (e.inputType === 'insertParagraph' || (e.inputType === 'insertLineBreak' && !e.shiftKey)) { e.preventDefault(); doEnter(el); }
    else if (e.inputType === 'deleteContentBackward') {
      const s = getSelection(); if (s.rangeCount && !s.isCollapsed) return;
      if (caretPos(el) === 0) { e.preventDefault(); doBackspace(el); }
    }
  });
  v.addEventListener('keydown', e => {
    const el = e.target.closest && e.target.closest('.el'); if (!el) return;
    if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z' || e.key === 'y')) { e.preventDefault(); undo(e.key === 'y' || e.shiftKey); return; }
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); doEnter(el); }
    else if (e.key === 'Tab') { e.preventDefault(); cycleType(el, e.shiftKey); }
    else if (e.key === 'Backspace' && !e.isComposing) { const s = getSelection(); if (s.isCollapsed && caretPos(el) === 0) { e.preventDefault(); doBackspace(el); } }
    else if (e.key === 'ArrowUp' && caretPos(el) === 0) { const i = blockIndex(el.dataset.id); if (i > 0) { e.preventDefault(); focusBlock(P.blocks[i - 1].id, 'end'); } }
    else if (e.key === 'ArrowDown' && caretPos(el) === textOf(el).length) { const i = blockIndex(el.dataset.id); if (i < P.blocks.length - 1) { e.preventDefault(); focusBlock(P.blocks[i + 1].id, 0); } }
    else if ((e.ctrlKey || e.metaKey) && /^[1-9]$/.test(e.key)) { e.preventDefault(); setType(blockOf(el), EL_ORDER[+e.key - 1], el); }
  });
  v.addEventListener('input', e => { const el = e.target.closest && e.target.closest('.el'); if (el) { syncBlock(el); if (DB.settings.typewriter || document.body.classList.contains('focus')) { cancelAnimationFrame(syncBlock.tw); syncBlock.tw = requestAnimationFrame(() => typewriter(el)); } } });
  v.addEventListener('focusin', e => {
    const el = e.target.closest && e.target.closest('.el'); if (!el) return;
    curId = el.dataset.id; document.body.classList.add('typing'); refreshKb(); updateBar(); markCurrent();
  });
  v.addEventListener('focusout', e => {
    const el = e.target.closest && e.target.closest('.el'); if (!el) return;
    const b = blockOf(el); if (b && EL[b.t].caps && b.x !== U(b.x)) { b.x = U(b.x); save(); }
    setTimeout(() => { if (!document.activeElement || !document.activeElement.closest('#page,#kb')) document.body.classList.remove('typing'); }, 150);
  });
  v.addEventListener('paste', e => {
    const el = e.target.closest && e.target.closest('.el'); if (!el) return;
    const txt = (e.clipboardData || window.clipboardData).getData('text/plain'); if (!txt) return;
    e.preventDefault(); pushUndo(true);
    if (!txt.includes('\n')) { document.execCommand('insertText', false, txt); return; }
    const parsed = parseFountain(txt).blocks; if (!parsed.length) return;
    const b = blockOf(el), i = blockIndex(b.id);
    if (!b.x.trim()) P.blocks.splice(i, 1, ...parsed); else P.blocks.splice(i + 1, 0, ...parsed);
    pendingFocus = [parsed[parsed.length - 1].id, 'end']; save(); renderScript(); toast(`Pasted ${parsed.length} lines as script`);
  });
  // element bar: keep focus in the page while tapping it
  $('#kb').addEventListener('pointerdown', e => { if (e.target.closest('button')) e.preventDefault(); });
  $('#kb').addEventListener('click', e => {
    const btn = e.target.closest('button'); if (!btn) return;
    const el = curId && elOf(curId); if (!el) return;
    if (btn.dataset.el) { setType(blockOf(el), btn.dataset.el, el); el.focus(); }
    else if (btn.dataset.dual) toggleDual(blockOf(el));
    else if (btn.dataset.tagb) tagSheet(blockOf(el));
    else if (btn.dataset.sug != null) applySug(el, btn.dataset.sug, btn.dataset.mode);
    else if (btn.dataset.k === 'done') { el.blur(); document.body.classList.remove('typing'); }
    else if (btn.dataset.k === 'enter') doEnter(el);
    else if (btn.dataset.k === 'undo') undo();
    else if (btn.dataset.k === 'up') { const i = blockIndex(curId); if (i > 0) moveBlock(i, -1); }
  });
}
function moveBlock(i, d) { pushUndo(true); const j = i + d; if (j < 0 || j >= P.blocks.length) return; const [b] = P.blocks.splice(i, 1); P.blocks.splice(j, 0, b); pendingFocus = [b.id, 'end']; save(); renderScript(); }

/* ---------- element bar + suggestions ---------- */
function refreshKb() {
  const b = curId && P && P.blocks.find(x => x.id === curId); if (!b) return;
  $('#kbEls').innerHTML = `<span class="kbhint">↵ <b>${EL[NEXT_ENTER[b.t]].short}</b></span>` + barOrder(b.t).map(t => `<button data-el="${t}" class="${b.t === t ? 'on' : ''}" aria-pressed="${b.t === t}">${EL[t].short}</button>`).join('');
  const on = $('#kbEls .on'); if (on) on.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  refreshSug();
}
function refreshSug() {
  const b = curId && P && P.blocks.find(x => x.id === curId); if (!b) return;
  const x = U(b.x), out = []; // [label, value, mode]
  if (b.t === 'h') {
    if (!/^(INT|EXT|EST|I\/E)/.test(x)) ['INT. ', 'EXT. ', 'INT./EXT. '].forEach(s => out.push([s.trim(), s, 'replace']));
    else if (!/ - /.test(x)) {
      const prefix = (x.match(/^(INT\.\/EXT\.|INT\.|EXT\.|EST\.|I\/E\.?)\s*/) || [''])[0];
      const typed = x.slice(prefix.length).trim();
      locations().filter(l => !typed || (l.startsWith(typed) && l !== typed)).slice(0, 8).forEach(l => out.push([l, prefix + l + ' - ', 'replace']));
      if (typed) TIMES.slice(0, 5).forEach(t => out.push(['- ' + t, prefix + typed + ' - ' + t, 'replace']));
    } else { const base = x.replace(/ - .*$/, ''); TIMES.forEach(t => out.push([t, base + ' - ' + t, 'replace'])); }
  } else if (b.t === 'c') {
    const typed = cleanName(x), C = cast(P, true);
    const guess = nextSpeaker(b.id);
    const names = Object.values(C).sort((a, z) => z.speeches - a.speeches).map(c => c.name).filter(n => n !== typed && (!typed || n.startsWith(typed)));
    if (guess && !typed && names.includes(guess)) { names.splice(names.indexOf(guess), 1); names.unshift(guess); }
    names.slice(0, 10).forEach(n => out.push([n, n, 'replace']));
    if (typed) EXTENSIONS.forEach(e => { if (!x.includes(e)) out.push([e, typed + ' ' + e, 'replace']); });
  } else if (b.t === 't') TRANSITIONS.forEach(t => out.push([t, t, 'replace']));
  else if (b.t === 'b') SECTION_LABELS.forEach(t => out.push([t, t, 'replace']));
  else if (b.t === 'p') ['beat', 'whispering', 'sarcastic', 'to himself', 'to herself', 'off his look', 'off her look', 're: the note'].forEach(t => out.push([t, t, 'replace']));
  $('#kbSug').innerHTML = (/[adhs]/.test(b.t) ? `<button data-tagb="1" style="color:var(--ink);font-family:var(--sans)">${lineMarks(b) || (P.comments || []).some(c => c.block === b.id) ? '● ' : ''}Tag ▾</button>` : '') + (b.t === 'c' ? `<button data-dual="1" style="color:${b.dual ? '#fff' : 'var(--ink)'};${b.dual ? 'background:var(--blue);' : ''}font-family:var(--sans)">⇄ Dual</button>` : '') + out.map(([l, v, m]) => `<button data-sug="${esc(v)}" data-mode="${m}">${esc(l)}</button>`).join('');
}
function applySug(el, v, mode) {
  pushUndo(true);
  const b = blockOf(el); b.x = v; el.textContent = v; setCaret(el, v.length); save(); marksSoon();
  // a finished scene heading or a character cue moves straight on
  if ((b.t === 'h' && / - [A-Z ]+$/.test(v) && TIMES.some(t => v.endsWith(t))) || (b.t === 'c' && !/\($/.test(v)) || b.t === 't' || b.t === 'b') { doEnter(el); return; }
  refreshSug();
}
function locations() {
  const counts = {};
  P.blocks.forEach(b => { if (b.t !== 'h') return; const m = U(b.x).replace(/^(INT\.\/EXT\.|INT\.|EXT\.|EST\.|I\/E\.?)\s*/, '').replace(/ - .*$/, '').trim(); if (m) counts[m] = (counts[m] || 0) + 1; });
  return Object.keys(counts).sort((a, z) => counts[z] - counts[a]);
}
/* In a back-and-forth, the next speaker is usually the one before the last */
function nextSpeaker(id) {
  const i = blockIndex(id), seen = [];
  for (let k = i - 1; k >= 0 && seen.length < 2; k--) { const b = P.blocks[k]; if (b.t === 'h') break; if (b.t === 'c') { const n = cleanName(b.x); if (n && !seen.includes(n)) seen.push(n); } }
  return seen.length === 2 ? seen[1] : null;
}

/* ---------- jumping and finding ---------- */
function gotoBlock(id) {
  setTab('script');
  requestAnimationFrame(() => { const el = elOf(id); if (!el) return; el.scrollIntoView({ block: 'center' }); el.classList.add('hit'); setTimeout(() => el.classList.remove('hit'), 1400); });
}
function findDialog() {
  dialog(`<h3>Find and replace</h3><label class="f">Find</label><input class="in" id="fq" value="${esc(findDialog.q || '')}"><label class="f">Replace with <span>Leave empty to only find</span></label><input class="in" id="fr">`,
    [['Cancel', null, 'ghost'], ['Replace all', d => ({ q: $('#fq', d).value, r: $('#fr', d).value, all: true }), ''], ['Find next', d => ({ q: $('#fq', d).value })]]).then(res => {
      if (!res || !res.q) return; findDialog.q = res.q; const q = res.q.toLowerCase();
      if (res.all) {
        pushUndo(true); let n = 0; const re = new RegExp(res.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
        P.blocks.forEach(b => { const m = b.x.match(re); if (m) { n += m.length; b.x = b.x.replace(re, res.r); } });
        save(); renderScript(); toast(n ? `Replaced ${n}` : 'Not found'); return;
      }
      const start = curId ? blockIndex(curId) + 1 : 0;
      const order = [...P.blocks.slice(start), ...P.blocks.slice(0, start)];
      const hit = order.find(b => b.x.toLowerCase().includes(q));
      if (!hit) return toast('Not found');
      curId = hit.id; gotoBlock(hit.id);
    });
}

/* ---------- scene navigator (a sheet listing every scene) ---------- */
function sceneNavigator() {
  const sc = scenes(); let act = null;
  const here = curId ? (() => { const i = blockIndex(curId); let id = null; for (const s of sc) if (s.i <= i) id = s.id; return id; })() : null;
  dialog(`<h3>Go to scene</h3><div class="navl">${sc.map(s => { const h = s.act && s.act !== act ? `<div class="act">${esc(s.act)}</div>` : ''; act = s.act;
    return h + `<button data-nav="${s.id}" class="${s.id === here ? 'here' : ''}"><span class="n">${s.n}</span><span class="h">${esc(s.heading)}</span><span class="pp">p.${s.page}</span></button>`; }).join('') || '<p class="mute">No scenes yet.</p>'}
    <button data-nav="__end"><span class="n">↓</span><span class="h" style="font-family:var(--sans);text-transform:none">Jump to the end</span></button></div>`);
  $('#dlg').onclick = e => { const b = e.target.closest('[data-nav]'); if (!b) return; closeDlg();
    if (b.dataset.nav === '__end') return writeAtEnd();
    gotoBlock(b.dataset.nav); };
}
/* the pen button: carry on writing at the end of the script */
function writeAtEnd() {
  if (DB.settings.tab !== 'script') setTab('script');
  let last = P.blocks[P.blocks.length - 1];
  if (!last || last.x.trim()) { pushUndo(true); last = { id: uid(), t: last ? NEXT_ENTER[last.t] : 'h', x: '' }; P.blocks.push(last); save(); renderScript(); }
  focusBlock(last.id, 'end');
}
