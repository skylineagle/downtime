import { createRequire } from 'node:module'
const { chromium } = createRequire('/home/sky/.t3/projects/downtime/web/package.json')('@playwright/test')
const B='http://100.70.36.113:5173',O='/home/sky/.t3/projects/downtime/design-mocks/declined'
const b=await chromium.launch(),c=await b.newContext({reducedMotion:'reduce',deviceScaleFactor:2}),p=await c.newPage()
await p.goto(B+'/login');await p.locator('#login-user').fill('nperetz');await p.locator('#login-pass').fill('password');await p.locator('#login-pass').press('Enter');await p.waitForURL(u=>u.pathname==='/')
const id=await p.evaluate(async()=>{const h={Authorization:JSON.parse(localStorage.pocketbase_auth).token};return (await(await fetch('/api/collections/downtimes/records?perPage=200',{headers:h})).json()).items.find(x=>x.status=='attention').id})
const css=`.dd p{margin:0}.dd .q{overflow-wrap:anywhere}.dd .links{display:flex;flex-wrap:wrap;gap:.5rem 1.25rem;align-items:center}
.dd .btn.hot{background:var(--acc);border-color:var(--acc);color:var(--bg)}.dd .link{color:var(--ink2)}.dd .danger{color:var(--danger)}
.d1{background:var(--acc-soft);border-radius:1rem;padding:1.125rem 1.25rem;display:grid;grid-template-columns:auto minmax(0,1fr);gap:.875rem;align-items:center}
.d1 .bad{width:2.5rem;height:2.5rem;border-radius:50%;background:var(--acc);color:var(--bg);display:grid;place-items:center}.d1 .bad svg{width:1.25rem;height:1.25rem}
.d1 h2{font:600 1.125rem/1.35 var(--sans);margin:0}.d1 .q{color:var(--ink2)}.d1 .links{grid-column:2}
.d2{display:grid;gap:.375rem}.d2 h2{display:flex;align-items:center;gap:.5rem;font:600 1.375rem/1.3 var(--sans);color:var(--acc);margin:0}.d2 h2 svg{width:1.375rem;height:1.375rem}.d2 .q{font-size:1.0625rem}.d2 .links{margin-top:.625rem}
.d3{background:var(--acc);color:var(--bg);border-radius:1rem;padding:1.125rem 1.25rem;display:flex;flex-wrap:wrap;gap:.875rem 2rem;align-items:center;justify-content:space-between}.d3 h2{font:600 1.125rem/1.35 var(--sans);margin:0}
.d3 .btn{background:var(--bg)!important;color:var(--acc)!important;border-color:transparent}.d3 .link,.d3 .link.danger{color:var(--bg);text-decoration-color:currentColor}
@media(max-width:30em){.d1 .links{grid-column:1/-1}}`
for(const [lang,dark] of [['he'],['en'],['he',1]]){
 await p.evaluate(lang=>{const a=JSON.parse(localStorage.pocketbase_auth);a.record.language=lang;localStorage.pocketbase_auth=JSON.stringify(a);localStorage.setItem('downtime.lang',lang)},lang)
 for(const v of ['D1','D2','D3']){
  const w=lang=='en'?390:1280
  await p.setViewportSize({width:w,height:lang=='en'?844:900});await p.goto(B+'/downtimes/'+id);await p.locator('.attn').waitFor();await p.locator('.feed li').first().waitFor()
  await p.evaluate(d=>{document.body.style.transition='none';document.documentElement.classList.toggle('dark',!!d)},dark);await p.addStyleTag({content:css})
  await p.evaluate(({v,he})=>{
   const at=document.querySelector('.attn'),ch=[...at.querySelectorAll('.choice')].map(e=>({i:e.querySelector('svg').outerHTML,l:e.querySelector('b').textContent,d:e.querySelector('small').textContent}))
   const row=document.querySelector('.ps-row-rejected'),who=row.querySelector('.pm bdi').textContent,q=row.querySelector('q').textContent
   const say=`<p class="say"><b><bdi>${who}</bdi></b> ${he?'דחה/תה':'declined'}: <q dir="auto">${q}</q></p>`
   const [go,mv,sw,cx]=ch,btn=(c,k='')=>`<button class="btn ${k}">${c.i}${c.l}</button>`
   const w=document.querySelector('.big-st svg').outerHTML,h=`<h2>${v=='D2'?w:''}<span><bdi>${who}</bdi> ${he?'דחה/תה':'declined'}</span></h2>`,qq=`<p class="q"><q dir="auto">${q}</q></p>`
   const L=`<div class="links"><button class="btn hot">${mv.i}${mv.l}</button><button class="link">${go.l}</button><button class="link">${sw.l}</button><button class="link danger">${cx.l}</button></div>`
   at.outerHTML=`<section class="dd ${v.toLowerCase()}">${v=='D1'?`<span class="bad">${w}</span><div>${h}${qq}</div>`:v=='D3'?`<div>${h}${qq}</div>`:h+qq}${L}</section>`
  },{v,he:lang=='he'})
  await p.evaluate(()=>{for(const e of document.querySelectorAll('body *'))if(getComputedStyle(e).position=='fixed'||(innerWidth<500&&e.tagName=='NAV'))e.style.display='none';return document.fonts.ready})
  const r=await p.evaluate(({v,m})=>{const R=q=>document.querySelector(q).getBoundingClientRect(),s=R('.d-story'),pr=R('.prose-d'),pe=R('.d-people');const y=s.top-8;if(m&&v=='B'){return{x:0,y:pe.top-12+scrollY,width:innerWidth,height:Math.min(300,pe.height)}}return v=='B'?{x:pe.left-16,y,width:s.right-pe.left+32,height:pr.top+90-y}:{x:s.left-16,y,width:s.width+32,height:pr.top+90-y}},{v,m:lang=='en'})
  await p.screenshot({path:`${O}/${v}-${lang}${dark?'-dark':''}.png`,clip:r,fullPage:true})
  console.log(v,lang,await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),Math.round(r.height))
 }}
await b.close()
