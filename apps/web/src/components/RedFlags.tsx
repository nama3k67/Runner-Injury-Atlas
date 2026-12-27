import type { Sections } from '@atlas/content-schema';
import { SECTION } from '../sections';
import { Fold } from './Fold';
import { Inline } from './RichText';

/** When to see a doctor: right after the symptoms (#167). */
export function RedFlags({ symptoms }: { symptoms: Sections['symptoms'] }) {
  return (
    <Fold id={SECTION.redFlags.id} title={SECTION.redFlags.label}>
      {symptoms.redFlags.length > 0 && (
        <ul className="mt-0 mb-3 flex flex-col gap-2 pl-5">
          {symptoms.redFlags.map((t) => (
            <li key={t}>
              <Inline text={t} />
            </li>
          ))}
        </ul>
      )}
      <p className="m-0">
        <strong>Gặp chuyên gia: </strong>
        <Inline text={symptoms.seeExpert} />
      </p>
    </Fold>
  );
}
