import {
  MODEL_PARTS,
  type Simulation as SimulationContent,
  type Term,
  type Tour,
} from '@atlas/content-schema';
import { ClientOnly } from '@tanstack/react-router';
import { useEffect, useMemo } from 'react';
import { modelFor } from '../models/registry';
import { useSimStore } from '../simStore';
import { driverUi } from './drivers';
import { Side } from './SidePanel';
import { Stage } from './Stage';

export interface Props {
  sim: SimulationContent;
  /** A short page may have a simulation before it has a narration (ADR 0021). */
  tour?: Tour | undefined;
  /** Terms linked to this injury. */
  terms: readonly Term[];
  injury: { slug: string; name: string };
}

export function Simulation({ sim, tour, terms, injury }: Props) {
  // Reset on unmount so the next injury page starts from the neutral pose without a flash.
  useEffect(() => {
    if (modelFor(sim).labelsOn) useSimStore.setState({ labels: true });
    return useSimStore.getState().reset;
  }, [sim]);

  const { Ticker, Chart } = driverUi(sim);
  const termById = useMemo(() => new Map(terms.map((t) => [t.id, t])), [terms]);
  const structures = useMemo(() => {
    // A part without a term is pointed at by its own name (ADR 0021).
    const out: Record<string, string> = Object.fromEntries(
      MODEL_PARTS[sim.model].map((part) => [part, part]),
    );
    for (const t of terms) {
      const structure = t.injuries[injury.slug]?.scene?.structure;
      if (structure) out[t.id] = structure;
    }
    return out;
  }, [sim.model, terms, injury.slug]);

  return (
    <>
      <div className="viewer">
        <ClientOnly
          fallback={
            <div className="stage" data-testid="sim-placeholder">
              <p className="stage-msg">Đang chuẩn bị mô phỏng 3D…</p>
            </div>
          }
        >
          <Stage sim={sim} structures={structures} terms={termById} />
          <Ticker sim={sim} />
        </ClientOnly>
        <Side sim={sim} tour={tour} terms={termById} injury={injury} />
      </div>
      <p className="note sim-note" data-testid="sim-illustration-note">
        {modelFor(sim).copy.illustration}
      </p>
      <Chart sim={sim} />
    </>
  );
}
