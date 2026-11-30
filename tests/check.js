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
vm.runInContext(src('data.js')+src('core.js')+src('io.js').replace(/async function/g,'async function')+';this.T={FORMATS,STRUCTURES,parseFountain,toFountain,newProject,layout,scenes,cast,wrapLines,get DB(){return DB},setP:p=>P=p}',ctx);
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
console.log('writers-room.html OK:',scripts.length,'scripts,',(html.length/1024).toFixed(0),'KB');
