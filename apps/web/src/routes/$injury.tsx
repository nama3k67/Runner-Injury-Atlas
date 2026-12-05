import { createFileRoute, notFound } from '@tanstack/react-router';
import { Fragment, type ReactNode } from 'react';
import { FeedbackForm } from '../components/FeedbackForm';
import {
  Causes,
  Mechanism,
  MythList,
  RehabPhases,
  SourceList,
  Symptoms,
  TermList,
  Tests,
} from '../components/LongForm';
import { RedFlags } from '../components/RedFlags';
import { ReviewBadge } from '../components/ReviewBadge';
import { Simulation } from '../components/Simulation';
import { content, findInjury, termsFor } from '../content';
import { SECTION, type SectionKey } from '../sections';

export const Route = createFileRoute('/$injury')({
  loader: ({ params }) => {
    if (!findInjury(params.injury)) throw notFound();
    return { slug: params.injury };
  },
  head: ({ params }) => {
    const bundle = findInjury(params.injury);
    return {
      meta: bundle ? [{ title: `${bundle.injury.title.vi} · Atlas Chấn thương Runner` }] : [],
    };
  },
  component: InjuryPage,
});

function InjuryPage() {
  const { slug } = Route.useLoaderData();
  const bundle = findInjury(slug);
  if (!bundle) return null;
  const { injury, rehab, myths, tour, simulation, sections, contentHash } = bundle;
  const terms = termsFor(slug);

  // One entry per section; the page renders them in SECTION's order, like the menu (#167).
  const body: Record<SectionKey, ReactNode> = {
    sim: (
      <section aria-labelledby={SECTION.sim.id}>
        <h2 id={SECTION.sim.id}>Mô phỏng 3D</h2>
        <Simulation
          sim={simulation}
          tour={tour}
          terms={terms}
          injury={{ slug, name: injury.title.vi }}
        />
      </section>
    ),
    symptoms: <Symptoms symptoms={sections.symptoms} />,
    redFlags: <RedFlags symptoms={sections.symptoms} />,
    causes: <Causes causes={sections.causes} />,
    tests: <Tests tests={sections.tests} terms={terms} slug={slug} />,
    mechanism: <Mechanism mechanism={sections.mechanism} />,
    rehab: <RehabPhases rehab={rehab} />,
    myths: <MythList myths={myths} />,
    terms: <TermList terms={terms} slug={slug} />,
    feedback: (
      <section aria-labelledby={SECTION.feedback.id}>
        <h2 id={SECTION.feedback.id}>Góp ý nội dung</h2>
        <FeedbackForm injurySlug={slug} />
      </section>
    ),
    sources: <SourceList sources={content.sources} />,
  };

  return (
    <main className="wrap">
      <p className="eyebrow">{injury.title.en}</p>
      <h1>{injury.title.vi}</h1>
      <p className="lead">{injury.summary}</p>
      <ReviewBadge injurySlug={slug} contentHash={contentHash} />
      {Object.keys(SECTION).map((key) => (
        <Fragment key={key}>{body[key as SectionKey]}</Fragment>
      ))}
    </main>
  );
}
