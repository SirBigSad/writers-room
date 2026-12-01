/* Writers Room — planning helpers: pictures, character templates, the episode idea generator,
   the location library, mood boards and script templates. */

/* ---------- pictures: kept in IndexedDB so they don't fill up the main save ---------- */
const IMG = {
  db: null, cache: {},
  open() { if (this.db) return Promise.resolve(this.db); return new Promise((res, rej) => { try { const r = indexedDB.open('writersroom-img', 1); r.onupgradeneeded = () => r.result.createObjectStore('img'); r.onsuccess = () => res(this.db = r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } }); },
  async put(data) { const id = 'i' + uid(); this.cache[id] = data; try { const db = await this.open(); await new Promise((res, rej) => { const t = db.transaction('img', 'readwrite'); t.objectStore('img').put(data, id); t.oncomplete = res; t.onerror = () => rej(t.error); }); } catch (e) { toast('Could not store the picture'); } return id; },
  async get(id) { if (!id) return null; if (this.cache[id]) return this.cache[id]; try { const db = await this.open(); const v = await new Promise(res => { const r = db.transaction('img').objectStore('img').get(id); r.onsuccess = () => res(r.result); r.onerror = () => res(null); }); if (v) this.cache[id] = v; return v; } catch (e) { return null; } },
  async put_(id, data) { this.cache[id] = data; try { const db = await this.open(); await new Promise((res, rej) => { const t = db.transaction('img', 'readwrite'); t.objectStore('img').put(data, id); t.oncomplete = res; t.onerror = () => rej(t.error); }); } catch (e) { } },
  async del(id) { delete this.cache[id]; try { const db = await this.open(); db.transaction('img', 'readwrite').objectStore('img').delete(id); } catch (e) { } }
};
/* pick a picture and shrink it to a JPEG so it stays small */
function pickImage(max = 1400) {
  return new Promise(res => {
    const f = $('#imgIn'); f.value = ''; f.onchange = () => {
      const file = f.files[0]; if (!file) return res(null);
      const r = new FileReader(); r.onload = () => { const im = new Image(); im.onload = () => { const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .8)); }; im.onerror = () => { toast('That picture could not be opened'); res(null); }; im.src = r.result; }; r.readAsDataURL(file);
    }; f.click();
  });
}
/* fill every <img data-img="id"> on screen from storage */
function hydrateImgs(root = document) { root.querySelectorAll('img[data-img]').forEach(async im => { const v = await IMG.get(im.dataset.img); if (v && v.startsWith('data:image/')) im.src = v; }); }

/* ---------- character templates ---------- */
const CHAR_TEMPLATES = [
  ['Lovable idiot dad', 'tv', { role: 'Protagonist', want: 'An easy win: money, respect, a nap.', need: 'To show up for his family without a scheme.', flaw: 'Impulsive, selfish, sure he\'s a genius.', voice: 'Big confident statements about things he knows nothing about.', catch: 'A signature exclamation, a weird obsession, a nemesis.' }],
  ['Exasperated sensible parent', 'tv', { role: 'Family member', want: 'One normal day.', need: 'To let go and enjoy the chaos sometimes.', flaw: 'Controlling, quietly resentful.', voice: 'Dry, short, sighs written into the line.', catch: 'A secret wild side that surfaces once a season.' }],
  ['Deadpan teen', 'tv', { role: 'Supporting', want: 'To be left alone and seen as an adult.', need: 'To admit she loves her family.', flaw: 'Hides everything behind sarcasm.', voice: 'Flat. Never more than one sentence. Undercuts everyone.', catch: 'Phone always out.' }],
  ['Chaos kid', 'tv', { role: 'Comic relief', want: 'Whatever just popped into their head.', need: 'Rarely changes: they\'re a joke engine.', flaw: 'No filter, no fear.', voice: 'Non sequiturs, strange facts, disturbing calm.', catch: 'A bizarre habit nobody explains.' }],
  ['Weird neighbour', 'tv', { role: 'Recurring guest', want: 'To be included.', need: 'Friendship.', flaw: 'Boundaries do not exist.', voice: 'Overshares, catchphrase entrance.', catch: 'Shows up at the worst moment.' }],
  ['Smug rival', 'tv', { role: 'Rival', want: 'To beat the lead at everything.', need: 'Respect he\'ll never admit he wants.', flaw: 'Vanity.', voice: 'Polished, passive-aggressive compliments.', catch: 'Always has the better version of whatever the lead has.' }],
  ['Reluctant hero', 'film', { role: 'Protagonist', want: 'To keep their small safe life.', need: 'To accept responsibility and risk.', flaw: 'Fear disguised as practicality.', voice: 'Jokes to deflect, plain speech under pressure.', catch: '' }],
  ['Wise mentor', 'film', { role: 'Mentor', want: 'To pass on what they know before it\'s too late.', need: 'To forgive their own past failure.', flaw: 'Secretive.', voice: 'Questions instead of answers, short parables.', catch: '' }],
  ['Antagonist who thinks they\'re the hero', 'film', { role: 'Antagonist', want: 'To fix the world their way.', need: 'Usually never learns: that\'s the tragedy.', flaw: 'Certainty.', voice: 'Calm, reasonable, terrifying.', catch: '' }],
  ['Loyal best friend', 'all', { role: 'Sidekick / best friend', want: 'For the hero to be okay.', need: 'Their own story and voice.', flaw: 'Puts themselves last.', voice: 'Honest, teasing, the audience\'s voice.', catch: '' }],
  ['Love interest with their own life', 'all', { role: 'Love interest', want: 'Something that has nothing to do with the hero.', need: 'Someone who sees them clearly.', flaw: 'Guarded after being hurt.', voice: 'Quick, challenges the hero.', catch: '' }],
  ['Con artist', 'all', { role: 'Supporting', want: 'One last big score.', need: 'To trust someone.', flaw: 'Can\'t stop lying, even when the truth would help.', voice: 'Charming, deflects with questions.', catch: '' }]
];

/* ---------- episode idea generator (no AI: classic shapes mixed with your cast and places) ---------- */
const IDEA_A = [
  '{A} tells a tiny lie to {B} and has to keep making it bigger until it\'s out of control',
  '{A} gets a new job at {P} and is terrible at it, but too proud to quit',
  '{A} finds out {B} has been secretly better at {A}\'s favourite thing',
  '{A} and {B} swap roles for a day to prove whose life is harder',
  '{A} becomes obsessed with winning a local contest at any cost',
  '{A} accidentally breaks something precious of {B}\'s and tries to replace it before they notice',
  '{A} decides to throw the perfect party at {P} and everything that can go wrong does',
  'a stranger who looks just like {A} shows up and everyone prefers them',
  '{A} gets famous on the internet for the most embarrassing reason',
  '{A} tries to get rich quick with a scheme only {A} believes in',
  '{A} has to keep a secret for {B} and is physically incapable of it',
  '{A} and {B} get trapped at {P} overnight and finally have it out',
  '{A} is sure {B} is hiding something terrible; it\'s something sweet, but {A} goes too far first',
  'a holiday at {P} becomes a disaster when {A} insists on doing it "the old way"',
  '{A} takes up a new hobby and becomes unbearable about it',
  '{A} has to babysit something (a pet, a kid, a valuable) and loses it',
  '{A} runs for a position nobody wants, against {B}',
  '{A} tries to impress someone from their past by pretending to have a perfect life',
  'a natural disaster (or a power outage) forces everyone together at {P}',
  '{A} learns a "life-changing" philosophy and applies it to everything'
];
const IDEA_B = [
  '{B} tries to break a bad habit and the whole family bets against them',
  '{B} starts a tiny business out of {P}',
  '{B} adopts a pet that is clearly evil',
  '{B} and {C} compete over something completely meaningless',
  '{B} becomes the reluctant star of a school or work project',
  '{B} discovers a hidden talent and immediately abuses it',
  '{B} gets a mysterious pen pal',
  '{B} tries to become cool and it backfires'
];
function showIdeaPool() {
  const people = SH ? showChars() : Object.values(cast()).sort((a, z) => z.words - a.words).map(c => c.name);
  const places = SH ? (SH.bible.sets || '').split(/[\n,]+/).map(s => s.trim()).filter(Boolean) : locations();
  return { people: people.length ? people : ['THE LEAD', 'THEIR PARTNER', 'THE KID'], places: places.length ? places : ['the house', 'work', 'the mall'] };
}
const pick = a => a[Math.floor(Math.random() * a.length)];
function makeIdea() {
  const { people, places } = showIdeaPool(), sh = people.slice().sort(() => Math.random() - .5);
  const fill = t => t.replace(/\{A\}/g, sh[0]).replace(/\{B\}/g, sh[1] || sh[0]).replace(/\{C\}/g, sh[2] || sh[0]).replace(/\{P\}/g, pick(places).toLowerCase());
  const fillB = t => t.replace(/\{B\}/g, sh[2] || sh[1] || sh[0]).replace(/\{C\}/g, sh[1] || sh[0]).replace(/\{P\}/g, pick(places).toLowerCase());
  const a = fill(pick(IDEA_A)), b = fillB(pick(IDEA_B));
  return { a: a.charAt(0).toUpperCase() + a.slice(1) + '.', b: b.charAt(0).toUpperCase() + b.slice(1) + '.' };
}
function ideaDlg(onUse) {
  let ideas = [makeIdea(), makeIdea(), makeIdea()];
  const draw = () => $('#ideas').innerHTML = ideas.map((x, i) => `<div class="card" style="margin:8px 0"><b>A:</b> ${esc(x.a)}<br><span class="mute"><b>B:</b> ${esc(x.b)}</span><div class="row" style="margin-top:8px"><button class="btn sm pri" data-use="${i}">Use this</button></div></div>`).join('');
  dialog(`<h3>Episode ideas</h3><p class="small mute">Classic sitcom shapes mixed with your characters and places. Spin until something sparks, then make it yours.</p><div id="ideas"></div><button class="btn" id="spin" style="width:100%">Spin again</button>`, [['Close', null]]);
  draw();
  $('#dlg').onclick = e => { if (e.target.id === 'spin') { ideas = [makeIdea(), makeIdea(), makeIdea()]; draw(); } const u = e.target.closest('[data-use]'); if (u) { closeDlg(); onUse(ideas[+u.dataset.use]); } };
}

/* ---------- location library ---------- */
function locationList() {
  const out = {};
  scenes().forEach(s => { const h = parseHeading(s.heading), k = h.set; const o = out[k] = out[k] || { name: k, ie: new Set(), dn: new Set(), scenes: [], pg: 0 }; o.ie.add(h.ie); o.dn.add(h.dn); o.scenes.push(s); o.pg += s.len; });
  Object.keys(P.locs || {}).forEach(k => { if (!out[k]) out[k] = { name: k, ie: new Set(), dn: new Set(), scenes: [], pg: 0 }; });
  return Object.values(out).sort((a, z) => z.scenes.length - a.scenes.length);
}
function locationsHTML() {
  const L = locationList(), nums = sceneNums();
  return `<p class="mute">Every place in your script, from the scene headings. Describe it once, add a reference picture, and see every scene set there.</p>
  ${L.map(l => { const d = (P.locs || {})[l.name] || {}; return `<div class="card loc"><div class="row"><b class="grow" style="font:700 15px var(--mono)">${esc(l.name)}</b><span class="small mute">${[...l.ie].join(' / ') || '–'} · ${l.scenes.length} scene${l.scenes.length === 1 ? '' : 's'} · ${fmtPages(l.pg)} pg</span></div>
    ${d.img ? `<img data-img="${esc(d.img)}" alt="Reference for ${esc(l.name)}" class="locimg">` : ''}
    <textarea class="in" data-loc="${esc(l.name)}" data-k="desc" placeholder="What does it look like? What does it say about the people who use it?" style="margin-top:8px">${esc(d.desc || '')}</textarea>
    <div class="row" style="margin-top:8px">${l.scenes.map(s => `<button class="chip" data-goto="${s.id}">${esc(nums[s.id])}</button>`).join('')}<span class="grow"></span><button class="btn sm ghost" data-locimg="${esc(l.name)}">${d.img ? 'Change picture' : '+ Picture'}</button></div></div>`; }).join('') || '<div class="empty">No locations yet.</div>'}`;
}
async function setLocImg(name) { const v = await pickImage(); if (!v) return; const id = await IMG.put(v); P.locs = P.locs || {}; const d = P.locs[name] = P.locs[name] || {}; if (d.img) IMG.del(d.img); d.img = id; save(); renderScenes(); }

/* ---------- mood board (scripts and shows) ---------- */
function moodHTML(owner) {
  const m = owner.mood || [], pal = owner.palette || [];
  return `<div class="card"><h3>Mood board</h3><p class="small mute">Character designs, locations, colour palettes, anything that sets the look and feel.</p>
    <div class="mood">${m.map((x, i) => `<figure><img data-img="${esc(x.img)}" alt="${esc(x.cap || 'Mood picture')}"><figcaption><input class="in" data-mcap="${i}" value="${esc(x.cap || '')}" placeholder="Caption"><button class="ib" data-mdel="${i}" aria-label="Remove picture">✕</button></figcaption></figure>`).join('')}
    <button class="moodadd" data-madd="1">+ Picture</button></div>
    <label class="f">Palette</label><div class="row">${pal.map((c, i) => `<span class="sw" style="background:${esc(c)}"><input type="color" value="${esc(c)}" data-pal="${i}" aria-label="Colour ${i + 1}"></span>`).join('')}<button class="chip" data-paladd="1">+ Colour</button>${pal.length ? '<button class="chip" data-paldel="1">Remove last</button>' : ''}</div></div>`;
}
function bindMood(root, owner, rerender, saveFn) {
  hydrateImgs(root);
  root.addEventListener('click', async e => {
    const t = e.target.closest('[data-madd],[data-mdel],[data-paladd],[data-paldel]'); if (!t) return;
    if (t.dataset.madd) { const v = await pickImage(); if (!v) return; const id = await IMG.put(v); (owner.mood = owner.mood || []).push({ img: id, cap: '' }); saveFn(); rerender(); }
    else if (t.dataset.mdel) { const i = +t.dataset.mdel, [x] = owner.mood.splice(i, 1); saveFn(); rerender(); toastUndo('Picture removed', () => { owner.mood.splice(i, 0, x); saveFn(); rerender(); }); }
    else if (t.dataset.paladd) { (owner.palette = owner.palette || []).push(pick(COLORS)); saveFn(); rerender(); }
    else if (t.dataset.paldel) { owner.palette.pop(); saveFn(); rerender(); }
  });
  root.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.mcap) { owner.mood[+t.dataset.mcap].cap = t.value; saveFn(); }
    else if (t.dataset.pal) { owner.palette[+t.dataset.pal] = t.value; t.parentNode.style.background = t.value; saveFn(); }
  });
}

/* ---------- script templates ---------- */
const NAMED_TEMPLATES = {
  lie: ['The lie that grows', 'tv', [['b', 'COLD OPEN'], ['n', 'A quick bit that shows the lead\'s weakness for shortcuts.'], ['h', ''], ['b', 'ACT ONE'], ['n', 'The small lie: why does it seem harmless? Who is it told to?'], ['h', ''], ['n', 'B story starts: give another character a small problem.'], ['n', 'Act out: the lie must get bigger to survive.'], ['b', 'ACT TWO'], ['n', 'Escalation: each scene the lie needs a bigger cover. Pull other characters in.'], ['h', ''], ['n', 'Act out: the lie is about to be exposed in the worst possible place.'], ['b', 'ACT THREE'], ['n', 'Exposure. The B story crashes into it.'], ['h', ''], ['n', 'Heart moment: why did they lie? Undercut with a joke.'], ['b', 'TAG'], ['n', 'Callback to the cold open.'], ['h', '']]],
  bottle: ['Bottle episode (one location)', 'tv', [['b', 'COLD OPEN'], ['n', 'Why can nobody leave? A storm, a lock-in, a broken car, a contest.'], ['h', ''], ['b', 'ACT ONE'], ['n', 'Everyone settles in. Small irritations. Plant the secret that will come out.'], ['h', ''], ['b', 'ACT TWO'], ['n', 'Tempers break. Pair characters who never get scenes together.'], ['h', ''], ['b', 'ACT THREE'], ['n', 'The secret comes out. Reconciliation. Then the door opens.'], ['h', ''], ['b', 'TAG'], ['h', '']]],
  holiday: ['Holiday special', 'tv', [['b', 'COLD OPEN'], ['n', 'The lead\'s impossible plan for the perfect holiday.'], ['h', ''], ['b', 'ACT ONE'], ['n', 'Unwanted guest arrives. Traditions clash.'], ['h', ''], ['b', 'ACT TWO'], ['n', 'The perfect plan collapses piece by piece. Big set piece disaster.'], ['h', ''], ['b', 'ACT THREE'], ['n', 'The real meaning of the day, found in the wreckage. Sincere, then a joke.'], ['h', ''], ['b', 'TAG'], ['h', '']]],
  heist: ['Heist movie', 'film', [['t', 'FADE IN:'], ['n', 'OPENING: show the crew\'s skills or the target\'s impossibility.'], ['h', ''], ['n', 'p.10 THE JOB: someone brings an offer too good to refuse.'], ['n', 'p.15–25 ASSEMBLE THE CREW: one scene per specialist.'], ['n', 'p.25 THE PLAN: told to us, so we can watch it go wrong.'], ['n', 'p.55 MIDPOINT: the plan changes. A betrayal or a new obstacle.'], ['n', 'p.75 ALL IS LOST: caught, betrayed, or the crew splits.'], ['n', 'p.85 THE REAL PLAN: reveal what we didn\'t see. Pay off every setup.'], ['n', 'FINAL IMAGE: the getaway, and one last twist.']]],
  horror: ['Horror movie', 'film', [['t', 'FADE IN:'], ['n', 'COLD OPEN: a victim we don\'t know shows the rules of the threat.'], ['h', ''], ['n', 'p.10 Our group arrives. Each has a flaw the threat will use.'], ['n', 'p.25 First real scare. No going back.'], ['n', 'p.50 The rules of the threat are understood, or change.'], ['n', 'p.70 The group is broken. The least likely survivor steps up.'], ['n', 'p.90 Final confrontation using everything learned.'], ['n', 'FINAL IMAGE: is it really over?']]]
};
function templateBlocks(kind, format, structure) {
  if (kind === 'beats') {
    const S = STRUCTURES[structure], F = FORMATS[format], out = [];
    if (F.kind === 'film') out.push(['t', 'FADE IN:']);
    S.beats.forEach(([id, name, at, desc, q]) => { out.push(['n', `${name.toUpperCase()} (~p.${Math.max(1, Math.round(at * F.target))}): ${q}`]); out.push(['h', '']); });
    return out;
  }
  if (NAMED_TEMPLATES[kind]) return NAMED_TEMPLATES[kind][2];
  return FORMATS[format].template;
}
