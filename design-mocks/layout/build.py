import base64,glob
fd='../../web/node_modules/@fontsource-variable/assistant/files/'
face=''
for sub,ur in (('hebrew','U+0307-0308,U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F'),('latin','U+0000-00FF,U+2000-206F,U+2190-2193')):
    b=base64.b64encode(open(fd+f'assistant-{sub}-wght-normal.woff2','rb').read()).decode()
    face+=f"@font-face{{font-family:A;font-weight:200 800;unicode-range:{ur};src:url(data:font/woff2;base64,{b})}}"
open('layouts.html','w').write(open('src.html').read().replace('/*FONT*/',face))
