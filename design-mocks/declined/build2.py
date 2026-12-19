O='/home/sky/.t3/projects/downtime/design-mocks/declined'
T=[('D1','D1 · Soft tint','A light terracotta surface and a solid icon. No border.'),
('D2','D2 · Big words, no surface','The sentence itself is large and terracotta.'),
('D3','D3 · Solid terracotta','The loudest: the same colour as the status, filled.')]
h='<!doctype html><html><head><meta name="viewport" content="width=device-width"><style>section{margin:0 0 44px}h2{font-size:18px;margin:0}p{margin:3px 0 12px;color:var(--muted-foreground)}.r{display:flex;flex-wrap:wrap;gap:14px;align-items:flex-start}img{display:block;border-radius:12px;box-shadow:0 0 0 1px #8883;max-width:100%}.w{flex:1 1 440px;min-width:0}.w img{width:100%}.n{flex:0 0 190px}.n img{width:100%}@media(max-width:500px){.n{flex-basis:100%}}.k{margin-top:14px;max-width:508px}.k img{width:100%}</style></head><body>'
for k,t,d in T: h+=f'<section><h2>{t}</h2><p>{d}</p><div class="r"><div class="w"><img alt="{t}, laptop" src="{O}/{k}-he.png"></div><div class="n"><img alt="{t}, phone" src="{O}/{k}-en.png"></div></div><div class="k"><img alt="{t}, dark" src="{O}/{k}-he-dark.png"></div></section>'
open(O+'/loud.html','w').write(h+'</body></html>')
