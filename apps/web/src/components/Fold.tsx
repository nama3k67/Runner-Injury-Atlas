import type { ReactNode } from 'react';
import { Accordion } from './Accordion';
import { Card } from './Card';

/** A long-form section that starts folded (#76): its heading is the toggle. */
export function Fold({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <Card as="section" flush aria-labelledby={id}>
      <Accordion
        title={
          <h2 id={id} className="m-0 text-[20px] leading-[1.3] font-bold">
            {title}
          </h2>
        }
      >
        {children}
      </Accordion>
    </Card>
  );
}
