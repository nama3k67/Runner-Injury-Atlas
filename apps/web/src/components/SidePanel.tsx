import type { Term } from '@atlas/content-schema';
import { useSimStore } from '../simStore';
import { driverUi } from './drivers';
import type { Props } from './Simulation';
import { TermPanel } from './TermPanel';
import { Narration } from './Tour';

/**
 * The panel beside the stage (ControlPanel in the guide): the narration, then the controls. A
 * structure picked on the model takes the controls' place until the reader closes it.
 */
export function Side({
  sim,
  tour,
  terms,
  injury,
}: Omit<Props, 'terms'> & { terms: ReadonlyMap<string, Term> }) {
  const selected = useSimStore((s) => s.selected);
  const term = selected === null ? undefined : terms.get(selected);
  const { Controls } = driverUi(sim);
  return (
    <aside className="side" aria-label="Bảng điều khiển" data-testid="sim-panel">
      {tour && <Narration tour={tour} slug={injury.slug} />}
      {term ? (
        <TermPanel term={term} terms={terms} slug={injury.slug} />
      ) : (
        <Controls sim={sim} slug={injury.slug} />
      )}
    </aside>
  );
}
