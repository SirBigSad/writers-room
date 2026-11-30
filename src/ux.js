/* Writers Room — UI/UX layer: icons, Settings, search, the More tab, the tour, empty states, focus mode,
   typewriter scrolling, line gestures, the smart keyboard bar, haptics, themes, the tablet side panel,
   posters, the Saved indicator, undo for deletes, automatic backups, trash, and app-wide text size. */

const ic = (name, size = 20) => `<svg class="ic" width="${size}" height="${size}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
function haptic(ms = 8) { if (DB.settings.haptics === false) return; try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { } }

/* ---------- empty states ---------- */
function emptyState(icon, title, text, btn) {
  return `<div class="emptyx">${ic(icon, 44)}<b>${esc(title)}</b><p>${esc(text)}</p>${btn ? `<button class="btn pri" ${btn[1]}>${esc(btn[0])}</button>` : ''}</div>`;
}

/* ---------- appearance ---------- */
const THEMES = [['night', 'Night', 'Dark room, warm page'], ['paper', 'Paper', 'Light and bright'], ['studio', 'Studio', 'Deep blue, cool page'], ['contrast', 'High contrast', 'Easiest to read']];
function applyLook() {
  const s = DB.settings, b = document.body;
  b.dataset.theme = s.theme || 'night';
  b.classList.toggle('nomotion', !!s.reduceMotion);
  b.style.zoom = (s.ui || 100) / 100;
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = getComputedStyle(b).getPropertyValue('--bg').trim() || '#16171c';
}

/* ---------- Settings ---------- */
function settingsDlg() {
  const s = DB.settings, row = (k, l, d, on) => `<label class="setrow"><span><b>${l}</b>${d ? `<small>${d}</small>` : ''}</span><input type="checkbox" class="sw2" data-set="${k}" ${on ? 'checked' : ''}></label>`;
  dialog(`<h2 style="margin-top:0">Settings</h2>
    <h3 class="seth">Look</h3>
    <div class="fmt" id="thPick">${THEMES.map(([k, l, d]) => `<button data-th="${k}" class="${(s.theme || 'night') === k ? 'on' : ''}"><span class="thsw th-${k}"></span><b>${l}</b><span class="small mute">${d}</span></button>`).join('')}</div>
    <label class="f">App text size <span>Makes everything bigger or smaller</span></label><div class="row"><button class="btn" data-ui="-10" aria-label="Smaller">A−</button><b id="uiV" style="min-width:60px;text-align:center">${s.ui || 100}%</b><button class="btn" data-ui="10" aria-label="Bigger">A+</button></div>
    <label class="f">Script text size</label><div class="row"><button class="btn" data-fs2="-1" aria-label="Smaller script text">A−</button><b id="fsV" style="min-width:60px;text-align:center">${s.fs || 17} px</b><button class="btn" data-fs2="1" aria-label="Bigger script text">A+</button></div>
    ${row('darkPaper', 'Dark paper', 'A dark script page for writing at night', s.darkPaper)}
    ${row('pageView', 'True page size', 'Real page proportions instead of phone-sized text', s.view === 'page')}
    ${row('sceneNums', 'Scene numbers', '', s.sceneNums !== false)}
    ${row('reduceMotion', 'Reduce motion', 'Turn off animations', s.reduceMotion)}
    <h3 class="seth">Writing</h3>
    ${row('typewriter', 'Typewriter scrolling', 'Keep the line you\'re typing in the middle of the screen', s.typewriter)}
    ${row('smartBar', 'Smart keyboard bar', 'Puts the elements you use most first', s.smartBar !== false)}
    ${row('haptics', 'Vibrate on taps', 'A light buzz when you switch elements', s.haptics !== false)}
    ${row('sysSpell', 'Phone spell-check underlines', '', s.sysSpell !== false)}
    ${row('swipeLines', 'Swipe a line to change it', 'Swipe right or left on a line to step through elements', s.swipeLines !== false)}
    <div class="row" style="margin-top:8px"><button class="btn sm" data-sx="goal">Daily goal · ${goalWords() || 'off'}</button><button class="btn sm" data-sx="tour">Show the tour again</button></div>
    <h3 class="seth">Your work</h3>
    <div class="row"><button class="btn sm" data-sx="sync">${ic('sync', 16)} Sync ${Sync.cfg().token ? 'on' : 'off'}</button><button class="btn sm" data-sx="backups">${ic('backup', 16)} Automatic backups</button><button class="btn sm" data-sx="trash">${ic('trash', 16)} Trash${(DB.trash || []).length ? ' · ' + DB.trash.length : ''}</button><button class="btn sm" data-sx="backup">Save a backup file</button><button class="btn sm" data-sx="restore">Restore from file</button></div>
    <p class="small mute" style="margin-top:16px">Writers Room · your work stays on this device unless you turn on sync.</p>`, [['Done', null]]).then(() => { if (P) setTab(DB.settings.tab); else if (SH) renderShow(); else renderLib(); });
  const d = $('#dlg');
  d.onchange = e => {
    const k = e.target.dataset.set; if (!k) return; const on = e.target.checked;
    if (k === 'pageView') s.view = on ? 'page' : 'comfort'; else s[k] = on;
    save(); applyLook(); haptic();
  };
  d.onclick = e => {
    const th = e.target.closest('[data-th]'); if (th) { s.theme = th.dataset.th; save(); applyLook(); $$('#thPick button').forEach(b => b.classList.toggle('on', b === th)); haptic(); return; }
    const u = e.target.closest('[data-ui]'); if (u) { s.ui = clamp((s.ui || 100) + +u.dataset.ui, 80, 140); $('#uiV').textContent = s.ui + '%'; save(); applyLook(); return; }
    const f = e.target.closest('[data-fs2]'); if (f) { s.fs = clamp((s.fs || 17) + +f.dataset.fs2, 12, 24); $('#fsV').textContent = s.fs + ' px'; document.body.style.setProperty('--fs', s.fs + 'px'); save(); return; }
    const x = e.target.closest('[data-sx]'); if (!x) return; closeDlg();
    ({ goal: goalDlg, tour: () => tourDlg(true), sync: syncDlg, backups: backupsDlg, trash: trashDlg, backup, restore: restoreBackup })[x.dataset.sx]();
  };
}

/* ---------- More tab ---------- */
function renderMore() {
  const open = (P.comments || []).filter(c => !c.done).length;
  const tiles = [
    ['bible', 'Story bible', 'Title page, logline, world, mood board', "setTab('bible')"],
    ['prod', 'Production', 'Breakdowns, schedule, call sheets', "setTab('prod')"],
    ['read', 'Table read', 'Hear it read aloud', 'startRead()'],
    ['notes', 'Notes', open ? open + ' open' : 'Review copies and line notes', 'commentsDlg()'],
    ['export', 'Export and share', 'PDF, Final Draft, Fountain', 'exportMenu()'],
    ['compare', 'Compare versions', 'What changed between drafts', 'compareDlg()'],
    ['versions', 'Versions', (P.snaps || []).length + ' saved', 'versionsDlg()'],
    ['rev', 'Revisions', P.rev && P.rev.on ? 'Marking in ' + REV[P.rev.level][0] : 'Coloured pages, starred lines', 'revisionDlg()'],
    ['sprint', 'Writing sprint', SPRINT.on ? 'Running' : 'Race the clock', 'sprintDlg()'],
    ['focus', 'Focus mode', 'Just you and the page', 'enterFocus()'],
    ['settings', 'Settings', 'Theme, text size, backups, trash', 'settingsDlg()'],
    ['help', 'Help and tour', 'How the editor works', 'tourDlg(true)']
  ];
  $('#vMore').innerHTML = `<div class="wrap"><h1>More</h1><div class="tiles">${tiles.map(([i, t, d, fn]) => `<button class="tile" data-run="${esc(fn)}">${ic(i, 26)}<b>${t}</b><small>${esc(d)}</small></button>`).join('')}</div></div>`;
  $('#vMore').onclick = e => { const t = e.target.closest('[data-run]'); if (!t) return; haptic(); RUN[t.dataset.run](); };
}
const RUN = { "setTab('bible')": () => setTab('bible'), "setTab('prod')": () => setTab('prod'), 'startRead()': () => startRead(), 'commentsDlg()': () => commentsDlg(), 'exportMenu()': () => exportMenu(), 'compareDlg()': () => compareDlg(), 'versionsDlg()': () => versionsDlg(), 'revisionDlg()': () => revisionDlg(), 'sprintDlg()': () => sprintDlg(), 'enterFocus()': () => enterFocus(), 'settingsDlg()': () => settingsDlg(), 'tourDlg(true)': () => tourDlg(true) };

/* ---------- search everything ---------- */
const FEATURES = [
  ['Table read', 'read aloud voices listen', () => startRead()], ['Export PDF', 'pdf print export share', () => exportPDFDlg()], ['Final Draft export', 'fdx final draft', () => exportMenu()],
  ['Compare versions', 'compare diff changes', () => compareDlg()], ['Save this version', 'snapshot version', () => projectMenuAction('save')], ['Revisions', 'revision colour star lock scene numbers', () => revisionDlg()],
  ['Production', 'breakdown schedule stripboard', () => setTab('prod')], ['Call sheet', 'call sheet shoot day', () => { renderProd.seg = 'rep'; setTab('prod'); }], ['Shooting schedule', 'schedule strips days', () => { renderProd.seg = 'sched'; setTab('prod'); }],
  ['Spell check', 'spelling typos dictionary', () => { renderCoach.seg = 'spell'; setTab('coach'); }], ['Comedy stats', 'jokes laughs per page', () => { renderCoach.seg = 'comedy'; setTab('coach'); }], ['Setups and payoffs', 'setup payoff plant', () => { renderCoach.seg = 'setups'; setTab('coach'); }],
  ['Script checkup', 'coach score problems', () => { renderCoach.seg = 'check'; setTab('coach'); }], ['Relationship map', 'map relationships', () => { renderCast.seg = 'map'; setTab('cast'); }], ['Voice check', 'voice guess who', () => { renderCast.seg = 'voice'; setTab('cast'); }],
  ['Timeline', 'corkboard lanes mood chart', () => { renderScenes.seg = 'tl'; setTab('scenes'); }], ['Locations', 'places sets', () => { renderScenes.seg = 'locs'; setTab('scenes'); }], ['Mood board', 'pictures palette', () => setTab('bible')],
  ['Title page', 'title page logo design', () => setTab('bible')], ['Notes', 'comments review', () => commentsDlg()], ['Review copy', 'send notes feedback', () => saveFile(safeName(P.title) + '_review.html', 'text/html', reviewCopy())],
  ['Find and replace', 'find replace', () => findDialog()], ['Focus mode', 'focus distraction', () => enterFocus()], ['Writing sprint', 'sprint timer', () => sprintDlg()],
  ['Episode ideas', 'idea generator', () => ideaDlg(x => toast('Open the Outline to use ideas'))], ['Change format', 'format feature sitcom', () => changeFormat()]
];
const GLOBAL_FEATURES = [['Settings', 'theme text size dark', () => settingsDlg()], ['Daily writing goal', 'goal streak words', () => goalDlg()], ['Sync', 'sync phone computer gist', () => syncDlg()], ['Trash', 'deleted restore', () => trashDlg()], ['Automatic backups', 'backup restore', () => backupsDlg()], ['New script', 'new create', () => newProjectDialog()], ['New show', 'season planner', () => newShowDialog()], ['Import', 'import fountain fdx', () => importMenu()]];
function projectMenuAction(k) { if (k === 'save') { snapshot('Draft ' + ((P.snaps || []).length + 1)); toast('Version saved'); } }
function searchDlg() {
  dialog(`<div class="srch">${ic('search', 20)}<input class="in" id="sq" placeholder="${P ? 'Search scenes, lines, characters, tools' : 'Search scripts, shows and tools'}" autocomplete="off"></div><div id="sres"></div>`, [['Close', null, 'ghost']]);
  const inp = $('#sq'); setTimeout(() => inp.focus(), 60);
  const run = () => {
    const q = inp.value.trim().toLowerCase(), out = [], R = [];
    if (!q) { $('#sres').innerHTML = `<p class="small mute" style="margin-top:12px">Try a character's name, a line of dialogue, a location, or a tool like "call sheet".</p>`; return; }
    const hit = s => String(s || '').toLowerCase().includes(q);
    const group = (title, items) => { if (items.length) out.push(`<div class="sgrp">${title}</div>` + items.join('')); };
    const item = (icn, main, sub, act) => { R.push(act); return `<button class="sitem" data-si="${R.length - 1}">${ic(icn, 18)}<span><b>${main}</b>${sub ? `<small>${sub}</small>` : ''}</span></button>`; };
    const mark = s => { s = String(s); const i = s.toLowerCase().indexOf(q); if (i < 0) return esc(s.slice(0, 90)); const a = Math.max(0, i - 30); return (a ? '…' : '') + esc(s.slice(a, i)) + '<mark>' + esc(s.slice(i, i + q.length)) + '</mark>' + esc(s.slice(i + q.length, i + q.length + 50)); };
    if (P) {
      const sc = scenes(), nums = sceneNums();
      group('Scenes', sc.filter(s => hit(s.heading) || hit(s.meta.syn)).slice(0, 6).map(s => item('scene', `${esc(nums[s.id])}. ${mark(s.heading)}`, s.meta.syn ? mark(s.meta.syn) : 'p.' + s.page, () => gotoBlock(s.id))));
      group('Characters', Object.keys(cast()).filter(hit).slice(0, 6).map(n => item('cast', mark(n), (P.chars[n] || {}).role || '', () => { setTab('cast'); editChar(n); })));
      group('Lines', P.blocks.filter(b => b.t !== 'h' && hit(b.x)).slice(0, 12).map(b => item('line', mark(b.x), EL[b.t].name + ' · p.' + ((layout().per[b.id] || {}).page || 1), () => gotoBlock(b.id))));
      group('Notes', (P.comments || []).filter(c => hit(c.text)).slice(0, 5).map(c => item('notes', mark(c.text), esc(c.who), () => gotoBlock(c.block))));
      group('Locations', locationList().filter(l => hit(l.name)).slice(0, 5).map(l => item('prod', mark(l.name), l.scenes.length + ' scenes', () => { renderScenes.seg = 'locs'; setTab('scenes'); })));
      group('Tools', FEATURES.filter(([n, k]) => hit(n) || hit(k)).slice(0, 6).map(([n, k, f]) => item('tool', mark(n), '', f)));
      if (P.blocks.some(b => hit(b.x))) group('', [item('find', 'Replace "' + esc(inp.value.trim()) + '" in the script…', '', () => { findDialog.q = inp.value.trim(); findDialog(); })]);
    } else {
      group('Scripts', DB.projects.filter(p => hit(p.title) || hit(projName(p)) || hit(p.bible && p.bible.logline)).slice(0, 8).map(p => item('script', mark(projName(p)), esc(projSub(p)), () => openProject(p.id))));
      group('Shows', (DB.shows || []).filter(s => hit(s.title) || s.eps.some(e => hit(e.title) || hit(e.logline))).slice(0, 6).map(s => item('show', mark(s.title), s.eps.length + ' episodes', () => openShow(s.id))));
    }
    group('App', GLOBAL_FEATURES.filter(([n, k]) => hit(n) || hit(k)).map(([n, k, f]) => item('tool', mark(n), '', f)));
    $('#sres').innerHTML = out.join('') || '<p class="mute" style="margin-top:12px">Nothing found.</p>';
    $('#sres').onclick = e => { const b = e.target.closest('[data-si]'); if (!b) return; const f = R[+b.dataset.si]; closeDlg(); setTimeout(f, 30); };
  };
  inp.oninput = run; run();
}

/* ---------- first-run tour ---------- */
const TOUR = [
  ['script', 'Write in real screenplay format', 'Enter makes the next element (Scene → Action, Character → Dialogue). The bar above the keyboard switches elements and suggests names, places and times.'],
  ['tag', 'Tag lines as you go', 'Tap Tag on the keyboard bar to mark jokes, callbacks, cutaways, setups and payoffs, or leave yourself a note. Long-press any line for more.'],
  ['outline', 'Plan before or while you write', 'The Outline tab walks you through every story beat with a question to get you unstuck. Scenes shows your script as cards and a timeline.'],
  ['star', 'Let the Coach read it', 'The Coach checks format, pace, structure and comedy, and points to the exact line. It also has spelling, stats and craft guides.'],
  ['more', 'Everything else lives in More', 'Story bible, production, table read, notes, exports, versions and Settings. Swipe left and right to move between tabs; the search button finds anything.']
];
function tourDlg(force) {
  if (!force && DB.settings.toured) return; DB.settings.toured = true; save();
  let i = 0;
  const draw = () => {
    const [icn, t, d] = TOUR[i];
    $('#dlg').innerHTML = `<div class="tour">${ic(icn, 56)}<h2>${t}</h2><p>${d}</p><div class="dots2">${TOUR.map((_, k) => `<span class="${k === i ? 'on' : ''}"></span>`).join('')}</div></div>
      <div class="acts"><button class="btn ghost" data-tr="skip">${i === TOUR.length - 1 ? 'Close' : 'Skip'}</button><button class="btn pri" data-tr="next">${i === TOUR.length - 1 ? 'Start writing' : 'Next'}</button></div>`;
  };
  dialog('', []); draw();
  $('#dlg').onclick = e => { const b = e.target.closest('[data-tr]'); if (!b) return; if (b.dataset.tr === 'next' && i < TOUR.length - 1) { i++; draw(); haptic(); } else closeDlg(); };
}

/* ---------- focus mode and typewriter scrolling ---------- */
function enterFocus() {
  if (DB.settings.tab !== 'script') setTab('script');
  document.body.classList.add('focus'); $('#focusExit').hidden = false; haptic(12);
  setTimeout(writeAtEnd, 60);
}
function exitFocus() { document.body.classList.remove('focus'); $('#focusExit').hidden = true; }
function typewriter(el) {
  if (!el || !(DB.settings.typewriter || document.body.classList.contains('focus'))) return;
  const v = $('#vScript'), vv = window.visualViewport, top = vv ? vv.offsetTop : 0, h = vv ? vv.height : innerHeight;
  const r = el.getBoundingClientRect(), target = top + h * .4;
  v.scrollTop += (r.top + Math.min(r.height, 60) / 2) - target;
}
function markCurrent() { $$('#page .el.cur').forEach(e => e.classList.remove('cur')); const el = curId && elOf(curId); if (el) el.classList.add('cur'); }

/* ---------- line gestures: long-press menu and swipe to change element ---------- */
function lineMenu(b) {
  const i = blockIndex(b.id);
  openMenu([
    ['#Change to'], ...EL_ORDER.filter(t => t !== b.t).map(t => [EL[t].name, () => { const el = elOf(b.id); setType(b, t, el); marks(); haptic(); }]),
    ['#Line'],
    ['Tag, setup or note…', () => tagSheet(b), lineMarks(b) || ''],
    ['Move up', () => { if (i > 0) moveBlock(i, -1); }], ['Move down', () => { if (i < P.blocks.length - 1) moveBlock(i, 1); }],
    ['Duplicate', () => { pushUndo(true); const nb = { id: uid(), t: b.t, x: b.x }; P.blocks.splice(i + 1, 0, nb); save(); renderScript(); toast('Duplicated'); }],
    ['Delete line', () => { const snap = JSON.stringify(P.blocks); pushUndo(true); P.blocks.splice(i, 1); if (!P.blocks.length) P.blocks.push({ id: uid(), t: 'a', x: '' }); save(); renderScript(); toastUndo('Line deleted', () => { P.blocks = JSON.parse(snap); save(); renderScript(); }); }]
  ]);
}
let lastPointer = 'mouse';
function bindGestures() {
  const v = $('#vScript');
  v.addEventListener('pointerdown', e => { lastPointer = e.pointerType; }, true);
  v.addEventListener('contextmenu', e => {
    const el = e.target.closest && e.target.closest('#page .el'); if (!el || READ.on) return;
    if (lastPointer === 'touch' && document.activeElement === el) return; // let the phone select text while typing
    e.preventDefault(); haptic(15); const b = blockOf(el); if (b) { curId = b.id; lineMenu(b); }
  });
  let sx = 0, sy = 0, st = 0, sel = null;
  v.addEventListener('touchstart', e => { const el = e.target.closest && e.target.closest('#page .el'); sel = el; if (!el) return; const t = e.touches[0]; sx = t.clientX; sy = t.clientY; st = Date.now(); }, { passive: true });
  v.addEventListener('touchend', e => {
    if (!sel || DB.settings.swipeLines === false || READ.on) return; const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dx) < 70 || Math.abs(dy) > 28 || Date.now() - st > 450) return;
    const s = getSelection(); if (s && !s.isCollapsed) return;
    const b = blockOf(sel); if (!b) return; const k = EL_ORDER.indexOf(b.t), t2 = EL_ORDER[(k + (dx > 0 ? 1 : EL_ORDER.length - 1)) % EL_ORDER.length];
    setType(b, t2, sel); marks(); haptic(10); toast(EL[t2].name);
  }, { passive: true });
}

/* ---------- smart keyboard bar ---------- */
function countEl(t) { DB.elUse = DB.elUse || {}; DB.elUse[t] = (DB.elUse[t] || 0) + 1; }
function barOrder(cur) {
  if (DB.settings.smartBar === false) return EL_ORDER;
  const u = DB.elUse || {}; return EL_ORDER.slice().sort((a, z) => (u[z] || 0) - (u[a] || 0) || EL_ORDER.indexOf(a) - EL_ORDER.indexOf(z));
}

/* ---------- Saved indicator ---------- */
function savedPill(ok) {
  const p = $('#savedPill'); if (!p) return;
  p.hidden = false; p.className = 'savedpill ' + (ok ? 'ok' : 'bad'); p.innerHTML = ok ? ic('check', 14) + ' Saved' : '! Not saved';
  clearTimeout(savedPill.t); if (ok) savedPill.t = setTimeout(() => { p.hidden = true; }, 1300);
}

/* ---------- undo toast ---------- */
function toastUndo(msg, fn) {
  const t = $('#toast'); t.innerHTML = `<span>${esc(msg)}</span><button id="tUndo">Undo</button>`; t.classList.add('on', 'act');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on', 'act'), 5500);
  $('#tUndo').onclick = () => { t.classList.remove('on', 'act'); fn(); haptic(); };
}

/* ---------- trash ---------- */
function trashItem(kind, item) {
  DB.trash = DB.trash || []; DB.trash.unshift({ kind, item, at: Date.now() });
  DB.tomb = DB.tomb || {}; DB.tomb[item.id] = Date.now();
}
function restoreTrash(i) {
  const x = DB.trash.splice(i, 1)[0]; if (!x) return; x.item.updated = Date.now() + 1;
  if (DB.tomb) delete DB.tomb[x.item.id];
  if (x.kind === 'project') DB.projects.unshift(x.item); else (DB.shows = DB.shows || []).unshift(x.item);
  save(true);
}
function deleteProjectNow(p) {
  trashItem('project', p); (DB.shows || []).forEach(s => s.eps.forEach(e => { if (e.pid === p.id) e._pid = e.pid, delete e.pid; }));
  DB.projects = DB.projects.filter(x => x.id !== p.id); save(true);
  if (P && P.id === p.id) closeProject(); else renderLib();
  toastUndo(`"${p.title}" moved to Trash`, () => { const i = DB.trash.findIndex(x => x.item === p); restoreTrash(i); (DB.shows || []).forEach(s => s.eps.forEach(e => { if (e._pid === p.id) { e.pid = p.id; delete e._pid; } })); renderLib(); });
}
function deleteShowNow(s) {
  trashItem('show', s); DB.shows = DB.shows.filter(x => x.id !== s.id); save(true); closeShow();
  toastUndo(`"${s.title}" moved to Trash`, () => { restoreTrash(DB.trash.findIndex(x => x.item === s)); renderLib(); });
}
function trashDlg() {
  const T = DB.trash || [];
  dialog(`<h3>Trash</h3><p class="small mute">Deleted scripts and shows stay here for 30 days.</p>${T.map((x, i) => `<div class="iss"><div class="tx"><b>${esc(x.kind === 'show' ? x.item.title || 'Untitled' : projName(x.item))}</b><span class="small mute">${x.kind === 'show' ? 'Show' : isEpisode(x.item) ? 'Episode of ' + esc(x.item.title) : 'Script'} · deleted ${timeAgo(x.at)}</span></div><div class="row"><button class="btn sm" data-tr2="${i}">Restore</button><button class="btn sm ghost" data-tx="${i}">Delete forever</button></div></div>`).join('') || emptyState('trash', 'Trash is empty', 'Deleted scripts and shows land here for 30 days.')}`,
    T.length ? [['Empty trash', 'empty', 'ghost'], ['Done', null]] : [['Done', null]]).then(r => { if (r === 'empty') confirmDlg('Delete everything in the Trash forever?', 'Delete forever').then(y => { if (y) { DB.trash = []; save(true); toast('Trash emptied'); } }); });
  $('#dlg').onclick = e => {
    const r = e.target.closest('[data-tr2]'); if (r) { restoreTrash(+r.dataset.tr2); toast('Restored'); trashDlg(); if (!P && !SH) renderLib(); return; }
    const x = e.target.closest('[data-tx]'); if (x) { DB.trash.splice(+x.dataset.tx, 1); save(true); trashDlg(); }
  };
}
function purgeTrash() { const cut = Date.now() - 30 * 864e5; DB.trash = (DB.trash || []).filter(x => x.at > cut); }

/* ---------- automatic daily backups (last 7 days, kept in IndexedDB) ---------- */
const BK = {
  db: null,
  open() { if (this.db) return Promise.resolve(this.db); return new Promise((res, rej) => { try { const r = indexedDB.open('writersroom-bk', 1); r.onupgradeneeded = () => r.result.createObjectStore('bk'); r.onsuccess = () => res(this.db = r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } }); },
  async all() { try { const db = await this.open(); return await new Promise(res => { const out = [], c = db.transaction('bk').objectStore('bk').openCursor(); c.onsuccess = () => { const cur = c.result; if (cur) { out.push({ key: cur.key, size: cur.value.length }); cur.continue(); } else res(out.sort((a, z) => z.key.localeCompare(a.key))); }; c.onerror = () => res([]); }); } catch (e) { return []; } },
  async get(k) { const db = await this.open(); return new Promise(res => { const r = db.transaction('bk').objectStore('bk').get(k); r.onsuccess = () => res(r.result); r.onerror = () => res(null); }); },
  async put(k, v) { const db = await this.open(); return new Promise(res => { const t = db.transaction('bk', 'readwrite'); t.objectStore('bk').put(v, k); t.oncomplete = res; t.onerror = res; }); },
  async del(k) { const db = await this.open(); db.transaction('bk', 'readwrite').objectStore('bk').delete(k); }
};
async function autoBackup() {
  try {
    const k = today(); const list = await BK.all();
    if (!list.some(x => x.key === k) && DB.projects.length) await BK.put(k, JSON.stringify({ projects: DB.projects, shows: DB.shows || [], log: DB.log || {} }));
    (await BK.all()).slice(7).forEach(x => BK.del(x.key));
  } catch (e) { }
}
async function backupsDlg() {
  const list = await BK.all();
  dialog(`<h3>Automatic backups</h3><p class="small mute">Once a day the app keeps a copy of all your scripts and shows. The last 7 days are kept on this device.</p>${list.map(x => `<div class="iss"><div class="tx"><b>${new Date(x.key + 'T12:00').toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</b><span class="small mute">${Math.round(x.size / 1024)} KB</span></div><div class="row"><button class="btn sm" data-bkr="${x.key}">Restore</button><button class="btn sm ghost" data-bks="${x.key}">Save file</button></div></div>`).join('') || emptyState('backup', 'No backups yet', 'The first one is made today, the moment you have a script.')}`);
  $('#dlg').onclick = async e => {
    const s = e.target.closest('[data-bks]'); if (s) { const v = await BK.get(s.dataset.bks); if (v) saveFile('writers-room-backup-' + s.dataset.bks + '.json', 'application/json', v); return; }
    const r = e.target.closest('[data-bkr]'); if (!r) return; const k = r.dataset.bkr;
    confirmDlg(`Go back to the backup from ${k}? Everything is replaced by that day's copy. Your current work is saved as today's backup first.`, 'Restore').then(async y => {
      if (!y) return; await BK.put(today() + '-before-restore', JSON.stringify({ projects: DB.projects, shows: DB.shows || [], log: DB.log || {} }));
      const d = JSON.parse(await BK.get(k)); DB.projects = d.projects || []; DB.shows = d.shows || []; DB.projects.concat(DB.shows).forEach(x => x.updated = Date.now()); save(true); closeProject(); toast('Restored the backup from ' + k);
    });
  };
}

/* ---------- posters on the home screen ---------- */
const POSTER = [['#ff5d4d', '#7a1f2b'], ['#7fb2ff', '#1e3a6e'], ['#6fd3a0', '#14533a'], ['#ffcf5c', '#7a4a10'], ['#c49bff', '#3d2470'], ['#ff9ad5', '#6e2252'], ['#66d9e8', '#155461'], ['#ffa94d', '#73360d']];
function poster(title, label) {
  let h = 0; for (const c of title || '?') h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const [a, b] = POSTER[h % POSTER.length], words = (title || 'Untitled').split(/\s+/).slice(0, 4).join(' ');
  return `<span class="poster" style="background:linear-gradient(160deg,${a},${b})" aria-hidden="true"><small>${esc(label)}</small><b>${esc(words)}</b></span>`;
}

/* ---------- tablet / landscape side panel ---------- */
const wide = () => innerWidth >= 1000;
function sidePanel() {
  const side = $('#side'); if (!side) return;
  const seg = sidePanel.seg || 'scenes', sc = scenes(), nums = sceneNums();
  let body = '';
  if (seg === 'scenes') { let act = null; body = sc.map(s => { const h = s.act && s.act !== act ? `<div class="sgrp">${esc(s.act)}</div>` : ''; act = s.act; return h + `<button class="sitem" data-sgo="${s.id}"><span class="sn2">${esc(nums[s.id])}</span><span><b style="font-family:var(--mono);font-size:13px">${esc(s.heading)}</b><small>${esc(s.meta.syn || 'p.' + s.page + ' · ' + fmtPages(s.len) + ' pg')}</small></span></button>`; }).join('') || '<p class="mute small">No scenes yet.</p>'; }
  else if (seg === 'outline') { const S = struct(); body = S.beats.map(([id, n, at]) => { const b = P.beats[id] || {}, t = S.stories.map((_, k) => b['s' + k]).filter(Boolean).join(' · '); return `<div class="sbeat ${b.done ? 'done' : ''}"><b>${esc(n)}</b> <span class="small mute">~p.${Math.max(1, Math.round(at * (P.target || fmt().target)))}</span><p>${t ? esc(t) : '<i class="mute">Not planned</i>'}</p></div>`; }).join(''); }
  else if (seg === 'notes') { const C = (P.comments || []).filter(c => !c.done); body = C.map(c => `<button class="sitem" data-sgo="${c.block}"><span><b>${esc(c.who)}</b><small>${esc(c.text)}</small></span></button>`).join('') || '<p class="mute small">No open notes.</p>'; }
  side.innerHTML = `<div class="segs">${[['scenes', 'Scenes'], ['outline', 'Outline'], ['notes', 'Notes']].map(([k, l]) => `<button data-sseg3="${k}" class="${seg === k ? 'on' : ''}">${l}</button>`).join('')}</div><div class="sidebody">${body}</div>`;
  side.onclick = e => { const s = e.target.closest('[data-sseg3]'); if (s) { sidePanel.seg = s.dataset.sseg3; sidePanel(); return; } const g = e.target.closest('[data-sgo]'); if (g) gotoBlock(g.dataset.sgo); };
}
