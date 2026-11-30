/* Writers Room — real PDF export in industry format (Courier 12, 1.5" left margin, 54 lines a page,
   (MORE) / (CONT'D) when dialogue breaks across pages, scene numbers both sides, revision stars, dual dialogue),
   and Final Draft .fdx export. No libraries: the PDF uses the built-in Courier fonts every PDF reader has. */
const PDFK = { W: 612, H: 792, LH: 12, CW: 7.2, LINES: 54, IN: 72 };
const ELX = { h: [1.5, 57], a: [1.5, 60], c: [3.7, 33], p: [3.1, 24], d: [2.5, 35], t: [5.5, 20], s: [1.5, 60], b: [1.5, 60] };
function wrapText(text, w) {
  const out = [];
  for (const para of String(text || '').split('\n')) {
    if (!para.trim()) { out.push(''); continue; }
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      let wd = word;
      while (wd.length > w) { if (line) { out.push(line); line = ''; } out.push(wd.slice(0, w)); wd = wd.slice(w); }
      if (!line) line = wd; else if (line.length + 1 + wd.length <= w) line += ' ' + wd; else { out.push(line); line = wd; }
    }
    if (line) out.push(line);
  }
  return out.length ? out : [''];
}
/* Turn blocks into units: speeches (cue + parentheticals + dialogue), dual pairs, or single blocks */
function scriptUnits(p = P) {
  const units = []; let cur = null;
  p.blocks.forEach(b => {
    if (b.t === 'n') return;
    if (b.t === 'c') { cur = { kind: 'speech', cue: b, parts: [] }; units.push(cur); return; }
    if ((b.t === 'p' || b.t === 'd') && cur) { cur.parts.push(b); return; }
    cur = null; units.push({ kind: 'block', b });
  });
  const out = [];
  units.forEach(u => {
    const prev = out[out.length - 1];
    if (u.kind === 'speech' && u.cue.dual && prev && prev.kind === 'speech') { out[out.length - 1] = { kind: 'dual', L: prev, R: u }; return; }
    out.push(u);
  });
  return out;
}
const isRev = b => !!(b && b.rev);
/* rows: each row is a list of segments {x (inches), s, bold, ul}; plus a star flag for revised lines */
function speechRows(u, x0, widths) {
  const rows = [], [cx, cw, px, pw, dx, dw] = widths;
  rows.push({ segs: [{ x: x0 + cx, s: U(u.cue.x) }], star: isRev(u.cue), cue: true });
  u.parts.forEach(b => {
    if (b.t === 'p') { const ls = wrapText('(' + b.x.replace(/^\(|\)$/g, '') + ')', pw); ls.forEach((l, i) => rows.push({ segs: [{ x: x0 + px + (i ? .1 : 0), s: l }], star: isRev(b) })); }
    else wrapText(b.x, dw).forEach(l => rows.push({ segs: [{ x: x0 + dx, s: l }], star: isRev(b), dlg: true }));
  });
  return rows;
}
function buildPDF(p = P) {
  const tv = FORMATS[p.format].kind === 'tv', multi = !!FORMATS[p.format].multi, nums = sceneNums(p);
  const pages = [[]]; let line = 0;
  const page = () => pages[pages.length - 1];
  const newPage = () => { if (line === 0 && page().length === 0) return; pages.push([]); line = 0; };
  const put = (row, gap = 0) => { if (line > 0) line += gap; page().push(Object.assign({ line }, row)); line++; };
  const left = () => PDFK.LINES - line;
  const gapFor = t => line === 0 ? 0 : ({ h: 2, a: 1, c: 1, t: 1, s: 1, b: 2, dual: 1 })[t] || 1;
  const units = scriptUnits(p);
  units.forEach((u, ui) => {
    if (u.kind === 'block') {
      const b = u.b, t = b.t;
      if (t === 'b' && tv && !/^END OF/i.test(b.x) && line > 0) newPage();
      let rows;
      if (t === 't') rows = wrapText(U(b.x), 20).map(l => ({ segs: [{ x: 7.5 - l.length * .1, s: l }], star: isRev(b) }));
      else if (t === 'b') rows = wrapText(U(b.x), 60).map(l => ({ segs: [{ x: 1.5 + (60 - l.length) * .05, s: l, bold: true, ul: true }], star: isRev(b) }));
      else if (t === 'h') rows = wrapText(U(b.x), 57).map((l, i) => ({ segs: [{ x: 1.5, s: l, bold: true }], star: isRev(b), sn: i ? null : nums[b.id] }));
      else rows = wrapText(EL[t].caps || (multi && t === 'a') ? U(b.x) : b.x, ELX[t][1]).map(l => ({ segs: [{ x: ELX[t][0], s: l }], star: isRev(b) }));
      const gap = gapFor(t);
      const need = t === 'h' ? rows.length + 3 : t === 'a' ? Math.min(rows.length, 2) : rows.length;
      if (gap + need > left()) newPage();
      rows.forEach((r, i) => { if (left() <= 0) newPage(); put(r, i ? 0 : gapFor(t)); });
      return;
    }
    if (u.kind === 'dual') {
      const w = [.9, 20, .5, 22, 0, 28];
      const L = speechRows(u.L, 1.5, w), R = speechRows(u.R, 4.6, w), n = Math.max(L.length, R.length);
      if (gapFor('dual') + n > left()) newPage();
      for (let i = 0; i < n; i++) put({ segs: [...(L[i] ? L[i].segs : []), ...(R[i] ? R[i].segs : [])], star: (L[i] || {}).star || (R[i] || {}).star }, i ? 0 : gapFor('dual'));
      return;
    }
    // a speech, which may break across pages with (MORE) and (CONT'D)
    const rows = speechRows(u, 0, [3.7, 33, 3.1, 24, 2.5, 35]);
    if (multi) { const dbl = []; rows.forEach(r => { dbl.push(r); if (r.dlg) dbl.push({ segs: [], blank: true }); }); if (dbl.length && dbl[dbl.length - 1].blank) dbl.pop(); rows.splice(0, rows.length, ...dbl); }
    let gap = gapFor('c');
    if (gap + Math.min(rows.length, 3) > left()) { newPage(); gap = 0; }
    let i = 0;
    while (i < rows.length) {
      const room = left() - (i === 0 ? gap : 0), rest = rows.length - i;
      if (rest <= room) { rows.slice(i).forEach((r, k) => put(r, i === 0 && k === 0 ? gap : 0)); break; }
      // break: keep at least 2 lines here and 2 on the next page, leave room for (MORE)
      let take = Math.min(room - 1, rest - 2);
      if (take < 2 + (i === 0 ? 1 : 0)) { newPage(); gap = 0; if (i > 0) put({ segs: [{ x: 3.7, s: U(cleanName(u.cue.x)) + " (CONT'D)" }] }); continue; }
      rows.slice(i, i + take).forEach((r, k) => put(r, i === 0 && k === 0 ? gap : 0));
      put({ segs: [{ x: 3.7, s: '(MORE)' }] });
      i += take; newPage(); gap = 0;
      put({ segs: [{ x: 3.7, s: U(cleanName(u.cue.x)) + " (CONT'D)" }] });
    }
  });
  if (!pages[pages.length - 1].length) pages.pop();
  return pdfDocument(p, pages);
}
function pdfStr(s) {
  const map = { '‘': '\\221', '’': '\\222', '“': '\\223', '”': '\\224', '–': '\\226', '—': '\\227', '…': '\\205', '•': '\\225', '€': '\\200', '™': '\\231' };
  let o = '';
  for (const ch of String(s)) {
    const c = ch.codePointAt(0);
    if (ch === '\\' || ch === '(' || ch === ')') o += '\\' + ch;
    else if (c >= 32 && c < 127) o += ch;
    else if (map[ch]) o += map[ch];
    else if (c >= 160 && c <= 255) o += '\\' + c.toString(8);
    else o += '?';
  }
  return o;
}
function pdfDocument(p, pages) {
  const { W, H, LH, IN } = PDFK, tp = p.titlePage || {}, R = p.rev;
  const txt = (x, y, s, bold) => `BT /${bold ? 'F2' : 'F1'} 12 Tf 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${pdfStr(s)}) Tj ET\n`;
  const center = (y, s, bold) => txt((W - s.length * PDFK.CW) / 2, y, s, bold);
  const streams = [];
  // title page
  let t = '';
  const title = U(p.title || 'Untitled');
  t += center(H - 3.6 * IN, title, true);
  t += `0.6 w ${((W - title.length * PDFK.CW) / 2).toFixed(2)} ${(H - 3.6 * IN - 2).toFixed(2)} m ${((W + title.length * PDFK.CW) / 2).toFixed(2)} ${(H - 3.6 * IN - 2).toFixed(2)} l S\n`;
  let y = H - 3.6 * IN - 2 * LH;
  if (tp.episode) { t += center(y, '"' + tp.episode + '"'); y -= 2 * LH; }
  y -= LH; t += center(y, 'Written by'); y -= 2 * LH; t += center(y, tp.writtenBy || '');
  if (tp.basedOn) { y -= 3 * LH; t += center(y, 'Based on ' + tp.basedOn); }
  const contact = (tp.contact || '').split('\n').filter(Boolean);
  contact.forEach((l, i) => { t += txt(1.5 * IN, 1 * IN + (contact.length - 1 - i) * LH, l); });
  if (tp.draft) t += txt(W - 1 * IN - tp.draft.length * PDFK.CW, 1 * IN, tp.draft);
  streams.push(t);
  const revLabel = R && pages.some(pg => pg.some(r => r.star)) ? `${REV[R.level][0]} Rev. ${R.date || ''}`.trim() : '';
  pages.forEach((pg, k) => {
    let s = '';
    if (k > 0) { const n = (k + 1) + '.'; s += txt(7.5 * IN - n.length * PDFK.CW, H - 0.5 * IN - 9, n); }
    if (revLabel && pg.some(r => r.star)) s += txt(4.2 * IN, H - 0.5 * IN - 9, revLabel);
    pg.forEach(r => {
      const yy = H - IN - r.line * LH - 9;
      r.segs.forEach(g => { s += txt(g.x * IN, yy, g.s, g.bold); if (g.ul) s += `0.6 w ${(g.x * IN).toFixed(2)} ${(yy - 2).toFixed(2)} m ${(g.x * IN + g.s.length * PDFK.CW).toFixed(2)} ${(yy - 2).toFixed(2)} l S\n`; });
      if (r.sn && DB.settings.sceneNums) { s += txt(1.5 * IN - (r.sn.length + 3) * PDFK.CW, yy, r.sn, true); s += txt(7.55 * IN, yy, r.sn, true); }
      if (r.star) s += txt(7.9 * IN, yy, '*');
    });
    streams.push(s);
  });
  // assemble
  const objs = [];
  const add = s => { objs.push(s); return objs.length; };
  const catalog = add(''), pagesObj = add(''), f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>'), f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>');
  const kids = streams.map(st => { const c = add(`<< /Length ${st.length} >>\nstream\n${st}endstream`); return add(`<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${c} 0 R >>`); });
  objs[catalog - 1] = `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`;
  objs[pagesObj - 1] = `<< /Type /Pages /Kids [${kids.map(k => k + ' 0 R').join(' ')}] /Count ${kids.length} >>`;
  const info = add(`<< /Title (${pdfStr(p.title || 'Untitled')}) /Author (${pdfStr(tp.writtenBy || '')}) /Creator (Writers Room) >>`);
  let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'; const offs = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  out += `trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return { data: out, pages: pages.length };
}
async function saveBinary(name, mime, bin) {
  if (window.Android && Android.saveBase64) { Android.saveBase64(name, mime, btoa(bin)); return; }
  const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i) & 255;
  const blob = new Blob([bytes], { type: mime });
  try { if (window.claude && claude.use) { const dl = await claude.use('downloads'); if (dl) { await dl.save({ filename: name, data: blob }); toast('Saved ' + name); return; } } } catch (e) { }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); toast('Saved ' + name);
}
function exportPDF() { flush(); const r = buildPDF(); saveBinary(safeName(P.title) + '.pdf', 'application/pdf', r.data); }

/* ---------- Final Draft (.fdx) ---------- */
function toFDX(p = P) {
  const x = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const type = { h: 'Scene Heading', a: 'Action', c: 'Character', p: 'Parenthetical', d: 'Dialogue', t: 'Transition', s: 'Shot' };
  const nums = sceneNums(p);
  const para = b => {
    if (b.t === 'b') return `<Paragraph Type="${/^END OF/i.test(b.x) ? 'End of Act' : 'New Act'}"><Text>${x(U(b.x))}</Text></Paragraph>`;
    const txt = b.t === 'p' ? '(' + b.x.replace(/^\(|\)$/g, '') + ')' : EL[b.t].caps ? U(b.x) : b.x;
    return `<Paragraph Type="${type[b.t]}"${b.t === 'h' ? ` Number="${x(nums[b.id])}"` : ''}><Text>${x(txt)}</Text></Paragraph>`;
  };
  const body = scriptUnits(p).map(u => u.kind === 'block' ? para(u.b) : u.kind === 'speech' ? [u.cue, ...u.parts].map(para).join('\n') :
    `<Paragraph><DualDialogue>${[u.L.cue, ...u.L.parts, u.R.cue, ...u.R.parts].map(para).join('')}</DualDialogue></Paragraph>`).join('\n');
  const tp = p.titlePage || {}, c = l => `<Paragraph Alignment="Center" Type="Action"><Text>${x(l)}</Text></Paragraph>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="no" ?>
<FinalDraft DocumentType="Script" Template="No" Version="5">
<Content>
${body}
</Content>
<TitlePage><Content>
${['', '', '', '', '', '', '', ''].map(c).join('')}${c(U(p.title))}${tp.episode ? c('"' + tp.episode + '"') : ''}${c('')}${c('Written by')}${c('')}${c(tp.writtenBy || '')}
${(tp.contact || '').split('\n').map(l => `<Paragraph Type="Action"><Text>${x(l)}</Text></Paragraph>`).join('')}
</Content></TitlePage>
</FinalDraft>
`;
}
