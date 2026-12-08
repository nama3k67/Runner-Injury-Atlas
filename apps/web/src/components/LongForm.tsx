import type { Myths, Rehab, Sections, Source, Term } from '@atlas/content-schema';
import { SECTION } from '../sections';
import { Fold } from './Fold';
import { Inline, RichText } from './RichText';
import { ShowIn3D } from './ShowIn3D';

/**
 * The injury's long-form sections, all collapsed (#76). The page places them in the order of
 * `SECTION` (#167); each component here renders one.
 */
export function Mechanism({ mechanism }: { mechanism: Sections['mechanism'] }) {
  return (
    <Fold id={SECTION.mechanism.id} title={mechanism.title}>
      {mechanism.intro && (
        <p className="intro">
          <Inline text={mechanism.intro} />
        </p>
      )}
      <div className="vs">
        {mechanism.oldHypothesis && (
          <div className="card old">
            <span className="tag old">{mechanism.oldHypothesis.label}</span>
            <h3>{mechanism.oldHypothesis.title}</h3>
            <p>
              <Inline text={mechanism.oldHypothesis.text} />
            </p>
          </div>
        )}
        <div className="card new">
          <span className="tag new">{mechanism.evidence.label}</span>
          <h3>{mechanism.evidence.title}</h3>
          <ul>
            {mechanism.evidence.points.map((p) => (
              <li key={p}>
                <Inline text={p} />
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="card">
        <h3>{mechanism.whyItMatters.title}</h3>
        <p>
          <Inline text={mechanism.whyItMatters.text} />
        </p>
      </div>
    </Fold>
  );
}

export function Causes({ causes }: { causes: Sections['causes'] }) {
  return (
    <Fold id={SECTION.causes.id} title={causes.title}>
      <p className="intro">
        <Inline text={causes.intro} />
      </p>
      <ul className="cards">
        {causes.items.map((c) => (
          <li key={c.title} className="card">
            <h3>{c.title}</h3>
            <p>
              <Inline text={c.text} />
            </p>
          </li>
        ))}
      </ul>
    </Fold>
  );
}

/** Typical signs and the differential. The red flags are their own section (#106). */
export function Symptoms({ symptoms }: { symptoms: Sections['symptoms'] }) {
  return (
    <Fold id={SECTION.symptoms.id} title={symptoms.title}>
      <div className="card">
        <h3>Dấu hiệu điển hình</h3>
        <ul>
          {symptoms.typical.map((t) => (
            <li key={t}>
              <Inline text={t} />
            </li>
          ))}
        </ul>
      </div>
      {symptoms.differential.length > 0 && (
        <>
          <h3>Những thứ cũng gây đau gối ngoài</h3>
          <table className="diff">
            <thead>
              <tr>
                <th scope="col">Tình trạng</th>
                <th scope="col">Điểm khác</th>
              </tr>
            </thead>
            <tbody>
              {symptoms.differential.map((d) => (
                <tr key={d.condition}>
                  <th scope="row">{d.condition}</th>
                  <td>
                    <Inline text={d.difference} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </Fold>
  );
}

export function Tests({
  tests,
  terms,
  slug,
}: {
  tests: Sections['tests'];
  terms: readonly Term[];
  slug: string;
}) {
  const termById = new Map(terms.map((t) => [t.id, t]));
  return (
    <Fold id={SECTION.tests.id} title={tests.title}>
      <p className="intro">
        <Inline text={tests.intro} />
      </p>
      <ul className="cards">
        {tests.items.map((t) => (
          <li key={t.id} className="card">
            <h3>{t.name}</h3>
            <p className="en">{t.en}</p>
            <p>
              <Inline text={t.text} />
            </p>
            {t.scene && (
              <ShowIn3D
                term={t.scene.term}
                hint={{
                  ...termById.get(t.scene.term)?.injuries[slug]?.scene,
                  kneeAngle: t.scene.kneeAngle,
                }}
                label={`Xem góc ${t.scene.kneeAngle}° trên 3D`}
              />
            )}
          </li>
        ))}
      </ul>
    </Fold>
  );
}

/** Rehab phases, each with what to do, what to avoid and the gate to the next phase. */
export function RehabPhases({ rehab }: { rehab: Rehab }) {
  return (
    <Fold id={SECTION.rehab.id} title="Phục hồi theo giai đoạn">
      <ol className="phases">
        {rehab.phases.map((phase) => (
          <li key={phase.id} className="card">
            <h3>
              {phase.label} · {phase.title}
            </h3>
            <p>
              <Inline text={phase.goal} />
            </p>
            <h4>Nên làm</h4>
            <ul>
              {phase.do.map((item) => (
                <li key={item}>
                  <Inline text={item} />
                </li>
              ))}
            </ul>
            <h4>Tránh</h4>
            <ul>
              {phase.avoid.map((item) => (
                <li key={item}>
                  <Inline text={item} />
                </li>
              ))}
            </ul>
            <p className="gate">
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
    <Fold id={SECTION.myths.id} title="Hiểu lầm phổ biến">
      <dl className="myths">
        {myths.map((m) => (
          <div key={m.id} className="card">
            <dt>“{m.myth}”</dt>
            <dd>
              <Inline text={m.fact} />
            </dd>
          </div>
        ))}
      </dl>
    </Fold>
  );
}

/** The dictionary: each term this injury uses, its role here, and a button to show it in 3D. */
export function TermList({ terms, slug }: { terms: readonly Term[]; slug: string }) {
  return (
    <Fold id={SECTION.terms.id} title="Từ điển">
      <ul className="cards">
        {terms.map((term) => (
          <li key={term.id} id={`term-${term.id}`} className="card">
            <h3>{term.vi}</h3>
            <p className="en">{term.en}</p>
            <RichText text={term.body} />
            <p className="role">
              <strong>Vai trò: </strong>
              <Inline text={term.injuries[slug]?.role ?? ''} />
            </p>
            <ShowIn3D term={term.id} hint={term.injuries[slug]?.scene} />
          </li>
        ))}
      </ul>
    </Fold>
  );
}

export function SourceList({ sources }: { sources: readonly Source[] }) {
  return (
    <Fold id={SECTION.sources.id} title="Nguồn tham khảo">
      <ol className="sources">
        {sources.map((s) => (
          <li key={s.id} id={s.id}>
            {s.citation} <a href={s.url}>Liên kết</a>
          </li>
        ))}
      </ol>
    </Fold>
  );
}
