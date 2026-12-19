// Downtime v4 · Margin. Usage: node v4-src/build.js <outdir>  → writes <outdir>/v4-margin.html
const fs = require('fs'), path = require('path')
const dir = __dirname, out = process.argv[2] || path.join(dir, '..')
const read = (f) => fs.readFileSync(path.join(dir, f), 'utf8')
const fonts = 'family=Inter:wght@400;500;600&family=Heebo:wght@400;500;600&family=Noto+Sans:wght@400;500;600&family=Noto+Sans+Hebrew:wght@400;500;600&family=Assistant:wght@400;500;600'
const html = `<!DOCTYPE html>
<html lang="en" dir="ltr" data-font="inter">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Downtime — v4 Margin</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?${fonts}&display=swap" rel="stylesheet">
<style>
${read('base.css')}
</style>
</head>
<body>
<div id="app"></div>
<script>
const MSG = ${read('msgs.json')}
const X = ${read('x.json')}
${read('app.js')}
</script>
</body>
</html>
`
fs.writeFileSync(path.join(out, 'v4-margin.html'), html)
console.log('wrote', path.join(out, 'v4-margin.html'), html.length)
