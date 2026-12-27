import { createFileRoute, notFound } from '@tanstack/react-router';
import { Fragment, type ReactNode } from 'react';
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
  const { injury, rehab, myths, tour, simulation, sections } = bundle;
  const terms = termsFor(slug);

  // One entry per section; the page renders them in SECTION's order, like the menu (#167).
  const body: Record<SectionKey, ReactNode> = {
    sim: (
      // The id is on the section: its heading is for screen readers only, so it is no scroll target.
      <section id={SECTION.sim.id} aria-label={SECTION.sim.label}>
        <h2 className="sr-only">{SECTION.sim.label}</h2>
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
    differential: <Differential symptoms={sections.symptoms} />,
    causes: <Causes causes={sections.causes} />,
    mechanism: <Mechanism mechanism={sections.mechanism} />,
    rehab: <RehabPhases rehab={rehab} />,
    myths: <MythList myths={myths} />,
    sources: <SourceList sources={content.sources} />,
  };

  return (
    <main className="wrap">
      <PageIntro injury={injury} />
      <div className="flex flex-col gap-11 max-phone:gap-8">
        {Object.keys(SECTION).map((key) => (
          <Fragment key={key}>{body[key as SectionKey]}</Fragment>
        ))}
      </div>
      {/* INJ-8: what the text is and who wrote it, never that a professional checked it (ADR 0019). */}
      <p className="mt-8 mb-0 text-[14px] text-muted" data-testid="page-note">
        Nội dung được tổng hợp từ các nghiên cứu, mang tính chất tham khảo, do một runner tự tìm
        hiểu viết ra. Không thay cho việc đi khám.
      </p>
    </main>
  );
}
