/* Writers Room — import and export: Fountain, print-ready pages (save as PDF), plain text, backups. */

/* ---------- Fountain ---------- */
function parseFountain(text) {
  const lines = String(text).replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n');
  const tp = {}; let i = 0;
  // title page: "Key: value" lines at the very top
  if (/^\s*(title|credit|author|authors|source|draft date|contact|notes)\s*:/i.test(lines[0] || '')) {
    let key = null;
    for (; i < lines.length && lines[i].trim() !== ''; i++) {
      const m = lines[i].match(/^\s*([A-Za-z ]+):\s*(.*)$/);
      if (m && !/^\s{2,}/.test(lines[i])) { key = m[1].toLowerCase(); tp[key] = m[2].trim(); }
      else if (key) tp[key] += (tp[key] ? '\n' : '') + lines[i].trim();
    }
  }
  const out = []; const push = (t, x) => out.push({ id: uid(), t, x });
  let inDialog = false;
  for (; i < lines.length; i++) {
    const raw = lines[i], line = raw.trim(), prevBlank = i === 0 || lines[i - 1].trim() === '', nextLine = (lines[i + 1] || '').trim();
    if (!line) { inDialog = false; continue; }
    if (/^\[\[.*\]\]$/.test(line)) { push('n', line.slice(2, -2).trim()); continue; }
    if (/^(#|=)/.test(line) && !/^===/.test(line)) continue; // sections and synopses
    if (/^===+$/.test(line)) continue; // page break
    if (inDialog) {
      if (/^\(.*\)$/.test(line)) push('p', line.slice(1, -1));
      else { const last = out[out.length - 1]; if (last && last.t === 'd') last.x += '\n' + line; else push('d', line); }
      continue;
    }
    if (/^>.*<$/.test(line)) { push('b', line.slice(1, -1).trim()); continue; }
    if (/^>/.test(line)) { push('t', line.slice(1).trim()); continue; }
    if (/^\.[^.]/.test(line)) { push('h', line.slice(1).trim()); continue; }
    if (prevBlank && isHeading(line)) { push('h', line.replace(/\s+#[^#]+#$/, '')); continue; }
    if (prevBlank && /^[A-Z0-9 .\-']+TO:$/.test(line) && !nextLine) { push('t', line); continue; }
    if (/^!/.test(line)) { push('a', line.slice(1)); continue; }
    if (/^@/.test(line) && /\^$/.test(line) || (prevBlank && /\^$/.test(line) && line.replace(/\s*\^$/, '') === line.replace(/\s*\^$/, '').toUpperCase())) { push('c', line.replace(/^@/, '').replace(/\s*\^$/, '')); out[out.length - 1].dual = true; inDialog = true; continue; }
    if (/^@/.test(line) || (prevBlank && nextLine && line === line.toUpperCase() && /[A-Z]/.test(line) && !/^[^A-Z]*$/.test(line) && line.length < 45 && !/[.!?:]$/.test(line.replace(/\(.*\)/, '').trim()))) {
      push('c', line.replace(/^@/, '').replace(/\s*\^$/, '')); inDialog = true; continue;
    }
    if (/^(COLD OPEN|TEASER|TAG|ACT [A-Z]+|END OF (ACT [A-Z]+|SHOW|COLD OPEN|TEASER))$/.test(line)) { push('b', line); continue; }
    const last = out[out.length - 1];
    if (last && last.t === 'a' && !prevBlank) last.x += '\n' + line; else push('a', line);
  }
  return { blocks: out, titlePage: tp };
}
function toFountain(p = P) {
  const tp = p.titlePage || {}, o = [];
  o.push('Title: ' + (p.title || 'Untitled'));
  if (tp.episode) o.push('Episode: ' + tp.episode);
  o.push('Credit: Written by', 'Author: ' + (tp.writtenBy || ''));
  if (tp.basedOn) o.push('Source: ' + tp.basedOn);
  if (tp.draft) o.push('Draft date: ' + tp.draft);
  if (tp.contact) o.push('Contact:', ...tp.contact.split('\n').map(l => '    ' + l));
  o.push('');
  let prev = null;
  p.blocks.forEach(b => {
    const x = b.x; const tight = (b.t === 'd' || b.t === 'p') && prev && /[cdp]/.test(prev.t);
    if (!tight) o.push('');
    if (b.t === 'h') o.push(isHeading(x) ? U(x) : '.' + U(x));
    else if (b.t === 'a') o.push(x && x === U(x) && /[A-Z]/.test(x) ? '!' + x : x);
    else if (b.t === 'c') o.push((/[a-z]/.test(x) || !/[A-Z]/.test(x) ? '@' + U(x) : U(x)) + (b.dual ? ' ^' : ''));
    else if (b.t === 'p') o.push('(' + x.replace(/^\(|\)$/g, '') + ')');
    else if (b.t === 'd') o.push(x);
    else if (b.t === 't') o.push(/TO:$/.test(U(x)) ? U(x) : '> ' + U(x));
    else if (b.t === 's') o.push('!' + U(x));
    else if (b.t === 'b') o.push('> ' + U(x) + ' <');
    else if (b.t === 'n') o.push('[[' + x + ']]');
    prev = b;
  });
  return o.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

/* ---------- print-ready pages ---------- */
function toPrintHTML(p = P) {
  const L = layout(p), tp = p.titlePage || {}, multi = !!FORMATS[p.format].multi, nums = sceneNums(p);
  const pages = [[]];
  p.blocks.forEach(b => { if (b.t === 'n') return; const m = L.per[b.id]; if (m && m.brk) pages.push([]); pages[pages.length - 1].push(b); });
  const cls = { h: 'h', a: 'a', c: 'c', p: 'p', d: 'd', t: 't', s: 's', b: 'b' };
  const body = pages.map((pg, k) => `<section class="pg">${k ? `<div class="num">${k + 1}.</div>` : ''}${pg.map((b, j) => {
    let x = esc(EL[b.t].caps ? U(b.x) : b.x).replace(/\n/g, '<br>');
    if (b.t === 'p') x = '(' + x.replace(/^\(|\)$/g, '') + ')';
    if (b.t === 'h' && DB.settings.sceneNums) { const sn = esc(nums[b.id]); return `<p class="h${j ? '' : ' first'}"><span class="sn l">${sn}</span>${x}<span class="sn r">${sn}</span></p>`; }
    return `<p class="${cls[b.t]}${j ? '' : ' first'}">${x || '&nbsp;'}</p>`;
  }).join('')}</section>`).join('');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(p.title)}</title><style>
@page{size:8.5in 11in;margin:0}
body{margin:0;background:#888;font:12pt/1 "Courier Prime","Courier New",Courier,monospace;color:#000}
.pg{width:8.5in;height:11in;box-sizing:border-box;padding:1in 1in 1in 1.5in;margin:.3in auto;background:#fff;position:relative;overflow:hidden;page-break-after:always}
.num{position:absolute;top:.5in;right:1in}
p{margin:12pt 0 0;white-space:normal}p.first{margin-top:0}
.h{font-weight:bold;margin-top:24pt;position:relative}.h.first{margin-top:0}
.sn{position:absolute;font-weight:normal}.sn.l{left:-.75in}.sn.r{right:-.6in}
.c{margin-left:2.2in}.p{margin:0 0 0 1.6in;width:2in}.d{margin:0 0 0 1in;width:3.5in${multi ? ';line-height:2' : ''}}
.t{text-align:right}.b{text-align:center;text-decoration:underline;font-weight:bold;margin-top:24pt}
${multi ? '.a{text-transform:uppercase}' : ''}
.tp{display:flex;flex-direction:column}.tp .mid{margin-top:3in;text-align:center;line-height:1.6}.tp .mid b{font-size:12pt;text-decoration:underline}.tp .ct{position:absolute;bottom:1in;left:1.5in;white-space:pre-line;line-height:1.3}
@media print{body{background:#fff}.pg{margin:0}}
</style></head><body>
<section class="pg tp"><div class="mid"><b>${esc(U(p.title))}</b>${tp.episode ? `<br><br>"${esc(tp.episode)}"` : ''}<br><br><br>Written by<br><br>${esc(tp.writtenBy || '')}${tp.basedOn ? `<br><br><br>Based on ${esc(tp.basedOn)}` : ''}</div><div class="ct">${esc(tp.contact || '')}${tp.draft ? '\n\n' + esc(tp.draft) : ''}</div></section>
${body}</body></html>`;
}
function toPlain(p = P) {
  const pad = (s, n) => s.split('\n').map(l => ' '.repeat(n) + l).join('\n');
  return [U(p.title), '', ...p.blocks.filter(b => b.t !== 'n').map(b => {
    const x = EL[b.t].caps ? U(b.x) : b.x;
    return { h: '\n' + x, a: '\n' + x, c: '\n' + pad(x, 22), p: pad('(' + x + ')', 16), d: pad(x, 10), t: '\n' + pad(x, 45), s: '\n' + x, b: '\n' + pad(x, 25) }[b.t];
  })].join('\n') + '\n';
}

/* ---------- saving files ---------- */
async function saveFile(name, mime, text) {
  if (window.Android && Android.saveFile) { Android.saveFile(name, mime, text); return; }
  try {
    if (window.claude && claude.use) { const dl = await claude.use('downloads'); if (dl) { await dl.save({ filename: name, data: new Blob([text], { type: mime }) }); toast('Saved ' + name); return; } }
  } catch (e) { }
  try {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); toast('Saved ' + name);
  } catch (e) { copyText(text); }
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast('Copied'); }
  catch (e) { dialog('<h3>Copy this</h3><textarea class="in" style="min-height:50vh" readonly>' + esc(text) + '</textarea>'); }
}
const safeName = s => (s || 'script').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_') || 'script';

function exportMenu() {
  openMenu([
    ['PDF', exportPDFDlg, 'Industry-format pages, with an optional watermark'],
    ['Final Draft (.fdx)', () => saveFile(safeName(P.title) + '.fdx', 'application/xml', toFDX()), 'Opens directly in Final Draft'],
    ['Print-ready pages (.html)', () => saveFile(safeName(P.title) + '.html', 'text/html', toPrintHTML()), 'Open it in Chrome and choose Print → Save as PDF for an industry-format PDF'],
    ['Fountain (.fountain)', () => saveFile(safeName(P.title) + '.fountain', 'text/plain', toFountain()), 'Opens in Final Draft, Highland, WriterDuet, Fade In and more'],
    ['Plain text (.txt)', () => saveFile(safeName(P.title) + '.txt', 'text/plain', toPlain())],
    ['Review copy for notes (.html)', () => saveFile(safeName(P.title) + '_review.html', 'text/html', reviewCopy()), 'Send it to someone: they tap lines to leave notes and send them back'],
    ['Copy as Fountain', () => copyText(toFountain())],
    ['Outline and notes (.txt)', () => saveFile(safeName(P.title) + '_outline.txt', 'text/plain', outlineText())]
  ]);
}
function outlineText() {
  const S = struct(), sc = scenes(), o = [U(P.title), fmt().name, ''];
  if (P.bible.logline) o.push('LOGLINE', P.bible.logline, '');
  o.push('OUTLINE — ' + S.name, '');
  S.beats.forEach(([id, n]) => { const b = P.beats[id] || {}; o.push(n.toUpperCase()); S.stories.forEach((s, k) => { if ((b['s' + k] || '').trim()) o.push('  ' + s + ': ' + b['s' + k].trim()); }); o.push(''); });
  o.push('SCENES', ''); sc.forEach(s => o.push(`${s.n}. ${s.heading} (p.${s.page})${s.meta.syn ? '\n   ' + s.meta.syn : ''}`));
  o.push('', 'CAST', ''); Object.entries(P.chars).forEach(([n, c]) => { o.push(n + (c.role ? ' — ' + c.role : '')); ['want', 'need', 'flaw', 'arc'].forEach(k => { if (c[k]) o.push('  ' + k + ': ' + c[k]); }); });
  return o.join('\n');
}

/* ---------- import / backups ---------- */
function pickFile(accept) { return new Promise(res => { const f = $('#fileIn'); f.accept = accept; f.value = ''; f.onchange = () => { const file = f.files[0]; if (!file) return res(null); const r = new FileReader(); r.onload = () => res({ name: file.name, text: r.result }); r.readAsText(file); }; f.click(); }); }
async function importScript(text, name) {
  if (/<FinalDraft/i.test(text)) return importFDX(text, name);
  const { blocks, titlePage } = parseFountain(text);
  if (!blocks.length) return toast('Nothing to import');
  const tv = blocks.some(b => b.t === 'b' && /^ACT /.test(U(b.x)));
  const p = newProject((titlePage.title || name || 'Imported').replace(/\.(fountain|txt)$/i, '').replace(/[_*]/g, ''), tv ? 'anim' : 'film');
  p.blocks = blocks; p.titlePage.writtenBy = (titlePage.author || titlePage.authors || '').trim(); if (titlePage.contact) p.titlePage.contact = titlePage.contact;
  save(true); openProject(p.id); toast(`Imported ${blocks.length} lines`);
}
/* Final Draft .fdx: paragraphs with a Type attribute */
function importFDX(text, name) {
  const doc = new DOMParser().parseFromString(text, 'text/xml');
  const map = { 'Scene Heading': 'h', 'Action': 'a', 'Character': 'c', 'Parenthetical': 'p', 'Dialogue': 'd', 'Transition': 't', 'Shot': 's', 'New Act': 'b', 'End of Act': 'b', 'General': 'a', 'Cast List': 'a' };
  const blocks = [...doc.querySelectorAll('Content > Paragraph')].map(p => ({ id: uid(), t: map[p.getAttribute('Type')] || 'a', x: [...p.querySelectorAll('Text')].map(t => t.textContent).join('') })).filter(b => b.x.trim() || b.t === 'h');
  blocks.forEach(b => { if (b.t === 'p') b.x = b.x.replace(/^\(|\)$/g, ''); });
  if (!blocks.length) return toast('No script found in that file');
  const p = newProject((name || 'Imported').replace(/\.fdx$/i, ''), blocks.some(b => b.t === 'b') ? 'anim' : 'film');
  p.blocks = blocks; save(true); openProject(p.id); toast(`Imported ${blocks.length} lines from Final Draft`);
}
function importMenu() {
  openMenu([
    ['Open a script file', async () => { const f = await pickFile('.fountain,.txt,.fdx,text/plain'); if (f) importScript(f.text, f.name); }, 'Fountain, plain text or Final Draft (.fdx)'],
    ['Paste a script', () => dialog('<h3>Paste a script</h3><p class="mute small">Fountain or plain screenplay text.</p><textarea class="in" id="pst" style="min-height:40vh"></textarea>', [['Cancel', null, 'ghost'], ['Import', d => $('#pst', d).value]]).then(t => { if (t && t.trim()) importScript(t, 'Pasted script'); })],
    ['Restore a backup', restoreBackup, 'A .json backup saved from this app']
  ]);
}
function backup() { flush(); saveFile('writers-room-backup-' + new Date().toISOString().slice(0, 10) + '.json', 'application/json', JSON.stringify(DB)); }
async function restoreBackup() {
  const f = await pickFile('.json,application/json'); if (!f) return;
  try {
    const d = JSON.parse(f.text); if (!Array.isArray(d.projects)) throw 0;
    const ids = new Set(DB.projects.map(p => p.id)); let n = 0;
    d.projects.forEach(p => { if (ids.has(p.id)) { DB.projects = DB.projects.map(x => x.id === p.id ? p : x); } else DB.projects.push(p); n++; });
    save(true); renderLib(); toast(`Restored ${n} project${n === 1 ? '' : 's'}`);
  } catch (e) { toast('That file is not a Writers Room backup'); }
}
