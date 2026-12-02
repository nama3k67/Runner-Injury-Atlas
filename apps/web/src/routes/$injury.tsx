import { createFileRoute, notFound } from '@tanstack/react-router';
import { FeedbackForm } from '../components/FeedbackForm';
import { LongForm, MythList, RehabPhases, SourceList, TermList } from '../components/LongForm';
import { RedFlags } from '../components/RedFlags';
import { ReviewBadge } from '../components/ReviewBadge';
import { Simulation } from '../components/Simulation';
import { content, findInjury, termsFor } from '../content';
import { SECTION } from '../sections';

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

  return (
    <main className="wrap">
      <p className="eyebrow">{injury.title.en}</p>
      <h1>{injury.title.vi}</h1>
      <p className="lead">{injury.summary}</p>
      <ReviewBadge injurySlug={slug} contentHash={contentHash} />

      <section aria-labelledby={SECTION.sim.id}>
        <h2 id={SECTION.sim.id}>Mô phỏng 3D</h2>
        <Simulation
          sim={simulation}
          tour={tour}
          terms={terms}
          injury={{ slug, name: injury.title.vi }}
        />
      </section>

      <RedFlags symptoms={sections.symptoms} />

      <LongForm sections={sections} terms={terms} slug={slug} />
      <RehabPhases rehab={rehab} />
      <MythList myths={myths} />
      <TermList terms={terms} slug={slug} />

      <section aria-labelledby={SECTION.feedback.id}>
        <h2 id={SECTION.feedback.id}>Góp ý nội dung</h2>
        <FeedbackForm injurySlug={slug} />
      </section>

      <SourceList sources={content.sources} />
    </main>
  );
}
