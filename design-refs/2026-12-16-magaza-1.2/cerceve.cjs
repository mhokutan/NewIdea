// Node.js, Playwright, Sharp. Usage in SABLON.md.
const fs=require('node:fs'),path=require('node:path'),sharp=require(process.env.SHARP_PATH||'sharp'),{chromium}=require('playwright')
const titles={
  "en": [
    "Which promo|will take off?",
    "Make your|call",
    "Call it|before the crowd",
    "Follow the|creators you like",
    "Grow|your chain",
    "Race to|1,000 links"
  ],
  "tr": [
    "Hangi tanıtım|tutacak?",
    "Tahminini|yap",
    "Herkesten önce|tahmin et",
    "Sevdiğin üreticileri|takip et",
    "Zincirini|büyüt",
    "1.000 halkaya|ilk sen ulaş"
  ],
  "es": [
    "¿Qué promo|triunfará?",
    "Haz tu|predicción",
    "Predice antes|que nadie",
    "Sigue a los|creadores que te gustan",
    "Haz crecer|tu cadena",
    "Llega primero|a 1.000 enlaces"
  ],
  "de": [
    "Welche Promo|startet durch?",
    "Gib deinen|Tipp ab",
    "Tippe vor|allen anderen",
    "Folge Creatorn,|die dir gefallen",
    "Lass deine|Kette wachsen",
    "Wer schafft|1.000 Glieder?"
  ],
  "fr": [
    "Quelle promo|va décoller ?",
    "Fais ta|prédiction",
    "Prédis avant|tout le monde",
    "Suis les créateurs|que tu aimes",
    "Fais grandir|ta chaîne",
    "Cap sur|1 000 liens"
  ],
  "pt": [
    "Qual promo|vai bombar?",
    "Faça seu|palpite",
    "Dê seu palpite|antes de todos",
    "Siga os criadores|que você curte",
    "Faça sua|corrente crescer",
    "Corrida pelos|1.000 elos"
  ]
}
const root=path.resolve(process.argv[2]||'.'),stage=process.argv[3]||'en',dest=path.join(__dirname,'cerceveli')
const font=ext=>'data:font/woff2;base64,'+fs.readFileSync(path.join(root,'web/landing/public/fonts/zincir/instrument-sans-latin'+ext+'-700-normal.woff2')).toString('base64')
const css=['','-ext'].map((ext,i)=>'@font-face{font-family:Instrument;src:url('+font(ext)+');font-weight:700;unicode-range:'+(i?'U+0100-024F,U+1E00-1EFF':'U+0000-00FF,U+2000-206F,U+20AC,U+2122')+'}').join('')
async function main(){
 if(!['en','rest','all'].includes(stage))throw Error('en | rest | all')
 let browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--disable-background-networking']})
 try{
 let page=await browser.newPage(),count=0
 for(let os of ['ios','android']){
 const android=os==='android',W=android?1152:1320,H=android?2048:2868,w=android?726:1044,h=Math.round(w*(android?2992/1344:2868/1320)),x=(W-w)/2,y=H-h-(android?64:90),r=android?34:51
 await page.setViewportSize({width:W,height:H})
 await page.setContent(`<!doctype html><meta charset="UTF-8"><style>${css}
 *{box-sizing:border-box}body{margin:0;background:#0B1B3A;overflow:hidden}
 main{position:absolute;inset:0;background:radial-gradient(ellipse 78% 58% at 50% 59%,#284777 0%,#132A55 50%,#0B1B3A 97%)}
 .title{position:absolute;top:${android?15:22}px;left:0;width:100%;height:${y-(android?53:76)}px;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:Instrument,sans-serif;font-weight:700;line-height:1.025;letter-spacing:-.046em;color:#fff}
 span{width:max-content;white-space:pre}span+span{color:#FFD60A}
 .shell{position:absolute;left:${x-18}px;top:${y-18}px;width:${w+36}px;height:${h+36}px;border-radius:${r+18}px;background:linear-gradient(135deg,#eef5ff,#6781a5 19%,#acc1de 40%,#41577a 67%,#b0c7e4);box-shadow:0 22px 80px #020816b0,0 0 0 2px #07132c}
 .shell:before{content:"";position:absolute;inset:5px;background:#050910;border-radius:${r+13}px}
 </style><main><div class="title"><span>İ</span><span>A</span></div><div class="shell"></div></main>`)
 await page.evaluate(async()=>{await document.fonts.ready;if([...document.fonts].some(f=>f.status!=='loaded'))throw Error('Instrument Sans')})
 let mask=Buffer.from('<svg width="'+w+'" height="'+h+'" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" rx="'+r+'" fill="white"/></svg>')
 for(let [lang,head] of Object.entries(titles)){
 let first=lang==='en'&&!android
 if(stage==='en'&&!first||stage==='rest'&&first)continue
 let src=path.join(root,'store/assets/1.2.0',android?'android':'',lang),out=path.join(dest,os,lang)
 fs.mkdirSync(out,{recursive:true})
 let files=fs.readdirSync(src).filter(f=>/^0[1-6]-.*\.png$/.test(f)).sort()
 for(let i=0;i<6;i++){
 if(android&&lang==='es'&&i===4)continue
 let name=files.find(f=>f.startsWith('0'+(i+1)+'-')),input=path.join(src,name)
 let m=await sharp(input).metadata()
 if(m.width!==(android?1344:1320)||m.height!==(android?2992:2868))throw Error(name+' '+m.width+'x'+m.height)
 let size=await page.evaluate(({label,W,y,android})=>{
 let t=document.querySelector('.title'),lines=[...t.children]
 label.split('|').forEach((s,j)=>lines[j].textContent=s)
 for(let n=android?116:164;n>=68;n--){
 t.style.fontSize=n+'px'
 if(lines.every(l=>{let b=l.getBoundingClientRect();return b.left>W*.075&&b.right<W*.925&&b.top>y*.11&&b.bottom<y*.84}))return n
 }throw Error(label)
 },{label:head[i],W,y,android})
 let bg=await page.screenshot(),screen=await sharp(input).resize(w,h,{fit:'fill'}).ensureAlpha().composite([{input:mask,blend:'dest-in'}]).png().toBuffer()
 await sharp(bg).composite([{input:screen,left:x,top:y}]).removeAlpha().png({compressionLevel:6}).toFile(path.join(out,name))
 count++;console.log(os,lang,name,size)
 }
 }
 }
 if(count!==({en:6,rest:65,all:71})[stage])throw Error('count '+count)
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
