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
const SC=process.env.SCENE;
const ev=x=>p.evaluate(x);
const clean=()=>ev(()=>{__robo.store.view.toasts=[];__robo.store.view.prompt=null;__robo.store.notify();});
if(SC==='city'){ await ev(()=>{const w=__robo.store.world; w.deliveries.forEach(d=>{if(d.state==='waiting')d.state='ready'});}); await p.clock.runFor(2500);
  await p.mouse.move(180,380); for(let z=0;z<2;z++){await p.mouse.wheel(0,-240); await p.clock.runFor(700);} }
if(SC==='inside'){ await p.addStyleTag({content:'#root *{visibility:hidden!important} #root canvas{visibility:visible!important}'});
  await ev(()=>{const {store,actions}=__robo,w=store.world; let hub=Object.values(w.buildings).find(b=>b.type==='hub'); if(!hub){actions.select('0,6');actions.place('hub');hub=w.buildings['0,6'];hub.progress=null;hub.level=3;} w.coins=1e7;
    hub.layout={size:3,cells:['belt','packer','scanner','belt','chef','packer','belt','packer','scanner']}; actions.select(hub.key); actions.toggleInside(); store.view.toasts=[]; store.notify();}); await p.clock.runFor(4000); }
await p.clock.pauseAt((await ev(()=>Date.now()))+1000);
for(let i=0;i<+N;i++){ if(SC==='city'&&i%30===0){await ev(()=>{const w=__robo.store.world; w.deliveries.forEach(d=>{if(d.state==='waiting')d.state='ready'});});}
  await p.clock.runFor(33); await p.screenshot({path:`${OUT}/${String(i).padStart(4,'0')}.jpg`,quality:92}); }
await b.close();})();
