import base64,glob
fd='/home/sky/.t3/projects/downtime/web/node_modules/@fontsource-variable/assistant/files/'
face=''
for sub,ur in (('hebrew','U+0307-0308,U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F'),('latin','U+0000-00FF,U+2000-206F,U+2190-2193')):
    b=base64.b64encode(open(glob.glob(fd+f'assistant-{sub}-wght-normal.woff2')[0],'rb').read()).decode()
    face+=f"@font-face{{font-family:A;font-weight:200 800;unicode-range:{ur};src:url(data:font/woff2;base64,{b})}}"
css=face+'''
*{box-sizing:border-box}.m{display:flex;flex-wrap:wrap;gap:28px 24px;font-family:A,system-ui}.m p{margin:0}
.case{flex:1 1 320px;min-width:0;max-width:390px}.case.wide{flex:1 1 100%;max-width:none}
.cap{font-size:14px;font-weight:600;margin-bottom:8px!important;color:var(--foreground)}
.scr{--bg:#fafaf8;--panel:#fff;--soft:#f1f0ec;--ink:#1b1b19;--ink2:#3d3c38;--mute:#6e6b64;--line:#e4e2dc;--line2:#d3d0c8;--acc:#b4441f;background:var(--bg);color:var(--ink);border-radius:14px;padding:18px 16px;font-size:16px;line-height:1.35;box-shadow:0 0 0 1px #8883}
.scr.dark{--bg:#151514;--panel:#1d1d1b;--soft:#242422;--ink:#ecebe7;--ink2:#cfcdc7;--mute:#9a978f;--line:#32322f;--line2:#45443f;--acc:#e58a63}
.st{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:14px;color:var(--mute)}.st b{color:var(--ink2);font-weight:600}.st i{display:inline-block;width:8px;height:8px;border-radius:9px;background:var(--line2);margin-inline-end:7px}.st i.ok{background:#1f7a4d}
h3{font:600 26px/1.2 A;margin:6px 0 12px}
.bt{display:flex;gap:8px;margin-bottom:14px;font-weight:500;font-size:15px}.bt span{padding:9px 16px;border:1px solid var(--line2);border-radius:8px;background:var(--panel)}.bt span.p{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.card{background:var(--panel);border:1px solid var(--line);border-radius:14px;overflow:hidden}
.when{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:14px;padding:18px 16px}
.end{display:grid;justify-items:center;gap:9px}
.cal{width:84px;border:1px solid var(--line2);border-radius:12px;overflow:hidden;text-align:center;background:var(--panel)}
.cal u{display:block;text-decoration:none;font-size:13px;font-weight:600;padding:4px 0;background:var(--soft);color:var(--ink2);border-bottom:1px solid var(--line)}
.from .cal u{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.cal b{display:block;font:600 34px/1 A;padding-top:9px;font-variant-numeric:tabular-nums}.cal small{display:block;font-size:13px;color:var(--mute);padding:2px 0 8px}
.hm{font:600 22px/1 A;font-variant-numeric:tabular-nums}
.mid{display:grid;justify-items:center;gap:8px;font-size:14px;color:var(--mute);text-align:center;min-width:0}
.mid strong{color:var(--ink);font-weight:600;font-size:16px}
.ar{width:100%;height:9px;position:relative}.ar:before{content:'';position:absolute;inset:4px 0 auto;height:1px;background:var(--line2)}
.ar:after{content:'';position:absolute;inset-inline-end:1px;top:1px;width:7px;height:7px;border:solid var(--mute);border-width:1.5px 1.5px 0 0;transform:rotate(45deg)}[dir=rtl] .ar:after{transform:rotate(-135deg)}
.ft{display:flex;flex-wrap:wrap;align-items:center;gap:10px 8px;padding:12px 16px;border-top:1px solid var(--line)}
.who{display:flex;align-items:center;gap:9px;font-weight:600;margin-inline-end:auto}
.av{width:30px;height:30px;border-radius:50%;background:var(--soft);display:grid;place-items:center;font-size:12px;color:var(--ink2)}
.who svg{width:18px;height:18px;fill:none;stroke:var(--mute);stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.tag{font-size:13.5px;font-weight:500;padding:3px 11px;border-radius:99px;background:var(--soft);color:var(--ink2)}
.off .cal{border-style:dashed}.off .cal u{background:transparent!important;color:var(--mute)!important;border-bottom:1px dashed var(--line2)}.off .cal b,.off .hm,.off .mid strong{color:var(--mute);font-weight:500}.off .cal b,.off .hm{text-decoration:line-through;text-decoration-thickness:1.5px}
.note{margin-top:12px!important;font-size:15px;color:var(--mute)}
.x{overflow-x:auto}.desk{min-width:708px;padding:18px}
.desk .card{display:flex;align-items:stretch}.desk .when{flex:1;gap:16px;padding:13px 16px}.desk .end{grid-template-columns:auto auto;align-items:center;gap:14px}
.desk .cal{width:66px;border-radius:10px}.desk .cal u{font-size:12px;padding:2px 0}.desk .cal b{font-size:25px;padding-top:5px}.desk .cal small{font-size:12px;padding:0 0 4px}.desk .hm{font-size:27px}.desk .mid{gap:5px}
.desk .ft{border:0;border-inline-start:1px solid var(--line);max-width:215px;padding:12px 16px;flex-direction:column;align-items:flex-start;justify-content:center;flex-wrap:nowrap}.desk .ft .who{margin:0}.tags{display:flex;flex-wrap:wrap;gap:6px}
'''
mail='<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/></svg>'
def end(c,w,d,mo,hm): return f'<div class="end {c}"><div class="cal"><u>{w}</u><b>{d}</b><small>{mo}</small></div><span class="hm">{hm}</span></div>'
def card(a,b,rel,dur,back,who,ini,tags,off=''):
    return f'<div class="card"><div class="when {off}">{end("from",*a)}<div class="mid"><span>{rel}</span><div class="ar"></div><strong>{dur}</strong>{f"<span>{back}</span>" if back else ""}</div>{end("to",*b)}</div><div class="ft"><span class="who"><span class="av">{ini}</span><bdi>{who}</bdi>{mail}</span><span class="tags">{"".join(f"<span class=tag>{x}</span>" for x in tags)}</span></div></div>'
def scr(dir,st,h,bt,c,cls='',note=''): return f'<div class="scr {cls}" dir="{dir}"><div class="st">{st}</div><h3>{h}</h3><div class="bt">{bt}</div>{c}{note}</div>'
A=scr('rtl','<span>→ כל ההשבתות</span><b><i class="ok"></i>אושרה</b>','Haifa site power works','<span>עריכה</span>',card(('שבת','19','דצמבר','20:00'),('שבת','19','דצמבר','22:00'),'מחר','2 ש׳','','Daniel Friedman','DF',['Business critical']))
B=scr('rtl','<span>→ כל ההשבתות</span><b><i></i>נדחתה</b>','Haifa site power works','<span class="p">קביעת מועד חדש</span><span>עריכה</span>',card(('שבת','19','דצמבר','20:00'),('שבת','19','דצמבר','22:00'),'המועד הקודם','2 ש׳','','Daniel Friedman','DF',['Business critical'],'off'),note='<p class="note">עדיין אין מועד חדש. כשייקבע, כולם יקבלו מייל.</p>')
en=card(('Sat','19','December','22:00'),('Sun','20','December','06:00'),'tomorrow','8h','1h rollback','Daniel Friedman','DF',['Business critical','Network','Haifa'])
C=scr('ltr','<span>← All downtimes</span><b><i class="ok"></i>Approved</b>','Core network upgrade','<span>Edit</span>',en,'dark')
D=scr('ltr','<span>← All downtimes</span><b><i class="ok"></i>Approved</b><span>planned by Yossi Mizrahi</span>','Core network upgrade','<span>Edit</span>',en,'desk')
html=f'<!doctype html><html><head><meta charset="utf-8"><style>{css}</style></head><body><div class="m"><div class="case"><p class="cap">Your page, on a phone</p>{A}</div><div class="case"><p class="cap">Postponed, no new date yet</p>{B}</div><div class="case"><p class="cap">Overnight, with rollback and more tags (dark)</p>{C}</div><div class="case wide"><p class="cap">On a computer</p><div class="x">{D}</div></div></div></body></html>'
open('/home/sky/.t3/projects/downtime/design-mocks/when/calendar.html','w').write(html)
