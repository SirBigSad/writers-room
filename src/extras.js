/* Writers Room — drag and drop, relationship map, daily goals and streaks, writing sprints, dual dialogue. */

/* ---------- drag and drop (touch and mouse) ----------
   Hold the grip and drag; a marker shows where the item will land. */
function makeSortable(box, itemSel, gripSel, onDrop) {
  if (!box) return;
  box.addEventListener('pointerdown', e => {
    const grip = e.target.closest(gripSel); if (!grip) return;
    const item = grip.closest(itemSel); if (!item) return;
    e.preventDefault();
    const items = [...box.querySelectorAll(itemSel)], from = items.indexOf(item);
    const r = item.getBoundingClientRect(), ghost = item.cloneNode(true);
    Object.assign(ghost.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', zIndex: 50, pointerEvents: 'none', opacity: .92, transform: 'scale(1.02)', boxShadow: '0 14px 40px #000a' });
    ghost.classList.add('ghost'); document.body.appendChild(ghost); item.classList.add('dragging');
    const dy = e.clientY - r.top, dx = e.clientX - r.left; let to = from, scroller = box.closest('.view'), raf = 0, lastY = e.clientY;
    const move = ev => {
      lastY = ev.clientY; ghost.style.top = (ev.clientY - dy) + 'px'; ghost.style.left = (ev.clientX - dx) + 'px';
      const over = document.elementFromPoint(ev.clientX, ev.clientY), t = over && over.closest(itemSel);
      items.forEach(x => x.classList.remove('drop-before', 'drop-after'));
      if (t && box.contains(t)) { const tr = t.getBoundingClientRect(), after = ev.clientY > tr.top + tr.height / 2; const k = items.indexOf(t); to = after ? k + (k < from ? 1 : 0) : k - (k > from ? 1 : 0); t.classList.add(after ? 'drop-after' : 'drop-before'); }
    };
    const edge = () => { if (!scroller) return; const sr = scroller.getBoundingClientRect(); if (lastY < sr.top + 70) scroller.scrollTop -= 12; else if (lastY > sr.bottom - 70) scroller.scrollTop += 12; raf = requestAnimationFrame(edge); };
    raf = requestAnimationFrame(edge);
    const up = () => {
      cancelAnimationFrame(raf); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      ghost.remove(); item.classList.remove('dragging'); items.forEach(x => x.classList.remove('drop-before', 'drop-after'));
      if (to !== from && to >= 0) onDrop(from, clamp(to, 0, items.length - 1));
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
}
/* move scene number `from` so it lands at position `to` (indexes in scene order) */
function moveSceneTo(from, to) {
  if (from === to) return; pushUndo(true);
  const sc = scenes(), range = s => { let j = s.i + 1; while (j < P.blocks.length && P.blocks[j].t !== 'h' && P.blocks[j].t !== 'b') j++; return [s.i, j]; };
  const [a1, a2] = range(sc[from]), chunk = P.blocks.splice(a1, a2 - a1);
  const sc2 = scenes();
  const at = !sc2.length ? P.blocks.length : to < sc2.length ? sc2[to].i : range(sc2[sc2.length - 1])[1];
  P.blocks.splice(at, 0, ...chunk); save();
}

/* ---------- relationship map ---------- */
const REL_TYPES = [['family', 'Family', '#ffcf5c'], ['love', 'Love', '#ff9ad5'], ['friends', 'Friends', '#6fd3a0'], ['rivals', 'Rivals', '#ffa94d'], ['enemies', 'Enemies', '#ff5d4d'], ['work', 'Work / boss', '#7fb2ff'], ['other', 'Other', '#c49bff']];
const relType = k => REL_TYPES.find(r => r[0] === k) || REL_TYPES[6];
function castMapHTML() {
  const rels = P.rels || [];
  return `<div class="row" style="margin-bottom:10px"><button class="btn sm pri" id="addRel">+ Relationship</button><label class="chip"><input type="checkbox" id="shScenes" ${DB.settings.mapScenes ? 'checked' : ''}> Show shared scenes</label></div>
    <div class="fig mapfig"><svg id="relMap" role="img" aria-label="Character relationship map"></svg></div>
    <div class="row small" style="margin:8px 0 14px">${REL_TYPES.map(([k, l, c]) => `<span><span style="color:${c}">━</span> ${l}</span>`).join('')}</div>
    <div class="card">${rels.map((r, i) => `<div class="iss"><span class="dot" style="background:${relType(r.type)[2]}"></span><div class="tx"><b>${esc(r.a)} · ${esc(r.b)}</b><span class="small mute">${relType(r.type)[1]}${r.note ? ' · ' + esc(r.note) : ''}</span></div><button class="btn sm ghost" data-relx="${i}">Remove</button></div>`).join('') || '<p class="mute" style="margin:0">No relationships yet. Add who loves, hates, works for or is related to whom.</p>'}</div>`;
}
function drawMap() {
  const svg = $('#relMap'); if (!svg) return;
  const W = svg.clientWidth, H = svg.clientHeight; if (!W) return;
  const C = Object.values(cast()).sort((a, z) => z.words - a.words).slice(0, 16), n = C.length;
  if (!n) { svg.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" fill="currentColor" opacity=".6" font-size="14">Characters appear here once they speak</text>`; return; }
  const max = Math.max(1, ...C.map(c => c.words)), cx = W / 2, cy = H / 2, rad = Math.min(W, H) / 2 - 46;
  const pos = {}; C.forEach((c, i) => { const a = -Math.PI / 2 + i / n * Math.PI * 2; pos[c.name] = [cx + (n > 1 ? Math.cos(a) * rad : 0), cy + (n > 1 ? Math.sin(a) * rad : 0), 14 + 14 * Math.sqrt(c.words / max)]; });
  let lines = '';
  if (DB.settings.mapScenes) for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const sh = [...C[i].scenes].filter(s => C[j].scenes.has(s)).length; if (sh) { const [x1, y1] = pos[C[i].name], [x2, y2] = pos[C[j].name]; lines += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="currentColor" stroke-opacity=".18" stroke-width="${Math.min(8, 1 + sh)}"/>`; } }
  (P.rels || []).forEach(r => { const A = pos[r.a], B = pos[r.b]; if (!A || !B) return; lines += `<line x1="${A[0]}" y1="${A[1]}" x2="${B[0]}" y2="${B[1]}" stroke="${relType(r.type)[2]}" stroke-width="3" stroke-linecap="round"/>`; });
  const small = W < 420;
  let missing = false;
  const nodes = C.map((c, i) => { const [x, y, r] = pos[c.name]; const lbl = small && c.name.length > 9 ? c.name.slice(0, 8) + '…' : c.name; const below = y >= cy;
    const img = profileOf(c.name).img, src = img && IMG.cache[img]; if (img && !src) missing = true;
    const face = src && src.startsWith('data:image/') ? `<clipPath id="cp${i}"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath><image href="${src}" x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" preserveAspectRatio="xMidYMid slice" clip-path="url(#cp${i})"/><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="var(--bg)" stroke-width="3"/>`
      : `<circle cx="${x}" cy="${y}" r="${r}" fill="${colorFor(c.name)}" stroke="var(--bg)" stroke-width="3"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-size="14" font-weight="700" fill="#111">${esc(c.name[0])}</text>`;
    return `<g data-node="${esc(c.name)}" style="cursor:pointer">${face}<text x="${x}" y="${below ? y + r + 15 : y - r - 7}" text-anchor="middle" font-size="12" fill="currentColor">${esc(lbl)}</text></g>`; }).join('');
  svg.innerHTML = lines + nodes;
  if (missing && !drawMap.loading) { drawMap.loading = true; Promise.all(C.map(c => profileOf(c.name).img).filter(Boolean).map(id => IMG.get(id))).then(() => { drawMap.loading = false; drawMap(); }); }
}
let mapObs = null;
function bindMap() {
  const svg = $('#relMap'); if (!svg) return;
  if (mapObs) mapObs.disconnect(); mapObs = new ResizeObserver(drawMap); mapObs.observe(svg);
  svg.onclick = e => { const g = e.target.closest('[data-node]'); if (g) editChar(g.dataset.node); };
  $('#shScenes').onchange = e => { DB.settings.mapScenes = e.target.checked; save(); drawMap(); };
  $('#addRel').onclick = () => {
    const names = Object.values(cast()).sort((a, z) => z.words - a.words).map(c => c.name);
    if (names.length < 2) return toast('You need at least two characters');
    const opt = sel => names.map(n => `<option ${n === sel ? 'selected' : ''}>${esc(n)}</option>`).join('');
    dialog(`<h3>New relationship</h3><label class="f">Character</label><select class="in" id="rA">${opt(names[0])}</select><label class="f">and</label><select class="in" id="rB">${opt(names[1])}</select>
      <label class="f">Type</label><select class="in" id="rT">${REL_TYPES.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select><label class="f">How they feel about each other <span>Optional</span></label><input class="in" id="rN" placeholder="Married 15 years, still competing">`,
      [['Cancel', null, 'ghost'], ['Add', d => ({ a: $('#rA', d).value, b: $('#rB', d).value, type: $('#rT', d).value, note: $('#rN', d).value })]]).then(r => { if (!r || r.a === r.b) return; (P.rels = P.rels || []).push(r); save(); renderCast(); });
  };
  $('#vCast').addEventListener('click', e => { const x = e.target.closest('[data-relx]'); if (x) { const i = +x.dataset.relx, r = P.rels.splice(i, 1)[0]; save(); renderCast(); toastUndo('Relationship removed', () => { P.rels.splice(i, 0, r); save(); renderCast(); }); } });
}

/* ---------- daily goals, streaks and sprints ---------- */
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const wordsIn = s => (String(s || '').match(/\S+/g) || []).length;
function logWords(before, after) {
  const d = wordsIn(after) - wordsIn(before); if (d <= 0) return;
  DB.log = DB.log || {}; DB.log[today()] = (DB.log[today()] || 0) + d;
  DB.hours = DB.hours || {}; const h = new Date().getHours(); DB.hours[h] = (DB.hours[h] || 0) + d;
  if (SPRINT.on) SPRINT.words += d;
}
const goalWords = () => DB.settings.goal == null ? 250 : DB.settings.goal;
function streak() {
  const g = goalWords(); if (!g) return 0; const L = DB.log || {}; let n = 0; const d = new Date();
  if ((L[today()] || 0) < g) d.setDate(d.getDate() - 1); // today isn't over yet
  for (; ;) { const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); if ((L[k] || 0) >= g) { n++; d.setDate(d.getDate() - 1); } else break; }
  return n;
}
function goalCardHTML() {
  const g = goalWords(); if (!g) return '';
  const t = (DB.log || {})[today()] || 0, s = streak(), pct = Math.min(100, t / g * 100);
  const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); const w = (DB.log || {})[k] || 0; return `<span class="wd ${w >= g ? 'hit' : w ? 'some' : ''}" title="${k}: ${w} words">${'SMTWTFS'[d.getDay()]}</span>`; }).join('');
  return `<button class="goal" id="goalCard"><div class="ring sm" style="--v:${pct};--c:${pct >= 100 ? 'var(--green)' : 'var(--red)'}"><b>${pct >= 100 ? '✓' : Math.round(pct) + '%'}</b></div>
    <span class="grow"><b>${t} / ${g} words today</b><small>${s ? s + '-day streak' : 'Hit your goal to start a streak'}</small><span class="week">${days}</span></span></button>`;
}
function goalDlg() {
  dialog(`<h3>Daily writing goal</h3><p class="mute small">New words you write each day, in any script. Hit it on consecutive days to build a streak. Set 0 to turn goals off.</p>
    <div class="row">${[0, 100, 250, 500, 1000, 1500].map(n => `<button class="chip ${goalWords() === n ? 'on' : ''}" data-g="${n}">${n || 'Off'}</button>`).join('')}</div>
    <label class="f">Or type your own</label><input class="in" type="number" id="gW" value="${goalWords()}" min="0" max="10000">`, [['Cancel', null, 'ghost'], ['Save', d => +$('#gW', d).value]]).then(v => { if (v == null || isNaN(v)) return; DB.settings.goal = clamp(v, 0, 10000); save(); if (!P && !SH) renderLib(); });
  $('#dlg').onclick = e => { const b = e.target.closest('[data-g]'); if (b) $('#gW').value = b.dataset.g; };
}
const SPRINT = { on: false, end: 0, words: 0, t: 0, mins: 0 };
function sprintDlg() {
  if (SPRINT.on) return confirmDlg(`Stop the sprint? ${SPRINT.words} words so far.`, 'Stop').then(y => { if (y) endSprint(true); });
  dialog(`<h3>Writing sprint</h3><p class="mute small">Write without stopping until the timer runs out. No editing, no second-guessing.</p><div class="row">${[5, 10, 15, 25, 45].map(n => `<button class="btn" data-sp="${n}">${n} min</button>`).join('')}</div>`, [['Cancel', null, 'ghost']]);
  $('#dlg').onclick = e => { const b = e.target.closest('[data-sp]'); if (!b) return; closeDlg(); SPRINT.on = true; SPRINT.mins = +b.dataset.sp; SPRINT.end = Date.now() + SPRINT.mins * 60000; SPRINT.words = 0; clearInterval(SPRINT.t); SPRINT.t = setInterval(tickSprint, 1000); tickSprint(); writeAtEnd(); toast(`Sprint started: ${SPRINT.mins} minutes. Go!`); };
}
function tickSprint() {
  const left = SPRINT.end - Date.now(), el = $('#sprintTag');
  if (left <= 0) return endSprint();
  const s = Math.ceil(left / 1000), txt = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} · ${SPRINT.words}w`;
  if (el) el.textContent = txt; else { const bar = $('#sbar'); if (bar) { const b = document.createElement('button'); b.id = 'sprintTag'; b.className = 'nav sprint'; b.textContent = txt; b.onclick = sprintDlg; bar.insertBefore(b, bar.children[1]); } }
}
function endSprint(stopped) {
  clearInterval(SPRINT.t); SPRINT.on = false; const el = $('#sprintTag'); if (el) el.remove();
  const w = SPRINT.words;
  dialog(`<h3>${stopped ? 'Sprint stopped' : 'Time!'}</h3><p style="font:600 40px var(--serif);margin:8px 0">${w} words</p><p class="mute">${w ? `About ${Math.round(w / Math.max(1, SPRINT.mins))} words a minute.` : 'Next time, just keep typing.'}</p>`, [['Done', null]]);
}

/* ---------- dual dialogue ---------- */
function toggleDual(b) {
  const i = blockIndex(b.id); let k = i - 1, prevSpeech = false;
  while (k >= 0 && /[pd]/.test(P.blocks[k].t)) k--;
  prevSpeech = k >= 0 && k < i - 1 && P.blocks[k].t === 'c';
  if (!b.dual && !prevSpeech) return toast('Dual dialogue needs another speech right before this one');
  pushUndo(true); b.dual = !b.dual; save(); marks(); refreshSug(); toast(b.dual ? 'Both speeches will print side by side' : 'Dual dialogue off');
}
