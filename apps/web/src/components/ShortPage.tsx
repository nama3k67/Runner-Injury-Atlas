import {
  injuryCitations,
  type ShortInjuryBundle,
  type Source,
  type Term,
} from '@atlas/content-schema';
import { SECTION, SHORT_SECTION } from '../sections';
import { Bullets } from './Bullets';
import { IndexDialog } from './IndexDialog';
import { CardSection, Differential, H3, SourceList, Text, TWO_COLUMNS } from './LongForm';
import { PageIntro } from './PageIntro';
import { PageNote } from './PageNote';
import { RedFlags } from './RedFlags';
import { SourceNumbers } from './RichText';
import { Simulation } from './Simulation';

/** A short page is not in the dictionary: a click on its model opens nothing (ADR 0021). */
const NO_TERMS: readonly Term[] = [];

/**
 * A short page (INJ-7): a simulation if the injury has one, four parts, then only the sources they
 * cite, numbered from 1 in the order a reader meets them. The order is SHORT_SECTION's, like the menu.
 */
export function ShortPage({
  bundle,
  sources,
}: {
  bundle: ShortInjuryBundle;
  /** Every source of the site. */
  sources: readonly Source[];
}) {
  const { injury, sections, simulation, tour } = bundle;
  const { symptoms, care } = sections;
  const ids = new Set(injuryCitations(bundle).map(([, id]) => id));
  const cited = [...ids].flatMap((id) => sources.find((s) => s.id === id) ?? []);
  return (
    <SourceNumbers value={new Map(cited.map((s, i) => [s.id, { n: i + 1 }]))}>
      <main className="wrap">
        <IndexDialog
          sections={[...(simulation ? [SECTION.sim] : []), ...Object.values(SHORT_SECTION)]}
        />
        <PageIntro injury={injury} />
        <div className="flex flex-col gap-11 max-phone:gap-8">
          {simulation && (
            <section id={SECTION.sim.id} aria-label={SECTION.sim.label}>
              <h2 className="sr-only">{SECTION.sim.label}</h2>
              <Simulation
                sim={simulation}
                tour={tour}
                terms={NO_TERMS}
                injury={{ slug: injury.slug, name: injury.title.vi }}
              />
            </section>
          )}
          <CardSection {...SHORT_SECTION.signs}>
            <div className="flex flex-col gap-3">
              <Text>{symptoms.where}</Text>
              <Bullets items={symptoms.typical} />
            </div>
          </CardSection>
          <Differential symptoms={symptoms} />
          <RedFlags symptoms={symptoms} />
          <CardSection {...SHORT_SECTION.care}>
            <div className={TWO_COLUMNS}>
              <div>
                <h3 className={H3}>Nên</h3>
                <Bullets items={care.do} />
              </div>
              <div>
                <h3 className={H3}>Tránh</h3>
                <Bullets items={care.avoid} />
              </div>
              {care.outlook && (
                <div className="col-span-full">
                  <Text>{care.outlook}</Text>
                </div>
              )}
            </div>
          </CardSection>
          <SourceList sources={cited} />
        </div>
        <PageNote />
      </main>
    </SourceNumbers>
  );
}
