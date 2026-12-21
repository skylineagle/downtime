import { read, utils } from 'xlsx'
import { decodeText, extensionOf } from './attachments'

const ROWS = 1000
const COLUMNS = 100

export function parseWorkbook(buffer: ArrayBuffer, name: string) {
  const options = { sheetRows: ROWS + 1 }
  const book = ['csv', 'tsv'].includes(extensionOf(name))
    ? read(decodeText(buffer), { ...options, type: 'string', raw: true })
    : read(buffer, { ...options, type: 'array' })
  return book.SheetNames.map((sheet) => {
    const rows = utils.sheet_to_json<string[]>(book.Sheets[sheet], { header: 1, raw: false, defval: '' })
    const width = rows.reduce((widest, row) => Math.max(widest, row.length), 0)
    return {
      name: sheet,
      cut: rows.length > ROWS || width > COLUMNS,
      rows: rows.slice(0, ROWS).map((row) => Array.from({ length: Math.min(width, COLUMNS) }, (_, column) => row[column] ?? '')),
    }
  })
}
