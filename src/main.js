/* Writers Room — library, navigation, menus, start-up. */
const TABS = { script: renderScript, outline: renderOutline, scenes: renderScenes, cast: renderCast, coach: renderCoach, more: renderMore, bible: renderBible, prod: renderProd };
const VIEW_ID = { script: 'vScript', outline: 'vOutline', scenes: 'vScenes', cast: 'vCast', bible: 'vBible', coach: 'vCoach', prod: 'vProd', more: 'vMore' };

function setHeader() {
  const t = $('#ttl');
  document.title = P ? projName(P) + ' – Writers Room' : SH ? SH.title + ' – Writers Room' : 'Writers Room';
  if (!P) { t.innerHTML = '<b>Writers Room</b><small>Movies and shows, start to finish</small>'; return; }
  t.innerHTML = `<b>${esc(projName(P))}</b><small>${esc(isEpisode(P) ? projSub(P) : fmt().name)}</small>`;
}
function showView(id) { $$('main .view').forEach(v => { const on = v.id === id; if (on && v.hidden) { v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter'); } v.hidden = !on; }); }
function setTab(tab) {
  if (!P) return;
  if (READ.on && tab !== 'script') stopRead();
  flush(); DB.settings.tab = tab; save();
  document.body.classList.remove('typing');
  if (tab !== 'script') exitFocus();
  $$('#tabs button').forEach(b => { const on = b.dataset.tab === tab || ((tab === 'prod' || tab === 'bible') && b.dataset.tab === 'more'); b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  showView(VIEW_ID[tab]); $('#fab').hidden = tab !== 'script';
  TABS[tab]();
  growAll($('#' + VIEW_ID[tab]));
  if (tab !== 'script') $('#' + VIEW_ID[tab]).scrollTop = 0;
}
function openProject(id) {
  flush(); P = DB.projects.find(p => p.id === id); if (!P) return renderLib();
  SH = null; DB.settings.show = null; UNDO.length = 0; REDO.length = 0;
  migrateEpisodeCast(P);
  DB.settings.open = id; save();
  document.body.classList.remove('lib'); $('#back').hidden = false; setHeader();
  setTab(DB.settings.tab || 'script');
  setTimeout(() => tourDlg(), 400);
}
function closeProject() {
  if (READ.on) stopRead();
  flush(); P = null; SH = null; DB.settings.open = null; DB.settings.show = null; save();
  exitFocus(); $('#savedPill').hidden = true; document.body.classList.add('lib'); document.body.classList.remove('typing'); $('#back').hidden = true; $('#fab').hidden = true; setHeader(); renderLib();
}

/* ---------- library ---------- */
function renderLib() {
  showView('vLib');
  const q = (renderLib.q || '').toLowerCase();
  const all = DB.projects.slice().sort((a, z) => z.updated - a.updated);
  const recent = all[0];
  const list = all.filter(p => !q || (p.title + ' ' + projName(p)).toLowerCase().includes(q));
  $('#vLib').innerHTML = `<div class="wrap">
  <div class="hero"><h1>Your scripts</h1><p class="mute" style="margin:0">Write features, shorts and TV episodes in proper screenplay format, plan them beat by beat, and get coached as you go.</p>
  <div class="row"><button class="btn pri" id="newP">+ New script</button><button class="btn" id="impP">Import</button></div></div>
  ${recent && !q ? `<button class="cont" data-open="${recent.id}"><small>CONTINUE WRITING</small><b>${esc(projName(recent))}</b><span class="small mute">${isEpisode(recent) ? esc(projSub(recent)) + ' · ' : ''}${layout(recent).pages.toFixed(1)} pages · edited ${timeAgo(recent.updated)}</span></button>` : ''}
  ${goalCardHTML()}
  ${all.length > 4 ? `<div class="libtools"><input class="in" id="libq" placeholder="Search scripts" value="${esc(renderLib.q || '')}"></div>` : ''}
  ${list.length ? list.map(p => { const L = layout(p); return `<button class="proj" data-open="${p.id}">${poster(projName(p), isEpisode(p) ? (epNumber(p) ? 'EPISODE ' + epNumber(p) : 'EPISODE') : FORMATS[p.format].kind === 'tv' ? 'TV' : 'FILM')}<span class="grow"><b>${esc(projName(p))}</b><span class="small mute">${esc(projSub(p))} · ${L.pages.toFixed(1)} pages · edited ${timeAgo(p.updated)}</span>${p.sample ? '<span class="chip" style="margin-top:6px">Sample to explore</span>' : ''}</span></button>`; }).join('')
      : emptyState('script', q ? 'No scripts match' : 'Your first script starts here', q ? 'Try another word.' : 'Start a movie, a short or a TV episode, or import a Fountain or Final Draft file.', q ? null : ['+ New script', 'id="newP2"'])}
  <div class="libsec"><h2>Shows</h2><button class="btn sm" id="newS">+ New show</button></div>
  ${(DB.shows || []).length ? DB.shows.slice().sort((a, z) => z.updated - a.updated).map(s => `<button class="proj show" data-show="${s.id}">${poster(s.title, 'SHOW')}<span class="grow"><b>${esc(s.title)}</b><span class="small mute">${s.eps.length} episodes · ${s.eps.filter(e => e.pid).length} written · ${esc((FORMATS[s.format] || FORMATS.anim).name)}</span></span></button>`).join('')
      : '<p class="mute small">Plan a whole season: episodes, character arcs and running gags, then write each episode.</p>'}
  </div>`;
  $('#newS').onclick = newShowDialog; if ($('#newP2')) $('#newP2').onclick = newProjectDialog;
  if ($('#goalCard')) $('#goalCard').onclick = goalDlg;
  $('#newP').onclick = newProjectDialog; $('#impP').onclick = importMenu;
  const lq = $('#libq'); if (lq) lq.oninput = () => { renderLib.q = lq.value; renderLib(); const n = $('#libq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); };
  $('#vLib').onclick = e => { const b = e.target.closest('[data-open]'); if (b) return openProject(b.dataset.open); const s = e.target.closest('[data-show]'); if (s) openShow(s.dataset.show); };
}
function newProjectDialog() {
  let format = 'film';
  const draw = () => {
    const F = FORMATS[format];
    $('#npFmt').innerHTML = Object.entries(FORMATS).map(([k, f]) => `<button data-f="${k}" class="${k === format ? 'on' : ''}"><b>${esc(f.name)}</b><span class="small mute">${esc(f.blurb)}</span></button>`).join('');
    $('#npSt').innerHTML = F.structures.map(s => `<option value="${s}">${esc(STRUCTURES[s].name)}</option>`).join('');
    $('#npTp').innerHTML = `<option value="blank">Blank page</option><option value="beats">Beat skeleton: a note at every beat</option>` + Object.entries(NAMED_TEMPLATES).filter(([k, t]) => t[1] === F.kind).map(([k, t]) => `<option value="${k}">${esc(t[0])}</option>`).join('');
  };
  dialog(`<h2 style="margin-top:0">New script</h2><label class="f">Title</label><input class="in" id="npT" placeholder="Untitled">
    <label class="f">What are you writing?</label><div class="fmt" id="npFmt"></div>
    <label class="f">Story structure <span>You can change it any time in the Outline tab</span></label><select class="in" id="npSt"></select>
    <label class="f">Start from</label><select class="in" id="npTp"></select>`,
    [['Cancel', null, 'ghost'], ['Create', d => ({ t: $('#npT', d).value.trim(), f: format, s: $('#npSt', d).value, tp: $('#npTp', d).value })]]).then(r => {
      if (!r) return; const p = newProject(r.t, r.f, r.s);
      if (r.tp !== 'blank') { p.blocks = templateBlocks(r.tp, r.f, r.s).map(([t, x]) => ({ id: uid(), t, x })); save(true); } DB.settings.tab = 'outline'; openProject(p.id);
      toast('Start with your logline and outline, or jump straight into the Script tab');
    });
  draw();
  $('#npFmt').onclick = e => { const b = e.target.closest('[data-f]'); if (b) { format = b.dataset.f; draw(); } };
}

/* ---------- menus ---------- */
function projectMenu() {
  if (!P && SH) return openMenu([['#Show'], ['Episode ideas', () => SHOW_ACT.ideas(), '', 'tool'], ['Delete show', () => deleteShowNow(SH), 'Moves it to Trash', 'trash'], ['#App'], ['Search', searchDlg, '', 'search'], ['Settings', settingsDlg, '', 'settings']]);
  if (!P) return openMenu([
    ['#Create'], ['New script', newProjectDialog, '', 'plus'], ['New show', newShowDialog, 'Plan a whole season', 'show'], ['Import a script', importMenu, 'Fountain, Final Draft, text', 'import'],
    ['#Your work'], ['Sync phone and computer', syncDlg, Sync.cfg().token ? 'On' : 'Off', 'sync'], ['Daily writing goal', goalDlg, goalWords() ? goalWords() + ' words a day' : 'Off', 'goal'], ['Trash', trashDlg, (DB.trash || []).length + ' items', 'trash'], ['Automatic backups', backupsDlg, 'The last 7 days', 'backup'],
    ['#App'], ['Settings', settingsDlg, 'Theme, text size and more', 'settings'], ['About', aboutDlg, '', 'help']
  ]);
  openMenu([
    ['#Write'], ['Focus mode', enterFocus, 'Just you and the page', 'focus'], ['Find and replace', findDialog, '', 'find'], ['Writing sprint', sprintDlg, SPRINT.on ? 'Running' : 'Race the clock', 'sprint'],
    ['#Share'], ['Export', exportMenu, 'PDF, Final Draft, Fountain, review copy', 'export'], ['Notes', commentsDlg, ((P.comments || []).filter(c => !c.done).length || 'No') + ' open', 'notes'],
    ['#Drafts'], ['Save this version', () => dialog('<h3>Save this version</h3><label class="f">Name</label><input class="in" id="sv" value="Draft ' + ((P.snaps || []).length + 1) + '">', [['Cancel', null, 'ghost'], ['Save', d => $('#sv', d).value || 'Saved version']]).then(l => { if (l) { snapshot(l); toast('Version saved'); } }), '', 'versions'], ['Compare versions', compareDlg, '', 'compare'],
    ['#Script'], ['Change format', changeFormat, fmt().name, 'script'], ['Duplicate script', () => { const c = JSON.parse(JSON.stringify(P)); c.id = uid(); c.title += ' (copy)'; c.snaps = []; c.created = c.updated = Date.now(); delete c.sample; DB.projects.unshift(c); save(true); openProject(c.id); toast('Duplicated'); }, '', 'dup'],
    ['Delete script', () => deleteProjectNow(P), 'Moves it to Trash for 30 days', 'trash'],
    ['#App'], ['Settings', settingsDlg, 'Theme, text size, paper, backups', 'settings'], ['Keyboard and editing help', helpDlg, '', 'help']
  ]);
}
function versionsDlg() {
  const s = P.snaps || [];
  dialog(`<h3>Versions</h3>${s.length ? s.map((v, i) => `<div class="iss"><div class="tx"><b>${esc(v.label)}</b><span class="small mute">${new Date(v.at).toLocaleString()} · ${(v.pages || 0).toFixed(1)} pages</span></div><button class="btn sm" data-rv="${i}">Restore</button></div>`).join('') : '<p class="mute">No saved versions yet. Use "Save this version" before big rewrites.</p>'}`);
  $('#dlg').onclick = e => {
    const b = e.target.closest('[data-rv]'); if (!b) return; const v = s[+b.dataset.rv];
    confirmDlg(`Restore "${v.label}"? Your current draft is saved as a version first.`, 'Restore').then(y => { if (!y) return; snapshot('Before restoring ' + v.label); P.blocks = JSON.parse(JSON.stringify(v.blocks)); save(true); setTab('script'); toast('Restored'); });
  };
}
function changeFormat() {
  dialog(`<h3>Format</h3><p class="mute small">Changes page targets, structure suggestions and checkup rules. Your script stays the same.</p><div class="fmt">${Object.entries(FORMATS).map(([k, f]) => `<button data-f="${k}" class="${P.format === k ? 'on' : ''}"><b>${esc(f.name)}</b><span class="small mute">${f.pages[0]}–${f.pages[1]} pages</span></button>`).join('')}</div>`);
  $('#dlg').onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; P.format = b.dataset.f; P.target = FORMATS[P.format].target; if (!FORMATS[P.format].structures.includes(P.structure)) P.structure = FORMATS[P.format].structures[0]; save(true); closeDlg(); setHeader(); setTab(DB.settings.tab); };
}
function textSizeDlg() {
  const show = () => { $('#fsv').textContent = (DB.settings.fs || 17) + ' px'; document.body.style.setProperty('--fs', (DB.settings.fs || 17) + 'px'); };
  dialog(`<h3>Script text size</h3><p class="mute small">For the comfortable phone view. "True page size" view always uses real page proportions.</p>
    <div class="row" style="justify-content:center;gap:16px;margin:14px 0"><button class="btn" data-fs="-1" aria-label="Smaller">A−</button><b id="fsv" style="font-size:20px;min-width:70px;text-align:center"></b><button class="btn" data-fs="1" aria-label="Bigger">A+</button></div>
    <div style="font-family:var(--mono);background:var(--paper);color:#222;border-radius:10px;padding:12px;font-size:var(--fs)">INT. KITCHEN - NIGHT<br><br>Rosa stares at the canoe.</div>`, [['Done', null]]);
  show(); $('#dlg').onclick = e => { const b = e.target.closest('[data-fs]'); if (!b) return; DB.settings.fs = clamp((DB.settings.fs || 17) + +b.dataset.fs, 12, 24); save(); show(); };
}
function helpDlg() {
  dialog(`<h3>Writing in the script</h3><ul>
  <li><b>Enter</b> makes the next element: Scene Heading → Action, Character → Dialogue, Dialogue → Character.</li>
  <li><b>Enter on an empty line</b> steps out: an empty Character or Dialogue becomes Action; an empty Action becomes a Scene Heading.</li>
  <li><b>Tab</b> changes the current line: Action → Character → Transition → Scene Heading. In dialogue, Tab toggles a Parenthetical.</li>
  <li><b>Ctrl + 1–9</b> sets an element directly (1 Scene, 2 Action, 3 Character, 4 Parenthetical, 5 Dialogue, 6 Transition, 7 Shot, 8 Act, 9 Note).</li>
  <li>Type <b>int.</b> or <b>ext.</b> at the start of a line and it becomes a Scene Heading. Type <b>(</b> under a character for a Parenthetical.</li>
  <li>On a phone, the bar above the keyboard switches elements and suggests characters, locations and times. In a dialogue exchange, the first suggestion is whoever spoke before.</li>
  <li>Paste a whole script and it's formatted automatically.</li>
  <li><b>Notes</b> are yellow and never printed.</li></ul>`);
}
function aboutDlg() { dialog('<h3>Writers Room</h3><p>A screenwriting app for features, shorts and TV episodes, from logline to final draft. Your work stays on this device: save a backup now and then from the menu.</p>'); }

/* ---------- sample project ---------- */
function addSample() {
  const p = newProject('The Picketts', 'anim', 'anim'); p.sample = true;
  p.titlePage.episode = 'Yard Sale of the Century'; p.titlePage.writtenBy = 'You';
  const S = [['b', 'COLD OPEN'], ['h', 'EXT. PICKETT HOUSE - DAY'], ['a', 'A split-level house with one shutter hanging on by faith. A sign on the lawn: "YARD SALE. EVERYTHING MUST GO. ESPECIALLY THE CANOE."'],
  ['a', 'DALE PICKETT (40s), a big man in a small polo, stands beside a canoe with a price tag that reads "$4,000 (FIRM)."'], ['c', 'Dale'], ['d', 'Ten years I\'ve been waiting for the right buyer, Rosa.'],
  ['a', 'ROSA PICKETT (40s), sharp, tired, holding a coffee mug that says "WORLD\'S OKAYEST MOM," doesn\'t look up from her phone.'], ['c', 'Rosa'], ['d', 'You bought it at a gas station.'], ['c', 'Dale'], ['p', 'wounded'], ['d', 'A gas station with a LAKE behind it.'],
  ['t', 'SMASH CUT TO:'], ['b', 'ACT ONE'], ['h', 'INT. PICKETT KITCHEN - MORNING'], ['a', 'MAYA PICKETT (14), deadpan, eats cereal with a fork. Her brother GUS (9) wears swim goggles for no reason anyone will ever learn.'],
  ['c', 'Maya'], ['d', 'Dad says if the canoe sells, we\'re going to Hawaii.'], ['c', 'Gus'], ['d', 'Is Hawaii the one with the volcanos or the one with the Applebee\'s?'], ['c', 'Maya'], ['d', 'Both, Gus. It\'s America.'],
  ['n', 'Plant the hamster here so the tag pays off.'], ['h', 'EXT. PICKETT LAWN - CONTINUOUS'], ['a', 'Dale greets the first customer: MR. FENWICK (70s), who has clearly come for the free lemonade.']];
  p.blocks = S.map(([t, x]) => ({ id: uid(), t, x }));
  p.bible = { logline: 'When Dale prices his beloved gas-station canoe at $4,000, the whole neighborhood gets dragged into a bidding war he started by lying, while Maya secretly sells the family\'s stuff to fund her own escape.', genre: 'Animated family comedy. Absurd, quick, sweet underneath.', theme: 'What we hold on to says who we are.', astory: 'Dale tries to sell the canoe and lies about its history to drive the price up.', bstory: 'Maya runs a secret side sale of everyone else\'s things.', cstory: 'Gus will not explain the goggles.' };
  p.beats = { cold: { s0: 'Dale and the $4,000 canoe. Rosa\'s "you bought it at a gas station."' }, asetup: { s0: 'Dale announces the canoe money is going to Hawaii.' }, bsetup: { s1: 'Maya starts pricing Rosa\'s things behind her back.' } };
  p.chars = { DALE: { role: 'Protagonist', want: 'Sell the canoe for a fortune.', need: 'Admit the canoe was never about money.', voice: 'Grand speeches about small things.' }, ROSA: { role: 'Family member' }, MAYA: { role: 'Deuteragonist' } };
  p.blocks.forEach(b => { if (b.t === 'h' && b.x.startsWith('INT. PICKETT KITCHEN')) p.sceneMeta[b.id] = { beat: 'asetup', syn: 'Maya and Gus on Hawaii. Plant the hamster.', color: '#7fb2ff' }; if (b.t === 'h' && b.x.startsWith('EXT. PICKETT HOUSE')) p.sceneMeta[b.id] = { beat: 'cold', syn: 'Dale\'s canoe pitch.', color: '#ffcf5c' }; });
  save(true);
}

/* ---------- start ---------- */
function init() {
  load();
  if (!DB.projects.length && !DB.settings.seeded) { addSample(); DB.settings.seeded = true; save(true); }
  purgeTrash(); applyLook(); bindEditor(); bindPlayer(); bindGestures(); syncDot();
  let wasWide = wide(); addEventListener('resize', () => { if (wide() !== wasWide) { wasWide = wide(); if (P && DB.settings.tab === 'script' && !document.body.classList.contains('typing')) renderScript(); } });
  $('#tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) setTab(b.dataset.tab); };
  $('#back').onclick = closeProject;
  $('#menuBtn').onclick = projectMenu;
  $('#findBtn').onclick = searchDlg; $('#findBtn').hidden = false; $('#focusExit').onclick = exitFocus;
  $('#scrim').onclick = () => closeDlg(null);
  $('#fab').onclick = writeAtEnd;
  // text boxes grow as you type
  document.addEventListener('input', e => { if (e.target.tagName === 'TEXTAREA') grow(e.target); });
  // swipe left / right to move between tabs (not in the script, where you select text)
  let sx = 0, sy = 0, st = 0, ok = false;
  $('#main').addEventListener('touchstart', e => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; st = Date.now(); ok = P && DB.settings.tab !== 'script' && !e.target.closest('textarea,input,select,.segs,.timeline,.rowx'); }, { passive: true });
  $('#main').addEventListener('touchend', e => {
    if (!ok) return; const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dx) < 70 || Math.abs(dy) > 45 || Date.now() - st > 600) return;
    const order = Object.keys(TABS), k = order.indexOf(DB.settings.tab), n = order[k + (dx < 0 ? 1 : -1)]; if (n) setTab(n);
  }, { passive: true });
  // swipe a bottom sheet down to close it
  let dy0 = null;
  $('#dlg').addEventListener('touchstart', e => { dy0 = $('#dlg').scrollTop <= 0 && e.touches[0].clientY - $('#dlg').getBoundingClientRect().top < 60 ? e.touches[0].clientY : null; }, { passive: true });
  $('#dlg').addEventListener('touchend', e => { if (dy0 != null && e.changedTouches[0].clientY - dy0 > 70) closeDlg(null); dy0 = null; }, { passive: true });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#dlg').hidden) closeDlg(null); if ((e.ctrlKey || e.metaKey) && e.key === 'f' && P) { e.preventDefault(); findDialog(); } if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); searchDlg(); } if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); flush(); toast('Saved'); } });
  // keep the element bar above the on-screen keyboard
  if (window.visualViewport) { const fit = () => { const kb = $('#kb'); const off = innerHeight - visualViewport.height - visualViewport.offsetTop; kb.style.bottom = Math.max(0, off) + 'px'; }; visualViewport.addEventListener('resize', fit); visualViewport.addEventListener('scroll', fit); }
  // phone back button (Android): close dialogs, leave the editor, then go to the library
  history.pushState({ wr: 1 }, '');
  addEventListener('popstate', () => { if (READ.on) stopRead(); else if (document.body.classList.contains('focus') && $('#dlg').hidden) exitFocus(); else if (!$('#dlg').hidden) closeDlg(null); else if (document.body.classList.contains('typing')) { document.activeElement && document.activeElement.blur(); document.body.classList.remove('typing'); } else if (P || SH) closeProject(); else { history.back(); return; } history.pushState({ wr: 1 }, ''); });
  if (DB.settings.open && DB.projects.some(p => p.id === DB.settings.open)) openProject(DB.settings.open);
  else if (DB.settings.show && (DB.shows || []).some(s => s.id === DB.settings.show)) openShow(DB.settings.show);
  else renderLib();
  Sync.run(); setTimeout(autoBackup, 3000);
}
init();
