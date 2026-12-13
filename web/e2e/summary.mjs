import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'

const coverage = JSON.parse(readFileSync('coverage/web/coverage-summary.json', 'utf8'))
const pages = Object.entries(coverage).filter(([file]) => file.includes('/src/pages/'))
if (!pages.length || !coverage.total.lines.total) throw new Error('Empty browser coverage report')
const metrics = ['lines', 'branches', 'functions', 'statements']
const aggregate = Object.fromEntries(metrics.map(key => {
  const sums = pages.reduce((acc, [, data]) => ({
    total: acc.total + data[key].total, covered: acc.covered + data[key].covered,
  }), { total: 0, covered: 0 })
  return [key, { ...sums, pct: 100 * sums.covered / sums.total }]
}))
const row = (label, data) => '| ' + label + ' | ' + metrics.map(key => data[key].pct.toFixed(1) + '%').join(' | ') + ' |'
const go = readFileSync('coverage/go/functions.txt', 'utf8').match(/total:\s+\(statements\)\s+([\d.]+%)/)?.[1]
if (!go) throw new Error('Missing Go coverage total')
const summary = [
  '## Downtime browser test coverage', '',
  '| Source | Lines | Branches | Functions | Statements |',
  '| --- | ---: | ---: | ---: | ---: |',
  row('Browser bundle', coverage.total), row('Page components only', aggregate),
  ...pages.map(([file, data]) => row(file.split('/').pop(), data)),
  '', 'Go server statement coverage was **' + go + '**. PocketBase JS hooks run outside both instruments.',
  'See the coverage artifact for source annotations and the list of successful custom API routes.', '',
].join('\n')
writeFileSync('coverage/summary.md', summary)
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary)
console.log(summary)
