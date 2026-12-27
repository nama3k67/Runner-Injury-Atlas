import type { Myths, Rehab, Sections, Source } from '@atlas/content-schema';
import type { ReactNode } from 'react';
import { SECTION } from '../sections';
import { Accordion } from './Accordion';
import { Bullets } from './Bullets';
import { Card } from './Card';
import { Fold } from './Fold';
import { Inline } from './RichText';
import { Table } from './Table';

/**
 * The injury's text sections, the same for every injury. The page places them in the order of
 * `SECTION` (#167); each component here renders one.
 */
export const H3 = 'mt-0 mb-1.5 text-[17px] leading-[1.35] font-bold';
export const TWO_COLUMNS = 'grid grid-cols-2 gap-x-8 gap-y-5 max-phone:grid-cols-1';

export const Text = ({ children }: { children: string }) => (
  <p className="m-0 max-w-(--text-max)">
    <Inline text={children} />
  </p>
);

/** A sunken block inside a card. */
const Inset = ({ children }: { children: ReactNode }) => (
  <div className="rounded-xl bg-panel2 px-4 py-3">{children}</div>
);

/** A section under its own heading, always open. */
function Section({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mt-0 mb-3 text-[24px] leading-[1.3] font-bold">
        {label}
      </h2>
      {children}
    </section>
  );
}

export function Mechanism({ mechanism }: { mechanism: Sections['mechanism'] }) {
  const { intro, oldHypothesis, evidence, whyItMatters } = mechanism;
  return (
    <Fold id={SECTION.mechanism.id} title={mechanism.title}>
      <div className="flex flex-col gap-5">
        {intro && <Text>{intro}</Text>}
        <div className={TWO_COLUMNS}>
          {oldHypothesis && (
            <div>
              <p className="m-0 text-[14px] text-muted">{oldHypothesis.label}</p>
              <h3 className={H3}>{oldHypothesis.title}</h3>
              <Text>{oldHypothesis.text}</Text>
            </div>
          )}
          <div>
            <p className="m-0 text-[14px] text-muted">{evidence.label}</p>
            <h3 className={H3}>{evidence.title}</h3>
            <Bullets items={evidence.points} />
          </div>
        </div>
        <Inset>
          <h3 className={H3}>{whyItMatters.title}</h3>
          <Text>{whyItMatters.text}</Text>
        </Inset>
      </div>
    </Fold>
  );
}

export function Causes({ causes }: { causes: Sections['causes'] }) {
  return (
    <Section {...SECTION.causes}>
      <Card>
        <div className="flex flex-col gap-5">
          <Text>{causes.intro}</Text>
          <ul className={`m-0 list-none p-0 ${TWO_COLUMNS}`}>
            {causes.items.map((c) => (
              <li key={c.title}>
                <h3 className={H3}>{c.title}</h3>
                <Text>{c.text}</Text>
              </li>
            ))}
          </ul>
        </div>
      </Card>
    </Section>
  );
}

/** A section in one card with its heading inside, always open. */
export function CardSection({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <Card as="section" aria-labelledby={id}>
      <h2 id={id} className="mt-0 mb-2.5 text-[20px] leading-[1.3] font-bold">
        {label}
      </h2>
      {children}
    </Card>
  );
}

/** Typical signs, always open (INJ-2). */
export function Symptoms({ symptoms }: { symptoms: Sections['symptoms'] }) {
  return (
    <CardSection {...SECTION.symptoms}>
      <Bullets items={symptoms.typical} />
    </CardSection>
  );
}

/** What it is confused with (CompareTable in the guide): only what tells the two apart. */
export function Differential({
  symptoms,
}: {
  symptoms: Pick<Sections['symptoms'], 'differential'>;
}) {
  return (
    <Section {...SECTION.differential}>
      <Table
        head={['Tình trạng', 'Điểm khác']}
        rows={symptoms.differential.map((d) => ({
          name: d.condition,
          cell: (
            <>
              <Inline text={d.difference} />
              {d.readMore && (
                <a href={d.readMore.url} className="flex min-h-11 w-fit items-center">
                  Đọc thêm: {d.readMore.label}
                </a>
              )}
            </>
          ),
        }))}
      />
    </Section>
  );
}

/**
 * Rehab phases (PhaseList in the guide), the first one open: what to do, what to avoid, and the
 * test for moving on.
 */
export function RehabPhases({ rehab }: { rehab: Rehab }) {
  return (
    <Section {...SECTION.rehab}>
      <Card flush>
        {rehab.phases.map((phase, i) => (
          <Accordion
            key={phase.id}
            open={i === 0}
            title={
              <>
                <b className="h-[34px] w-[34px] flex-none rounded-full bg-solid text-center text-[16px] leading-[34px] text-on-solid">
                  {i + 1}
                </b>
                <div>
                  <h3 className="m-0 text-[17px] leading-[1.35] font-semibold">{phase.title}</h3>
                  <p className="m-0 max-w-(--text-max) text-[15px] leading-[1.5] text-muted">
                    <Inline text={phase.goal} />
                  </p>
                </div>
              </>
            }
          >
            <div className={`pl-[50px] max-phone:pl-0 ${TWO_COLUMNS}`}>
              <div>
                <h4 className={H3}>Nên làm</h4>
                <Bullets items={phase.do} />
              </div>
              <div>
                <h4 className={H3}>Tránh</h4>
                <Bullets items={phase.avoid} />
              </div>
              <p className="col-span-full m-0 rounded-xl bg-panel2 px-4 py-3">
                <strong>Tiêu chí để đi tiếp:</strong> <Inline text={phase.gate} />
              </p>
            </div>
          </Accordion>
        ))}
      </Card>
    </Section>
  );
}

export function MythList({ myths }: { myths: Myths }) {
  return (
    <Section {...SECTION.myths}>
      <Card flush>
        {myths.map((m) => (
          <Accordion
            key={m.id}
            title={<h3 className="m-0 text-[17px] leading-[1.35] font-semibold">“{m.myth}”</h3>}
          >
            <Text>{m.fact}</Text>
          </Accordion>
        ))}
      </Card>
    </Section>
  );
}

export function SourceList({ sources }: { sources: readonly Source[] }) {
  return (
    <Fold id={SECTION.sources.id} title={SECTION.sources.label}>
      <ol className="sources m-0 pl-8">
        {sources.map((s) => (
          <li key={s.id} id={s.id} className="wrap-anywhere target:bg-panel2">
            {s.citation} <a href={s.url}>Liên kết</a>
          </li>
        ))}
      </ol>
    </Fold>
  );
}
