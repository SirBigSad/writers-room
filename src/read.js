/* Writers Room — table read: the script read aloud, a different voice for every character,
   with a running clock so you can hear pace and time the episode.
   In the Android app it uses the phone's own text-to-speech; in a browser, the browser's voices. */
const TTS = {
  native: () => !!(window.Android && Android.speak),
  cb: {},
  voices() {
    if (this.native()) { try { return JSON.parse(Android.ttsVoices() || '[]'); } catch (e) { return []; } }
    if (!window.speechSynthesis) return [];
    return speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)).map(v => v.name);
  },
  available() { return this.native() || !!window.speechSynthesis; },
  speak(text, o) {
    return new Promise(res => {
      const id = uid();
      if (this.native()) { this.cb[id] = res; Android.speak(id, text, o.voice || '', o.pitch || 1, o.rate || 1); return; }
      const u = new SpeechSynthesisUtterance(text);
      const v = speechSynthesis.getVoices().find(x => x.name === o.voice); if (v) u.voice = v;
      u.pitch = o.pitch || 1; u.rate = o.rate || 1;
      // some browsers never report the end of a line: move on after a generous guess
      const guard = setTimeout(() => res(), 2500 + text.split(/\s+/).length * 520 / (o.rate || 1));
      u.onend = u.onerror = () => { clearTimeout(guard); res(); };
      speechSynthesis.speak(u);
    });
  },
  stop() { if (this.native()) Android.ttsStop(); else if (window.speechSynthesis) speechSynthesis.cancel(); Object.values(this.cb).forEach(f => f()); this.cb = {}; }
};
window.ttsDone = id => { const f = TTS.cb[id]; delete TTS.cb[id]; if (f) f(); };
if (window.speechSynthesis) speechSynthesis.onvoiceschanged = () => {};

const READ = { on: false, playing: false, i: 0, started: 0, elapsed: 0, timer: null };
function readSettings() { P.read = P.read || { rate: 1, action: true, parens: false, voices: {} }; return P.read; }
/* a stable default voice and pitch for each character, so everyone sounds different */
function voiceFor(name) {
  const R = readSettings(), vs = TTS.voices(), set = R.voices[name] || {};
  let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { voice: set.voice || (vs.length ? vs[h % vs.length] : ''), pitch: set.pitch || [0.8, 1, 1.2, 0.9, 1.1, 1.3, 0.7][h % 7], rate: R.rate };
}
function narrator() { const R = readSettings(); return { voice: (R.voices.__narrator || {}).voice || TTS.voices()[0] || '', pitch: 1, rate: R.rate * 1.05 }; }

function startRead() {
  if (!TTS.available()) return dialog('<h3>Table read</h3><p>This device has no text-to-speech voices. On Android, install or turn on "Speech Recognition and Synthesis from Google" in Settings › Accessibility › Text-to-speech.</p>');
  if (DB.settings.tab !== 'script') setTab('script');
  READ.on = true; READ.elapsed = 0;
  const from = curId ? blockIndex(curId) : 0; READ.i = Math.max(0, from);
  document.activeElement && document.activeElement.blur && document.activeElement.blur();
  document.body.classList.add('reading'); $$('#page .el').forEach(e => e.contentEditable = 'false'); $('#player').hidden = false; drawPlayer(); playRead();
}
function stopRead() { READ.on = false; pauseRead(); document.body.classList.remove('reading'); $('#player').hidden = true; if (P && DB.settings.tab === 'script') renderScript(); }
function pauseRead() { READ.playing = false; TTS.stop(); clearInterval(READ.timer); if (READ.started) READ.elapsed += Date.now() - READ.started; READ.started = 0; drawPlayer(); }
async function playRead() {
  if (READ.playing) return; READ.playing = true; READ.started = Date.now();
  clearInterval(READ.timer); READ.timer = setInterval(drawClock, 500); drawPlayer();
  const R = readSettings();
  while (READ.on && READ.playing && READ.i < P.blocks.length) {
    const b = P.blocks[READ.i], el = elOf(b.id);
    $$('#page .el.reading').forEach(e => e.classList.remove('reading'));
    if (el) { el.classList.add('reading'); const r = el.getBoundingClientRect(); if (r.top < 80 || r.bottom > innerHeight - 160) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    const { text, opts } = lineFor(b, R);
    drawPlayer(b);
    if (text) await TTS.speak(text, opts); else await new Promise(r => setTimeout(r, 120));
    if (!READ.playing) return;
    READ.i++;
  }
  if (READ.i >= P.blocks.length) { pauseRead(); toast('End of script. Read time ' + clockText()); }
}
function lineFor(b, R) {
  const x = b.x.trim(); if (!x) return {};
  if (b.t === 'd') { let k = blockIndex(b.id), who = null; while (k-- > 0) { if (P.blocks[k].t === 'c') { who = cleanName(P.blocks[k].x); break; } if (!/[pd]/.test(P.blocks[k].t)) break; } return { text: x, opts: voiceFor(who || '?') }; }
  if (b.t === 'p') return R.parens ? { text: x, opts: narrator() } : {};
  if (b.t === 'c' || b.t === 'n' || b.t === 't' || b.t === 'b') return {};
  if (!R.action) return {};
  if (b.t === 'h') return { text: x.replace(/^INT\.?\/EXT\.?/i, 'Inside and outside, ').replace(/^INT\.?\s*/i, 'Inside, ').replace(/^EXT\.?\s*/i, 'Outside, ').replace(/ - /g, ', '), opts: narrator() };
  return { text: x, opts: narrator() };
}
function skipRead(d) {
  const was = READ.playing; pauseRead();
  let i = READ.i + d; while (i > 0 && i < P.blocks.length && !lineFor(P.blocks[i], readSettings()).text) i += d;
  READ.i = clamp(i, 0, P.blocks.length - 1); drawPlayer(P.blocks[READ.i]);
  const el = elOf(P.blocks[READ.i].id); if (el) { $$('#page .el.reading').forEach(e => e.classList.remove('reading')); el.classList.add('reading'); el.scrollIntoView({ block: 'center' }); }
  if (was) playRead();
}
const clockText = () => { const ms = READ.elapsed + (READ.started ? Date.now() - READ.started : 0), s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function drawClock() { const c = $('#plClock'); if (c) c.textContent = clockText(); }
function drawPlayer(b) {
  const pl = $('#player'); if (!pl || pl.hidden) return;
  b = b || P.blocks[READ.i];
  let who = 'Narrator';
  if (b && b.t === 'd') { let k = blockIndex(b.id); while (k-- > 0) if (P.blocks[k].t === 'c') { who = cleanName(P.blocks[k].x); break; } }
  const words = P.blocks.slice(READ.i).reduce((n, x) => n + (x.x.match(/\S+/g) || []).length, 0);
  const left = Math.round(words / (165 * readSettings().rate));
  pl.innerHTML = `<div class="plwho"><span class="av" style="background:${who === 'Narrator' ? '#9a9ca8' : colorFor(who)}">${esc(who[0])}</span><span class="grow"><b>${esc(who)}</b><small><span id="plClock">${clockText()}</span> read · about ${left} min left</small></span></div>
    <div class="plbtns"><button data-pl="prev" aria-label="Previous line"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h2v14H6zM20 5v14L9 12z"/></svg></button>
    <button data-pl="play" class="big" aria-label="${READ.playing ? 'Pause' : 'Play'}">${READ.playing ? '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>' : '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4v16l13-8z"/></svg>'}</button>
    <button data-pl="next" aria-label="Next line"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M16 5h2v14h-2zM4 5v14l11-7z"/></svg></button>
    <button data-pl="voices" aria-label="Voices">Voices</button><button data-pl="close" aria-label="Stop">Stop</button></div>`;
}
function voicesDlg() {
  const R = readSettings(), vs = TTS.voices(), C = Object.values(cast()).sort((a, z) => z.words - a.words).slice(0, 20);
  const opt = sel => `<option value="">Automatic</option>` + vs.map(v => `<option ${v === sel ? 'selected' : ''}>${esc(v)}</option>`).join('');
  dialog(`<h3>Table read voices</h3>
    <label class="f">Speed</label><div class="row"><input type="range" min="0.6" max="1.8" step="0.1" id="rdRate" value="${R.rate}" class="grow"><b id="rdRateV">${R.rate}×</b></div>
    <label class="chip" style="margin-top:10px"><input type="checkbox" id="rdAct" ${R.action ? 'checked' : ''}> Read action and scene headings</label>
    <label class="chip" style="margin-top:6px"><input type="checkbox" id="rdPar" ${R.parens ? 'checked' : ''}> Read parentheticals</label>
    ${vs.length ? '' : '<p class="small" style="color:var(--gold)">No voices found yet. Characters still sound different using pitch.</p>'}
    <div class="vrow"><b>Narrator</b><select class="in" data-vv="__narrator">${opt((R.voices.__narrator || {}).voice)}</select></div>
    ${C.map(c => { const v = R.voices[c.name] || {}, d = voiceFor(c.name); return `<div class="vrow"><b style="color:${colorFor(c.name)}">${esc(c.name)}</b><select class="in" data-vv="${esc(c.name)}">${opt(v.voice)}</select>
      <div class="row small"><span class="mute">Pitch</span><input type="range" min="0.5" max="1.6" step="0.1" data-vp="${esc(c.name)}" value="${d.pitch}" class="grow"><button class="btn sm ghost" data-vt="${esc(c.name)}">Test</button></div></div>`; }).join('')}`, [['Done', null]]);
  const d = $('#dlg');
  d.oninput = d.onchange = e => {
    const t = e.target;
    if (t.id === 'rdRate') { R.rate = +t.value; $('#rdRateV').textContent = R.rate + '×'; }
    else if (t.id === 'rdAct') R.action = t.checked; else if (t.id === 'rdPar') R.parens = t.checked;
    else if (t.dataset.vv) (R.voices[t.dataset.vv] = R.voices[t.dataset.vv] || {}).voice = t.value;
    else if (t.dataset.vp) (R.voices[t.dataset.vp] = R.voices[t.dataset.vp] || {}).pitch = +t.value;
    save();
  };
  d.onclick = e => { const t = e.target.closest('[data-vt]'); if (t) { TTS.stop(); const line = P.blocks.find((b, i) => b.t === 'd' && P.blocks.slice(Math.max(0, i - 3), i).some(x => x.t === 'c' && cleanName(x.x) === t.dataset.vt)); TTS.speak(line ? line.x : 'This is how I sound.', voiceFor(t.dataset.vt)); } };
}
function bindPlayer() {
  $('#player').addEventListener('click', e => {
    const b = e.target.closest('[data-pl]'); if (!b) return;
    const k = b.dataset.pl;
    if (k === 'play') READ.playing ? pauseRead() : playRead();
    else if (k === 'prev') skipRead(-1); else if (k === 'next') skipRead(1);
    else if (k === 'close') stopRead();
    else if (k === 'voices') { pauseRead(); voicesDlg(); }
  });
  // tap a line while reading to jump there
  $('#vScript').addEventListener('click', e => { if (!READ.on) return; const el = e.target.closest('.el'); if (!el) return; const was = READ.playing; pauseRead(); READ.i = blockIndex(el.dataset.id); drawPlayer(); if (was) playRead(); }, true);
}
