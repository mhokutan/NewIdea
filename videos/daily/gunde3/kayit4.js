const {chromium}=require('playwright'); const fs=require('fs');
const ROOT='/home/user/newroboticgame';
const BUILD=fs.readFileSync(ROOT+'/scripts/check-layout.cjs','utf8').match(/const BUILD = `([\s\S]*?)`;/)[1];
let window_key; const SC=process.env.SCENE, OUT='s_'+SC, N=+(process.env.N||150);
(async()=>{fs.mkdirSync(OUT,{recursive:true});
for(let i=0;i<90;i++){try{await fetch('http://localhost:5191/');break}catch(e){await new Promise(r=>setTimeout(r,1000))}}
const b=await chromium.launch({args:['--use-gl=swiftshader','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:360,height:640},deviceScaleFactor:3,hasTouch:true,isMobile:true});
await p.clock.install({time:new Date('2026-12-24T12:00:00')});
await p.addInitScript(()=>{localStorage.clear();localStorage.setItem('dropolis.notify','off');localStorage.setItem('dropolis.qualityChoice','high');localStorage.setItem('dropolis-lang','en')});
await p.goto('http://localhost:5191/');await p.waitForSelector('.hud',{timeout:180000});await p.clock.runFor(2000);
const intro=await p.$('.ada-intro button'); if(intro)await intro.click({force:true});
const ev=(x,a)=>p.evaluate(x,a);
await ev(()=>{__robo.store.view.tourSkip=true});
await p.addStyleTag({content:'#root *{visibility:hidden!important} #root canvas{visibility:visible!important}'});
const quiet=()=>ev(()=>{const v=__robo.store.view; v.toasts=[];v.prompt=null;v.selected=null;v.welcome=null;v.levelOpen=false;__robo.store.notify();});
const proj=(x,z)=>ev(([x,z])=>{const v=__camera.position.clone().set(x,1,z).project(__camera); return {x:(v.x+1)/2*innerWidth,y:(1-v.y)/2*innerHeight}},[x,z]);
const center=async(x,z)=>{for(let i=0;i<3;i++){const q=await proj(x,z); await p.mouse.move(180,330); await p.mouse.down(); await p.mouse.move(180+(180-q.x),330+(380-q.y),{steps:8}); await p.mouse.up(); await p.clock.runFor(600);}};
const wheel=async(dy,n)=>{for(let i=0;i<n;i++){await p.mouse.move(180,380); await p.mouse.wheel(0,dy); await p.clock.runFor(700);}};
let plan=[];
if(SC==='grow'){ plan=await ev(()=>{const {store}=__robo,w=store.world; w.coins=2e6;w.level=12;w.gems=300;w.introDone=true;w.mission=14;w.side=undefined;
  for(let i=0;i<4;i++)for(let j=0;j<4;j++)w.land['r'+i+'_'+j]=true; for(let k=0;k<=8;k++)for(let i=0;i<12;i++)w.roads['h'+i+'_'+k]=true; for(let i=0;i<=12;i++)for(let k=0;k<8;k++)w.roads['v'+i+'_'+k]=true; w.roadsRev+=1; store.notify();
  const T=['house','house','pshop','house','resto','park','house','solar','house','depot','power','house']; const out=[];
  for(let i=1;i<10;i++)for(let j=1;j<8;j++){const k=i+','+j; if(!w.buildings[k]) out.push([k,T[(i*5+j*3)%T.length],1+((i+j)%3)])}
  const d=(k)=>{const [i,j]=k.split(',').map(Number); return Math.hypot(i-5,j-4)}; return out.sort((a,b)=>d(a[0])-d(b[0]));});
  await p.clock.runFor(3000); }
else { await ev(BUILD); if(SC==='night'){ await ev(async()=>{const {NIGHT_RULES}=await import('/src/domain/catalog/nightRules.ts'); const w=__robo.store.world; w.twist='night'; w.time=NIGHT_RULES.cycle*1.5+10; __robo.store.notify();}); } await p.clock.runFor(4000); }
await quiet();
if(SC==='grow'){ const {x,z}=await ev(async()=>{const {getPlotCenter}=await import('/src/domain/city/getPlotCenter.ts'); return getPlotCenter('5,4')}); await center(x,z); await wheel(-240,1); }
if(SC==='night'){ await wheel(-240,2); await ev(()=>{__robo.store.world.deliveries.forEach(d=>{if(d.state==='waiting')d.state='ready'});}); await p.clock.runFor(1500); }
if(SC==='belt'){ const t=await ev(async()=>{const {store,actions}=__robo,w=store.world; let hub=Object.values(w.buildings).find(b=>b.type==='hub'); if(!hub){actions.select('0,6');actions.place('hub');hub=w.buildings['0,6'];hub.progress=null;hub.level=3;} w.coins=1e7;
   hub.layout={size:3,cells:['belt','belt','packer','belt','scanner','belt','packer','belt','belt']}; actions.select(hub.key); actions.toggleInside(); store.view.toasts=[]; store.notify(); const {getPlotCenter}=await import('/src/domain/city/getPlotCenter.ts'); return getPlotCenter(hub.key)});
   await p.clock.runFor(4000); await wheel(-200,3); await center(t.x,t.z); }
if(SC==='build'){ const t=await ev(async()=>{const {store,actions}=__robo,w=store.world; const {getPlotCenter}=await import('/src/domain/city/getPlotCenter.ts');
   const h=Object.values(w.buildings).filter(b=>b.type==='house').sort((a,c)=>{const d=k=>{const q=getPlotCenter(k);return Math.hypot(q.x-10,q.z-13)};return d(a.key)-d(c.key)})[0];
   h.level=3; h.progress=0.02; h.buildSeconds=600; w.coins=1e7; store.notify(); window.__h=h.key; return getPlotCenter(h.key)});
   await center(t.x,t.z); await wheel(-240,3); await center(t.x,t.z); }
if(SC==='follow'){ await ev(()=>{__robo.store.world.deliveries.forEach(d=>{if(d.state==='waiting')d.state='ready'});}); await p.clock.runFor(1200); await wheel(-240,2); }
if(SC==='upgrade'||SC==='zoomout'){ const t=await ev(async()=>{const {store,actions}=__robo,w=store.world; const {getPlotCenter}=await import('/src/domain/city/getPlotCenter.ts');
   const h=Object.values(w.buildings).filter(b=>b.type==='house').sort((a,c)=>{const d=k=>{const q=getPlotCenter(k);return Math.hypot(q.x-14,q.z-10)};return d(a.key)-d(c.key)})[0];
   h.level=Math.max(1,Math.min(2,h.level)); w.coins=1e7; return {key:h.key,...getPlotCenter(h.key)}});
  await center(t.x,t.z); await wheel(-240,SC==='zoomout'?4:3); await center(t.x,t.z); window_key=t.key;
  if(SC==='upgrade'){ await ev(k=>{const {store,actions}=__robo; actions.select(k); actions.upgrade(); const b=store.world.buildings[k]; if(b&&b.progress!==null&&b.progress!==undefined){b.progress=0.3;b.buildSeconds=600;} store.view.selected=null; store.notify();},t.key); await p.clock.runFor(2500); } }
await quiet();
await p.clock.pauseAt((await ev(()=>Date.now()))+1000);
let pi=0; const track=[];
const courier=()=>ev(async()=>{const w=__robo.store.world; const {getMoverPoint}=await import('/src/domain/movers/getMoverPoint.ts'); const list=w.movers.filter(m=>m.kind!=='crew'&&m.path); const m=window.__m&&list.find(x=>x.id===window.__m)||list.sort((a,b)=>(b.path?.length||0)-(a.path?.length||0))[0]; if(!m)return null; window.__m=m.id; const q=getMoverPoint(w,m).at; const v=__camera.position.clone().set(q.x,0.5,q.z).project(__camera); return {x:(v.x+1)/2,y:(1-v.y)/2,k:m.kind}});
for(let i=0;i<N;i++){
  if(SC==='grow'&&i>2){ const n=Math.min(plan.length,Math.floor((i-2)*0.55)+1); if(n>pi){ await ev(list=>{const {store,actions}=__robo,w=store.world; for(const [k,type,level] of list){w.coins=2e6; actions.select(k); actions.place(type); const b=w.buildings[k]; if(b){b.progress=null;b.level=level;}} actions.select(null); store.view.toasts=[]; store.view.levelOpen=false; store.notify();}, plan.slice(pi,n)); pi=n; } }
  if(SC==='zoomout'&&i>8&&i%3===0){ await p.mouse.move(180,380); await p.mouse.wheel(0,22); }
  if(SC==='build'){ await ev(x=>{const b=__robo.store.world.buildings[window.__h]; if(b){ if(x<0.93){b.progress=x;} else {b.progress=null;} } __robo.store.notify();}, i/130); }
  if(SC==='follow'&&i%30===0){ await ev(()=>{__robo.store.world.deliveries.forEach(d=>{if(d.state==='waiting')d.state='ready'});}); }
  if(SC==='night'){ if(i===0){await p.mouse.move(260,420); await p.mouse.down();} await p.mouse.move(260-i*1.1,420-i*0.35); }
  await p.clock.runFor(33); if(SC==='follow'){track.push(await courier());} await p.screenshot({path:`${OUT}/${String(i).padStart(4,'0')}.jpg`,quality:92}); }
fs.writeFileSync(OUT+'/track.json',JSON.stringify(track)); await b.close();})();
