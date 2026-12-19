src=open('build.py').read().split("mail='<svg")[0]
ns={};exec(src,ns);css=ns['css']
I=lambda p:f'<svg class="i" viewBox="0 0 24 24">{p}</svg>'
ic=dict(ok=I('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),no=I('<path d="m7 7 10 10M17 7 7 17"/>'),clock=I('<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>'),warn=I('<path d="M12 4.5 3.5 19h17zM12 10v4M12 16.5h.01"/>'),go=I('<path d="M8 5.5v13l10.5-6.5z"/>'),cal=I('<rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.500 3.5v4M15.500 3.5v4"/>'),mail=I('<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="m3.5 8 8.5 5.800L20.5 8"/>'),edit=I('<path d="m4.5 19.5 1-4.5L16 4.5l3.5 3.500L9 18.5z"/>'),flag=I('<path d="M6 20V5h11l-2 4 2 4H6"/>'))
css+='''
.i{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;flex:none}
.scr{--ok:#1f7a4d;--no:#b3261e;--accs:#f8ebe5}.scr.dark{--ok:#5fc28d;--no:#f08a7e;--accs:#33231c}
.stat{display:inline-flex;align-items:center;gap:8px;font-size:16px;font-weight:650;padding:6px 14px 6px 11px;border-radius:99px;background:var(--soft);color:var(--ink2);white-space:nowrap}
[dir=rtl] .stat{padding:6px 11px 6px 14px}.stat .i{stroke-width:2.3}
.stat em{font-style:normal;font-weight:500;opacity:.85;padding-inline-start:9px;border-inline-start:1px solid currentColor;line-height:1.1}
.approved{background:var(--ok);color:#fff}.dark .approved{color:#10251a}
.pending{background:var(--accs);color:var(--acc);box-shadow:inset 0 0 0 1.5px var(--acc)}
.attention{background:var(--acc);color:#fff}.dark .attention{color:#2a130a}
.started{background:var(--ink);color:var(--bg)}
.bar{display:flex;align-items:center;gap:10px;justify-content:space-between;font-size:15px;color:var(--mute);margin-bottom:14px}
.bar .bt{margin:0}
.top h3{margin:11px 0 10px;font-size:27px;text-wrap:balance}
.meta{display:flex;flex-wrap:wrap;align-items:center;gap:8px 7px}.meta .who{margin-inline-end:5px;font-size:15.5px}.meta .who .i{color:var(--mute)}
.d2{display:grid;grid-template-columns:auto minmax(44px,1fr) auto;gap:12px;align-items:center}
.d2 .cal{width:76px}.d2 .cal b{font-size:29px;padding-top:7px}.d2 .cal small{padding-bottom:6px}.d2 .end{gap:8px}.d2 .hm{font-size:21px}
.phone .d2{margin:18px 0 0;padding:16px 4px;border-block:1px solid var(--line)}
.phone .bt{margin:14px 0 0}.phone .bt span{display:flex;gap:7px;align-items:center}.phone .bt .w{flex:1;justify-content:center}
.k{zoom:.64;min-width:1100px;padding:24px 34px;font-size:17px}
.k .top{display:grid;grid-template-columns:1fr 1fr;align-items:center}.k .top>div:first-child{padding-inline-end:34px}
.k .top h3{font-size:33px;margin:13px 0 13px}.k .d2{width:360px;justify-self:start;margin-inline-start:34px;gap:16px}
.k .stat{font-size:17.5px}.k .bar{margin-bottom:10px;font-size:16px}.k .bar .bt span{display:flex;gap:7px;align-items:center}
.k .body{display:grid;grid-template-columns:1fr 1fr;margin-top:20px;padding-top:18px;border-top:1px solid var(--line);color:var(--ink2);-webkit-mask-image:linear-gradient(#000 35%,transparent);mask-image:linear-gradient(#000 35%,transparent);height:150px;overflow:hidden}
.k .body>div{padding-inline-end:34px}.k .body>div+div{padding:0;padding-inline-start:34px;border-inline-start:1px solid var(--line)}.k .body b{display:block;font-weight:600;color:var(--ink);margin-bottom:8px}
.pb{height:6px;border-radius:3px;background:linear-gradient(90deg,var(--ok) 60%,var(--line2) 60%);margin-bottom:14px}
.all{display:flex;flex-wrap:wrap;gap:10px}
'''
def end(c,w,d,mo,hm): return f'<div class="end {c}"><div class="cal"><u>{w}</u><b>{d}</b><small>{mo}</small></div><span class="hm">{hm}</span></div>'
def dates(a,b,rel,dur,back): return f'<div class="d2">{end("from",*a)}<div class="mid"><span>{rel}</span><div class="ar"></div><strong>{dur}</strong>{f"<span>{back}</span>" if back else ""}</div>{end("to",*b)}</div>'
def stat(k,i,t,x=''): return f'<span class="stat {k}">{ic[i]}{t}{f"<em>{x}</em>" if x else ""}</span>'
def meta(who,ini,tags): return f'<div class="meta"><span class="who"><span class="av">{ini}</span><bdi>{who}</bdi>{ic["mail"]}</span>'+''.join(f'<span class="tag">{t}</span>' for t in tags)+'</div>'
def phone(dir,back,st,h,m,d,bt,cls=''): return f'<div class="scr phone {cls}" dir="{dir}"><div class="bar"><span>{back}</span></div><div class="top">{st}<h3>{h}</h3>{m}</div><div class="bt">{bt}</div>{d}</div>'
A=phone('rtl','→ כל ההשבתות',stat('pending','clock','ממתינה לאישור','3 מתוך 5'),'Haifa site power works',meta('Daniel Friedman','DF',['Business critical']),dates(('שבת','19','דצמבר','20:00'),('שבת','19','דצמבר','22:00'),'מחר','2 ש׳',''),f'<span class="p w">{ic["ok"]}אישור</span><span class="w">{ic["no"]}דחייה</span><span>עוד ▾</span>')
dd=dates(('Thu','31','December','20:00'),('Fri','1','January','04:00'),'in 13 days','8h','1h rollback')
tg=['Business critical','Vendor','Weekend']
B=phone('ltr','← All downtimes',stat('approved','ok','Approved'),'SAP ERP big-bang release',meta('Noa Peretz','NP',tg),dd,f'<span>{ic["edit"]}Edit</span><span>More ▾</span>','dark')
D=f'<div class="scr k" dir="ltr"><div class="bar"><span>← All downtimes</span><div class="bt"><span class="p">{ic["ok"]}Approve</span><span>{ic["no"]}Decline</span><span>{ic["edit"]}Edit</span><span>More ▾</span></div></div><div class="top"><div>{stat("pending","clock","Waiting for approval","3 of 5")}<h3>SAP ERP big-bang release with HANA and CRM integration</h3>{meta("Noa Peretz","NP",tg)}</div>{dd}</div><div class="body"><div><b>Purpose</b>Go-live of the new SAP ERP release together with the HANA upgrade and the CRM integration. This is the biggest change of the year.</div><div><b>Approvals 3/5</b><div class="pb"></div>Dana Levi</div></div></div>'
S='<div class="scr all" dir="ltr">'+stat('pending','clock','Waiting for approval','3 of 5')+stat('attention','warn','Needs attention','declined')+stat('approved','ok','Approved')+stat('started','go','In progress','ends in 2h')+stat('','flag','Finished')+stat('','cal','Postponed')+stat('','no','Cancelled')+stat('','edit','Draft')+'</div>'
open('top.html','w').write(f'<!doctype html><html><head><meta charset="utf-8"><style>{css}</style></head><body><div class="m"><div class="case wide"><p class="cap">On a computer</p><div class="x">{D}</div></div><div class="case"><p class="cap">Phone, waiting for your answer</p>{A}</div><div class="case"><p class="cap">Phone, approved (dark)</p>{B}</div><div class="case wide"><p class="cap">Every status</p>{S}</div></div></body></html>')
