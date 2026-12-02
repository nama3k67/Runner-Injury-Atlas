import type { Simulation as SimulationContent, Term, Tour } from '@atlas/content-schema';
import { ClientOnly } from '@tanstack/react-router';
import { useEffect, useMemo } from 'react';
import { useSimStore } from '../simStore';
import { GaitChart } from './GaitChart';
import { Side } from './SidePanel';
import { Stage } from './Stage';

export interface Props {
  sim: SimulationContent;
  tour: Tour;
  /** Terms linked to this injury. */
  terms: readonly Term[];
  injury: { slug: string; name: string };
}

export function Simulation({ sim, tour, terms, injury }: Props) {
  // Reset on unmount so the next injury page starts from the neutral pose without a flash.
  useEffect(() => useSimStore.getState().reset, []);
  // Labels crowd a phone screen, so they start off there (v0.3). After mount: the prerendered
  // HTML cannot know the screen width.
  useEffect(() => {
    if (window.matchMedia('(max-width: 680px)').matches && useSimStore.getState().labels) {
      useSimStore.getState().toggleLabels();
    }
  }, []);

  const termById = useMemo(() => new Map(terms.map((t) => [t.id, t])), [terms]);
  const structures = useMemo(() => {
    const out: Record<string, string> = {};
    for (const t of terms) {
      const structure = t.injuries[injury.slug]?.scene?.structure;
      if (structure) out[t.id] = structure;
    }
    return out;
  }, [terms, injury.slug]);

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
          <Stage
            sim={sim}
            tour={tour}
            slug={injury.slug}
            structures={structures}
            terms={termById}
          />
          <Ticker gait={sim.gait} />
        </ClientOnly>
        <Side sim={sim} tour={tour} terms={termById} injury={injury} />
      </div>
      <p className="note sim-note" data-testid="sim-illustration-note">
        Lớp mỡ, sợi Kaplan và mũi tên là phần minh họa thêm, không có trong dữ liệu gốc. Mức ép (%)
        và màu "Sợi căng" là minh họa định tính, không phải số đo.
      </p>
      <GaitChart sim={sim} />
    </>
  );
}

/**
 * One frame loop for the stride and the tour's tweens, outside the canvas so both run without
 * WebGL. It runs only while something moves.
 */
function Ticker({ gait }: { gait: SimulationContent['gait'] }) {
  const moving = useSimStore((s) => s.mode !== 'manual' || s.tour !== null);
  useEffect(() => {
    if (!moving) return;
    let last = performance.now();
    let id = requestAnimationFrame(function frame(now) {
      const sim = useSimStore.getState();
      sim.advanceGait((now - last) / 1000, gait);
      sim.tick(now);
      last = now;
      id = requestAnimationFrame(frame);
    });
    return () => cancelAnimationFrame(id);
  }, [moving, gait]);
  return null;
}
