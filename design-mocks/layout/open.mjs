import { createRequire } from 'node:module'
const { chromium } = createRequire('/home/sky/.t3/projects/downtime/web/package.json')('@playwright/test')
const b=await chromium.launch(),p=await b.newPage({viewport:{width:1440,height:1000}})
await p.goto('file://'+process.cwd()+'/layouts.html?v=C&lang=he');await p.evaluate(()=>document.fonts.ready)
for(const s of await p.locator('summary').all())await s.click()
await p.waitForFunction(()=>document.getAnimations().every(a=>a.playState!='running'))
await p.screenshot({path:'C-open.png'});await b.close()
