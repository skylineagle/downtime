// Draws three from→to styles into the real downtime page (nothing is saved) and screenshots them.
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
const { chromium } = createRequire('/home/sky/.t3/projects/downtime/web/package.json')('@playwright/test')
const B='http://100.70.36.113:5173', D='/home/sky/.t3/projects/downtime/design-mocks/from-to', O=D+'/shots'
const css=readFileSync(D+'/mock.css','utf8')
const draw=({style,lang,o,css})=>{
  if(!document.getElementById('mk')){const s=document.createElement('style');s.id='mk';s.textContent=css;document.head.append(s)}
  const he=lang==='he', L=he?{s:'מתחיל',e:'מסתיים',r:'החלטה על חזרה לאחור עד',r2:'מועד אחרון לחזרה לאחור',same:'אותו יום',h:'שעות',m:'דק׳',up:'הכול חוזר לפעול'}:{s:'Starts',e:'Ends',r:'Roll back by',r2:'Last time to roll back',h:'h',m:'min',up:'Ends'}
  const S=new Date(o.start),E=new Date(o.end),R=o.rb?new Date(E-o.rb*6e4):null, min=(E-S)/6e4
  const hm=d=>`<bdi class="num">${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}</bdi>`
  const day=d=>d.toLocaleDateString(he?'he':'en-GB',{weekday:'short',day:'numeric',month:'short'}).replace(',','')
  const dur=m=>{const h=Math.floor(m/60),x=m%60;return [h&&`${h} ${he?(h===1?'שעה':L.h):(h===1?'hour':'hours')}`,x&&`${x} ${L.m}`].filter(Boolean).join(' ')}
  const days=Math.round((new Date(S).setHours(0,0,0,0)-new Date().setHours(0,0,0,0))/864e5), inn=he?`בעוד ${days} ימים`:`in ${days} days`
  const other=S.toDateString()!==E.toDateString()
  const ic='<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>'
  let h
  if(style==='a') h=`<div class="a"><div class="a-p"><small>${L.s}</small><b>${hm(S)}</b><span>${day(S)} <i>${inn}</i></span></div>
    <div class="a-m"><span class="a-d">${dur(min)}</span><span class="a-l"></span>${R?`<span class="a-r">${ic}${L.r} <b>${hm(R)}</b></span>`:''}</div>
    <div class="a-p"><small>${L.e}</small><b>${hm(E)}</b><span>${day(E)}</span></div></div>`
  if(style==='b'){
    const step=[15,30,60,120,180,360,720,1440].find(s=>min/s<=(innerWidth<760?4:9))??1440, pad=min*.07*6e4, a=+S-pad,z=+E+pad, pc=t=>((t-a)/(z-a)*100).toFixed(2)+'%'
    let ticks='';const t0=new Date(S);t0.setHours(0,0,0,0)
    for(let t=+t0;t<z;t+=step*6e4) if(t>a+pad*.3&&t<z-pad*.3){const d=new Date(t),mid=d.getHours()+d.getMinutes()===0;ticks+=`<span class="b-t${mid?' mid':''}" style="inset-inline-start:${pc(t)}">${mid?day(d):hm(d)}</span>`}
    h=`<div class="b"><div class="b-h"><b>${day(S)}, ${hm(S)} <span class="ar">→</span> ${other?day(E)+', ':''}${hm(E)}</b><span>${dur(min)}</span><i>${inn}</i></div>
    <div class="b-r"><span class="b-track"></span><span class="b-b" style="inset-inline-start:${pc(+S)};width:calc(${pc(+E)} - ${pc(+S)})"></span>
    ${R?`<span class="b-k${(R-S)/(E-S)>.5?' end':''}" style="inset-inline-start:${pc(+R)}"><em>${L.r} ${hm(R)}</em></span>`:''}${ticks}</div></div>`}
  if(style==='c') h=`<ol class="c"><li><b>${hm(S)}</b><span>${L.s}</span><small>${day(S)} · ${inn}</small></li>
    ${R?`<li class="c-r"><b>${hm(R)}</b><span>${L.r2}</span><small>${he?`${dur(o.rb)} לפני הסוף`:`${dur(o.rb)} before the end`}</small></li>`:''}
    <li class="c-e"><b>${hm(E)}</b><span>${L.e}</span><small>${day(E)} · ${he?`סה״כ ${dur(min)}`:`${dur(min)} in all`}</small></li></ol>`
  const w=document.querySelector('.d-when'); w.className='d-when mk'; w.innerHTML='<dd>'+h+'</dd>'
}
const b=await chromium.launch(), c=await b.newContext({deviceScaleFactor:2,viewport:{width:1440,height:900}}), p=await c.newPage()
await p.goto(B+'/login'); await p.locator('#login-user').fill('nperetz'); await p.locator('#login-pass').fill('password'); await p.locator('#login-pass').press('Enter')
await p.waitForURL(u=>u.pathname==='/')
const d=await p.evaluate(async()=>{const h={Authorization:JSON.parse(localStorage.pocketbase_auth).token};return (await(await fetch('/api/collections/downtimes/records?perPage=200',{headers:h})).json()).items.find(x=>/Q1 HQ data-cent/.test(x.name))})
const long={start:d.start,end:d.end,rb:d.rollback_minutes}, short={start:d.start,end:new Date(+new Date(d.start)+90*6e4).toISOString(),rb:0}
for(const [k,lang,theme,w,o] of [['page','en','light',1440,long],['short','en','light',1440,short],['he','he','dark',1440,long],['phone','en','light',390,long],['small','en','light',1024,long]]){
  await p.evaluate(([l,t])=>{localStorage.setItem('downtime.lang',l);localStorage.setItem('downtime.theme',t)},[lang,theme])
  await p.setViewportSize({width:w,height:900}); await p.goto(B+'/downtimes/'+d.id); await p.locator('.feed li').first().waitFor(); await p.evaluate(()=>document.fonts.ready)
  for(const style of ['a','b','c']){ await p.evaluate(draw,{style,lang,o,css})
    const m=await p.evaluate(()=>{const f=document.querySelector('.d-facts'),r=f.getBoundingClientRect();return [Math.round(r.height),document.querySelector('.d-when').scrollWidth-document.querySelector('.d-when').clientWidth,document.documentElement.scrollHeight-innerHeight]})
    console.log(k,style,'height/overflow/pagescroll',m.join(' '))
    if(k==='page') await p.screenshot({path:`${O}/${style}-page.png`})
    else await p.locator('.d-facts').screenshot({path:`${O}/${style}-${k}.png`}) }
}
const q=await c.newPage(); await q.setViewportSize({width:1280,height:800})
for(const s of ['a','b','c']){const im=n=>`data:image/png;base64,${readFileSync(`${O}/${s}-${n}.png`).toString('base64')}`
  await q.setContent(`<style>body{margin:0;padding:24px;background:#eceae5;font:600 15px system-ui;color:#555}img{display:block;width:100%;border-radius:12px;margin:6px 0 20px}.r{display:grid;grid-template-columns:1fr 350px;gap:24px}.p{height:520px;overflow:hidden;border-radius:12px;margin:6px 0 20px}.p img{margin:0}</style>On the page<div class=p><img src="${im('page')}"></div><div class=r><div>Short, same day, no rollback time<img src="${im('short')}">Hebrew, dark<img src="${im('he')}"></div><div>Phone<img src="${im('phone')}"></div></div>`)
  await q.screenshot({path:`${O}/${s}-sheet.png`,fullPage:true})}
await b.close()
