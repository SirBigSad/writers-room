/* Checks run before every build: the bundle is fresh, every script parses, and the core logic works.
   Run: node tests/check.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),cp=require('child_process');
const root=path.join(__dirname,'..');
cp.execFileSync(process.execPath,[path.join(root,'build.js'),'--check'],{stdio:'inherit'});
const html=fs.readFileSync(path.join(root,'writers-room.html'),'utf8');
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
scripts.forEach((s,i)=>new vm.Script(s,{filename:'script'+i+'.js'}));
for(const id of ['tabs','main','vLib','vScript','vOutline','vScenes','vCast','vBible','vCoach','kb','kbSug','kbEls','dlg','scrim','toast','fileIn','menuBtn','back','ttl'])
  if(!html.includes('id="'+id+'"'))throw new Error('missing element #'+id);
// logic checks on data + core + io without a browser
const ctx={console,document:{createElement:()=>({}),addEventListener(){} ,querySelector:()=>null},window:{addEventListener(){}},localStorage:{getItem:()=>null,setItem(){}},addEventListener(){},setTimeout,clearTimeout};
ctx.window=ctx;vm.createContext(ctx);
const src=f=>fs.readFileSync(path.join(root,'src',f),'utf8');
vm.runInContext(src('data.js')+src('core.js')+src('io.js')+src('pdf.js')+src('prod.js')+';this.T={FORMATS,STRUCTURES,parseFountain,toFountain,newProject,layout,scenes,cast,wrapLines,buildPDF,toFDX,sceneNums,scriptUnits,get DB(){return DB},setP:p=>P=p}',ctx);
const T=ctx.T;
for(const [k,f] of Object.entries(T.FORMATS)) for(const s of f.structures) if(!T.STRUCTURES[s]) throw new Error(k+' uses missing structure '+s);
const fo=`Title: Test\nAuthor: Me\n\nINT. KITCHEN - DAY\n\nDALE (40s) stands.\n\nDALE\n(quiet)\nHello there.\n\nROSA\nHi.\n\nCUT TO:\n\n> ACT ONE <\n\n.ROOFTOP\n\n[[a note]]`;
const r=T.parseFountain(fo);
const types=r.blocks.map(b=>b.t).join('');
if(types!=='hacpdcdtbhn')throw new Error('fountain parse gave '+types);
if(r.titlePage.title!=='Test')throw new Error('title page not parsed');
const p=T.newProject('X','film');p.blocks=r.blocks;T.setP(p);
const back=T.parseFountain(T.toFountain(p)).blocks.map(b=>b.t).join('');
if(back!==types)throw new Error('fountain round trip gave '+back);
const sc=T.scenes(p);if(sc.length!==2||!sc[0].chars.has('DALE'))throw new Error('scene detection failed');
const c=T.cast(p);if(!c.DALE||c.DALE.lines!==1)throw new Error('cast detection failed');
// a 55-line page: 110 short action lines should be about 4 pages
p.blocks=Array.from({length:110},(_,i)=>({id:'b'+i,t:'a',x:'Line '+i}));
const pg=T.layout(p).pages;if(pg<3.5||pg>4.6)throw new Error('page estimate off: '+pg);
// dual dialogue survives a Fountain round trip and pairs up
const du=T.parseFountain('INT. A - DAY\n\nBOB\nHi.\n\nSUE ^\nHey.\n').blocks;
if(!du.find(b=>b.t==='c'&&b.dual))throw new Error('dual cue not parsed');
p.blocks=du;if(!/SUE \^/.test(T.toFountain(p)))throw new Error('dual not exported');
if(!T.scriptUnits(p).some(u=>u.kind==='dual'))throw new Error('dual not paired');
// PDF: valid structure, long speech breaks with (MORE)/(CONT'D)
p.blocks=[{id:'h1',t:'h',x:'INT. ROOM - DAY'},{id:'c1',t:'c',x:'BOB'},{id:'d1',t:'d',x:Array(700).fill('word').join(' ')}];
const pdf=T.buildPDF(p);
if(!/^%PDF-1\.4/.test(pdf.data)||!/%%EOF\n$/.test(pdf.data))throw new Error('pdf not well formed');
if(pdf.pages<2)throw new Error('pdf pages '+pdf.pages);
if(!pdf.data.includes('\\(MORE\\)')||!pdf.data.includes("(BOB \\(CONT'D\\))"))throw new Error('pdf missing MORE/CONTD');
const xr=+pdf.data.match(/startxref\n(\d+)/)[1];if(pdf.data.slice(xr,xr+4)!=='xref')throw new Error('pdf xref offset wrong');
const off=[...pdf.data.matchAll(/(\d{10}) 00000 n /g)].map(m=>+m[1]);off.forEach((o,i)=>{if(!pdf.data.slice(o).startsWith((i+1)+' 0 obj'))throw new Error('pdf object offset '+(i+1))});
// FDX
const fdx=T.toFDX(p);if(!/<FinalDraft[\s\S]*Type="Scene Heading" Number="1"/.test(fdx))throw new Error('fdx');
// locked scene numbers: a new scene after 1 becomes 1A
p.blocks=[{id:'a',t:'h',x:'INT. A - DAY',sn:'1'},{id:'n',t:'h',x:'INT. NEW - DAY'},{id:'b',t:'h',x:'INT. B - DAY',sn:'2'}];p.rev={locked:true};
const sn=T.sceneNums(p);if(sn.n!=='1A'||sn.b!=='2')throw new Error('locked numbers '+JSON.stringify(sn));
console.log('writers-room.html OK:',scripts.length,'scripts,',(html.length/1024).toFixed(0),'KB');
