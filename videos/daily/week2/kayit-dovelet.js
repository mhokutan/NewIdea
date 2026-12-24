const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:405,height:720},deviceScaleFactor:2.6667});
const p=await ctx.newPage(); const t0=Date.now();
await p.goto('file:///home/user/coupleapp/proto/dist/lovelet-prototip.html?demo=1');await p.waitForTimeout(1500);
const act=(a,g)=>g?`[data-act="${a}"][data-arg="${g}"]`:`[data-act="${a}"]`; const tap=async s=>{await p.locator(s).first().click({force:true});await p.waitForTimeout(350)};
await tap('text=E-postama kod gönder'); await p.selectOption('[data-ch="dob-y"]','1996').catch(()=>{}); await p.locator('#f-name').fill('Ayşe').catch(()=>{});
await tap(act('dob-ok')); await tap(act('profile-next')); await tap(act('call','Sevgilim')); await tap(act('compose','first')); await p.locator('.notein').fill('Kahven hazır.'); await tap(act('note-send')); await tap(act('send-link'));
await p.waitForSelector('text=katılmak istiyor',{timeout:15000}); await p.locator('[data-in="bd"]').fill('19 Ekim').catch(()=>{}); await tap(act('bd-check')).catch(()=>{}); await tap(act('approve-yes')); await p.waitForTimeout(1500);
await tap(act('mode','bazen')); await tap(act('start')); await p.waitForSelector('.home-scr'); await p.waitForTimeout(1500);
const btn=p.locator('[data-act="dokun"]').first(); await btn.evaluate(e=>e.scrollIntoView({block:'center'})); await p.waitForTimeout(1500);
const fs=require('fs');fs.mkdirSync('f',{recursive:true});const T=Date.now();let n=0,clicked=false,times=[];
while(Date.now()-T<8000){ if(!clicked&&Date.now()-T>200){await btn.click();clicked=true;} times.push((Date.now()-T)/1000); await p.screenshot({path:`f/${String(n++).padStart(4,'0')}.jpg`,quality:96}); }
let l=''; for(let i=0;i<n;i++) l+=`file f/${String(i).padStart(4,'0')}.jpg\nduration ${((times[i+1]??8)-times[i]).toFixed(3)}\n`; fs.writeFileSync('list.txt',l); console.log('frames',n); await ctx.close(); await b.close();})();
