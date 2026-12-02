import type { Sections } from '@atlas/content-schema';
import { SECTION } from '../sections';
import { Inline } from './RichText';

/** When to see a doctor: always open, right under the 3D scene (#106, #114). */
export function RedFlags({ symptoms }: { symptoms: Sections['symptoms'] }) {
  return (
    <section className="red-flags card" aria-labelledby={SECTION.redFlags.id}>
      <h2 id={SECTION.redFlags.id}>Khi nào cần đi khám</h2>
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
    </section>
  );
}
