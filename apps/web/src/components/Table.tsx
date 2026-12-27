import type { ReactNode } from 'react';
import { Card } from './Card';

/** A two-column table in a card. On a phone each row stacks into a block. */
export function Table({
  head,
  rows,
}: {
  head: readonly [string, string];
  rows: readonly { name: string; cell: ReactNode }[];
}) {
  const cell = 'px-[22px] py-3.5 text-left align-top max-phone:block max-phone:p-0';
  return (
    <Card flush>
      <table className="w-full border-collapse">
        <thead className="text-[14px] text-muted max-phone:sr-only">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className={cell}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.name}
              className="border-0 border-t border-line max-phone:block max-phone:px-4 max-phone:py-3.5 max-phone:first:border-t-0"
            >
              <th scope="row" className={`w-[32%] font-semibold max-phone:w-auto ${cell}`}>
                {r.name}
              </th>
              <td className={cell}>{r.cell}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
