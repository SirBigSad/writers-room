/* Writers Room — planning tools: Outline (beat board), Scenes (index cards), Cast, Bible. */

/* ---------- Outline ---------- */
const OPEN_BEATS = new Set();
function renderOutline() {
  const S = struct(), F = fmt(), L = layout(), sc = scenes();
  const target = P.target || F.target, pages = L.pages;
  const nStories = S.stories.length;
  const filled = S.beats.filter(([id]) => { const n = P.beats[id] || {}; return S.stories.some((_, k) => (n['s' + k] || '').trim()); }).length;
  const firstOpen = (S.beats.find(([id]) => !S.stories.some((_, k) => ((P.beats[id] || {})['s' + k] || '').trim())) || S.beats[0])[0];
  const sceneBeat = {}; sc.forEach(s => { if (s.meta.beat) (sceneBeat[s.meta.beat] = sceneBeat[s.meta.beat] || []).push(s); });
  $('#vOutline').innerHTML = `<div class="wrap">
  <div class="row"><h1 class="grow" style="margin:0">Outline</h1><button class="btn sm" id="chStruct">${esc(S.name)} ▾</button></div>
  <p class="mute">Plan every beat before (or while) you write. Tap a beat to open it. Link scenes to beats on the Scenes tab.</p>
  <div class="row" style="margin-bottom:10px"><button class="btn sm" id="openAll">Open all</button><button class="btn sm" id="closeAll">Close all</button>${fmt().kind === 'tv' ? '<button class="btn sm" id="ideaBtn">Episode ideas</button>' : ''}</div>
  <div class="card">
    <div class="row"><b class="grow">${filled} of ${S.beats.length} beats planned</b><span class="mute small">${pages.toFixed(1)} of ~${target} pages</span></div>
    <div class="meter" style="margin-top:8px"><i style="width:${Math.round(filled / S.beats.length * 100)}%"></i></div>
    <div class="timeline" aria-label="Where beats land">${S.beats.map(([id, n, at]) => `<div class="tk ${(P.beats[id] || {}).done ? 'done' : ''}" style="left:${at * 100}%" title="${esc(n)}"></div>`).join('')}
      ${sc.map(s => `<div class="sc" style="left:${clamp((s.page - 1) / target * 100, 0, 100)}%;width:${Math.max(.6, s.len / target * 100)}%"></div>`).join('')}
      <div class="now" style="left:${clamp(pages / target * 100, 0, 100)}%"></div></div>
    <p class="small mute" style="margin:0">Blue ticks: where each beat should land. Red: your written scenes. Red line: where your draft ends now.</p>
  </div>
  ${S.beats.map(([id, name, at, desc, q]) => {
    const n = P.beats[id] || {}; const pg = Math.max(1, Math.round(at * target));
    const linked = sceneBeat[id] || [];
    const pv = S.stories.map((st, k) => (n['s' + k] || '').trim()).filter(Boolean).join(' · ');
    const open = OPEN_BEATS.has(id) || (!OPEN_BEATS.size && id === firstOpen);
    return `<div class="card beat ${n.done ? 'done' : ''} ${open ? 'open' : ''}" data-beat="${id}">
      <div class="hd" data-tog="${id}"><b>${esc(name)}</b><span class="pgt">~p.${pg}${linked.length ? ' · ' + linked.length + ' sc' : ''}</span><span class="chev">›</span></div>
      <div class="pv">${pv ? esc(pv) : '<i>Not planned yet</i>'}</div>
      <div class="body">
      <p class="small mute" style="margin:4px 0">${esc(desc)}</p>
      <div class="q">${esc(q)}</div>
      <div class="stories">${S.stories.map((st, k) => `<div><label>${esc(st)}</label><textarea class="in" data-bk="${id}" data-s="${k}" placeholder="${k ? 'Optional' : 'What happens here?'}">${esc(n['s' + k] || '')}</textarea></div>`).join('')}</div>
      <div class="row" style="margin-top:8px">${linked.length ? `<div class="linked grow">${linked.map(s => `<button class="chip" data-goto="${s.id}">${s.n}. ${esc(s.heading.slice(0, 32))} · p.${s.page}</button>`).join('')}</div>` : '<span class="grow small mute">No scenes linked yet</span>'}
      <label class="chip"><input type="checkbox" data-done="${id}" ${n.done ? 'checked' : ''}> Done</label></div>
    </div></div>`;
  }).join('')}
  </div>`;
  const v = $('#vOutline');
  v.oninput = e => { const t = e.target; if (t.dataset.bk) { const n = P.beats[t.dataset.bk] = P.beats[t.dataset.bk] || {}; n['s' + t.dataset.s] = t.value; save(); } };
  v.onchange = e => { const t = e.target; if (t.dataset.done) { const n = P.beats[t.dataset.done] = P.beats[t.dataset.done] || {}; n.done = t.checked; save(); renderOutline(); } };
  v.onclick = e => {
    const g = e.target.closest('[data-goto]'); if (g) return gotoBlock(g.dataset.goto);
    const t = e.target.closest('[data-tog]'); if (t) { const c = t.closest('.beat'); const on = c.classList.toggle('open'); if (!OPEN_BEATS.size) OPEN_BEATS.add('_'); on ? OPEN_BEATS.add(t.dataset.tog) : OPEN_BEATS.delete(t.dataset.tog); if (on) growAll(c); }
  };
  $('#chStruct').onclick = chooseStructure;
  if ($('#ideaBtn')) $('#ideaBtn').onclick = () => ideaDlg(x => { const st = struct(); const ids = st.beats.map(b => b[0]); const a = ids.includes('asetup') ? 'asetup' : ids[1], bb = ids.includes('bsetup') ? 'bsetup' : ids[2]; (P.beats[a] = P.beats[a] || {}).s0 = x.a; (P.beats[bb] = P.beats[bb] || {}).s1 = x.b; if (!P.bible.logline) P.bible.logline = x.a; save(); renderOutline(); toast('Added to your outline'); });
  $('#openAll').onclick = () => { S.beats.forEach(([id]) => OPEN_BEATS.add(id)); renderOutline(); };
  $('#closeAll').onclick = () => { OPEN_BEATS.clear(); OPEN_BEATS.add('_'); renderOutline(); };
}
function chooseStructure() {
  const opts = fmt().structures.concat(Object.keys(STRUCTURES).filter(k => !fmt().structures.includes(k)));
  dialog(`<h3>Story structure</h3><p class="mute small">Switching keeps your notes for any beat the structures share.</p><div class="fmt">${opts.map(k => `<button data-st="${k}" class="${P.structure === k ? 'on' : ''}"><b>${esc(STRUCTURES[k].name)}</b><span class="small mute">${STRUCTURES[k].beats.length} beats${fmt().structures.includes(k) ? ' · suits this format' : ''}</span></button>`).join('')}</div>`, [['Close', null]]);
  $('#dlg').onclick = e => { const b = e.target.closest('[data-st]'); if (!b) return; P.structure = b.dataset.st; save(); closeDlg(); $('#dlg').onclick = null; renderOutline(); };
}

/* ---------- Scenes ---------- */
const CARD_COLORS = ['#7fb2ff', '#ff5d4d', '#6fd3a0', '#ffcf5c', '#c49bff', '#ff9ad5'];
function renderScenes() {
  const seg = renderScenes.seg || 'cards';
  if (seg !== 'cards') {
    $('#vScenes').innerHTML = `<div class="wrap"><div class="row"><h1 class="grow" style="margin:0">Scenes</h1><button class="btn sm" id="goProd">Production</button></div>${sceneSegs(seg)}${seg === 'tl' ? timelineHTML() : locationsHTML()}</div>`;
    const v = $('#vScenes'); growAll(v); hydrateImgs(v); if (seg === 'tl') bindTimeline();
    $('#goProd').onclick = () => setTab('prod');
    v.onclick = e => { const s = e.target.closest('[data-sseg2]'); if (s) { renderScenes.seg = s.dataset.sseg2; renderScenes(); return; } const d = e.target.closest('[data-sd]'); if (d) return sceneDetails(d.dataset.sd); const g = e.target.closest('[data-goto]'); if (g) return gotoBlock(g.dataset.goto); const li = e.target.closest('[data-locimg]'); if (li) setLocImg(li.dataset.locimg); };
    v.oninput = e => { const t = e.target; if (t.dataset.loc) { P.locs = P.locs || {}; (P.locs[t.dataset.loc] = P.locs[t.dataset.loc] || {})[t.dataset.k] = t.value; save(); } };
    v.onchange = null; return;
  }
  const sc = scenes(), S = struct(), nums = sceneNums();
  const q = (renderScenes.q || '').toUpperCase();
  let lastAct = null;
  const list = sc.filter(s => !q || s.heading.includes(q) || [...s.chars].some(c => c.includes(q)) || (s.meta.syn || '').toUpperCase().includes(q));
  $('#vScenes').innerHTML = `<div class="wrap">
    <div class="row"><h1 class="grow" style="margin:0">Scenes</h1><button class="btn sm" id="goProd">Production</button><button class="btn sm pri" id="addScene">+ Scene</button></div>
    ${sceneSegs('cards')}
    <p class="mute">Your script as index cards. Drag a card by its ⠿ handle to move the whole scene. Tap Details for its story line, goal and mood.</p>
    <input class="in" id="scq" placeholder="Search scenes, characters, summaries" value="${esc(renderScenes.q || '')}" style="margin-bottom:12px">
    ${sc.length ? '' : emptyState('scene', 'No scenes yet', 'Every scene heading you write (INT. KITCHEN - NIGHT) becomes a card here.', ['+ Scene', 'id="addScene2"'])}
    <div class="cards">${list.map(s => {
      const hd = s.act && s.act !== lastAct ? `<div class="secthd">${esc(s.act)}</div>` : ''; lastAct = s.act;
      const who = [...new Set([...s.chars, ...s.mentions])];
      return hd + `<div class="scard" style="--c:${s.meta.color || '#cfc9bc'}" data-sid="${s.id}" data-n="${s.n - 1}">
        ${q ? '' : '<span class="grip" aria-label="Drag to move">⠿</span>'}<span class="num">${esc(nums[s.id])}</span><div class="sh">${esc(s.heading)}</div>
        <div class="meta">p.${s.page} · ${fmtPages(s.len)} pg${s.meta.beat && S.beats.find(b => b[0] === s.meta.beat) ? ' · ' + esc(S.beats.find(b => b[0] === s.meta.beat)[1]) : ''}</div>
        ${who.length ? `<div class="chips">${who.slice(0, 6).map(n => `<span>${esc(n)}</span>`).join('')}</div>` : ''}
        <textarea data-syn="${s.id}" placeholder="What happens? What changes?">${esc(s.meta.syn || '')}</textarea>
        <div class="acts"><button data-go="${s.id}">Open</button><button data-mv="${s.id}" data-d="-1" aria-label="Move earlier">↑</button><button data-mv="${s.id}" data-d="1" aria-label="Move later">↓</button>
        <select data-beat="${s.id}" aria-label="Beat"><option value="">Beat…</option>${S.beats.map(([id, n]) => `<option value="${id}" ${s.meta.beat === id ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
        <button data-col="${s.id}" aria-label="Colour">●</button><button data-det="${s.id}">Details${s.meta.goal || s.meta.story ? ' ✓' : ''}</button></div>
      </div>`;
    }).join('')}</div></div>`;
  const v = $('#vScenes');
  $('#scq').oninput = e => { renderScenes.q = e.target.value; const pos = e.target.selectionStart; renderScenes(); const n = $('#scq'); n.focus(); n.setSelectionRange(pos, pos); };
  v.oninput = e => { const t = e.target; if (t.dataset.syn) { meta(t.dataset.syn).syn = t.value; save(); } };
  v.onchange = e => { const t = e.target; if (t.dataset.beat) { meta(t.dataset.beat).beat = t.value; save(); renderScenes(); } };
  v.onclick = e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.go) gotoBlock(t.dataset.go);
    else if (t.dataset.mv) moveScene(t.dataset.mv, +t.dataset.d);
    else if (t.dataset.col) pickColor(t.dataset.col);
    else if (t.dataset.det) sceneDetails(t.dataset.det);
    else if (t.dataset.sseg2) { renderScenes.seg = t.dataset.sseg2; renderScenes(); }
  };
  $('#goProd').onclick = () => setTab('prod'); if ($('#addScene2')) $('#addScene2').onclick = () => $('#addScene').click();
  if (!q) makeSortable($('#vScenes .cards'), '.scard', '.grip', (from, to) => { moveSceneTo(from, to); renderScenes(); toast('Scene moved'); });
  $('#addScene').onclick = () => { const b = { id: uid(), t: 'h', x: '' }; P.blocks.push(b, { id: uid(), t: 'a', x: '' }); save(); pendingFocus = [b.id, 0]; setTab('script'); };
}
const sceneSegs = seg => `<div class="segs" style="margin-top:12px">${[['cards', 'Cards'], ['tl', 'Timeline'], ['locs', 'Locations']].map(([k, l]) => `<button data-sseg2="${k}" class="${seg === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
const meta = id => P.sceneMeta[id] = P.sceneMeta[id] || {};
function pickColor(id) {
  dialog(`<h3>Card colour</h3><div class="dots" style="margin-top:10px">${CARD_COLORS.map(c => `<button style="--c:${c}" data-c="${c}" class="${meta(id).color === c ? 'on' : ''}" aria-label="colour"></button>`).join('')}<button style="--c:#cfc9bc" data-c="" aria-label="none"></button></div>`, [['Close', null]]);
  $('#dlg').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; meta(id).color = b.dataset.c; save(); closeDlg(); $('#dlg').onclick = null; renderScenes(); };
}
/* moves a scene (heading through the line before the next heading or act label) */
function moveScene(id, d) {
  const sc = scenes(), k = sc.findIndex(s => s.id === id), other = sc[k + d]; if (!other) return;
  const range = s => { const i = s.i; let j = i + 1; while (j < P.blocks.length && P.blocks[j].t !== 'h' && P.blocks[j].t !== 'b') j++; return [i, j]; };
  const [a1, a2] = range(sc[k]); const chunk = P.blocks.splice(a1, a2 - a1);
  let [b1, b2] = range(other.i > a1 ? { i: other.i - chunk.length } : other);
  const at = d > 0 ? b2 : b1;
  P.blocks.splice(at, 0, ...chunk); save(); renderScenes();
}

/* ---------- Cast ---------- */
function renderCast() {
  const castSegs = seg => `<div class="segs" style="margin-top:12px">${[['list', 'List'], ['map', 'Map'], ['voice', 'Voice check']].map(([k, l]) => `<button data-cseg="${k}" class="${seg === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  if (renderCast.seg === 'map' || renderCast.seg === 'voice') {
    const vc = renderCast.seg === 'voice';
    $('#vCast').innerHTML = `<div class="wrap"><h1 style="margin:0">Cast</h1>${castSegs(renderCast.seg)}${vc ? voiceHTML() : castMapHTML()}</div>`;
    $('#vCast').onclick = e => { const s = e.target.closest('[data-cseg]'); if (s) { renderCast.seg = s.dataset.cseg; renderCast(); return; } const g = e.target.closest('[data-goto]'); if (g) return gotoBlock(g.dataset.goto); if (e.target.id === 'guess') guessWho(); };
    if (vc) { $('#vcSel').onchange = e => { renderCast.voice = e.target.value; renderCast(); }; } else bindMap();
    return;
  }
  const C = cast(), list = Object.values(C).sort((a, z) => z.words - a.words || a.name.localeCompare(z.name));
  const max = Math.max(1, ...list.map(c => c.words)), sc = scenes();
  $('#vCast').innerHTML = `<div class="wrap">
    <div class="row"><h1 class="grow" style="margin:0">Cast</h1><button class="btn sm pri" id="addChar">+ Character</button></div>
    ${castSegs('list')}
    <p class="mute">Everyone who speaks shows up here automatically. Give the main ones a profile: what they want, what they need, and how they talk.</p>
    ${list.length ? '' : emptyState('cast', 'No characters yet', 'Anyone who speaks in the script shows up here by themselves. You can also add someone now and plan them first.')}
    <div class="cast">${list.map(c => { const pr = P.chars[c.name] || {}; return `<button class="who" data-ch="${esc(c.name)}">
      <span class="av" style="background:${colorFor(c.name)}">${esc(c.name[0] || '?')}</span>
      <span class="grow"><b>${esc(c.name)}</b><span class="small mute">${esc(pr.role || 'No role yet')} · ${c.speeches} speeches · ${c.scenes.size}/${sc.length} scenes</span><span class="bar"><i style="width:${c.words / max * 100}%"></i></span></span></button>`; }).join('')}</div></div>`;
  $('#vCast').onclick = e => { const s = e.target.closest('[data-cseg]'); if (s) { renderCast.seg = s.dataset.cseg; renderCast(); return; } const b = e.target.closest('[data-ch]'); if (b) editChar(b.dataset.ch); };
  $('#addChar').onclick = () => dialog(`<h3>New character</h3><label class="f">Name</label><input class="in" id="nc" autocapitalize="characters">
    <label class="f">Start from a type <span>Fills in a starting want, need, flaw and voice. Make it your own.</span></label><select class="in" id="nct"><option value="">Blank</option>${CHAR_TEMPLATES.filter(t => t[1] === 'all' || t[1] === fmt().kind).concat(CHAR_TEMPLATES.filter(t => t[1] !== 'all' && t[1] !== fmt().kind)).map(t => `<option value="${CHAR_TEMPLATES.indexOf(t)}">${esc(t[0])}</option>`).join('')}</select>`,
    [['Cancel', null, 'ghost'], ['Add', d => ({ n: cleanName($('#nc', d).value), t: $('#nct', d).value })]]).then(r => { if (!r || !r.n) return; P.chars[r.n] = Object.assign({}, r.t !== '' ? CHAR_TEMPLATES[+r.t][2] : {}, P.chars[r.n] || {}); save(); editChar(r.n); });
}
const CHAR_FIELDS = [
  ['role', 'Role', 'select'],
  ['age', 'Age', 'Use it in their introduction: JUNE (40s)'],
  ['desc', 'Introduction', 'How they\'re described the first time we meet them. Show who they are in one image.'],
  ['want', 'Want', 'The goal they consciously chase in this story.'],
  ['need', 'Need', 'What they actually lack. Usually the opposite of the want.'],
  ['flaw', 'Flaw / wound', 'The thing that makes this story hard for them in particular.'],
  ['arc', 'Arc', 'Who they are at the start → who they are at the end. (Sitcom leads may reset.)'],
  ['voice', 'Voice', 'How they talk: vocabulary, rhythm, what they never say.'],
  ['catch', 'Catchphrases and running bits', 'Repeating jokes or habits that belong to them.'],
  ['rel', 'Relationships', 'How they feel about the other characters.'],
  ['secret', 'Secret', 'What they hide, and from whom.']
];
function editChar(name) {
  const pr = P.chars[name] || {}, c = cast()[name] || { speeches: 0, words: 0, lines: 0, scenes: new Set() };
  const intro = c.firstId ? introOK(name, c.firstId) : null;
  dialog(`<div class="row"><span class="av" style="background:${colorFor(name)}">${esc(name[0])}</span><h2 class="grow" style="margin:0">${esc(name)}</h2></div>
    <div class="stats"><div><b>${c.speeches}</b><small>speeches</small></div><div><b>${c.words}</b><small>words</small></div><div><b>${c.scenes.size}</b><small>scenes</small></div><div><b>${c.first ? 'p.' + c.first : '–'}</b><small>first line</small></div></div>
    ${intro === false ? `<p class="small" style="color:var(--gold)">${esc(name)} speaks before being introduced in action. Add a line like "${esc(name)} (30s), ..." where we first see them.</p>` : ''}
    ${CHAR_FIELDS.map(([k, l, h]) => h === 'select' ? `<label class="f">${l}</label><select class="in" data-cf="${k}"><option value="">Choose…</option>${ROLES.map(r => `<option ${pr[k] === r ? 'selected' : ''}>${r}</option>`).join('')}</select>`
      : `<label class="f">${l}<span>${esc(h)}</span></label>${k === 'age' ? `<input class="in" data-cf="${k}" value="${esc(pr[k] || '')}">` : `<textarea class="in" data-cf="${k}">${esc(pr[k] || '')}</textarea>`}`).join('')}
    ${c.firstId ? `<p style="margin-top:14px"><button class="btn sm" data-gofirst="${c.firstId}">Go to first line</button></p>` : ''}`,
    [['Delete profile', 'del', 'ghost'], ['Done', 'ok']]).then(r => {
      if (r === 'del') { const old = P.chars[name]; delete P.chars[name]; save(); renderCast(); toastUndo(`${name}'s profile deleted`, () => { P.chars[name] = old; save(); renderCast(); }); return; }
      renderCast();
    });
  const d = $('#dlg');
  d.oninput = d.onchange = e => { const t = e.target; if (t.dataset.cf) { P.chars[name] = P.chars[name] || {}; P.chars[name][t.dataset.cf] = t.value; save(); } };
  d.onclick = e => { const g = e.target.closest('[data-gofirst]'); if (g) { closeDlg(); d.onclick = d.oninput = d.onchange = null; gotoBlock(g.dataset.gofirst); } };
}
/* Has the character been introduced in caps in an action line before their first cue? */
function introOK(name, firstId) {
  const i = blockIndex(firstId), re = new RegExp('\\b' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b');
  for (let k = 0; k < i; k++) if (P.blocks[k].t === 'a' && re.test(P.blocks[k].x)) return true;
  return false;
}

/* ---------- Bible ---------- */
function bibleFields() {
  const tv = fmt().kind === 'tv';
  return [
    ['Pitch', [
      ['logline', 'Logline', 'When [inciting incident], a [flawed hero] must [goal] before [stakes].'],
      ['genre', 'Genre and tone', tv ? 'Animated family comedy, edgy, absurd, heartfelt underneath' : 'Dark comedy thriller, grounded, fast'],
      ['comps', 'Comparisons', tv ? '"Bob\'s Burgers meets The Office"' : '"Get Out meets Knives Out"'],
      ['theme', 'Theme', 'The question or truth the story explores. Family is who shows up.']
    ]],
    tv ? ['Show', [
      ['series', 'Series premise', 'What the show is every week. The engine that makes episodes.'],
      ['episode', 'This episode', 'Episode title and one-line summary.'],
      ['astory', 'A story', 'The lead\'s main problem this week.'],
      ['bstory', 'B story', 'A second character\'s smaller problem.'],
      ['cstory', 'C story / runner', 'A small recurring bit.'],
      ['gags', 'Running gags and callbacks', 'Jokes that repeat and pay off. Note where each appears.'],
      ['sets', 'Recurring locations', 'The kitchen, the bar, the school, the shop.']
    ]] : ['Story', [
      ['premise', 'Premise', 'The setup and the central conflict in a short paragraph.'],
      ['synopsis', 'Synopsis', 'Beginning, middle and end, including the ending.'],
      ['stakes', 'Stakes', 'What happens if the hero fails? Make it personal.'],
      ['opposition', 'Antagonist / opposition', 'Who or what stands in the way, and why they think they\'re right.']
    ]],
    ['World', [
      ['world', 'World and rules', 'Where and when. Any rules the audience must understand.'],
      ['research', 'Research', 'Facts, references, links.'],
      ['ideas', 'Ideas parking lot', 'Jokes, images, lines and scenes you haven\'t placed yet.']
    ]]
  ];
}
function renderBible() {
  const B = P.bible, tp = P.titlePage;
  const show = P.showId && (DB.shows || []).find(s => s.id === P.showId);
  $('#vBible').innerHTML = `<div class="wrap"><h1>Story bible</h1><p class="mute">Everything about the story that isn't the script. Saved as you type.</p>
  ${show ? `<button class="cont" id="toShow"><small>PART OF A SHOW</small><b>${esc(show.title)}</b><span class="small mute">Episode ${show.eps.findIndex(e => e.id === P.epId) + 1} · open the season planner</span></button>` : ''}
  <div class="card"><h3>Title page</h3>
    <label class="f">Title</label><input class="in" data-tp="title" value="${esc(P.title)}">
    ${fmt().kind === 'tv' ? `<label class="f">Episode title</label><input class="in" data-tp="episode" value="${esc(tp.episode || '')}">` : ''}
    <label class="f">Written by</label><input class="in" data-tp="writtenBy" value="${esc(tp.writtenBy)}">
    <label class="f">Based on <span>Optional</span></label><input class="in" data-tp="basedOn" value="${esc(tp.basedOn)}">
    <label class="f">Draft</label><input class="in" data-tp="draft" value="${esc(tp.draft)}">
    <label class="f">Contact <span>Shown bottom-left of the title page</span></label><textarea class="in" data-tp="contact">${esc(tp.contact)}</textarea>
    <label class="f">Target length in pages</label><input class="in" type="number" min="1" max="300" data-tp="target" value="${esc(P.target || fmt().target)}">
    <div id="tpDesign">${titleDesignHTML()}</div>
  </div>
  ${bibleFields().map(([h, fs]) => `<div class="card"><h3>${h}</h3>${fs.map(([k, l, ph]) => `<label class="f">${l}</label><textarea class="in" data-bb="${k}" placeholder="${esc(ph)}">${esc(B[k] || '')}</textarea>`).join('')}</div>`).join('')}
  <div id="moodP">${moodHTML(P)}</div>
  </div>`;
  bindTitleDesign($('#tpDesign')); bindMood($('#moodP'), P, renderBible, save);
  if ($('#toShow')) $('#toShow').onclick = () => openShow(P.showId);
  $('#vBible').oninput = e => {
    const t = e.target;
    if (t.dataset.bb) { P.bible[t.dataset.bb] = t.value; save(); }
    else if (t.dataset.tp) { const k = t.dataset.tp; if (k === 'title') { P.title = t.value; setHeader(); } else if (k === 'target') P.target = clamp(+t.value || fmt().target, 1, 300); else { P.titlePage[k] = t.value; if (k === 'episode') { setHeader(); const s = P.showId && (DB.shows || []).find(x => x.id === P.showId), ep = s && s.eps.find(e => e.id === P.epId); if (ep) { ep.title = t.value; s.updated = Date.now(); } } } save(); }
  };
}
