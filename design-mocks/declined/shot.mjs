import { createRequire } from 'node:module'
const { chromium } = createRequire('/home/sky/.t3/projects/downtime/web/package.json')('@playwright/test')
const B='http://100.70.36.113:5173',O='/home/sky/.t3/projects/downtime/design-mocks/declined'
const b=await chromium.launch(),c=await b.newContext({reducedMotion:'reduce',deviceScaleFactor:2}),p=await c.newPage()
await p.goto(B+'/login');await p.locator('#login-user').fill('nperetz');await p.locator('#login-pass').fill('password');await p.locator('#login-pass').press('Enter');await p.waitForURL(u=>u.pathname==='/')
const id=await p.evaluate(async()=>{const h={Authorization:JSON.parse(localStorage.pocketbase_auth).token};return (await(await fetch('/api/collections/downtimes/records?perPage=200',{headers:h})).json()).items.find(x=>x.status=='attention').id})
const css=`@media(max-width:47.4375em){.frame ~ nav,nav.top,.tabs,.nav{display:none!important}}
.mk{display:grid;gap:.875rem}.mk p{margin:0}.mk .say{overflow-wrap:anywhere}.mk .say b{font-weight:600}
.mk .row{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem}.mk .btn:not(.primary){background:var(--soft);border-color:transparent}.mk .btn.bare{background:none;color:var(--danger)}
.mk .links{display:flex;flex-wrap:wrap;gap:.375rem 1.25rem;align-items:center}.mk .links .link{color:var(--ink2)}.mk .links .danger{color:var(--danger)}
.mkmenu{width:19rem;max-width:100%;padding:.375rem;border-radius:.875rem;background:var(--panel);box-shadow:0 0 0 1px var(--line),0 .75rem 2rem #0002;display:grid}
.mkmenu div{display:grid;grid-template-columns:1.125rem 1fr;gap:0 .75rem;padding:.5rem .625rem;border-radius:.5rem}.mkmenu div:first-child{background:var(--soft)}.mkmenu small{grid-column:2;color:var(--mute);font-size:.84375rem;line-height:1.35}.mkmenu b{font-weight:500}.mkmenu .danger b,.mkmenu .danger svg{color:var(--danger)}
.mkp{grid-column:2/-1;grid-row:4;display:flex;flex-wrap:wrap;gap:.375rem;margin-top:.5rem}.mkp .btn{min-height:2rem;padding:.25rem .6875rem;font-size:.875rem}.mkp .btn:not(.primary){background:var(--soft);border-color:transparent}.mkp .bare{background:none!important;color:var(--danger)}`
for(const lang of ['he','en']){
 await p.evaluate(lang=>{const a=JSON.parse(localStorage.pocketbase_auth);a.record.language=lang;localStorage.pocketbase_auth=JSON.stringify(a);localStorage.setItem('downtime.lang',lang)},lang)
 for(const v of ['now','A','B','C','D']){
  const w=lang=='en'?390:1280
  await p.setViewportSize({width:w,height:lang=='en'?844:900});await p.goto(B+'/downtimes/'+id);await p.locator('.attn').waitFor();await p.locator('.feed li').first().waitFor()
  await p.addStyleTag({content:css})
  await p.evaluate(({v,he})=>{
   const at=document.querySelector('.attn'),ch=[...at.querySelectorAll('.choice')].map(e=>({i:e.querySelector('svg').outerHTML,l:e.querySelector('b').textContent,d:e.querySelector('small').textContent}))
   const row=document.querySelector('.ps-row-rejected'),who=row.querySelector('.pm bdi').textContent,q=row.querySelector('q').textContent
   const say=`<p class="say"><b><bdi>${who}</bdi></b> ${he?'דחה/תה':'declined'}: <q dir="auto">${q}</q></p>`
   const [go,mv,sw,cx]=ch,btn=(c,k='')=>`<button class="btn ${k}">${c.i}${c.l}</button>`
   if(v=='A')at.outerHTML=`<section class="mk">${say}<div class="row">${btn(go,'primary')}${btn(mv)}${btn(sw)}${btn(cx,'bare')}</div></section>`
   if(v=='B'){at.remove();row.insertAdjacentHTML('beforeend',`<div class="mkp">${btn(go,'primary')}${btn(mv)}${btn(sw)}${btn(cx,'bare')}</div>`)}
   if(v=='C')at.outerHTML=`<section class="mk">${say}<div class="row"><button class="btn primary">${he?'איך ממשיכים?':'What now?'} <span>▾</span></button></div><div class="mkmenu">${ch.map((c,i)=>`<div class="${i==3?'danger':''}">${c.i}<b>${c.l}</b><small>${c.d}</small></div>`).join('')}</div></section>`
   if(v=='D')at.outerHTML=`<section class="mk">${say}<div class="links">${btn(mv,'primary')}<button class="link">${go.l}</button><button class="link">${sw.l}</button><button class="link danger">${cx.l}</button></div></section>`
  },{v,he:lang=='he'})
  await p.evaluate(()=>{for(const e of document.querySelectorAll('body *'))if(getComputedStyle(e).position=='fixed'||(innerWidth<500&&e.tagName=='NAV'))e.style.display='none';return document.fonts.ready})
  const r=await p.evaluate(({v,m})=>{const R=q=>document.querySelector(q).getBoundingClientRect(),s=R('.d-story'),pr=R('.prose-d'),pe=R('.d-people');const y=s.top-8;if(m&&v=='B'){return{x:0,y:pe.top-12+scrollY,width:innerWidth,height:Math.min(300,pe.height)}}return v=='B'?{x:pe.left-16,y,width:s.right-pe.left+32,height:pr.top+90-y}:{x:s.left-16,y,width:s.width+32,height:pr.top+90-y}},{v,m:lang=='en'})
  await p.screenshot({path:`${O}/${v}-${lang}.png`,clip:r,fullPage:true})
  console.log(v,lang,await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),Math.round(r.height))
 }}
await b.close()
