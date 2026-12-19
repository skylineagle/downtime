O='/home/sky/.t3/projects/downtime/design-mocks/declined'
T=[('now','Today','Says “declined” twice, and explains every button.'),
('A','A · One line, four buttons','Who declined and why, then plain buttons. No box. The explanations move to a tooltip.'),
('B','B · Next to the decline','No extra block. The buttons sit under the person who declined, in the approvals.'),
('C','C · One button','Everything behind “What now?”. Shown open here; closed, it is just the line and the button.'),
('D','D · One suggestion','Reschedule is the button, the other three are quiet links.')]
h='<!doctype html><html><head><meta name="viewport" content="width=device-width"><style>section{margin:0 0 44px}h2{font-size:18px;margin:0}p{margin:3px 0 12px;color:var(--muted-foreground)}.r{display:flex;flex-wrap:wrap;gap:14px;align-items:flex-start}img{display:block;border-radius:12px;box-shadow:0 0 0 1px #8883;max-width:100%}.w{flex:1 1 440px;min-width:0}.w img{width:100%}.n{flex:0 0 190px}.n img{width:100%}@media(max-width:500px){.n{flex-basis:100%}}</style></head><body>'
for k,t,d in T: h+=f'<section><h2>{t}</h2><p>{d}</p><div class="r"><div class="w"><img alt="{t}, laptop" src="{O}/{k}-he.png"></div><div class="n"><img alt="{t}, phone" src="{O}/{k}-en.png"></div></div></section>'
open(O+'/ideas.html','w').write(h+'</body></html>')
