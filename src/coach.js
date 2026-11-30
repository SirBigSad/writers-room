/* Writers Room — the Coach: a script checkup that reads your pages like a script reader would, plus craft guides. */

function checkup() {
  const F = fmt(), S = struct(), L = layout(), sc = scenes(), C = cast(), out = [];
  const add = (lvl, title, body, id, weight = 0) => out.push({ lvl, title, body, id, weight });
  const pages = L.pages, target = P.target || F.target, [lo, hi] = F.pages, tv = F.kind === 'tv';
  const B = P.blocks;
  if (!sc.length) { add('w', 'No scenes yet', 'Start with a scene heading like INT. KITCHEN - NIGHT. Use the Outline tab to plan first if you like.', null, 10); return out; }

  // length
  if (pages > hi) add('w', `Running long: ${pages.toFixed(1)} pages`, `${F.name} drafts usually land between ${lo} and ${hi} pages. Look for scenes that repeat information, and trim action lines.`, null, 8);
  else if (pages >= lo) add('g', `Length on target: ${pages.toFixed(1)} pages`, `Right in the ${lo}–${hi} page range for ${F.name.toLowerCase()}.`);
  else add('i', `${pages.toFixed(1)} of about ${target} pages`, `Keep going. Roughly ${Math.max(0, Math.round(target - pages))} pages to a full draft.`);

  // scene headings
  const badH = B.filter(b => b.t === 'h' && b.x.trim() && !isHeading(b.x));
  badH.slice(0, 3).forEach(b => add('w', 'Scene heading without INT. or EXT.', `"${U(b.x)}" should start with INT. (inside) or EXT. (outside).`, b.id, 3));
  const noTime = B.filter(b => b.t === 'h' && isHeading(b.x) && !/ - /.test(b.x));
  if (noTime.length) add('i', `${noTime.length} scene heading${noTime.length > 1 ? 's' : ''} without a time of day`, 'End scene headings with " - DAY", " - NIGHT" or " - CONTINUOUS" so the crew knows how to light it.', noTime[0].id, 1);
  const emptyH = B.filter(b => b.t === 'h' && !b.x.trim());
  if (emptyH.length) add('i', `${emptyH.length} empty scene heading${emptyH.length > 1 ? 's' : ''}`, 'Fill them in or delete them.', emptyH[0].id);

  // long scenes
  const maxLen = tv ? 3 : 4;
  sc.filter(s => s.len > maxLen).slice(0, 4).forEach(s => add('w', `Scene ${s.n} runs ${fmtPages(s.len)} pages`, `Long scenes need several turns to hold attention. Can you enter later, leave earlier, or split it? (${s.heading})`, s.id, 3));
  const flat = sc.filter(s => s.len > 1 && s.chars.size === 0);
  flat.slice(0, 2).forEach(s => add('i', `Scene ${s.n} has no dialogue for ${fmtPages(s.len)} pages`, 'Fine for action set pieces. Otherwise, check the pace.', s.id));

  // dense action
  const dense = B.filter(b => b.t === 'a' && wrapLines(b.x, 60) > 4);
  if (dense.length) add('w', `${dense.length} action paragraph${dense.length > 1 ? 's are' : ' is'} longer than 4 lines`, 'Readers skim big blocks. Break action into short paragraphs, each one a new image or beat.', dense[0].id, Math.min(6, dense.length));

  // monologues
  const mono = []; for (let i = 0; i < B.length; i++) if (B[i].t === 'd' && wrapLines(B[i].x, 35) > 8) mono.push(B[i]);
  if (mono.length) add('i', `${mono.length} speech${mono.length > 1 ? 'es run' : ' runs'} over 8 lines`, 'Long speeches can work if they build. Check that each one earns its length, or break it up with action or interruptions.', mono[0].id, 1);

  // parentheticals
  const cues = B.filter(b => b.t === 'c').length, pars = B.filter(b => b.t === 'p').length;
  if (cues > 8 && pars / cues > .25) add('w', `Parentheticals on ${Math.round(pars / cues * 100)}% of speeches`, 'Use them only when the line would be misread without one. Trust the dialogue and the actors.', B.find(b => b.t === 'p').id, 3);

  // camera talk and weak verbs
  const cam = B.filter(b => (b.t === 'a' || b.t === 's') && CAMERA_WORDS.test(b.x));
  if (cam.length > 3) add('w', `${cam.length} lines direct the camera`, '"We see", "ANGLE ON" and "CAMERA PANS" read as directing on the page. Describe what happens instead, unless the shot itself is the joke.', cam[0].id, 2);
  const weak = B.filter(b => b.t === 'a' && WEAK_VERBS.test(b.x));
  if (weak.length > 2) add('i', `"Begins to" / "starts to" used ${weak.length} times`, 'Characters on screen just do things. "She starts to run" → "She runs."', weak[0].id, 1);

  // transitions
  const cuts = B.filter(b => b.t === 't' && /^CUT TO:/.test(U(b.x))).length;
  if (cuts > 4 && cuts > sc.length / 3) add('i', `${cuts} CUT TO: transitions`, 'A new scene heading already implies a cut. Save transitions for when they mean something (SMASH CUT for a joke, MATCH CUT for an idea).', null, 1);

  // character introductions
  const unintro = Object.values(C).filter(c => c.firstId && c.speeches > 1 && !introOK(c.name, c.firstId));
  unintro.slice(0, 4).forEach(c => add('w', `${c.name} speaks before being introduced`, `The first time we see a character, put their name in CAPS in an action line with an age and a quick vivid description: "${c.name} (40s), ...".`, c.firstId, 2));

  // similar names
  const names = Object.keys(C).filter(n => C[n].speeches > 1);
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
    const a = names[i], b = names[j];
    if (a[0] === b[0] && (lev(a, b) <= 2 || (a.length > 3 && b.length > 3 && a.slice(0, 3) === b.slice(0, 3)))) add('i', `${a} and ${b} look alike on the page`, 'Readers mix up names that start the same. Consider renaming one so each has a different first letter and sound.', null, 1);
  }
  // one-line speakers
  const tiny = Object.values(C).filter(c => c.speeches === 1 && !/^(MAN|WOMAN|GUY|KID|COP|WAITER|NURSE|DOCTOR|VOICE|ALL|BOTH|EVERYONE|CROWD)/.test(c.name) && !/#?\d/.test(c.name));
  if (tiny.length > 3) add('i', `${tiny.length} named characters speak only once`, `Names make readers try to remember people. One-line roles can be WAITER or COP #2. (${tiny.slice(0, 4).map(c => c.name).join(', ')})`);

  // protagonist presence
  const prot = Object.keys(P.chars).filter(n => P.chars[n].role === 'Protagonist');
  prot.forEach(n => { const inN = sc.filter(s => s.chars.has(n) || s.mentions.has(n)).length; if (sc.length > 5 && inN / sc.length < .5) add('w', `${n} is in only ${inN} of ${sc.length} scenes`, 'Your protagonist should drive most scenes. If the story keeps leaving them, check whose story it really is.', null, 3); });
  if (!prot.length && Object.keys(C).length) add('i', 'No protagonist marked', 'Open the Cast tab and set a role for your lead so the Coach can track them.');

  // dialogue share
  const dl = B.filter(b => b.t === 'd').reduce((n, b) => n + (L.per[b.id] || {}).lines, 0), al = B.filter(b => b.t === 'a').reduce((n, b) => n + (L.per[b.id] || {}).lines, 0);
  if (dl + al > 100) { const share = dl / (dl + al); if (tv && share < .4) add('i', `Dialogue is ${Math.round(share * 100)}% of the page`, 'Half-hour comedy usually leans on dialogue. Check whether action lines are over-describing.'); }

  // TV structure
  if (tv) {
    const labels = B.filter(b => b.t === 'b').map(b => U(b.x));
    if (!labels.some(l => /^ACT /.test(l))) add('w', 'No act breaks marked', 'TV scripts mark each act (ACT ONE, ACT TWO...). Use the Act element.', null, 4);
    if ((F === FORMATS.anim || F === FORMATS.single || F === FORMATS.multi) && !labels.includes('COLD OPEN')) add('i', 'No cold open', 'Most half-hours open with a quick bit before the titles.');
    // act lengths
    const acts = []; let cur = null;
    B.forEach(b => { if (b.t === 'b' && !/^END OF/.test(U(b.x))) { cur = { name: U(b.x), lines: 0, id: b.id }; acts.push(cur); } else if (cur) cur.lines += (L.per[b.id] || {}).lines || 0; });
    const real = acts.filter(a => /^ACT /.test(a.name));
    if (real.length > 1 && pages > target * .7) { const avg = real.reduce((n, a) => n + a.lines, 0) / real.length; real.forEach(a => { if (a.lines > avg * 1.6) add('i', `${a.name} is much longer than your other acts`, `About ${fmtPages(a.lines / LINES_PER_PAGE)} pages vs ${fmtPages(avg / LINES_PER_PAGE)} on average. Acts should feel balanced.`, a.id, 1); }); }
  }
  // beat timing
  const sceneOf = {}; sc.forEach(s => { if (s.meta.beat) (sceneOf[s.meta.beat] = sceneOf[s.meta.beat] || []).push(s); });
  S.beats.forEach(([id, name, at]) => {
    const list = sceneOf[id]; if (!list || at === 0 || pages < target * .6) return;
    const pg = list[0].page, want = Math.max(1, Math.round(at * target)), off = pg - want;
    if (Math.abs(off) > Math.max(3, target * .1)) add('w', `${name} lands on p.${pg}`, `It usually lands around p.${want} for a ${target}-page script. ${off > 0 ? 'Everything before it may be taking too long.' : 'You may be rushing the setup.'}`, list[0].id, 3);
  });
  const missing = S.beats.filter(([id]) => !(P.beats[id] && Object.keys(P.beats[id]).some(k => k[0] === 's' && P.beats[id][k].trim())));
  if (missing.length && missing.length < S.beats.length) add('i', `${missing.length} beats not planned yet`, `Next up: ${missing.slice(0, 3).map(b => b[1]).join(', ')}. Plan them in the Outline tab.`);
  else if (missing.length === S.beats.length) add('i', 'Outline is empty', 'Even a few words per beat in the Outline tab makes writing much faster.');
  // setups, comedy density, scene turns
  (P.setups || []).filter(s => !s.payoff).slice(0, 4).forEach(s => add('w', `Setup never pays off: ${s.name}`, 'Pay it off later in the script, or cut the setup so the audience isn\'t left waiting.', s.setup, 3));
  (P.setups || []).filter(s => s.payoff && blockIndex(s.payoff) < blockIndex(s.setup)).forEach(s => add('w', `Payoff comes before its setup: ${s.name}`, 'Move the setup earlier so the payoff lands.', s.payoff, 2));
  if (tv && B.some(b => b.tag) && pages >= 5) { const per = {}; B.forEach(b => { if (b.tag) { const pg = (L.per[b.id] || {}).page; per[pg] = (per[pg] || 0) + 1; } }); let run = 0, worst = 0; for (let i = 1; i <= Math.ceil(pages); i++) { run = per[i] ? 0 : run + 1; worst = Math.max(worst, run); } if (worst >= 3) add('w', `${worst} pages in a row with no tagged laughs`, 'See Coach › Comedy for where. A punch-up pass usually belongs there.', null, 3); }
  const noTurn = sc.filter(s => s.meta.goal && !(s.meta.change || '').trim());
  if (noTurn.length) add('i', `${noTurn.length} scene${noTurn.length > 1 ? 's have' : ' has'} a goal but nothing changes`, 'Every scene should end somewhere different from where it started. Fill in "What changes" in the scene details.', noTurn[0].id, 1);
  const cms = (P.comments || []).filter(c => !c.done);
  if (cms.length) add('i', `${cms.length} open note${cms.length > 1 ? 's' : ''}`, 'Menu › Notes to work through them.', cms[0].block);
  // logline
  if (!(P.bible.logline || '').trim()) add('i', 'No logline yet', 'Write your story in one sentence in the Bible tab. If you can\'t, the story may not be clear yet.');
  return out;
}
function lev(a, b) { const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i]); for (let j = 1; j <= n; j++) d[0][j] = j; for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; }

function renderCoach() {
  const seg = renderCoach.seg || 'check', tv = fmt().kind === 'tv';
  let body = '';
  if (seg === 'check') {
    const list = checkup(), lost = list.reduce((n, x) => n + x.weight, 0), score = clamp(100 - lost * 2, 0, 100);
    const col = score >= 80 ? 'var(--green)' : score >= 55 ? 'var(--gold)' : 'var(--red)';
    const order = { w: 0, i: 1, g: 2 }; list.sort((a, z) => order[a.lvl] - order[z.lvl] || z.weight - a.weight);
    body = `<div class="card score"><div class="ring" style="--v:${score};--c:${col}"><b>${score}</b></div><div><h3 style="margin:0 0 4px">Script checkup</h3><p class="mute small" style="margin:0">Reads your pages the way a script reader would: format, pace, structure and craft. Red items cost points.</p></div></div>
    <div class="card">${list.map(x => `<div class="iss"><span class="dot ${x.lvl}"></span><div class="tx"><b>${esc(x.title)}</b><span class="small mute">${esc(x.body)}</span></div>${x.id ? `<button class="btn sm" data-goto="${x.id}">Show</button>` : ''}</div>`).join('') || '<p>No issues found.</p>'}</div>`;
  } else if (seg === 'stats') body = statsHTML();
  else if (seg === 'comedy') body = comedyHTML();
  else if (seg === 'setups') body = setupsHTML();
  else if (seg === 'spell') body = spellHTML();
  else {
    const gs = GUIDES.filter(g => g[1] === 'all' || (g[1] === 'tv') === tv || g[1] === 'tv');
    body = gs.map(([t, tag, parts]) => `<details class="guide"><summary>${esc(t)}${tag === 'tv' ? ' <span class="chip">TV</span>' : ''}</summary><div class="gb">${parts.map(p => Array.isArray(p) ? `<ul>${p.map(li => `<li>${esc(li)}</li>`).join('')}</ul>` : `<p>${esc(p)}</p>`).join('')}</div></details>`).join('');
  }
  $('#vCoach').innerHTML = `<div class="wrap"><h1>Coach</h1>
    <div class="segs">${[['check', 'Checkup'], ['stats', 'Stats'], ['comedy', 'Comedy'], ['setups', 'Setups'], ['spell', 'Spelling'], ['guides', 'Guides']].map(([k, l]) => `<button data-seg="${k}" class="${seg === k ? 'on' : ''}">${l}</button>`).join('')}</div>${body}</div>`;
  $('#vCoach').onclick = e => {
    const s = e.target.closest('[data-seg]'); if (s) { renderCoach.seg = s.dataset.seg; renderCoach(); return; }
    const g = e.target.closest('[data-goto]'); if (g) return gotoBlock(g.dataset.goto);
    const sp = e.target.closest('[data-sp]'); if (sp) setupEdit(P.setups.find(x => x.id === sp.dataset.sp));
  };
  if (seg === 'spell') bindSpell($('#vCoach'));
}
function statsHTML() {
  const L = layout(), sc = scenes(), C = Object.values(cast()).sort((a, z) => z.words - a.words), B = P.blocks;
  const words = B.reduce((n, b) => n + (b.t === 'n' ? 0 : (b.x.match(/\S+/g) || []).length), 0);
  const ints = sc.filter(s => /^INT/.test(s.heading)).length, exts = sc.filter(s => /^EXT/.test(s.heading)).length;
  const nights = sc.filter(s => /NIGHT/.test(s.heading)).length;
  const locs = {}; sc.forEach(s => { const l = s.heading.replace(/^(INT\.\/EXT\.|INT\.|EXT\.|EST\.|I\/E\.?)\s*/, '').replace(/ - .*$/, ''); locs[l] = (locs[l] || 0) + 1; });
  const topLocs = Object.entries(locs).sort((a, z) => z[1] - a[1]).slice(0, 8);
  const totalW = C.reduce((n, c) => n + c.words, 0) || 1;
  const avgLen = sc.length ? L.pages / sc.length : 0;
  return `<div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(110px,1fr))">
    <div><b>${L.pages.toFixed(1)}</b><small>pages (~min)</small></div><div><b>${sc.length}</b><small>scenes</small></div><div><b>${words.toLocaleString()}</b><small>words</small></div><div><b>${fmtPages(avgLen)}</b><small>avg scene pg</small></div>
    <div><b>${ints}/${exts}</b><small>int / ext</small></div><div><b>${nights}</b><small>night scenes</small></div><div><b>${Object.keys(locs).length}</b><small>locations</small></div><div><b>${C.length}</b><small>speaking roles</small></div></div>
    <div class="card"><h3>Who talks most</h3>${C.slice(0, 10).map(c => `<div class="row small" style="margin:6px 0"><span style="width:38%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(c.name)}</span><span class="grow bar" style="margin:0"><i style="width:${c.words / totalW * 100}%;background:${colorFor(c.name)}"></i></span><span style="width:48px;text-align:right">${Math.round(c.words / totalW * 100)}%</span></div>`).join('') || '<p class="mute">No dialogue yet.</p>'}</div>
    <div class="card"><h3>Most used locations</h3>${topLocs.map(([l, n]) => `<div class="row small" style="margin:4px 0"><span class="grow">${esc(l || '(blank)')}</span><b>${n}</b></div>`).join('') || '<p class="mute">No scenes yet.</p>'}</div>
    ${historyHTML()}
    <div class="card"><h3>Scene lengths</h3><div style="display:flex;align-items:flex-end;gap:2px;height:90px">${sc.map(s => `<button data-goto="${s.id}" title="Scene ${s.n}: ${esc(s.heading)}" style="flex:1;min-width:3px;border:0;padding:0;border-radius:2px 2px 0 0;background:${s.len > (fmt().kind === 'tv' ? 3 : 4) ? 'var(--red)' : 'var(--blue)'};height:${clamp(s.len / 5 * 100, 4, 100)}%"></button>`).join('')}</div><p class="small mute" style="margin:6px 0 0">Each bar is a scene; red ones run long. Tap to open.</p></div>`;
}
