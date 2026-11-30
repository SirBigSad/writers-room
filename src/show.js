/* Writers Room — TV season planner: a show holds a season of episodes, each character's arc across it,
   running gags, and a show bible. Any episode can become a script with one tap. */
let SH = null; // the open show
const EP_STATUS = [['idea', 'Idea', '#9a9ca8'], ['outlined', 'Outlined', '#7fb2ff'], ['writing', 'Writing', '#ffcf5c'], ['draft', 'Draft done', '#ff9ad5'], ['done', 'Final', '#6fd3a0']];
const statusOf = k => EP_STATUS.find(s => s[0] === k) || EP_STATUS[0];

function newShow(title, format) {
  const s = { id: uid(), title: title || 'Untitled show', format: format || 'anim', created: Date.now(), updated: Date.now(),
    bible: {}, cast: [], eps: [], arcs: {}, seasonArcs: {}, gags: [] };
  for (let i = 1; i <= 3; i++) s.eps.push({ id: uid(), title: '', logline: '', a: '', b: '', c: '', status: 'idea' });
  (DB.shows = DB.shows || []).unshift(s); saveShow(); return s;
}
function saveShow() { if (SH) SH.updated = Date.now(); save(); }
const epProject = ep => ep.pid && DB.projects.find(p => p.id === ep.pid);

function openShow(id) {
  flush(); SH = (DB.shows || []).find(s => s.id === id); if (!SH) return renderLib();
  P = null; DB.settings.open = null; DB.settings.show = id; save();
  document.body.classList.add('lib'); $('#back').hidden = false; $('#fab').hidden = true;
  $('#ttl').innerHTML = `<b>${esc(SH.title)}</b><small>Season planner · ${esc((FORMATS[SH.format] || FORMATS.anim).name)}</small>`;
  showView('vShow'); renderShow();
}
function closeShow() { SH = null; DB.settings.show = null; save(); closeProject(); }

function renderShow() {
  const seg = renderShow.seg || 'eps', v = $('#vShow');
  const head = `<div class="wrap"><div class="segs">${[['eps', 'Episodes'], ['arcs', 'Arcs'], ['gags', 'Gags'], ['bible', 'Show bible']].map(([k, l]) => `<button data-sseg="${k}" class="${seg === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  v.innerHTML = head + ({ eps: showEpisodes, arcs: showArcs, gags: showGags, bible: showBible }[seg])() + '</div>';
  growAll(v);
  if ($('#moodS')) bindMood($('#moodS'), SH, renderShow, saveShow);
  v.onclick = e => {
    const s = e.target.closest('[data-sseg]'); if (s) { renderShow.seg = s.dataset.sseg; renderShow(); v.scrollTop = 0; return; }
    const b = e.target.closest('[data-sa]'); if (b) SHOW_ACT[b.dataset.sa](b.dataset.id, b);
  };
  v.oninput = e => {
    const t = e.target, f = t.dataset.f; if (!f) return;
    const [kind, id, key] = f.split('|');
    if (kind === 'ep') { const ep = SH.eps.find(x => x.id === id); if (ep) { ep[key] = t.value; if (key === 'title') { const p = epProject(ep); if (p) { p.titlePage.episode = t.value; p.updated = Date.now(); } } } }
    else if (kind === 'bible') SH.bible[key] = t.value;
    else if (kind === 'show') { SH[key] = t.value; if (key === 'title') { $('#ttl b').textContent = t.value; SH.eps.forEach(ep => { const p = epProject(ep); if (p) { p.title = t.value; p.updated = Date.now(); } }); } }
    else if (kind === 'gag') { const g = SH.gags.find(x => x.id === id); if (g) g[key] = t.value; }
    else if (kind === 'sarc') SH.seasonArcs[id] = t.value;
    saveShow();
  };
  v.onchange = e => { const t = e.target; if (t.dataset.status) { SH.eps.find(x => x.id === t.dataset.status).status = t.value; saveShow(); renderShow(); } if (t.dataset.f === 'show||format') renderShow(); };
}
function showEpisodes() {
  const counts = EP_STATUS.map(([k]) => SH.eps.filter(e => e.status === k).length), n = SH.eps.length || 1;
  return `<div class="card"><div class="row"><b class="grow">${SH.eps.length} episode${SH.eps.length === 1 ? '' : 's'}</b><span class="small mute">${counts[4]} final</span></div>
    <div class="meter" style="display:flex;margin:10px 0 6px">${EP_STATUS.map(([k, l, c], i) => `<i style="width:${counts[i] / n * 100}%;background:${c}"></i>`).join('')}</div>
    <div class="row small mute">${EP_STATUS.map(([k, l, c], i) => `<span><span style="color:${c}">●</span> ${l} ${counts[i]}</span>`).join('')}</div></div>
  ${SH.eps.map((ep, i) => { const p = epProject(ep), st = statusOf(ep.status);
    return `<div class="card ep" style="border-left:4px solid ${st[2]}">
      <div class="row"><b style="font:600 13px var(--sans);color:var(--mute)">EPISODE ${i + 1}</b><span class="grow"></span>
        <select class="in" style="width:auto;min-height:36px;padding:4px 8px;font-size:14px" data-status="${ep.id}">${EP_STATUS.map(([k, l]) => `<option value="${k}" ${ep.status === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <input class="in" style="margin-top:8px;font:600 18px var(--serif)" data-f="ep|${ep.id}|title" value="${esc(ep.title)}" placeholder="Episode title">
      <textarea class="in" style="margin-top:8px" data-f="ep|${ep.id}|logline" placeholder="One line: what happens this week?">${esc(ep.logline)}</textarea>
      <details style="margin-top:6px"><summary class="small mute" style="cursor:pointer;min-height:36px;display:flex;align-items:center">A / B / C stories${ep.a || ep.b || ep.c ? ' ✓' : ''}</summary>
        <div class="stories" style="margin-top:6px">${[['a', 'A story'], ['b', 'B story'], ['c', 'C story / runner']].map(([k, l]) => `<div><label>${l}</label><textarea class="in" data-f="ep|${ep.id}|${k}">${esc(ep[k])}</textarea></div>`).join('')}</div></details>
      <div class="row" style="margin-top:10px">${p ? `<button class="btn sm pri" data-sa="openEp" data-id="${ep.id}">Open script · ${layout(p).pages.toFixed(1)} pg</button>` : `<button class="btn sm pri" data-sa="writeEp" data-id="${ep.id}">Write this episode</button>`}
        <span class="grow"></span><button class="btn sm ghost" data-sa="epUp" data-id="${ep.id}" aria-label="Move up">↑</button><button class="btn sm ghost" data-sa="epDown" data-id="${ep.id}" aria-label="Move down">↓</button><button class="btn sm ghost" data-sa="epDel" data-id="${ep.id}">Delete</button></div>
    </div>`; }).join('')}
  <div class="row"><button class="btn grow" data-sa="addEp">+ Episode</button><button class="btn grow" data-sa="ideas">Episode ideas</button></div>`;
}
function showChars() { return SH.cast.map(c => c.name).filter(Boolean); }
function showArcs() {
  const names = showChars();
  if (!names.length) return `<div class="empty">Add your main cast in the Show bible first. Then track where each character is in every episode.</div><button class="btn pri" data-sa="goBible" style="width:100%">Open show bible</button>`;
  return `<p class="mute">Where is each character in every episode? Tap a box to write it. Use the season arc for where they start and end.</p>
  ${names.map(n => `<div class="card"><div class="row"><span class="av" style="background:${colorFor(n)};width:36px;height:36px;font-size:15px">${esc(n[0])}</span><b class="grow">${esc(n)}</b></div>
    <label class="f">Season arc <span>Start → end of the season</span></label><textarea class="in" data-f="sarc|${esc(n)}|">${esc(SH.seasonArcs[n] || '')}</textarea>
    <div class="arcrow">${SH.eps.map((ep, i) => { const t = ((SH.arcs[n] || {})[ep.id] || ''); return `<button class="arccell ${t ? 'on' : ''}" data-sa="arcCell" data-id="${esc(n)}|${ep.id}"><b>Ep ${i + 1}</b><span>${t ? esc(t) : '+'}</span></button>`; }).join('')}</div></div>`).join('')}`;
}
function showGags() {
  return `<p class="mute">Running gags and callbacks across the season. Tick the episodes where each one appears so you can build and pay them off.</p>
  ${SH.gags.length ? '' : emptyState('star', 'No running gags yet', 'A joke that comes back and grows each time is gold. Add one and tick where it appears.')}
  ${SH.gags.map(g => { const n = SH.eps.filter(e => (g.eps || {})[e.id]).length; return `<div class="card">
    <div class="row"><input class="in grow" style="font-weight:600" data-f="gag|${g.id}|name" value="${esc(g.name)}" placeholder="Name of the gag"><button class="btn sm ghost" data-sa="gagDel" data-id="${g.id}">Delete</button></div>
    <textarea class="in" style="margin-top:8px" data-f="gag|${g.id}|desc" placeholder="How it works, how it escalates, how it pays off">${esc(g.desc || '')}</textarea>
    <div class="row" style="margin-top:8px">${SH.eps.map((e, i) => `<button class="chip epchip ${(g.eps || {})[e.id] ? 'on' : ''}" data-sa="gagEp" data-id="${g.id}|${e.id}">Ep ${i + 1}</button>`).join('')}</div>
    <p class="small mute" style="margin:6px 0 0">In ${n} of ${SH.eps.length} episodes${n >= 3 ? '. Make sure it grows each time.' : ''}</p></div>`; }).join('')}
  <button class="btn" data-sa="addGag" style="width:100%">+ Running gag</button>`;
}
function showBible() {
  const B = SH.bible;
  return `<div class="card"><h3>The show</h3>
    <label class="f">Title</label><input class="in" data-f="show||title" value="${esc(SH.title)}">
    <label class="f">Format</label><select class="in" data-f="show||format">${Object.entries(FORMATS).filter(([k, f]) => f.kind === 'tv').map(([k, f]) => `<option value="${k}" ${SH.format === k ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</select>
    ${[['premise', 'Series premise', 'What the show is every week. The engine that makes episodes.'], ['tone', 'Tone and comparisons', 'Absurd, warm underneath. "Bob\'s Burgers meets Malcolm in the Middle".'], ['world', 'World and rules', 'Where it\'s set. Rules: does anyone age? Can the dog talk? Does the town have a mayor who\'s a horse?'], ['sets', 'Recurring locations', 'The house, the restaurant, the school, the bar.'], ['dynamic', 'Family / group dynamic', 'Who clashes with whom, and why that makes stories.'], ['story', 'Story engine', 'Where do episodes come from? Schemes, jobs, cases, family events.'], ['season', 'Season arc', 'Anything that builds across the season.']].map(([k, l, ph]) => `<label class="f">${l}</label><textarea class="in" data-f="bible||${k}" placeholder="${esc(ph)}">${esc(B[k] || '')}</textarea>`).join('')}</div>
  <div class="card"><h3>Main cast</h3><p class="small mute">These carry into every episode's Cast tab when you write it.</p>
    ${SH.cast.map((c, i) => `<div class="castrow"><input class="in" data-sa-in="castName" data-i="${i}" value="${esc(c.name)}" placeholder="NAME" autocapitalize="characters"><textarea class="in" data-sa-in="castDesc" data-i="${i}" placeholder="Who they are, what they want, how they talk">${esc(c.desc || '')}</textarea><button class="btn sm ghost" data-sa="castDel" data-id="${i}">Remove</button></div>`).join('')}
    <button class="btn sm" data-sa="addCast">+ Cast member</button></div>
  <div id="moodS">${moodHTML(SH)}</div>
  <div class="row"><button class="btn ghost" data-sa="showDel">Delete show</button></div>`;
}
document.addEventListener('input', e => {
  const t = e.target; if (!SH || !t.dataset.saIn) return; const c = SH.cast[+t.dataset.i]; if (!c) return;
  if (t.dataset.saIn === 'castName') c.name = cleanName(t.value); else c.desc = t.value; saveShow();
});

const SHOW_ACT = {
  addEp() { SH.eps.push({ id: uid(), title: '', logline: '', a: '', b: '', c: '', status: 'idea' }); saveShow(); renderShow(); const v = $('#vShow'); v.scrollTop = v.scrollHeight; },
  epUp(id) { const i = SH.eps.findIndex(e => e.id === id); if (i > 0) { SH.eps.splice(i - 1, 0, SH.eps.splice(i, 1)[0]); saveShow(); renderShow(); } },
  epDown(id) { const i = SH.eps.findIndex(e => e.id === id); if (i < SH.eps.length - 1) { SH.eps.splice(i + 1, 0, SH.eps.splice(i, 1)[0]); saveShow(); renderShow(); } },
  epDel(id) { const i = SH.eps.findIndex(e => e.id === id), ep = SH.eps[i]; SH.eps.splice(i, 1); saveShow(); renderShow(); toastUndo('Episode deleted', () => { SH.eps.splice(i, 0, ep); saveShow(); renderShow(); }); },
  openEp(id) { const ep = SH.eps.find(e => e.id === id), p = epProject(ep); if (p) { DB.settings.tab = 'script'; openProject(p.id); } },
  writeEp(id) {
    const ep = SH.eps.find(e => e.id === id), i = SH.eps.indexOf(ep), B = SH.bible;
    const p = newProject(SH.title, SH.format, FORMATS[SH.format].structures[0]);
    p.showId = SH.id; p.epId = ep.id; ep.pid = p.id; if (ep.status === 'idea') ep.status = 'writing';
    p.titlePage.episode = ep.title || 'Episode ' + (i + 1);
    p.bible = { series: B.premise || '', genre: B.tone || '', world: B.world || '', sets: B.sets || '', episode: (ep.title ? ep.title + ': ' : '') + (ep.logline || ''), logline: ep.logline || '', astory: ep.a || '', bstory: ep.b || '', cstory: ep.c || '',
      gags: SH.gags.filter(g => (g.eps || {})[ep.id]).map(g => g.name + (g.desc ? ': ' + g.desc : '')).join('\n') };
    SH.cast.forEach(c => { if (c.name) p.chars[c.name] = { desc: c.desc || '', arc: (SH.arcs[c.name] || {})[ep.id] || '' }; });
    p.beats.asetup = { s0: ep.a || '' }; p.beats.bsetup = { s1: ep.b || '' };
    saveShow(); save(true); SH = null; DB.settings.tab = 'outline'; openProject(p.id); toast('Episode script created with your A/B/C stories, cast and gags');
  },
  arcCell(key) {
    const [n, eid] = key.split('|'), i = SH.eps.findIndex(e => e.id === eid), ep = SH.eps[i];
    dialog(`<h3>${esc(n)} · Episode ${i + 1}${ep.title ? ': ' + esc(ep.title) : ''}</h3><p class="small mute">${esc(ep.logline || '')}</p><textarea class="in" id="arcT" placeholder="Where is ${esc(n)} emotionally? What do they want or learn this week?">${esc((SH.arcs[n] || {})[eid] || '')}</textarea>`,
      [['Cancel', null, 'ghost'], ['Save', d => $('#arcT', d).value]]).then(t => { if (t == null) return; (SH.arcs[n] = SH.arcs[n] || {})[eid] = t; saveShow(); renderShow(); });
  },
  ideas() { ideaDlg(x => { SH.eps.push({ id: uid(), title: '', logline: x.a, a: x.a, b: x.b, c: '', status: 'idea' }); saveShow(); renderShow(); toast('Added as a new episode'); }); },
  addGag() { SH.gags.push({ id: uid(), name: '', desc: '', eps: {} }); saveShow(); renderShow(); },
  gagDel(id) { const i = SH.gags.findIndex(g => g.id === id), g = SH.gags[i]; SH.gags.splice(i, 1); saveShow(); renderShow(); toastUndo('Gag deleted', () => { SH.gags.splice(i, 0, g); saveShow(); renderShow(); }); },
  gagEp(key, btn) { const [gid, eid] = key.split('|'), g = SH.gags.find(x => x.id === gid); g.eps = g.eps || {}; g.eps[eid] = !g.eps[eid]; saveShow(); btn.classList.toggle('on', g.eps[eid]); },
  addCast() { SH.cast.push({ name: '', desc: '' }); saveShow(); renderShow(); },
  castDel(i) { const c = SH.cast.splice(+i, 1)[0]; saveShow(); renderShow(); toastUndo('Removed ' + (c.name || 'cast member'), () => { SH.cast.splice(+i, 0, c); saveShow(); renderShow(); }); },
  goBible() { renderShow.seg = 'bible'; renderShow(); },
  showDel() { deleteShowNow(SH); }
};
function newShowDialog() {
  dialog(`<h2 style="margin-top:0">New show</h2><label class="f">Title</label><input class="in" id="nsT" placeholder="Untitled show">
    <label class="f">Format</label><div class="fmt" id="nsF">${Object.entries(FORMATS).filter(([k, f]) => f.kind === 'tv').map(([k, f], i) => `<button data-f="${k}" class="${i ? '' : 'on'}"><b>${esc(f.name)}</b><span class="small mute">${f.pages[0]}–${f.pages[1]} pages an episode</span></button>`).join('')}</div>`,
    [['Cancel', null, 'ghost'], ['Create', d => ({ t: $('#nsT', d).value.trim(), f: ($('#nsF .on', d) || {}).dataset.f })]]).then(r => { if (!r) return; const s = newShow(r.t, r.f); renderShow.seg = 'bible'; openShow(s.id); toast('Start with the premise and main cast, then plan episodes'); });
  $('#nsF').onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; $$('#nsF button').forEach(x => x.classList.toggle('on', x === b)); };
}
