const fs = require('fs'), path = require('path')
const dir = __dirname, out = process.argv[2]
const msgs = fs.readFileSync(path.join(dir, 'msgs.json'), 'utf8')
const app = fs.readFileSync(path.join(dir, 'app.js'), 'utf8')
const base = fs.readFileSync(path.join(dir, 'base.css'), 'utf8')

const variants = [
  {
    file: 'v3-1-margin.html', title: 'Downtime — v3·1 Margin',
    fonts: 'family=Frank+Ruhl+Libre:wght@400;500&family=IBM+Plex+Sans:wght@400;500&family=IBM+Plex+Sans+Hebrew:wght@400;500',
    V: `{theme:'light',split:false,shell:({nav,plan,badge,avatar,inner})=>\`<div class="frame"><header class="top"><a href="#" class="word" data-go="home">\${t('app')}</a><nav class="mainnav">\${nav}</nav><div class="right">\${badge}\${plan}\${avatar}</div></header><main class="view">\${inner}</main></div>\`}`,
    css: `
:root{--bg:#fbfaf7;--panel:#fff;--field:#fff;--soft:#f1efe9;--ink:#1c1b19;--mute:#86827a;--line:#e6e2da;--acc:#b4441f;--danger:#a3341c;--btn:#1c1b19;--btn-ink:#fbfaf7;
 --r:8px;--pill:999px;--serif:"Frank Ruhl Libre",Georgia,serif;--sans:"IBM Plex Sans","IBM Plex Sans Hebrew",system-ui,sans-serif;
 --h1:400 clamp(32px,4.4vw,44px)/1.18 var(--serif);--h1ls:-.012em;--h2:400 24px/1.3 var(--serif);--word:500 18px/1 var(--serif)}
[dir=rtl]{--sans:"IBM Plex Sans Hebrew","IBM Plex Sans",system-ui,sans-serif}
[data-theme=dark]{--bg:#161513;--panel:#1f1d1a;--field:#1b1a17;--soft:#25231f;--ink:#ece8df;--mute:#8f8a80;--line:#2f2c27;--acc:#e07a52;--danger:#e0694f;--btn:#ece8df;--btn-ink:#161513}
.frame{max-width:760px;margin:0 auto;padding:0 28px 120px}
.top{display:flex;align-items:center;gap:28px;padding:28px 0;margin-bottom:9vh}
.word{font:var(--word)}
.mainnav{display:flex;gap:22px;flex:1}
.nav{color:var(--mute);font-size:15px;position:relative;transition:color .15s;white-space:nowrap}
.nav:hover{color:var(--ink)}
.nav.on{color:var(--ink)}
.nav.on::after{content:"";position:absolute;inset-inline:0;bottom:-6px;height:1px;background:var(--ink)}
.right{display:flex;align-items:center;gap:12px}
.plan .plus{font-size:18px;line-height:1}
.greet h1{max-width:18ch}
.mine.acc{font-family:var(--serif);font-size:20px;margin-top:10px}
.detail-page,.home{max-width:680px}
.settings .setgrid{grid-template-columns:170px 1fr}
@media(max-width:760px){
 .frame{padding:0 20px 100px}
 .top{flex-wrap:wrap;gap:12px 16px;padding:18px 0;margin-bottom:40px}
 .word{flex:1}
 .mainnav{order:3;flex-basis:100%;overflow-x:auto;scrollbar-width:none;gap:18px;padding-bottom:6px}
 .plan .pl{display:none}.plan{padding:8px 13px}
}`,
  },
  {
    file: 'v3-2-desk.html', title: 'Downtime — v3·2 Desk',
    fonts: 'family=Instrument+Sans:wght@400;500;600&family=Noto+Sans+Hebrew:wght@400;500;600',
    V: `{theme:'dark',split:true,shell:({nav,plan,badge,avatar,inner})=>\`<div class="frame"><aside class="rail"><a href="#" class="word" data-go="home"><i class="mark" aria-hidden="true"></i>\${t('app')}</a>\${plan}<nav class="mainnav">\${nav}</nav><div class="rail-foot">\${badge}<div class="me">\${avatar}<span>\${pn(ME)}<small>\${t('role.'+S.role)}</small></span></div></div></aside><main class="view">\${inner}</main></div>\`}`,
    css: `
:root{--bg:#f6f6f3;--panel:#fff;--field:#fff;--soft:#ecece7;--ink:#1d211e;--mute:#6c726c;--line:#dfe0da;--acc:#a8590a;--danger:#b8432f;--btn:#1d211e;--btn-ink:#f6f6f3;
 --r:10px;--pill:10px;--sans:"Instrument Sans","Noto Sans Hebrew",system-ui,sans-serif;
 --h1:600 clamp(26px,3vw,32px)/1.2 var(--sans);--h1ls:-.02em;--h2:600 19px/1.35 var(--sans);--word:600 16px/1 var(--sans)}
[dir=rtl]{--sans:"Noto Sans Hebrew","Instrument Sans",system-ui,sans-serif;--h1ls:0}
[data-theme=dark]{--bg:#111312;--panel:#1a1d1b;--field:#161917;--soft:#1f2321;--ink:#e6e9e4;--mute:#8b938c;--line:#272c29;--acc:#e8ac57;--danger:#ef7a63;--btn:#e6e9e4;--btn-ink:#111312}
body{font-size:15px}
.frame{display:grid;grid-template-columns:232px 1fr;min-height:100vh}
.rail{position:sticky;top:0;height:100vh;display:flex;flex-direction:column;gap:20px;padding:22px 16px;border-inline-end:1px solid var(--line)}
.word{display:flex;align-items:center;gap:10px;font:var(--word);padding:4px 8px}
.mark{width:14px;height:14px;border-radius:4px;border:2px solid var(--acc);display:inline-block}
.plan{justify-content:center}
.mainnav{display:flex;flex-direction:column;gap:2px}
.nav{padding:8px 10px;border-radius:8px;color:var(--mute);transition:background .15s,color .15s}
.nav:hover{color:var(--ink);background:var(--soft)}
.nav.on{color:var(--ink);background:var(--soft);font-weight:500}
.rail-foot{margin-top:auto;display:flex;flex-direction:column;gap:12px;align-items:flex-start}
.me{display:flex;align-items:center;gap:10px;font-size:14px}
.me small{display:block}
.rail .menu{top:auto;bottom:calc(100% + 8px);inset-inline-start:0;inset-inline-end:auto;transform-origin:bottom left}
[dir=rtl] .rail .menu{transform-origin:bottom right}
main.view{min-width:0}
.page{max-width:820px;margin:0 auto;padding:48px 40px 120px}
.split{display:grid;grid-template-columns:minmax(380px,460px) 1fr;min-height:100vh}
.pane-a{padding:40px 28px 100px;border-inline-end:1px solid var(--line)}
.pane-b{position:sticky;top:0;height:100vh;overflow:auto;padding:40px 48px 100px}
.greet h1{font-size:26px}
.needs{margin-top:32px}
.need{border:1px solid var(--line);border-radius:var(--r);padding:14px 16px;margin-bottom:8px;background:var(--panel)}
.cards li:last-child .need{border-bottom:1px solid var(--line)}
.need.mine{border-color:color-mix(in srgb,var(--acc) 45%,var(--line))}
@media(hover:hover){.need:hover{padding-inline-start:16px;border-color:var(--ink)}}
.list{margin-top:36px}
.rows li .row{padding:12px 10px;margin-inline:-10px;border-radius:8px;border-bottom:0}
.rows li+li .row{border-top:1px solid var(--line);border-radius:0}
.row.sel{background:var(--soft);border-radius:8px!important}
.rows li .row.sel+*,.rows li:has(.sel)+li .row{border-top-color:transparent}
.in-pane .d-title{font-size:28px}
.pane-a .rows li .row{grid-template-columns:auto 1fr}
.pane-a .r-side{grid-column:2;text-align:start;flex-direction:row;flex-wrap:wrap;gap:0 8px}
.pane-a .need{grid-template-columns:1fr}.pane-a .need .when{grid-column:1;grid-row:auto;text-align:start}
.decide{border:1px solid color-mix(in srgb,var(--acc) 40%,var(--line));background:color-mix(in srgb,var(--acc) 6%,var(--panel))}
.eyebrow{text-transform:none;letter-spacing:0;font-size:13px;font-weight:600;color:var(--ink)}
.eyebrow.acc{color:var(--acc)}
.tab.on{border-color:var(--acc)}

.cell.today .dn{color:var(--btn-ink)}
.solo{background:radial-gradient(circle at 50% 0,var(--soft),var(--bg) 60%)}
.wordmark::before{content:"";width:14px;height:14px;border-radius:4px;border:2px solid var(--acc);display:inline-block;margin-inline-end:10px;vertical-align:-1px}
@media(max-width:999px){.split{grid-template-columns:1fr}.pane-b{display:none}.pane-a{border:0;max-width:720px;margin:0 auto;width:100%}}
@media(max-width:760px){
 .frame{grid-template-columns:1fr}
 .rail{position:fixed;inset:auto 0 0 0;height:auto;flex-direction:row;align-items:center;padding:6px 10px calc(6px + env(safe-area-inset-bottom));border:0;border-top:1px solid var(--line);background:var(--bg);z-index:30;gap:4px}
 .rail .word,.rail-foot .badge,.me>span{display:none}
 .mainnav{flex-direction:row;flex:1;justify-content:space-around}
 .nav{font-size:13px;padding:8px}
 .rail .plan{order:2;padding:8px 12px}.plan .pl{display:none}.plan .plus{font-size:18px}
 .rail-foot{margin:0;order:3}
 .page,.pane-a{padding:24px 20px 120px}
 .proto{bottom:76px}.toast{bottom:76px}
}`,
  },
]
for (const v of variants) {
  const html = `<!DOCTYPE html>
<html lang="en" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${v.title}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?${v.fonts}&display=swap" rel="stylesheet">
<style>
${base}
${v.css}
</style>
</head>
<body>
<div id="app"></div>
<script>
const MSG = ${msgs}
const V = ${v.V}
${app}
</script>
</body>
</html>
`
  fs.writeFileSync(path.join(out, v.file), html)
  console.log('wrote', v.file, html.length)
}
