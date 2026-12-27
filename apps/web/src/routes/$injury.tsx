import { createFileRoute, notFound } from '@tanstack/react-router';
import { IndexDialog } from '../components/IndexDialog';
import {
  Causes,
  Differential,
  Mechanism,
  MythList,
  RehabPhases,
  SourceList,
  Symptoms,
} from '../components/LongForm';
import { PageIntro } from '../components/PageIntro';
import { RedFlags } from '../components/RedFlags';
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
  const { injury, rehab, myths, tour, simulation, sections } = bundle;
  const terms = termsFor(slug);

  return (
    <main className="wrap">
      <IndexDialog />
      <PageIntro injury={injury} />
      <div className="flex flex-col gap-11 max-phone:gap-8">
        {/* The order is SECTION's, like the menu (#167); an e2e test compares the two. The id is on
            the section: its heading is for screen readers only, so it is no scroll target. */}
        <section id={SECTION.sim.id} aria-label={SECTION.sim.label}>
          <h2 className="sr-only">{SECTION.sim.label}</h2>
          <Simulation
            sim={simulation}
            tour={tour}
            terms={terms}
            injury={{ slug, name: injury.title.vi }}
          />
        </section>
        <div className="grid grid-cols-2 gap-4 max-phone:grid-cols-1">
          <Symptoms symptoms={sections.symptoms} />
          <RedFlags symptoms={sections.symptoms} />
        </div>
        <Differential symptoms={sections.symptoms} />
        <Causes causes={sections.causes} />
        <Mechanism mechanism={sections.mechanism} />
        <RehabPhases rehab={rehab} />
        <MythList myths={myths} />
        <SourceList sources={content.sources} />
      </div>
      {/* INJ-8: what the text is and who wrote it, never that a professional checked it (ADR 0019). */}
      <p className="mt-8 mb-0 text-[14px] text-muted" data-testid="page-note">
        Nội dung được tổng hợp từ các nghiên cứu, mang tính chất tham khảo, do một runner tự tìm
        hiểu viết ra. Không thay cho việc đi khám.
      </p>
    </main>
  );
}
