/* Writers Room — revisions and production: revision colours with starred changes, locked scene numbers,
   scene breakdowns, a stripboard shooting schedule, call sheets and reports. */
const REV = [['Blue', '#7fb2ff'], ['Pink', '#ff9ad5'], ['Yellow', '#ffcf5c'], ['Green', '#6fd3a0'], ['Goldenrod', '#e0a526'], ['Buff', '#e8d3a8'], ['Salmon', '#ff9e80'], ['Cherry', '#e0465a']];
const revInfo = () => P.rev || (P.rev = { on: false, level: 0, date: '', locked: false });
function markRev(b) { const R = P.rev; if (R && R.on) b.rev = R.level + 1; }

/* scene numbers: plain 1, 2, 3, or once locked, new scenes become 12A, 12B... */
function sceneNums(p = P) {
  const out = {}; let n = 0, prev = null;
  const locked = p.rev && p.rev.locked;
  p.blocks.forEach(b => {
    if (b.t !== 'h') return;
    if (!locked) { out[b.id] = String(++n); return; }
    let lab = b.sn;
    if (!lab) { if (!prev) lab = 'A1'; else { const m = prev.match(/^(.*?)([A-Z]?)$/); lab = m[2] ? m[1] + String.fromCharCode(m[2].charCodeAt(0) + 1) : prev + 'A'; } }
    out[b.id] = lab; prev = lab;
  });
  return out;
}
function revisionDlg() {
  const R = revInfo(), changed = P.blocks.filter(b => b.rev).length;
  dialog(`<h3>Revisions</h3><p class="mute small">Production drafts mark every changed line with a * and use a new page colour for each round of changes: Blue, Pink, Yellow, Green...</p>
    <label class="chip"><input type="checkbox" id="rvOn" ${R.on ? 'checked' : ''}> Revision mode: mark my changes</label>
    <label class="f">Current revision colour</label><div class="row" id="rvCol">${REV.map(([n, c], i) => `<button class="chip ${R.level === i ? 'on' : ''}" data-rl="${i}" style="border-color:${c}"><span style="color:${c}">●</span> ${n}</button>`).join('')}</div>
    <label class="f">Revision date</label><input class="in" id="rvDate" value="${esc(R.date || new Date().toLocaleDateString())}">
    <label class="chip" style="margin-top:12px"><input type="checkbox" id="rvLock" ${R.locked ? 'checked' : ''}> Lock scene numbers (new scenes become 12A, 12B)</label>
    <p class="small mute" style="margin-top:12px">${changed} line${changed === 1 ? '' : 's'} marked as changed.</p>`,
    [['Clear all marks', 'clear', 'ghost'], ['Done', 'ok']]).then(r => {
      if (r === 'clear') confirmDlg('Remove every revision mark? Do this when you start a fresh draft.', 'Clear').then(y => { if (y) { P.blocks.forEach(b => delete b.rev); save(); if (DB.settings.tab === 'script') renderScript(); } });
      else if (DB.settings.tab === 'script') renderScript();
    });
  const d = $('#dlg');
  d.onchange = d.oninput = e => {
    const t = e.target;
    if (t.id === 'rvOn') { R.on = t.checked; toast(R.on ? `Marking changes in ${REV[R.level][0]}` : 'Revision mode off'); }
    else if (t.id === 'rvDate') R.date = t.value;
    else if (t.id === 'rvLock') { R.locked = t.checked; if (R.locked) { const nums = sceneNums(Object.assign({}, P, { rev: { locked: false } })); P.blocks.forEach(b => { if (b.t === 'h') b.sn = nums[b.id]; }); } else P.blocks.forEach(b => delete b.sn); }
    save();
  };
  d.onclick = e => { const b = e.target.closest('[data-rl]'); if (!b) return; R.level = +b.dataset.rl; save(); $$('#rvCol .chip').forEach(x => x.classList.toggle('on', x === b)); };
}

/* ---------- production view ---------- */
const BD_LIVE = [['extras', 'Extras / background'], ['props', 'Props'], ['wardrobe', 'Wardrobe'], ['makeup', 'Makeup & hair'], ['vehicles', 'Vehicles'], ['animals', 'Animals'], ['stunts', 'Stunts'], ['sfx', 'Special effects'], ['vfx', 'Visual effects'], ['sound', 'Sound & music'], ['dressing', 'Set dressing'], ['notes', 'Notes']];
const BD_ANIM = [['models', 'Character designs needed'], ['bg', 'Backgrounds'], ['props', 'Props'], ['fx', 'Effects (FX)'], ['sound', 'Music & sound'], ['voice', 'Voice notes'], ['notes', 'Notes']];
const bdCats = () => P.format === 'anim' ? BD_ANIM : BD_LIVE;
function parseHeading(h) {
  const ie = /^INT\.?\/EXT|^I\/E/.test(h) ? 'I/E' : /^EXT/.test(h) ? 'EXT' : 'INT';
  const set = h.replace(/^(INT\.\/EXT\.|INT\.|EXT\.|EST\.|I\/E\.?)\s*/, '').replace(/ - .*$/, '').trim() || '(no location)';
  const tm = (h.match(/ - (.*)$/) || [, ''])[1];
  const dn = /NIGHT|EVENING|DUSK/.test(tm) ? 'NIGHT' : /DAWN|MORNING/.test(tm) ? 'MORNING' : 'DAY';
  return { ie, set, dn, tm };
}
const stripColor = (ie, dn) => dn === 'NIGHT' ? (ie === 'EXT' ? '#9fe0b8' : '#9cc3ff') : (ie === 'EXT' ? '#ffe28a' : '#f4f1e8');
function castIds() { const ids = {}; Object.values(cast()).sort((a, z) => z.words - a.words).forEach((c, i) => ids[c.name] = i + 1); return ids; }
/* strips: scenes in shooting order with "end of day" breaks; anything after the last break is unscheduled */
function strips() {
  const sc = scenes(), have = new Set(sc.map(s => s.id));
  let st = (P.strips || []).filter(x => x.k === 'd' || have.has(x.id));
  const inList = new Set(st.filter(x => x.k === 's').map(x => x.id));
  sc.forEach(s => { if (!inList.has(s.id)) st.push({ k: 's', id: s.id }); });
  P.strips = st; return st;
}
function renderProd() {
  const seg = renderProd.seg || 'bd';
  const v = $('#vProd');
  v.innerHTML = `<div class="wrap"><div class="row"><h1 class="grow" style="margin:0">Production</h1><button class="btn sm" id="prRev">Revisions${P.rev && P.rev.on ? ' · ' + REV[P.rev.level][0] : ''}</button></div>
    <p class="mute">Break the script down, schedule it, and print the paperwork.</p>
    <div class="segs">${[['bd', 'Breakdown'], ['sched', 'Schedule'], ['rep', 'Reports']].map(([k, l]) => `<button data-pseg="${k}" class="${seg === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    ${({ bd: prodBreakdown, sched: prodSchedule, rep: prodReports })[seg]()}</div>`;
  $('#prRev').onclick = revisionDlg;
  v.onclick = e => {
    const s = e.target.closest('[data-pseg]'); if (s) { renderProd.seg = s.dataset.pseg; renderProd(); return; }
    const b = e.target.closest('[data-pa]'); if (b) PROD_ACT[b.dataset.pa](b.dataset.id, b);
  };
  v.onchange = e => { const t = e.target; if (t.dataset.day) { const d = P.strips.find(x => x.id === t.dataset.day); if (d) { d[t.dataset.k] = t.value; save(); } } if (t.id === 'ppd') { P.ppd = +t.value || 5; save(); } };
  if (seg === 'sched') makeSortable($('#strips'), '.strip', '.grip', (from, to) => { const st = strips(); const [x] = st.splice(from, 1); st.splice(to, 0, x); save(); renderProd(); });
}
function prodBreakdown() {
  const sc = scenes(), nums = sceneNums(), cats = bdCats(), bd = P.bd || {};
  if (!sc.length) return '<div class="empty">No scenes yet.</div>';
  return sc.map(s => { const h = parseHeading(s.heading), d = bd[s.id] || {}, n = cats.filter(([k]) => (d[k] || '').trim()).length, who = [...new Set([...s.chars, ...s.mentions])];
    return `<button class="bdrow" data-pa="bd" data-id="${s.id}" style="--c:${stripColor(h.ie, h.dn)}"><span class="sn">${esc(nums[s.id])}</span><span class="grow"><b>${esc(s.heading)}</b><small>${fmtPages(s.len)} pg · ${who.length} cast · ${n ? n + ' of ' + cats.length + ' filled' : 'not broken down'}</small></span><span class="mute">›</span></button>`; }).join('');
}
function prodSchedule() {
  const st = strips(), sc = scenes(), byId = Object.fromEntries(sc.map(s => [s.id, s])), nums = sceneNums(), ids = castIds();
  let day = 1, pages = 0;
  const rows = st.map(x => {
    if (x.k === 'd') { const r = `<div class="strip dbreak" data-id="${x.id}"><span class="grip" aria-label="Drag">⠿</span><span class="grow"><b>END OF DAY ${day}</b> · ${fmtPages(pages)} pages<span class="dfields"><input class="in" type="date" data-day="${x.id}" data-k="date" value="${esc(x.date || '')}"><input class="in" data-day="${x.id}" data-k="call" value="${esc(x.call || '')}" placeholder="Call 7:00 AM"></span></span><button class="ib" data-pa="delDay" data-id="${x.id}" aria-label="Remove day break">✕</button></div>`; day++; pages = 0; return r; }
    const s = byId[x.id]; if (!s) return ''; const h = parseHeading(s.heading); pages += s.len;
    const who = [...new Set([...s.chars, ...s.mentions])].map(n => ids[n]).filter(Boolean).sort((a, z) => a - z);
    return `<div class="strip" data-id="${x.id}" style="--c:${stripColor(h.ie, h.dn)}"><span class="grip" aria-label="Drag">⠿</span><span class="sn">${esc(nums[s.id])}</span><span class="grow"><b>${h.ie}. ${esc(h.set)}</b><small>${h.dn} · ${fmtPages(s.len)} pg${who.length ? ' · cast ' + who.join(', ') : ''}</small></span></div>`;
  }).join('');
  const unsched = pages > 0 && st.length ? `<p class="small mute">Strips below the last day break are not scheduled yet (${fmtPages(pages)} pages).</p>` : '';
  return `<p class="mute small">Drag strips by ⠿ into shooting order. Colours: white INT day, yellow EXT day, blue INT night, green EXT night.</p>
    <div class="row" style="margin-bottom:10px"><button class="btn sm" data-pa="addDay">+ Day break</button><button class="btn sm" data-pa="auto">Auto-schedule</button><label class="small mute row" style="gap:6px">Pages a day <input class="in" id="ppd" type="number" min="1" max="15" value="${P.ppd || 5}" style="width:70px;min-height:36px"></label></div>
    <div id="strips">${rows}</div>${unsched}`;
}
function prodReports() {
  const sc = scenes(), st = strips(), ids = castIds(), C = cast();
  const dayOf = {}; let d = 1; st.forEach(x => { if (x.k === 'd') d++; else dayOf[x.id] = d; });
  const scheduled = id => { const i = st.findIndex(x => x.id === id), lastBreak = st.map(x => x.k).lastIndexOf('d'); return i >= 0 && i < lastBreak; };
  const castRows = Object.values(C).filter(c => ids[c.name]).sort((a, z) => ids[a.name] - ids[z.name]).map(c => {
    const inSc = sc.filter(s => s.chars.has(c.name) || s.mentions.has(c.name)), pg = inSc.reduce((n, s) => n + s.len, 0);
    const days = new Set(inSc.filter(s => scheduled(s.id)).map(s => dayOf[s.id]));
    return `<tr><td>${ids[c.name]}</td><td>${esc(c.name)}</td><td class="num">${inSc.length}</td><td class="num">${fmtPages(pg)}</td><td class="num">${days.size ? [...days].sort((a, z) => a - z).join(', ') : '–'}</td></tr>`; }).join('');
  const locs = {}; sc.forEach(s => { const h = parseHeading(s.heading); const k = h.ie + '. ' + h.set; (locs[k] = locs[k] || { n: 0, pg: 0, days: new Set() }); locs[k].n++; locs[k].pg += s.len; if (scheduled(s.id)) locs[k].days.add(dayOf[s.id]); });
  const days = st.filter(x => x.k === 'd');
  return `<div class="card"><h3>Print and share</h3><p class="small mute">Each saves a page you can open in Chrome and print or save as PDF.</p>
    <div class="row"><button class="btn sm" data-pa="repBd">Breakdown sheets</button><button class="btn sm" data-pa="repSched">Shooting schedule</button>
    <button class="btn sm" data-pa="repCall" ${days.length ? '' : 'disabled'}>Call sheet…</button><button class="btn sm" data-pa="repSides">Character sides…</button><button class="btn sm" data-pa="repLines">Lines by character</button></div></div>
    <div class="card"><h3>Cast</h3><div class="scroll"><table class="tbl"><thead><tr><th>#</th><th>Character</th><th class="num">Scenes</th><th class="num">Pages</th><th class="num">Days</th></tr></thead><tbody>${castRows || '<tr><td colspan="5" class="mute">No cast yet</td></tr>'}</tbody></table></div></div>
    <div class="card"><h3>Locations</h3><div class="scroll"><table class="tbl"><thead><tr><th>Set</th><th class="num">Scenes</th><th class="num">Pages</th><th class="num">Days</th></tr></thead><tbody>${Object.entries(locs).sort((a, z) => z[1].pg - a[1].pg).map(([k, l]) => `<tr><td>${esc(k)}</td><td class="num">${l.n}</td><td class="num">${fmtPages(l.pg)}</td><td class="num">${l.days.size ? [...l.days].join(', ') : '–'}</td></tr>`).join('')}</tbody></table></div></div>`;
}
const PROD_ACT = {
  bd(id) {
    const s = scenes().find(x => x.id === id), d = (P.bd = P.bd || {})[id] = (P.bd[id] || {}), h = parseHeading(s.heading), who = [...new Set([...s.chars, ...s.mentions])];
    dialog(`<h3 style="font-family:var(--mono)">${esc(s.heading)}</h3><p class="small mute">${h.ie} · ${esc(h.set)} · ${h.dn} · ${fmtPages(s.len)} pages · p.${s.page}</p>
      <label class="f">Cast in this scene</label><div class="row">${who.map(n => `<span class="chip">${esc(n)}</span>`).join('') || '<span class="mute small">Nobody found. Put names in CAPS in action lines.</span>'}</div>
      ${bdCats().map(([k, l]) => `<label class="f">${l}</label><textarea class="in" data-bd="${k}" placeholder="Separate items with commas">${esc(d[k] || '')}</textarea>`).join('')}
      <p style="margin-top:12px"><button class="btn sm" id="bdGo">Open scene in script</button></p>`, [['Done', null]]).then(() => { if (DB.settings.tab === 'prod') renderProd(); });
    const dl = $('#dlg'); dl.oninput = e => { const t = e.target; if (t.dataset.bd) { d[t.dataset.bd] = t.value; save(); } };
    dl.onclick = e => { if (e.target.id === 'bdGo') { closeDlg(); gotoBlock(id); } };
  },
  addDay() { strips().push({ k: 'd', id: uid() }); save(); renderProd(); },
  delDay(id) { const st = strips(), i = st.findIndex(x => x.id === id), d = st[i]; st.splice(i, 1); save(); renderProd(); toastUndo('Day break removed', () => { strips().splice(i, 0, d); save(); renderProd(); }); },
  auto() {
    confirmDlg('Re-order every strip by location and time of day, and add day breaks? Your current order will be replaced.', 'Auto-schedule').then(y => {
      if (!y) return; const sc = scenes(), ppd = P.ppd || 5;
      const order = sc.slice().sort((a, z) => { const A = parseHeading(a.heading), Z = parseHeading(z.heading); return A.set.localeCompare(Z.set) || A.ie.localeCompare(Z.ie) || A.dn.localeCompare(Z.dn) || a.n - z.n; });
      const st = []; let pg = 0;
      order.forEach(s => { if (pg > 0 && pg + s.len > ppd + .25) { st.push({ k: 'd', id: uid() }); pg = 0; } st.push({ k: 's', id: s.id }); pg += s.len; });
      st.push({ k: 'd', id: uid() }); P.strips = st; save(); renderProd(); const nd = st.filter(x => x.k === 'd').length; toast(nd + (nd === 1 ? ' shoot day' : ' shoot days'));
    });
  },
  repBd() { saveFile(safeName(P.title) + '_breakdowns.html', 'text/html', reportBreakdowns()); },
  repSched() { saveFile(safeName(P.title) + '_schedule.html', 'text/html', reportSchedule()); },
  repCall() {
    const days = strips().filter(x => x.k === 'd');
    dialog(`<h3>Call sheet</h3><label class="f">Shoot day</label><select class="in" id="cDay">${days.map((d, i) => `<option value="${d.id}">Day ${i + 1}${d.date ? ' · ' + esc(d.date) : ''}</option>`).join('')}</select>
      <label class="f">Location address</label><input class="in" id="cLoc"><label class="f">Nearest hospital</label><input class="in" id="cHosp"><label class="f">Notes</label><textarea class="in" id="cNotes" placeholder="Parking, weather, safety"></textarea>`,
      [['Cancel', null, 'ghost'], ['Save call sheet', d => ({ day: $('#cDay', d).value, loc: $('#cLoc', d).value, hosp: $('#cHosp', d).value, notes: $('#cNotes', d).value })]]).then(r => { if (r) saveFile(safeName(P.title) + '_callsheet.html', 'text/html', reportCall(r)); });
  },
  repSides() {
    const names = Object.values(cast()).sort((a, z) => z.words - a.words).map(c => c.name);
    dialog(`<h3>Character sides</h3><p class="small mute">Every scene a character is in, for auditions or rehearsal.</p><select class="in" id="sdN">${names.map(n => `<option>${esc(n)}</option>`).join('')}</select>`, [['Cancel', null, 'ghost'], ['Save', d => $('#sdN', d).value]]).then(n => { if (n) saveFile(safeName(P.title) + '_' + safeName(n) + '_sides.html', 'text/html', reportSides(n)); });
  },
  repLines() { saveFile(safeName(P.title) + '_lines.html', 'text/html', reportLines()); }
};
/* ---------- printable reports ---------- */
const repDoc = (title, body) => `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{font:14px/1.4 system-ui,sans-serif;margin:24px;color:#111}h1{font-size:22px;margin:0 0 4px}h2{font-size:17px;margin:24px 0 6px;page-break-after:avoid}table{border-collapse:collapse;width:100%;margin:8px 0}td,th{border:1px solid #bbb;padding:5px 7px;text-align:left;vertical-align:top}th{background:#eee}.strip td{border-color:#888}.mono{font-family:"Courier New",monospace}.day{background:#222;color:#fff;font-weight:700}.box{page-break-inside:avoid;border:2px solid #333;padding:10px;margin:12px 0}.muted{color:#666}@media print{body{margin:0}}</style></head><body><h1>${esc(P.title)}${P.titlePage.episode ? ' · ' + esc(P.titlePage.episode) : ''}</h1><div class="muted">${esc(title)} · ${new Date().toLocaleDateString()}</div>${body}</body></html>`;
function reportBreakdowns() {
  const nums = sceneNums(), bd = P.bd || {};
  return repDoc('Breakdown sheets', scenes().map(s => { const h = parseHeading(s.heading), d = bd[s.id] || {}, who = [...new Set([...s.chars, ...s.mentions])];
    return `<div class="box"><b class="mono">${esc(nums[s.id])}. ${esc(s.heading)}</b><div class="muted">${h.ie} · ${h.dn} · ${fmtPages(s.len)} pages · script page ${s.page}</div>${s.meta.syn ? `<p>${esc(s.meta.syn)}</p>` : ''}
    <table><tr><th style="width:28%">Cast</th><td>${esc(who.join(', '))}</td></tr>${bdCats().filter(([k]) => (d[k] || '').trim()).map(([k, l]) => `<tr><th>${l}</th><td>${esc(d[k])}</td></tr>`).join('')}</table></div>`; }).join(''));
}
function reportSchedule() {
  const sc = scenes(), byId = Object.fromEntries(sc.map(s => [s.id, s])), nums = sceneNums(), ids = castIds();
  let day = 1, pg = 0, rows = '';
  strips().forEach(x => {
    if (x.k === 'd') { rows += `<tr class="day"><td colspan="6">END OF DAY ${day}${x.date ? ' · ' + esc(x.date) : ''} · ${fmtPages(pg)} pages</td></tr>`; day++; pg = 0; return; }
    const s = byId[x.id]; if (!s) return; const h = parseHeading(s.heading); pg += s.len;
    rows += `<tr class="strip" style="background:${stripColor(h.ie, h.dn)}"><td>${esc(nums[s.id])}</td><td>${h.ie}</td><td><b>${esc(h.set)}</b>${s.meta.syn ? '<br><span class="muted">' + esc(s.meta.syn) + '</span>' : ''}</td><td>${h.dn}</td><td>${fmtPages(s.len)}</td><td>${[...new Set([...s.chars, ...s.mentions])].map(n => ids[n]).filter(Boolean).sort((a, z) => a - z).join(', ')}</td></tr>`;
  });
  const key = Object.entries(ids).map(([n, i]) => `${i}. ${esc(n)}`).join(' &nbsp; ');
  return repDoc('Shooting schedule', `<table><thead><tr><th>Sc</th><th>I/E</th><th>Set</th><th>D/N</th><th>Pages</th><th>Cast</th></tr></thead><tbody>${rows}</tbody></table><p class="muted">Cast: ${key}</p>`);
}
function reportCall(o) {
  const st = strips(), sc = scenes(), byId = Object.fromEntries(sc.map(s => [s.id, s])), nums = sceneNums(), ids = castIds();
  const di = st.findIndex(x => x.id === o.day), prev = st.slice(0, di).map(x => x.k).lastIndexOf('d');
  const list = st.slice(prev + 1, di).filter(x => x.k === 's').map(x => byId[x.id]).filter(Boolean), d = st[di];
  const dayN = st.slice(0, di + 1).filter(x => x.k === 'd').length;
  const who = [...new Set(list.flatMap(s => [...s.chars, ...s.mentions]))].sort((a, z) => (ids[a] || 99) - (ids[z] || 99));
  return repDoc('Call sheet · Day ' + dayN, `<div class="box"><b>Day ${dayN}${d.date ? ' · ' + esc(d.date) : ''}</b><br>General call: ${esc(d.call || 'TBD')}<br>Location: ${esc(o.loc || '')}<br>Nearest hospital: ${esc(o.hosp || '')}${o.notes ? '<br>Notes: ' + esc(o.notes) : ''}</div>
    <h2>Scenes</h2><table><tr><th>Sc</th><th>Set</th><th>D/N</th><th>Pages</th><th>Cast</th></tr>${list.map(s => { const h = parseHeading(s.heading); return `<tr><td>${esc(nums[s.id])}</td><td>${h.ie}. ${esc(h.set)}${s.meta.syn ? '<br><span class="muted">' + esc(s.meta.syn) + '</span>' : ''}</td><td>${h.dn}</td><td>${fmtPages(s.len)}</td><td>${[...new Set([...s.chars, ...s.mentions])].map(n => ids[n]).filter(Boolean).join(', ')}</td></tr>`; }).join('')}<tr><th colspan="3">Total</th><th>${fmtPages(list.reduce((n, s) => n + s.len, 0))}</th><th></th></tr></table>
    <h2>Cast</h2><table><tr><th>#</th><th>Character</th><th>Actor</th><th>Pickup</th><th>Makeup</th><th>On set</th></tr>${who.map(n => `<tr><td>${ids[n] || ''}</td><td>${esc(n)}</td><td></td><td></td><td></td><td></td></tr>`).join('')}</table>`);
}
function reportSides(name) {
  const nums = sceneNums(), list = scenes().filter(s => s.chars.has(name) || s.mentions.has(name));
  const fmtB = b => { const x = esc(EL[b.t].caps ? U(b.x) : b.x).replace(/\n/g, '<br>'); const st = { h: 'font-weight:bold;margin-top:18px', a: 'margin-top:10px', c: 'margin:10px 0 0 37%', p: 'margin-left:27%', d: 'margin:0 20% 0 17%', t: 'text-align:right;margin-top:10px', s: 'margin-top:10px', b: 'text-align:center', n: 'display:none' }[b.t]; const hi = b.t === 'd' || b.t === 'c' ? '' : ''; return `<div class="mono" style="${st}">${b.t === 'p' ? '(' + x + ')' : x}</div>`; };
  return repDoc('Sides · ' + name, list.map(s => `<div style="page-break-after:always"><p class="muted">Scene ${esc(nums[s.id])} · page ${s.page}</p>${s.blocks.map(b => { let html = fmtB(b); if (b.t === 'c' && cleanName(b.x) === name) html = html.replace('class="mono"', 'class="mono" style="background:#fff59d"'); return html; }).join('')}</div>`).join('') || '<p>No scenes found.</p>');
}
function reportLines() {
  const C = Object.values(cast()).sort((a, z) => z.words - a.words), out = {}; let who = null, sn = null; const nums = sceneNums();
  P.blocks.forEach(b => { if (b.t === 'h') sn = nums[b.id]; if (b.t === 'c') who = cleanName(b.x); else if (b.t === 'd' && who) (out[who] = out[who] || []).push([sn, b.x]); else if (b.t === 'p' && who) (out[who] = out[who] || []).push([sn, '(' + b.x + ')']); else if (b.t !== 'p') who = null; });
  return repDoc('Lines by character (for voice records and table reads)', C.filter(c => out[c.name]).map(c => `<h2>${esc(c.name)} · ${out[c.name].filter(l => l[1][0] !== '(').length} lines</h2><table>${out[c.name].map(([s, l], i) => `<tr><td style="width:60px" class="muted">Sc ${esc(s || '–')}</td><td class="mono">${esc(l)}</td></tr>`).join('')}</table>`).join(''));
}
