import type { FC } from 'react'

export type SheetTableProps = { rows: string[][] }

const cell = 'border border-(--line) px-3 py-1'

export const SheetTable: FC<SheetTableProps> = ({ rows: [header = [], ...body] }) => (
  <table className="w-full border-collapse whitespace-nowrap text-[0.875rem]">
    <thead>
      <tr>
        <th className={`${cell} sticky top-0 bg-(--soft)`} />
        {header.map((value, column) => <th key={column} dir="auto" className={`${cell} sticky top-0 bg-(--soft) font-[600]`}>{value}</th>)}
      </tr>
    </thead>
    <tbody>
      {body.map((row, index) => (
        <tr key={index}>
          <td className={`${cell} w-10 bg-(--soft) text-center text-(--mute) tabular-nums`}>{index + 2}</td>
          {row.map((value, column) => <td key={column} dir="auto" className={cell}>{value}</td>)}
        </tr>
      ))}
    </tbody>
  </table>
)
