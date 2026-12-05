import type { Sections } from '@atlas/content-schema';
import { SECTION } from '../sections';
import { Fold } from './Fold';
import { Inline } from './RichText';

/** When to see a doctor: right after the symptoms (#167), collapsible like the other sections (#131). */
export function RedFlags({ symptoms }: { symptoms: Sections['symptoms'] }) {
  return (
    <Fold id={SECTION.redFlags.id} title="Khi nào cần đi khám" className="red-flags">
      {symptoms.redFlags.length > 0 && (
        <ul>
          {symptoms.redFlags.map((t) => (
            <li key={t}>
              <Inline text={t} />
            </li>
          ))}
        </ul>
      )}
      <p className="flag">
        <strong>Gặp chuyên gia: </strong>
        <Inline text={symptoms.seeExpert} />
      </p>
    </Fold>
  );
}
