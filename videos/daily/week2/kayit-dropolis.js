// usage: node rec.js <lang> <outdir> <frames> [probe]
const {chromium}=require('playwright'); const fs=require('fs');
const ROOT='/home/user/newroboticgame';
const BUILD=fs.readFileSync(ROOT+'/scripts/check-layout.cjs','utf8').match(/const BUILD = `([\s\S]*?)`;/)[1];
const [,, LANG='en', OUT='f', N='240', PROBE]=process.argv;
(async()=>{fs.mkdirSync(OUT,{recursive:true});
const b=await chromium.launch({args:['--use-gl=swiftshader','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:360,height:640},deviceScaleFactor:3,hasTouch:true,isMobile:true});
await p.clock.install({time:new Date('2026-12-24T12:00:00')});
await p.addInitScript(l=>{localStorage.clear();localStorage.setItem('dropolis.notify','off');localStorage.setItem('dropolis.qualityChoice','high');localStorage.setItem('dropolis-lang',l)},LANG);
await p.goto('http://localhost:5191/');await p.waitForSelector('.hud',{timeout:180000});await p.clock.runFor(2000);
const intro=await p.$('.ada-intro button'); if(intro)await intro.click({force:true});
await p.evaluate(()=>{__robo.store.view.tourSkip=true}); await p.evaluate(BUILD); await p.clock.runFor(4000);
await p.addStyleTag({content:'#root *{visibility:hidden!important} #root canvas{visibility:visible!important}'});
const proj=()=>p.evaluate(async()=>{const w=__robo.store.world; const t=Object.values(w.buildings).find(x=>x.type==='tower'); const {getPlotCenter}=await import('/src/domain/city/getPlotCenter.ts'); const c=getPlotCenter(t.key); const v=__camera.position.clone().set(c.x,3,c.z).project(__camera); return {x:(v.x+1)/2*innerWidth,y:(1-v.y)/2*innerHeight};});
await p.evaluate(()=>{const {store,actions}=__robo,w=store.world; let t=Object.values(w.buildings).find(x=>x.type==='tower'); if(!t){actions.select('0,6');actions.place('tower');t=w.buildings['0,6']; t.progress=null;} w.mars.nextLaunchAt=0; window.__t=t.key; actions.select(t.key); actions.select(null); store.view.toasts=[]; store.notify();});
await p.clock.runFor(1500);
for(let z=0;z<4;z++){const q=await proj(); console.log(JSON.stringify(q)); await p.mouse.move(180,330); await p.mouse.down(); await p.mouse.move(180+(180-q.x),330+(380-q.y),{steps:8}); await p.mouse.up(); await p.clock.runFor(600); await p.mouse.move(180,380); await p.mouse.wheel(0,-240); await p.clock.runFor(800);}
console.log(JSON.stringify(await proj()));
await p.clock.runFor(1500);
await p.clock.pauseAt((await p.evaluate(()=>Date.now()))+1000);
const launchAt=PROBE?0:4;
for(let i=0;i<+N;i++){ if(!PROBE && i===90){ await p.evaluate(()=>{const m=__robo.store.world.mars; m.colonists=24; m.short=null; __robo.actions.toggleMap(); __robo.store.view.toasts=[]; __robo.store.notify();}); await p.clock.runFor(3500); const drag=async(x,y)=>{await p.mouse.move(180,330); await p.mouse.down(); await p.mouse.move(180+(180-x),330+(360-y),{steps:8}); await p.mouse.up(); await p.clock.runFor(700);};
 await drag(215,250); for(let z=0;z<3;z++){await p.mouse.move(180,360); await p.mouse.wheel(0,-240); await p.clock.runFor(900);} await p.clock.runFor(1500); } if(i===launchAt) await p.evaluate(()=>{const {store,actions}=__robo; actions.select(window.__t); actions.launch(); actions.select(null); store.view.toasts=[]; store.notify();});
  await p.clock.runFor(PROBE?500:33); await p.screenshot({path:`${OUT}/${String(i).padStart(4,'0')}.jpg`,quality:92}); }
await b.close();})();
