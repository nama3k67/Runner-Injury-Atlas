import type { Sections } from '@atlas/content-schema';
import { SECTION } from '../sections';
import { Bullets } from './Bullets';
import { Card } from './Card';

/**
 * When to see a doctor, never folded (INJ-2). What can wait for an
 * appointment comes first, then what cannot. Only the heading and its icon are red.
 */
export function RedFlags({
  symptoms,
}: {
  symptoms: Pick<Sections['symptoms'], 'seeExpert' | 'redFlags'>;
}) {
  const { id, label } = SECTION.redFlags;
  const lists = [
    { title: 'Nên đi khám nếu', items: symptoms.seeExpert },
    { title: 'Đi khám ngay nếu', items: symptoms.redFlags },
  ].filter((l) => l.items.length > 0);
  return (
    <Card as="section" aria-labelledby={id}>
      <h2
        id={id}
        className="mt-0 mb-2.5 flex items-center gap-2.5 text-[20px] leading-[1.3] font-bold text-danger"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" className="shrink-0" aria-hidden>
          <circle cx="12" cy="12" r="11" fill="currentColor" />
          <path
            d="M12 6v7.4M12 17v.4"
            stroke="var(--panel)"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </svg>
        {label}
      </h2>
      <div className="flex flex-col gap-4">
        {lists.map(({ title, items }) => (
          <div key={title}>
            <h3 className="mt-0 mb-1.5 text-[17px] leading-[1.35] font-bold">{title}</h3>
            <Bullets items={items} />
          </div>
        ))}
      </div>
    </Card>
  );
}
