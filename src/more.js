/* Writers Room — writing tools: script compare, corkboard timeline, scene goals and the mood chart,
   joke tracker, setups and payoffs, voice check, and notes (yours and other people's). */

/* ---------- script compare ----------
   Blocks keep their ids across saved versions, so lines can be matched exactly. */
function compareDlg() {
  const snaps = P.snaps || [];
  if (!snaps.length) return dialog('<h3>Compare versions</h3><p class="mute">Save a version first (menu › Save this version), keep writing, then compare to see what changed.</p>');
  const opts = (sel) => `<option value="cur" ${sel === 'cur' ? 'selected' : ''}>Current draft</option>` + snaps.map((s, i) => `<option value="${i}" ${String(sel) === String(i) ? 'selected' : ''}>${esc(s.label)} · ${new Date(s.at).toLocaleDateString()}</option>`).join('');
  dialog(`<h3>Compare versions</h3><label class="f">Older</label><select class="in" id="cmA">${opts(0)}</select><label class="f">Newer</label><select class="in" id="cmB">${opts('cur')}</select>`,
    [['Cancel', null, 'ghost'], ['Compare', d => [$('#cmA', d).value, $('#cmB', d).value]]]).then(r => { if (r) showCompare(r[0], r[1]); });
}
function diffBlocks(A, B) {
  const inA = new Map(A.map((b, i) => [b.id, [b, i]])), inB = new Set(B.map(b => b.id)), rows = [];
  let ai = 0;
  const flushRemoved = upto => { for (; ai < upto; ai++) if (!inB.has(A[ai].id)) rows.push({ k: 'del', a: A[ai] }); };
  B.forEach(b => {
    const m = inA.get(b.id);
    if (!m) { rows.push({ k: 'add', b }); return; }
    flushRemoved(m[1]); ai = Math.max(ai, m[1] + 1);
    rows.push({ k: m[0].x === b.x && m[0].t === b.t ? 'same' : 'chg', a: m[0], b });
  });
  flushRemoved(A.length);
  return rows;
}
function wordDiff(a, b) {
  const A = a.split(/(\s+)/), B = b.split(/(\s+)/), n = A.length, m = B.length;
  if (n * m > 40000) return `<del>${esc(a)}</del> <ins>${esc(b)}</ins>`;
  const L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  let i = 0, j = 0, o = '';
  while (i < n && j < m) { if (A[i] === B[j]) { o += esc(A[i]); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) o += `<del>${esc(A[i++])}</del>`; else o += `<ins>${esc(B[j++])}</ins>`; }
  while (i < n) o += `<del>${esc(A[i++])}</del>`; while (j < m) o += `<ins>${esc(B[j++])}</ins>`;
  return o;
}
function showCompare(a, b) {
  const get = v => v === 'cur' ? P.blocks : P.snaps[+v].blocks, name = v => v === 'cur' ? 'Current draft' : P.snaps[+v].label;
  const rows = diffBlocks(get(a), get(b)), n = { add: 0, del: 0, chg: 0 };
  rows.forEach(r => { if (n[r.k] != null) n[r.k]++; });
  const line = (b, html) => `<div class="cmp t-${b.t}">${html}</div>`;
  const body = rows.map((r, i) => {
    const near = rows.slice(Math.max(0, i - 1), i + 2).some(x => x.k !== 'same');
    if (r.k === 'same') return near || compareDlg.all ? line(r.b, esc(r.b.x)) : (rows[i - 1] && rows[i - 1].k !== 'same' ? '<div class="cmpgap">⋯</div>' : '');
    if (r.k === 'add') return `<div class="cmpwrap add">${line(r.b, `<ins>${esc(r.b.x) || '(empty line)'}</ins>`)}</div>`;
    if (r.k === 'del') return `<div class="cmpwrap del">${line(r.a, `<del>${esc(r.a.x) || '(empty line)'}</del>`)}</div>`;
    return `<div class="cmpwrap chg">${line(r.b, wordDiff(r.a.x, r.b.x))}</div>`;
  }).join('');
  dialog(`<h3>${esc(name(a))} → ${esc(name(b))}</h3><p class="small"><span class="ins">${n.add} added</span> · <span class="del">${n.del} cut</span> · <span style="color:var(--gold)">${n.chg} changed</span></p>
    <label class="chip"><input type="checkbox" id="cmAll" ${compareDlg.all ? 'checked' : ''}> Show unchanged lines</label><div class="cmpbox page">${body || '<p>No differences.</p>'}</div>`, [['Close', null]]);
  $('#cmAll').onchange = e => { compareDlg.all = e.target.checked; showCompare(a, b); };
}

/* ---------- scene goals, lanes and the mood chart ---------- */
const MOODS = [[-2, 'Very low'], [-1, 'Down'], [0, 'Even'], [1, 'Up'], [2, 'Very high']];
function sceneDetails(id) {
  const s = scenes().find(x => x.id === id), m = meta(id);
  dialog(`<h3 style="font-family:var(--mono)">${esc(s.heading)}</h3>
    <label class="f">Story line</label><div class="row" id="sdLane">${['A', 'B', 'C', ''].map(k => `<button class="chip ${(m.story || '') === k ? 'on' : ''}" data-lane="${k}">${k ? k + ' story' : 'None'}</button>`).join('')}</div>
    <label class="f">Goal <span>What does the main character want in this scene?</span></label><textarea class="in" data-sd="goal">${esc(m.goal || '')}</textarea>
    <label class="f">Obstacle <span>Who or what is in the way?</span></label><textarea class="in" data-sd="obstacle">${esc(m.obstacle || '')}</textarea>
    <label class="f">What changes <span>Something must be different by the end: safe → danger, winning → losing</span></label><textarea class="in" data-sd="change">${esc(m.change || '')}</textarea>
    <label class="f">Where does it leave the hero?</label><div class="row" id="sdMood">${MOODS.map(([v, l]) => `<button class="chip ${m.mood === v ? 'on' : ''}" data-mood="${v}">${l}</button>`).join('')}</div>
    <label class="f">Summary</label><textarea class="in" data-sd="syn">${esc(m.syn || '')}</textarea>`, [['Done', null]]).then(() => { if (DB.settings.tab === 'scenes') renderScenes(); });
  const d = $('#dlg');
  d.oninput = e => { const t = e.target; if (t.dataset.sd) { m[t.dataset.sd] = t.value; save(); } };
  d.onclick = e => {
    const l = e.target.closest('[data-lane]'); if (l) { m.story = l.dataset.lane; save(); $$('#sdLane .chip').forEach(x => x.classList.toggle('on', x === l)); }
    const md = e.target.closest('[data-mood]'); if (md) { m.mood = +md.dataset.mood; save(); $$('#sdMood .chip').forEach(x => x.classList.toggle('on', x === md)); }
  };
}
function timelineHTML() {
  const sc = scenes(), target = Math.max(P.target || fmt().target, layout().pages, 1), nums = sceneNums();
  const lanes = [['A', 'A story', '#ff5d4d'], ['B', 'B story', '#7fb2ff'], ['C', 'C story', '#6fd3a0'], ['', 'Not tagged', '#9a9ca8']];
  const px = 26; // pixels per page
  const W = Math.ceil(target * px) + 40;
  const moods = sc.filter(s => typeof s.meta.mood === 'number');
  return `<p class="mute">Scenes laid out across the script, one lane per story. Gaps show where a story disappears. Tap a card to set its story line, goal and mood.</p>
  <div class="card"><h3>Emotional ride</h3>${moods.length > 1 ? `<div class="fig" style="min-height:150px"><svg id="moodChart" role="img" aria-label="Mood across scenes"></svg></div>` : '<p class="small mute" style="margin:0">Set "Where does it leave the hero?" on a few scenes (tap a card below) to draw the emotional ride. Good stories swing up and down; a flat line is a warning sign.</p>'}</div>
  <div class="tlwrap"><div class="tl" style="width:${W}px">
    <div class="tlruler">${[...Array(Math.ceil(target / 5) + 1)].map((_, i) => `<span style="left:${i * 5 * px}px">${i * 5 || 1}</span>`).join('')}</div>
    ${lanes.map(([k, l, c]) => { const ss = sc.filter(s => (s.meta.story || '') === k); if (!ss.length && k === '') return ''; return `<div class="lane"><div class="lanelbl" style="color:${c}">${l}</div><div class="lanebody">${ss.map(s => `<button class="tlcard" data-sd="${s.id}" style="left:${(s.page - 1 + ((layout().per[s.id] || {}).top || 0) / LINES_PER_PAGE) * px}px;width:${Math.max(30, s.len * px - 2)}px;--c:${c}" title="${esc(s.heading)}"><b>${esc(nums[s.id])}</b> ${esc(s.heading.replace(/^(INT\.\/EXT\.|INT\.|EXT\.|I\/E\.?)\s*/, ''))}</button>`).join('')}</div></div>`; }).join('')}
  </div></div>`;
}
let moodObs = null;
function drawMood() {
  const svg = $('#moodChart'); if (!svg) return; const W = svg.clientWidth, H = svg.clientHeight; if (!W) return;
  const pts = scenes().filter(s => typeof s.meta.mood === 'number'); if (pts.length < 2) return;
  const all = scenes(), n = Math.max(2, all.length), x = s => 34 + (s.n - 1) / (n - 1) * (W - 48), y = v => 12 + (2 - v) / 4 * (H - 30);
  const path = pts.map((s, i) => (i ? 'L' : 'M') + x(s).toFixed(1) + ' ' + y(s.meta.mood).toFixed(1)).join(' ');
  svg.innerHTML = `${[2, 0, -2].map(v => `<line x1="30" x2="${W - 10}" y1="${y(v)}" y2="${y(v)}" stroke="currentColor" stroke-opacity=".15"/><text x="2" y="${y(v) + 4}" font-size="11" fill="currentColor" opacity=".6">${v > 0 ? 'Up' : v < 0 ? 'Down' : ''}</text>`).join('')}
    <path d="${path}" fill="none" stroke="var(--red)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
    ${pts.map(s => `<circle cx="${x(s)}" cy="${y(s.meta.mood)}" r="5" fill="var(--red)" stroke="var(--panel)" stroke-width="2"/>`).join('')}
    <text x="34" y="${H - 4}" font-size="11" fill="currentColor" opacity=".6">Scene 1</text><text x="${W - 10}" y="${H - 4}" text-anchor="end" font-size="11" fill="currentColor" opacity=".6">Scene ${all.length}</text>`;
}
function bindTimeline() { const s = $('#moodChart'); if (moodObs) moodObs.disconnect(); if (s) { moodObs = new ResizeObserver(drawMood); moodObs.observe(s); } }

/* ---------- tags: jokes, callbacks, cutaways; setups and payoffs; comments ---------- */
const TAGS = { joke: ['Joke', 'J'], callback: ['Callback', 'CB'], cutaway: ['Cutaway', 'CA'] };
function tagSheet(b) {
  const sp = (P.setups || []), open = sp.filter(s => !s.payoff);
  const isSet = sp.find(s => s.setup === b.id), isPay = sp.find(s => s.payoff === b.id);
  openMenu([
    ...Object.entries(TAGS).map(([k, [l]]) => [(b.tag === k ? '✓ ' : '') + l, () => { pushUndo(true); b.tag = b.tag === k ? undefined : k; save(); marks(); }, k === 'joke' ? 'Counts toward jokes per page' : k === 'callback' ? 'Brings back an earlier joke' : 'A quick jump away to a gag']),
    null,
    [isSet ? `Setup: ${isSet.name}` : 'Mark as a setup…', () => isSet ? setupEdit(isSet) : dialog('<h3>New setup</h3><label class="f">Name it <span>So you can find the payoff later</span></label><input class="in" id="spN" placeholder="The hamster">', [['Cancel', null, 'ghost'], ['Add', d => $('#spN', d).value.trim()]]).then(n => { if (!n) return; (P.setups = P.setups || []).push({ id: uid(), name: n, setup: b.id, payoff: null, note: '' }); save(); marks(); toast('Setup planted. Mark its payoff when you write it.'); }), 'Something planted that must pay off later'],
    [isPay ? `Payoff of: ${isPay.name}` : `Mark as a payoff…${open.length ? '' : ' (no open setups)'}`, () => { if (isPay) return setupEdit(isPay); if (!open.length) return toast('No setups waiting for a payoff'); openMenu(open.map(s => [s.name, () => { s.payoff = b.id; save(); marks(); toast('Paid off!'); }])); }],
    null,
    ['Add a note on this line…', () => addComment(b.id)]
  ]);
}
function setupEdit(s) {
  dialog(`<h3>${esc(s.name)}</h3><label class="f">Name</label><input class="in" id="seN" value="${esc(s.name)}"><label class="f">Note</label><textarea class="in" id="seT">${esc(s.note || '')}</textarea>
    <div class="row" style="margin-top:10px">${s.setup ? `<button class="btn sm" data-sego="${s.setup}">Go to setup</button>` : ''}${s.payoff ? `<button class="btn sm" data-sego="${s.payoff}">Go to payoff</button>` : '<span class="small mute">No payoff yet</span>'}</div>`,
    [['Delete', 'del', 'ghost'], ['Save', d => ({ n: $('#seN', d).value, t: $('#seT', d).value })]]).then(r => {
      if (r === 'del') { const i = P.setups.indexOf(s); P.setups.splice(i, 1); save(); refreshCurrent(); toastUndo('Setup deleted', () => { P.setups.splice(i, 0, s); save(); refreshCurrent(); }); return; }
      if (r) { s.name = r.n || s.name; s.note = r.t; save(); refreshCurrent(); }
    });
  $('#dlg').onclick = e => { const g = e.target.closest('[data-sego]'); if (g) { closeDlg(); gotoBlock(g.dataset.sego); } };
}
function refreshCurrent() { if (P && TABS[DB.settings.tab]) TABS[DB.settings.tab](); }
function lineMarks(b) {
  const l = [];
  if (b.tag) l.push(TAGS[b.tag][1]);
  (P.setups || []).forEach(s => { if (s.setup === b.id) l.push('SET'); if (s.payoff === b.id) l.push('PAY'); });
  return l.join(' ');
}
function addComment(blockId, who) {
  dialog(`<h3>Note on this line</h3><p class="small mute" style="font-family:var(--mono)">${esc((P.blocks.find(b => b.id === blockId) || {}).x || '').slice(0, 140)}</p><textarea class="in" id="cmT" placeholder="Make the joke land harder, cut this, check this fact..."></textarea>`,
    [['Cancel', null, 'ghost'], ['Add note', d => $('#cmT', d).value.trim()]]).then(t => { if (!t) return; (P.comments = P.comments || []).push({ id: uid(), block: blockId, who: who || 'Me', text: t, at: Date.now(), done: false }); save(); marks(); toast('Note added'); });
}
function commentsDlg() {
  const C = (P.comments || []).slice().sort((a, z) => a.done - z.done || blockIndex(a.block) - blockIndex(z.block));
  const open = C.filter(c => !c.done).length;
  dialog(`<h3>Notes</h3><p class="small mute">${open} open · Notes you add, and notes people send back from a review copy.</p>
    <div class="row" style="margin-bottom:10px"><button class="btn sm" data-cmx="review">Send a review copy</button><button class="btn sm" data-cmx="import">Import notes</button></div>
    ${C.map(c => { const b = P.blocks.find(x => x.id === c.block); return `<div class="iss" style="${c.done ? 'opacity:.55' : ''}"><span class="dot" style="background:${c.who === 'Me' ? 'var(--gold)' : colorFor(c.who)}"></span><div class="tx"><b>${esc(c.who)}</b> <span class="small mute">${timeAgo(c.at)}</span><div>${esc(c.text)}</div>${b ? `<span class="small mute" style="font-family:var(--mono)">“${esc(b.x.slice(0, 70))}”</span>` : '<span class="small mute">(line was deleted)</span>'}</div>
      <div style="display:grid;gap:4px">${b ? `<button class="btn sm" data-cgo="${c.id}">Show</button>` : ''}<button class="btn sm ghost" data-cdone="${c.id}">${c.done ? 'Reopen' : 'Done'}</button></div></div>`; }).join('') || '<p class="mute">No notes yet. In the script, tap Tag on any line › Add a note.</p>'}`);
  $('#dlg').onclick = e => {
    const g = e.target.closest('[data-cgo]'); if (g) { const c = P.comments.find(x => x.id === g.dataset.cgo); closeDlg(); gotoBlock(c.block); return; }
    const dn = e.target.closest('[data-cdone]'); if (dn) { const c = P.comments.find(x => x.id === dn.dataset.cdone); c.done = !c.done; save(); marks(); commentsDlg(); return; }
    const x = e.target.closest('[data-cmx]'); if (x) { closeDlg(); x.dataset.cmx === 'review' ? saveFile(safeName(P.title) + '_review.html', 'text/html', reviewCopy()) : importNotes(); }
  };
}
/* a self-contained page anyone can open in a browser, tap lines to leave notes, and send them back */
function reviewCopy() {
  const data = P.blocks.filter(b => b.t !== 'n').map(b => ({ i: b.id, t: b.t, x: EL[b.t].caps ? U(b.x) : b.x }));
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Notes on ${esc(P.title)}</title><style>
body{margin:0;background:#e9e6dd;font:16px/1.45 system-ui,sans-serif;color:#1d1d1f}header{position:sticky;top:0;background:#16171c;color:#f2f1ee;padding:12px 16px;display:flex;gap:10px;align-items:center;z-index:2}header b{flex:1}
button{font:inherit;border-radius:10px;border:0;padding:10px 14px;min-height:44px;cursor:pointer}.pri{background:#ff5d4d;color:#fff;font-weight:600}
.page{max-width:8.5in;margin:16px auto;background:#fff;padding:24px 18px 60px 28px;font:15px/1.3 "Courier New",monospace;box-shadow:0 6px 20px #0003}
.l{padding:2px 4px;border-radius:4px;cursor:pointer;white-space:pre-wrap}.l:hover{background:#fff3c4}.h{font-weight:bold;margin-top:1.4em}.a{margin-top:.9em}.c{margin:.9em 0 0 37%}.p{margin-left:27%}.d{margin:0 18% 0 15%}.t{text-align:right;margin-top:.9em}.b{text-align:center;text-decoration:underline;font-weight:bold;margin-top:1.6em}.s{margin-top:.9em}
.has{background:#ffe08a}.note{font:14px system-ui,sans-serif;background:#fff8d6;border-left:3px solid #e0a526;margin:4px 0 4px 4px;padding:6px 8px;white-space:normal}
#dlg{position:fixed;inset:auto 0 0 0;background:#fff;padding:16px;box-shadow:0 -10px 30px #0004;border-radius:18px 18px 0 0;z-index:3}#dlg textarea,#dlg input{width:100%;box-sizing:border-box;font:16px system-ui;padding:10px;border:1px solid #bbb;border-radius:10px;min-height:44px}#dlg textarea{min-height:90px}
</style></head><body><header><b>${esc(P.title)}${P.titlePage.episode ? ' · ' + esc(P.titlePage.episode) : ''}</b><span id="n">0 notes</span><button class="pri" id="send">Send notes</button></header>
<p style="max-width:8.5in;margin:12px auto;padding:0 16px">Tap any line to leave a note. When you're done, tap <b>Send notes</b> and send the file (or the copied text) back to the writer.</p>
<div class="page" id="pg"></div><div id="dlg" hidden></div>
<script>
const D=${JSON.stringify(data).replace(/</g, '\\u003c')},TITLE=${JSON.stringify(P.title).replace(/</g, '\\u003c')},PID=${JSON.stringify(P.id)};
let who=localStorage.getItem('wr_who')||'',notes=[];try{notes=JSON.parse(localStorage.getItem('wr_n_'+PID)||'[]')}catch(e){}
const e=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function draw(){document.getElementById('pg').innerHTML=D.map(b=>'<div class="l '+b.t+(notes.some(n=>n.block===b.i)?' has':'')+'" data-i="'+b.i+'">'+(b.t==='p'?'(':'')+e(b.x||' ')+(b.t==='p'?')':'')+'</div>'+notes.filter(n=>n.block===b.i).map(n=>'<div class="note"><b>'+e(n.who)+':</b> '+e(n.text)+'</div>').join('')).join('');document.getElementById('n').textContent=notes.length+' note'+(notes.length===1?'':'s');try{localStorage.setItem('wr_n_'+PID,JSON.stringify(notes))}catch(x){}}
function ask(i){const d=document.getElementById('dlg');d.hidden=false;d.innerHTML=(who?'':'<input id="w" placeholder="Your name">')+'<textarea id="t" placeholder="Your note on this line"></textarea><div style="display:flex;gap:8px;margin-top:8px"><button id="c">Cancel</button><button class="pri" id="ok" style="flex:1">Add note</button></div>';d.querySelector('textarea').focus();
document.getElementById('c').onclick=()=>d.hidden=true;document.getElementById('ok').onclick=()=>{const w=document.getElementById('w');if(w){who=w.value.trim()||'Reader';localStorage.setItem('wr_who',who)}const t=document.getElementById('t').value.trim();if(t)notes.push({block:i,who,text:t,at:Date.now()});d.hidden=true;draw()}}
document.getElementById('pg').onclick=ev=>{const l=ev.target.closest('.l');if(l)ask(l.dataset.i)};
document.getElementById('send').onclick=()=>{const txt=JSON.stringify({app:'writers-room-notes',pid:PID,title:TITLE,notes});const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:'application/json'}));a.download='notes-'+(who||'reader').replace(/\\W+/g,'_')+'.json';document.body.appendChild(a);a.click();if(navigator.clipboard)navigator.clipboard.writeText(txt).catch(()=>{});alert('Notes saved as a file (and copied). Send it to the writer.')};
draw();
<\/script></body></html>`;
}
async function importNotes() {
  const go = text => {
    try {
      const d = JSON.parse(text); if (d.app !== 'writers-room-notes' || !Array.isArray(d.notes)) throw 0;
      if (d.pid !== P.id) toast('These notes were made on a different script; adding them anyway');
      let n = 0; P.comments = P.comments || [];
      d.notes.forEach(x => { if (!P.comments.some(c => c.block === x.block && c.text === x.text && c.who === x.who)) { P.comments.push({ id: uid(), block: x.block, who: x.who || 'Reader', text: x.text, at: x.at || Date.now(), done: false }); n++; } });
      save(); marks(); toast(`Added ${n} note${n === 1 ? '' : 's'}`); commentsDlg();
    } catch (e) { toast('That is not a notes file from a review copy'); }
  };
  openMenu([['Open the notes file', async () => { const f = await pickFile('.json,application/json,text/plain'); if (f) go(f.text); }], ['Paste the notes text', () => dialog('<h3>Paste notes</h3><textarea class="in" id="np" style="min-height:30vh"></textarea>', [['Cancel', null, 'ghost'], ['Import', d => $('#np', d).value]]).then(t => { if (t) go(t); })]]);
}

/* ---------- voice check ---------- */
function voiceHTML() {
  const C = Object.values(cast()).filter(c => c.speeches > 0).sort((a, z) => z.words - a.words);
  const sel = renderCast.voice && C.some(c => c.name === renderCast.voice) ? renderCast.voice : (C[0] || {}).name;
  if (!sel) return '<div class="empty">Nobody speaks yet.</div>';
  const lines = linesOf(sel);
  const avg = lines.length ? Math.round(lines.reduce((n, l) => n + wordsIn(l.x), 0) / lines.length) : 0;
  const q = lines.filter(l => /\?/.test(l.x)).length, ex = lines.filter(l => /!/.test(l.x)).length;
  return `<p class="mute">Read one character's lines in a row. Does the voice hold? Then play Guess Who: if you can't tell who said a line, the voices are too similar.</p>
  <div class="row" style="margin-bottom:10px"><select class="in grow" id="vcSel">${C.map(c => `<option ${c.name === sel ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select><button class="btn pri" id="guess">Guess who</button></div>
  <div class="stats"><div><b>${lines.length}</b><small>lines</small></div><div><b>${avg}</b><small>words a line</small></div><div><b>${lines.length ? Math.round(q / lines.length * 100) : 0}%</b><small>questions</small></div><div><b>${lines.length ? Math.round(ex / lines.length * 100) : 0}%</b><small>exclaims</small></div></div>
  <div class="card">${lines.map(l => `<div class="vline"><span class="small mute">Sc ${esc(l.sn)}</span><span>${esc(l.x)}</span><button class="ib" data-goto="${l.id}" aria-label="Go to line">›</button></div>`).join('')}</div>`;
}
function linesOf(name) {
  const out = [], nums = sceneNums(); let who = null, sn = '–';
  P.blocks.forEach(b => { if (b.t === 'h') sn = nums[b.id]; if (b.t === 'c') who = cleanName(b.x); else if (b.t === 'd' && who === name && b.x.trim()) out.push({ id: b.id, x: b.x, sn }); else if (b.t !== 'p' && b.t !== 'd') who = null; });
  return out;
}
function guessWho() {
  const C = Object.values(cast()).filter(c => c.speeches > 0 && linesOf(c.name).length).sort((a, z) => z.words - a.words).slice(0, 6).map(c => c.name);
  if (C.length < 2) return toast('You need at least two characters with lines');
  let score = 0, round = 0;
  const next = () => {
    if (round === 8) return dialog(`<h3>Guess who</h3><p style="font:600 40px var(--serif);margin:8px 0">${score} / 8</p><p class="mute">${score >= 7 ? 'Distinct voices. Nice.' : score >= 5 ? 'Mostly distinct. Look at the lines you missed.' : 'The voices blur together. Give each character their own vocabulary, rhythm and attitude.'}</p>`, [['Done', null]]);
    const who = pick(C), ls = linesOf(who).filter(l => wordsIn(l.x) >= 4), l = pick(ls.length ? ls : linesOf(who)); round++;
    const opts = C.slice().sort(() => Math.random() - .5).slice(0, 4); if (!opts.includes(who)) opts[0] = who; opts.sort(() => Math.random() - .5);
    dialog(`<h3>Who said it? <span class="small mute">${round} / 8</span></h3><p class="quote">${esc(l.x)}</p><div class="grid2">${opts.map(o => `<button class="btn" data-gw="${esc(o)}">${esc(o)}</button>`).join('')}</div><p id="gwr" class="small" style="min-height:20px"></p>`, [['Stop', null, 'ghost']]);
    $('#dlg').onclick = e => { const b = e.target.closest('[data-gw]'); if (!b || $('#gwr').textContent) return; const ok = b.dataset.gw === who; if (ok) score++; b.style.background = ok ? 'var(--green)' : 'var(--red)'; $('#gwr').textContent = ok ? 'Right!' : 'It was ' + who; setTimeout(next, 900); };
  };
  next();
}

/* ---------- comedy and setups reports for the Coach ---------- */
function comedyHTML() {
  const L = layout(), pages = Math.max(1, Math.ceil(L.pages)), per = Array(pages).fill(0), kinds = { joke: 0, callback: 0, cutaway: 0 };
  P.blocks.forEach(b => { if (!b.tag) return; kinds[b.tag]++; const pg = (L.per[b.id] || {}).page || 1; per[Math.min(pages, pg) - 1]++; });
  const total = kinds.joke + kinds.callback + kinds.cutaway, max = Math.max(3, ...per);
  const dry = []; let run = 0; per.forEach((n, i) => { if (n === 0) run++; else { if (run >= 2) dry.push([i - run + 1, i]); run = 0; } }); if (run >= 2) dry.push([pages - run + 1, pages]);
  return `<p class="mute">Tag lines as jokes, callbacks or cutaways (in the script, tap <b>Tag</b> on the bar above the keyboard). Animated comedies aim for three or more laughs a page.</p>
  <div class="stats"><div><b>${total}</b><small>tagged</small></div><div><b>${(total / pages).toFixed(1)}</b><small>a page</small></div><div><b>${kinds.callback}</b><small>callbacks</small></div><div><b>${kinds.cutaway}</b><small>cutaways</small></div></div>
  <div class="card"><h3>Laughs per page</h3><div class="jbars">${per.map((n, i) => `<div title="Page ${i + 1}: ${n}"><i style="height:${n / max * 100}%;background:${n >= 3 ? 'var(--green)' : n ? 'var(--gold)' : 'var(--red)'}"></i><span>${i + 1}</span></div>`).join('')}</div>
    <p class="small mute" style="margin:8px 0 0">Green: 3+ laughs. Gold: 1–2. Red: none.</p></div>
  ${dry.length ? `<div class="card"><h3>Dry stretches</h3>${dry.map(([a, z]) => `<p style="margin:4px 0">Pages ${a}–${z}: no tagged laughs</p>`).join('')}<p class="small mute" style="margin:6px 0 0">Fine for a heart moment; otherwise, a punch-up pass belongs here.</p></div>` : total ? '<div class="card"><p style="margin:0">No dry stretches of two pages or more.</p></div>' : ''}`;
}
function setupsHTML() {
  const S = P.setups || [];
  return `<p class="mute">Plant something, pay it off later. In the script, tap <b>Tag</b> on a line › Mark as a setup, and later › Mark as a payoff.</p>
  ${S.map(s => { const a = s.setup && (layout().per[s.setup] || {}).page, b = s.payoff && (layout().per[s.payoff] || {}).page, bad = s.payoff && blockIndex(s.payoff) < blockIndex(s.setup);
    return `<button class="card who" data-sp="${s.id}" style="margin-bottom:8px"><span class="dot" style="width:12px;height:12px;border-radius:50%;flex:none;background:${!s.payoff ? 'var(--red)' : bad ? 'var(--gold)' : 'var(--green)'}"></span><span class="grow"><b>${esc(s.name)}</b><span class="small mute">${a ? 'Set up on p.' + a : 'Setup line deleted'} · ${s.payoff ? (bad ? 'pays off BEFORE it\'s set up (p.' + b + ')' : 'pays off on p.' + b) : 'no payoff yet'}</span></span></button>`; }).join('') || '<div class="empty">No setups yet.</div>'}`;
}
