/* Writers Room — sync between phone and computer through a private GitHub gist (same idea as Story Bible).
   Each script and show is merged separately: the newest edit wins, deleted ones stay deleted.
   The token stays on this device and is never put in backups. */
const SYNC_KEY = 'writersroom.sync', GIST_FILE = 'writers-room.json', GIST_DESC = 'Writers Room sync';
const Sync = {
  busy: false, t: 0, state: '',
  cfg() { try { return JSON.parse(localStorage.getItem(SYNC_KEY) || '{}'); } catch (e) { return {}; } },
  setCfg(c) { try { localStorage.setItem(SYNC_KEY, JSON.stringify(c)); } catch (e) { } },
  schedule() { if (!this.cfg().token) return; clearTimeout(this.t); this.t = setTimeout(() => this.run(), 10000); },
  async api(path, opts) {
    const r = await fetch('https://api.github.com' + path, Object.assign({}, opts || {}, { headers: { Authorization: 'Bearer ' + this.cfg().token, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' } }));
    if (r.status === 401) throw new Error('GitHub did not accept the token. Make a new one with the "gist" box ticked.');
    if (r.status === 404) throw Object.assign(new Error('not found'), { nf: true });
    if (!r.ok) throw new Error('GitHub answered ' + r.status + '. Try again in a minute.');
    return r.status === 204 ? null : r.json();
  },
  async fileText(f) { if (!f) return null; if (!f.truncated) return f.content; const r = await fetch(f.raw_url); if (!r.ok) throw new Error('Could not download the sync file'); return r.text(); },
  async findGist() {
    for (let page = 1; page < 6; page++) { const list = await this.api('/gists?per_page=100&page=' + page); const g = list.find(x => x.description === GIST_DESC && x.files[GIST_FILE]); if (g) return g.id; if (list.length < 100) break; }
    return null;
  },
  async run(manual) {
    const c = this.cfg(); if (!c.token || this.busy) return;
    if (!navigator.onLine) { this.state = 'err'; if (manual) toast('No internet connection right now'); return; }
    this.busy = true; this.state = 'busy'; clearTimeout(this.t); syncDot();
    try {
      flush();
      let gid = c.gist, gist = null;
      if (gid) { try { gist = await this.api('/gists/' + gid); } catch (e) { if (!e.nf) throw e; gid = null; } }
      if (!gid) { gid = await this.findGist(); if (gid) gist = await this.api('/gists/' + gid); }
      let remote = null;
      if (gist) { try { remote = JSON.parse(await this.fileText(gist.files[GIST_FILE])); } catch (e) { remote = null; } }
      // first sync on a new device: drop the untouched sample so it doesn't pile up
      if (remote && !c.last) DB.projects = DB.projects.filter(p => !(p.sample && p.updated - p.created < 60000));
      const before = JSON.stringify([DB.projects, DB.shows, DB.tomb, DB.log]);
      mergeInto(remote);
      const changed = JSON.stringify([DB.projects, DB.shows, DB.tomb, DB.log]) !== before;
      const content = JSON.stringify({ app: 'writers-room', v: 1, saved: new Date().toISOString(), projects: DB.projects, shows: DB.shows || [], tomb: DB.tomb || {}, log: DB.log || {} });
      const same = remote && JSON.stringify([remote.projects, remote.shows || [], remote.tomb || {}, remote.log || {}]) === JSON.stringify([DB.projects, DB.shows || [], DB.tomb || {}, DB.log || {}]);
      if (!gist) { const g = await this.api('/gists', { method: 'POST', body: JSON.stringify({ description: GIST_DESC, public: false, files: { [GIST_FILE]: { content } } }) }); gid = g.id; }
      else if (!same) await this.api('/gists/' + gid, { method: 'PATCH', body: JSON.stringify({ files: { [GIST_FILE]: { content } } }) });
      this.setCfg(Object.assign(this.cfg(), { gist: gid, last: Date.now(), err: '' })); this.state = 'ok';
      if (changed) { localStorage.setItem(KEY, JSON.stringify(DB)); refreshAfterSync(); }
      if (manual) toast('Synced');
    } catch (e) { this.setCfg(Object.assign(this.cfg(), { err: String(e.message || e) })); this.state = 'err'; if (manual) toast(String(e.message || 'Sync failed')); }
    finally { this.busy = false; syncDot(); }
  }
};
function mergeInto(R) {
  if (!R || !Array.isArray(R.projects)) return;
  const tomb = Object.assign({}, R.tomb || {}); for (const [k, t] of Object.entries(DB.tomb || {})) tomb[k] = Math.max(tomb[k] || 0, t);
  const mergeList = (L, Rl) => {
    const by = {}; [...(Rl || []), ...(L || [])].forEach(x => { const o = by[x.id]; if (!o || (x.updated || 0) > (o.updated || 0)) by[x.id] = x; });
    return Object.values(by).filter(x => !(tomb[x.id] && tomb[x.id] >= (x.updated || 0))).sort((a, z) => (z.updated || 0) - (a.updated || 0));
  };
  DB.projects = mergeList(DB.projects, R.projects); DB.shows = mergeList(DB.shows || [], R.shows); DB.tomb = tomb;
  const log = Object.assign({}, R.log || {}); for (const [d, n] of Object.entries(DB.log || {})) log[d] = Math.max(log[d] || 0, n); DB.log = log;
}
function refreshAfterSync() {
  if (P) { const fresh = DB.projects.find(p => p.id === P.id); if (!fresh) return closeProject(); if (fresh !== P) { P = fresh; if (!document.body.classList.contains('typing')) setTab(DB.settings.tab); } }
  else if (SH) { const fresh = (DB.shows || []).find(s => s.id === SH.id); if (!fresh) return closeShow(); SH = fresh; renderShow(); }
  else renderLib();
}
function syncDot() { const d = $('#syncDot'); if (!d) return; d.hidden = !Sync.cfg().token; d.className = 'syncdot ' + (Sync.state || 'ok'); }
function syncDlg() {
  const c = Sync.cfg();
  dialog(c.token ? `<h3>Sync is on</h3><p class="mute">${c.last ? 'Last synced ' + timeAgo(c.last) + '.' : 'Not synced yet.'} It syncs when the app opens and a few seconds after you stop typing.</p>
    ${c.err ? `<p style="color:var(--red)">${esc(c.err)}</p>` : ''}${c.gist ? `<p class="small mute">Your private copy: gist.github.com/${esc(c.gist)}</p>` : ''}
    <p class="small mute">If you edit the same script on two devices before they sync, the newest edit of that script wins.</p>`
    : `<h3>Sync phone and computer</h3><p class="mute">Keeps your scripts and shows the same everywhere. A private copy is saved in your GitHub account (a secret gist) and each device merges from it.</p>
    <ol style="padding-left:20px"><li>On GitHub, open Settings › Developer settings › Personal access tokens › Tokens (classic) › Generate new token (classic). Address: github.com/settings/tokens/new?scopes=gist</li>
    <li>Tick only the <b>gist</b> box, choose an expiration, tap <b>Generate token</b> and copy it.</li><li>Paste it here, and the same token on your other devices.</li></ol>
    <label class="f">GitHub token</label><input class="in" id="syTok" type="password" placeholder="ghp_..." autocomplete="off">
    <p class="small mute">The token can only read and write your gists. It stays on this device and is never in backups.</p>`,
    c.token ? [['Turn off here', 'off', 'ghost'], ['Sync now', 'now']] : [['Cancel', null, 'ghost'], ['Turn on sync', d => ({ tok: $('#syTok', d).value.trim() })]]).then(r => {
      if (r === 'now') Sync.run(true);
      else if (r === 'off') { Sync.setCfg({}); Sync.state = ''; syncDot(); toast('Sync turned off on this device'); }
      else if (r && r.tok) { Sync.setCfg({ token: r.tok }); Sync.run(true); }
    });
}
