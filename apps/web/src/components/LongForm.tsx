import type { Myths, Rehab, Sections, Source } from '@atlas/content-schema';
import type { ReactNode } from 'react';
import { SECTION } from '../sections';
import { Fold } from './Fold';
import { Inline } from './RichText';
import { Table } from './Table';

/**
 * The injury's text sections, the same for every injury. The page places them in the order of
 * `SECTION` (#167); each component here renders one.
 */
const H3 = 'mt-0 mb-1.5 text-[17px] leading-[1.35] font-bold';
const TWO_COLUMNS = 'grid grid-cols-2 gap-x-8 gap-y-5 max-phone:grid-cols-1';

function Bullets({ items }: { items: readonly string[] }) {
  return (
    <ul className="m-0 flex flex-col gap-2 pl-5">
      {items.map((t) => (
        <li key={t}>
          <Inline text={t} />
        </li>
      ))}
    </ul>
  );
}

const Text = ({ children }: { children: string }) => (
  <p className="m-0 max-w-(--text-max)">
    <Inline text={children} />
  </p>
);

/** A sunken block inside a card. */
const Inset = ({ children }: { children: ReactNode }) => (
  <div className="rounded-xl bg-panel2 px-4 py-3">{children}</div>
);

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
    <Fold id={SECTION.causes.id} title={SECTION.causes.label}>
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
    </Fold>
  );
}

/** Typical signs. The red flags (#106) and the differential are their own sections. */
export function Symptoms({ symptoms }: { symptoms: Sections['symptoms'] }) {
  return (
    <Fold id={SECTION.symptoms.id} title={SECTION.symptoms.label}>
      <Bullets items={symptoms.typical} />
    </Fold>
  );
}

/** What it is confused with (CompareTable in the guide): only what tells the two apart. */
export function Differential({ symptoms }: { symptoms: Sections['symptoms'] }) {
  const { id, label } = SECTION.differential;
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mt-0 mb-3 text-[24px] leading-[1.3] font-bold">
        {label}
      </h2>
      <Table
        head={['Tình trạng', 'Điểm khác']}
        rows={symptoms.differential.map((d) => ({
          name: d.condition,
          cell: <Inline text={d.difference} />,
        }))}
      />
    </section>
  );
}

/** Rehab phases, each with what to do, what to avoid and the gate to the next phase. */
export function RehabPhases({ rehab }: { rehab: Rehab }) {
  return (
    <Fold id={SECTION.rehab.id} title={SECTION.rehab.label}>
      <ol className="phases m-0 flex list-none flex-col gap-8 p-0">
        {rehab.phases.map((phase) => (
          <li key={phase.id}>
            <h3 className={H3}>
              {phase.label} · {phase.title}
            </h3>
            <p className="mt-0 mb-3 max-w-(--text-max)">
              <Inline text={phase.goal} />
            </p>
            <div className={TWO_COLUMNS}>
              <div>
                <h4 className="mt-0 mb-1.5">Nên làm</h4>
                <Bullets items={phase.do} />
              </div>
              <div>
                <h4 className="mt-0 mb-1.5">Tránh</h4>
                <Bullets items={phase.avoid} />
              </div>
            </div>
            <p className="mt-3 mb-0 rounded-xl bg-panel2 px-4 py-3">
              Tiêu chí chuyển giai đoạn: <Inline text={phase.gate} />
            </p>
          </li>
        ))}
      </ol>
    </Fold>
  );
}

export function MythList({ myths }: { myths: Myths }) {
  return (
    <Fold id={SECTION.myths.id} title={SECTION.myths.label}>
      <dl className={`m-0 ${TWO_COLUMNS}`}>
        {myths.map((m) => (
          <div key={m.id}>
            <dt className={H3}>“{m.myth}”</dt>
            <dd className="m-0">
              <Inline text={m.fact} />
            </dd>
          </div>
        ))}
      </dl>
    </Fold>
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
