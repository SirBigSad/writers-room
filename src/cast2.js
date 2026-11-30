/* Writers Room — series cast. A show keeps one cast list (with photos and full profiles); each episode
   picks which regulars appear. Editing a regular from any episode updates them everywhere.
   Guest characters live in their episode, and can be promoted to the series cast. */

const seriesOf = (p = P) => p && p.showId && (DB.shows || []).find(s => s.id === p.showId);
function seriesMember(name, p = P) { const s = seriesOf(p); return s ? s.cast.find(c => c.name && cleanName(c.name) === name) : null; }
function profileOf(name, p = P) { return seriesMember(name, p) || (p.chars || {})[name] || {}; }

/* a round avatar: the photo if there is one, otherwise the initial on the character's colour */
function avatar(name, img, size = 46) {
  const st = `width:${size}px;height:${size}px;font-size:${Math.round(size * .4)}px`;
  return img ? `<img class="av avimg" data-img="${esc(img)}" alt="" style="${st}">` : `<span class="av" style="${st};background:${colorFor(name || '?')}">${esc((name || '?')[0])}</span>`;
}
async function pickPhoto(target) {
  const v = await pickImage(700); if (!v) return false;
  if (target.img) IMG.del(target.img); target.img = await IMG.put(v); return true;
}

/* ---------- the character sheet (any script) ---------- */
function editChar(name) {
  const s = seriesOf(), m = seriesMember(name), pr = m || P.chars[name] || {}, c = cast()[name] || { speeches: 0, words: 0, lines: 0, scenes: new Set() };
  const intro = c.firstId ? introOK(name, c.firstId) : null, inEp = (P.epCast || []).includes(name);
  const target = () => m || (P.chars[name] = P.chars[name] || {});
  dialog(`<div class="row chead">${avatar(name, pr.img, 64)}<div class="grow"><h2 style="margin:0">${esc(name)}</h2>${m ? `<span class="chip on" style="margin-top:4px">Series regular</span>` : s ? '<span class="chip" style="margin-top:4px">Guest in this episode</span>' : ''}</div></div>
    <div class="row" style="margin:10px 0 4px"><button class="btn sm" data-ph="1">${pr.img ? 'Change photo' : '+ Add photo'}</button>${pr.img ? '<button class="btn sm ghost" data-ph="del">Remove photo</button>' : ''}</div>
    ${m ? `<p class="small mute">Changes here update ${esc(name)} in every episode of ${esc(s.title)}.</p>` : ''}
    <div class="stats"><div><b>${c.speeches}</b><small>speeches</small></div><div><b>${c.words}</b><small>words</small></div><div><b>${c.scenes.size}</b><small>scenes</small></div><div><b>${c.first ? 'p.' + c.first : '–'}</b><small>first line</small></div></div>
    ${intro === false ? `<p class="small" style="color:var(--gold)">${esc(name)} speaks before being introduced in action. Add a line like "${esc(name)} (30s), ..." where we first see them.</p>` : ''}
    ${m && P.epId ? `<label class="f">This episode <span>Where ${esc(name)} is in this episode: what they want or learn. Also shows in the season Arcs.</span></label><textarea class="in" data-ea="1">${esc(((s.arcs || {})[name] || {})[P.epId] || '')}</textarea>` : ''}
    ${CHAR_FIELDS.map(([k, l, h]) => h === 'select' ? `<label class="f">${l}</label><select class="in" data-cf="${k}"><option value="">Choose…</option>${ROLES.map(r => `<option ${pr[k] === r ? 'selected' : ''}>${r}</option>`).join('')}</select>`
      : `<label class="f">${l}<span>${esc(h)}</span></label>${k === 'age' ? `<input class="in" data-cf="${k}" value="${esc(pr[k] || '')}">` : `<textarea class="in" data-cf="${k}">${esc(pr[k] || '')}</textarea>`}`).join('')}
    ${c.firstId ? `<p style="margin-top:14px"><button class="btn sm" data-gofirst="${c.firstId}">Go to first line</button></p>` : ''}`,
    m ? [...(inEp ? [['Remove from episode', 'rmep', 'ghost']] : []), ['Done', 'ok']]
      : [['Delete profile', 'del', 'ghost'], ...(s ? [['Make series regular', 'reg', '']] : []), ['Done', 'ok']]).then(r => {
        if (r === 'del') { const old = P.chars[name]; delete P.chars[name]; save(); renderCast(); toastUndo(`${name}'s profile deleted`, () => { P.chars[name] = old; save(); renderCast(); }); return; }
        if (r === 'reg') { makeRegular(name); return; }
        if (r === 'rmep') { P.epCast = (P.epCast || []).filter(n => n !== name); save(); renderCast(); toastUndo(`${name} removed from this episode`, () => { P.epCast.push(name); save(); renderCast(); }); return; }
        renderCast();
      });
  const d = $('#dlg'); hydrateImgs(d);
  d.oninput = d.onchange = e => {
    const t = e.target;
    if (t.dataset.cf) { target()[t.dataset.cf] = t.value; if (m) s.updated = Date.now(); save(); }
    else if (t.dataset.ea) { s.arcs = s.arcs || {}; (s.arcs[name] = s.arcs[name] || {})[P.epId] = t.value; s.updated = Date.now(); save(); }
  };
  d.onclick = async e => {
    const g = e.target.closest('[data-gofirst]'); if (g) { closeDlg(); gotoBlock(g.dataset.gofirst); return; }
    const ph = e.target.closest('[data-ph]'); if (!ph) return;
    const t = target();
    if (ph.dataset.ph === 'del') { IMG.del(t.img); delete t.img; } else if (!(await pickPhoto(t))) return;
    if (m) s.updated = Date.now(); save(); editChar(name);
  };
}
/* move an episode's guest into the show's cast list */
function makeRegular(name) {
  const s = seriesOf(); if (!s) return;
  const pr = Object.assign({}, P.chars[name] || {}, { name }); delete P.chars[name];
  s.cast.push(pr); s.updated = Date.now(); P.epCast = [...new Set([...(P.epCast || []), name])]; save(); renderCast();
  toast(`${name} is now a series regular in ${s.title}`);
}

/* ---------- episode: choose who's in it ---------- */
function episodeCastCard() {
  const s = seriesOf(); if (!s) return '';
  const regs = s.cast.filter(c => c.name), inEp = new Set(P.epCast || []);
  return `<div class="card epcast"><div class="row"><b class="grow">${esc(s.title)} cast</b><span class="small mute">${regs.filter(c => inEp.has(cleanName(c.name))).length} of ${regs.length} in this episode</span></div>
    <div class="avrow">${regs.filter(c => inEp.has(cleanName(c.name))).map(c => `<button class="avbtn" data-ch="${esc(cleanName(c.name))}">${avatar(c.name, c.img, 44)}<small>${esc(cleanName(c.name))}</small></button>`).join('') || '<span class="small mute">Nobody picked yet.</span>'}</div>
    <div class="row" style="margin-top:10px"><button class="btn sm pri" id="pickCast">Choose cast</button><button class="btn sm" id="seriesCast">Edit series cast</button></div></div>`;
}
function chooseCastDlg() {
  const s = seriesOf(), sel = new Set(P.epCast || []);
  if (!s.cast.filter(c => c.name).length) return dialog(`<h3>No series cast yet</h3><p class="mute">Add your regulars once in the show's Cast tab. Then every episode can pick from them.</p>`, [['Cancel', null, 'ghost'], ['Open series cast', 'go']]).then(r => { if (r === 'go') openSeriesCast(); });
  dialog(`<h3>Who's in this episode?</h3><p class="small mute">Pick from ${esc(s.title)}'s cast. They show up in this episode's Cast tab and in the name suggestions while you write.</p>
    <div class="pickl">${s.cast.filter(c => c.name).map(c => { const n = cleanName(c.name); return `<label class="pickrow">${avatar(n, c.img, 42)}<span class="grow"><b>${esc(n)}</b><small>${esc(c.role || '')}</small></span><input type="checkbox" class="sw2" data-pk="${esc(n)}" ${sel.has(n) ? 'checked' : ''}></label>`; }).join('')}</div>
    <div class="row" style="margin-top:10px"><button class="btn sm ghost" id="pkAll">Everyone</button><button class="btn sm ghost" id="pkNone">Nobody</button></div>`,
    [['Cancel', null, 'ghost'], ['Save', d => $$('[data-pk]', d).filter(x => x.checked).map(x => x.dataset.pk)]]).then(r => { if (!r) return; P.epCast = r; save(); renderCast(); toast(`${r.length} regular${r.length === 1 ? '' : 's'} in this episode`); });
  const d = $('#dlg'); hydrateImgs(d);
  $('#pkAll').onclick = () => $$('[data-pk]', d).forEach(x => x.checked = true);
  $('#pkNone').onclick = () => $$('[data-pk]', d).forEach(x => x.checked = false);
}
function openSeriesCast() { const s = seriesOf(); if (!s) return; renderShow.seg = 'cast'; openShow(s.id); }

/* ---------- the show's Cast tab ---------- */
function showCastHTML() {
  const regs = SH.cast;
  const epsFor = n => SH.eps.filter(e => { const p = epProject(e); return p && (p.epCast || []).includes(n); }).length;
  return `<p class="mute">Your regulars, saved once for the whole series. Each episode picks who's in it, and edits here show up in every episode.</p>
    <div class="ccards">${regs.map((c, i) => { const n = cleanName(c.name || ''); return `<button class="ccard" data-sa="castEdit" data-id="${i}">${avatar(n || '?', c.img, 72)}<b>${esc(n || 'Unnamed')}</b><small>${esc(c.role || 'No role yet')}</small><span>${esc((c.desc || '').slice(0, 90))}</span><em>${epsFor(n)} episode${epsFor(n) === 1 ? '' : 's'}</em></button>`; }).join('')}
    <button class="ccard add" data-sa="castAdd" data-id="">${ic('plus', 30)}<b>Add cast member</b></button></div>`;
}
function addSeriesMember() {
  dialog(`<h3>New cast member</h3><label class="f">Name</label><input class="in" id="scN" autocapitalize="characters">
    <label class="f">Start from a type <span>Optional</span></label><select class="in" id="scT"><option value="">Blank</option>${CHAR_TEMPLATES.map((t, i) => `<option value="${i}">${esc(t[0])}</option>`).join('')}</select>`,
    [['Cancel', null, 'ghost'], ['Add', d => ({ n: cleanName($('#scN', d).value), t: $('#scT', d).value })]]).then(r => {
      if (!r || !r.n) return; if (SH.cast.some(c => cleanName(c.name) === r.n)) return toast(`${r.n} is already in the cast`);
      SH.cast.push(Object.assign({}, r.t !== '' ? CHAR_TEMPLATES[+r.t][2] : {}, { name: r.n, desc: '' })); saveShow(); renderShow(); editSeriesMember(SH.cast.length - 1);
    });
}
function editSeriesMember(i) {
  const c = SH.cast[i]; if (!c) return; const n0 = cleanName(c.name || '');
  dialog(`<div class="row chead">${avatar(n0 || '?', c.img, 72)}<div class="grow"><label class="f" style="margin-top:0">Name</label><input class="in" id="smN" value="${esc(n0)}" autocapitalize="characters"></div></div>
    <div class="row" style="margin:10px 0 4px"><button class="btn sm" data-ph="1">${c.img ? 'Change photo' : '+ Add photo'}</button>${c.img ? '<button class="btn sm ghost" data-ph="del">Remove photo</button>' : ''}</div>
    ${CHAR_FIELDS.map(([k, l, h]) => h === 'select' ? `<label class="f">${l}</label><select class="in" data-cf="${k}"><option value="">Choose…</option>${ROLES.map(r => `<option ${c[k] === r ? 'selected' : ''}>${r}</option>`).join('')}</select>`
      : `<label class="f">${l}<span>${esc(h)}</span></label>${k === 'age' ? `<input class="in" data-cf="${k}" value="${esc(c[k] || '')}">` : `<textarea class="in" data-cf="${k}">${esc(c[k] || '')}</textarea>`}`).join('')}`,
    [['Remove from series', 'del', 'ghost'], ['Done', 'ok']]).then(r => {
      const nn = cleanName($('#smN') ? c.name : c.name);
      if (r === 'del') { const k = SH.cast.indexOf(c); SH.cast.splice(k, 1); saveShow(); renderShow(); toastUndo(`${nn || 'Cast member'} removed from the series`, () => { SH.cast.splice(k, 0, c); saveShow(); renderShow(); }); return; }
      renderShow();
    });
  const d = $('#dlg'); hydrateImgs(d);
  d.oninput = d.onchange = e => { const t = e.target; if (t.dataset.cf) { c[t.dataset.cf] = t.value; saveShow(); } };
  $('#smN').onchange = e => { const nn = cleanName(e.target.value); if (!nn || nn === cleanName(c.name || '')) return; renameSeriesMember(c, nn); };
  d.onclick = async e => {
    const ph = e.target.closest('[data-ph]'); if (!ph) return;
    if (ph.dataset.ph === 'del') { IMG.del(c.img); delete c.img; } else if (!(await pickPhoto(c))) return;
    saveShow(); editSeriesMember(SH.cast.indexOf(c));
  };
}
/* a rename follows the character into every episode's cast list and the season arcs */
function renameSeriesMember(c, nn) {
  const old = cleanName(c.name || ''); c.name = nn;
  if (old) {
    if (SH.arcs && SH.arcs[old]) { SH.arcs[nn] = SH.arcs[old]; delete SH.arcs[old]; }
    if (SH.seasonArcs && SH.seasonArcs[old] != null) { SH.seasonArcs[nn] = SH.seasonArcs[old]; delete SH.seasonArcs[old]; }
    SH.eps.forEach(e => { const p = epProject(e); if (p && p.epCast) { p.epCast = p.epCast.map(x => x === old ? nn : x); p.updated = Date.now(); } });
    toast(`Renamed to ${nn}. Character names already typed in scripts stay as written.`);
  }
  saveShow();
}

/* older episodes kept their own copies of the series cast: fold those into the series and pick them for the episode */
function migrateEpisodeCast(p) {
  const s = seriesOf(p); if (!s || p.epCast) return;
  const names = s.cast.filter(c => c.name).map(c => cleanName(c.name));
  p.epCast = names.slice();
  names.forEach(n => { const local = (p.chars || {})[n]; if (!local) return; const m = s.cast.find(c => cleanName(c.name) === n);
    Object.entries(local).forEach(([k, v]) => { if (k === 'arc' && v && p.epId) { s.arcs = s.arcs || {}; (s.arcs[n] = s.arcs[n] || {}); if (!s.arcs[n][p.epId]) s.arcs[n][p.epId] = v; } else if (v && !m[k]) m[k] = v; });
    delete p.chars[n]; });
  s.updated = p.updated = Date.now(); save();
}
