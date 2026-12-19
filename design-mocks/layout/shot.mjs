import { createRequire } from 'node:module'
const { chromium } = createRequire('/home/sky/.t3/projects/downtime/web/package.json')('@playwright/test')
const b=await chromium.launch(),U='file://'+process.cwd()+'/layouts.html'
await Promise.all(['A','B','C','D','P'].flatMap(v=>[['he','ok'],['en','wait']].map(async([l,s])=>{const p=await b.newPage({viewport:v=='P'?{width:390,height:844}:{width:1440,height:860},deviceScaleFactor:1.5});await p.goto(`${U}?v=${v}&lang=${l}&st=${s}`);await p.evaluate(()=>document.fonts.ready);if(l=='en')await p.evaluate(()=>document.querySelectorAll('details').forEach(d=>d.open=true));console.log(v,l,await p.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,document.documentElement.scrollHeight]));await p.screenshot({path:`${v}-${l}.png`,fullPage:true});await p.close()})))
await b.close()
