import type { ContactSimulation } from '@atlas/content-schema';
import { CONTACT_WAYS, type ContactWay, contactStage } from '@atlas/sim';
import { useEffect, useId } from 'react';
import { modelFor } from '../models/registry';
import { useSimStore } from '../simStore';
import { Button } from './Button';
import { Card } from './Card';
import type { DriverUi } from './drivers';
import { Inline } from './RichText';
import { Slider } from './Slider';
import { ToggleGroup } from './ToggleGroup';

// The parts of a simulation that the moment in a foot contact drives (ADR 0021): the ways of
// moving, the slider with play, the bar of the pull, and what happens at this moment.

const WAY_LABEL: Readonly<Record<ContactWay, string>> = {
  walk: 'Đi bộ',
  slow: 'Chạy chậm',
  fast: 'Chạy nhanh',
};
/** The slider counts in hundredths of the contact. The reader never sees the number. */
const SLIDER_STEPS = 100;

type Sim = { sim: ContactSimulation };

/** Changes only when the reader enters another part of the contact, not at every frame. */
const useMomentNow = (sim: ContactSimulation) =>
  sim.moments[useSimStore((s) => contactStage(s.moment, sim.ways[s.way].peakAt))];

function Controls({ sim }: Sim) {
  const way = useSimStore((s) => s.way);
  const { setWay, userPause } = useSimStore.getState();
  return (
    <>
      <div>
        <h3 className="mt-0 mb-1.5 text-[16px] leading-[1.3] font-bold">Bạn đang</h3>
        <ToggleGroup
          label="Bạn đang"
          options={CONTACT_WAYS.map((w) => ({
            id: w,
            label: WAY_LABEL[w],
            pressed: way === w,
            onPress: () => {
              userPause('moment');
              setWay(w);
            },
          }))}
        />
      </div>
      <Moment sim={sim} />
      <div
        className="flex flex-col gap-3 rounded-xl bg-panel2 px-4 py-3.5 text-[15px]"
        data-testid="sim-insight-card"
      >
        <PullBar sim={sim} />
        <Now sim={sim} />
      </div>
    </>
  );
}

/** The slider through the contact, and play. Its own subscriber: it changes at every frame. */
function Moment({ sim }: Sim) {
  const value = useSimStore((s) => Math.round(s.moment * SLIDER_STEPS));
  const playing = useSimStore((s) => s.playing);
  const { title } = useMomentNow(sim);
  const { setMoment, setPlaying, userPause } = useSimStore.getState();
  return (
    <div className="flex flex-col gap-2">
      <Slider
        label="Một lần chân chạm đất"
        value={value}
        max={SLIDER_STEPS}
        step={1}
        ends={['Chạm đất', 'Rời đất']}
        spoken={title}
        onChange={(v) => {
          userPause('moment');
          setPlaying(false);
          setMoment(v / SLIDER_STEPS);
        }}
      />
      <Button
        onClick={() => {
          userPause('moment');
          setPlaying(!playing);
        }}
      >
        {playing ? '⏸ Dừng chuyển động' : '▶ Xem chuyển động'}
      </Button>
    </div>
  );
}

/**
 * How hard the tendon is pulled now, with a mark at the strongest pull of walking and of the chosen
 * way. It has no number: the levels are a comparison, not a measurement.
 */
function PullBar({ sim }: Sim) {
  const id = useId();
  const way = useSimStore((s) => s.way);
  const model = modelFor(sim);
  const load = useSimStore((s) => model.load(sim, s.moment, s.way));
  const peakOf = (w: ContactWay) => model.load(sim, sim.ways[w].peakAt, w) * 100;
  const marks = way === 'walk' ? ([way] as const) : (['walk', way] as const);
  return (
    <div>
      <span id={id} className="font-bold">
        Gân bị kéo mạnh cỡ nào?
      </span>
      <div className="relative mt-2 pb-6">
        <meter
          className="sr-only"
          aria-labelledby={id}
          aria-valuetext={
            load * 100 > peakOf('walk') ? 'Mạnh hơn mọi lúc khi đi bộ' : 'Không hơn lúc đi bộ'
          }
          min={0}
          max={100}
          value={load * 100}
          data-testid="sim-pull"
        />
        {/* The colours belong to the track, not to the filled part, so the bar and the tendon turn
            red together. */}
        <div aria-hidden className="h-2 overflow-hidden rounded bg-line">
          <div
            className="h-full bg-linear-to-r from-action from-45% to-press"
            style={{ clipPath: `inset(0 ${100 - load * 100}% 0 0)` }}
            data-testid="sim-pull-fill"
          />
        </div>
        {marks.map((w) => {
          const at = peakOf(w);
          return (
            <span
              key={w}
              className="absolute top-[-3px] text-[13px] leading-none"
              style={{ left: `${at}%` }}
              data-testid={`sim-pull-mark-${w}`}
            >
              <span aria-hidden className="absolute h-[14px] w-[2px] -translate-x-1/2 bg-text" />
              <span
                className={`absolute top-[19px] whitespace-nowrap ${at > 80 ? 'right-0' : '-translate-x-1/2'}`}
              >
                {WAY_LABEL[w]}
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

/**
 * The chosen way of moving, and what happens at this moment. Announced, except while it plays or
 * the narration talks.
 */
function Now({ sim }: Sim) {
  const way = useSimStore((s) => s.way);
  const quiet = useSimStore((s) => s.playing || s.tour?.status === 'playing');
  const { title, text } = useMomentNow(sim);
  return (
    <div
      className="flex flex-col gap-2"
      aria-live={quiet ? 'off' : 'polite'}
      data-testid="sim-insight"
    >
      <p className="m-0" data-testid="sim-way">
        <strong>{sim.ways[way].pace}.</strong> <Inline text={sim.ways[way].text} />
      </p>
      <p className="m-0" data-testid="sim-moment">
        <strong>{title}.</strong> <Inline text={text} />
      </p>
    </div>
  );
}

/** The moment's name over the scene: on a phone the panel's text is below the fold. */
function Readout({ sim }: Sim) {
  const { title } = useMomentNow(sim);
  return (
    <p
      className={title === sim.moments.peak.title ? 'readout hot' : 'readout'}
      data-testid="sim-zone"
    >
      {title}
    </p>
  );
}

/** One frame loop for play and the tweens, outside the canvas so both run without WebGL. */
function Ticker() {
  const moving = useSimStore(
    (s) => s.playing || s.tour !== null || Object.keys(s.tweens).length > 0,
  );
  useEffect(() => {
    if (!moving) return;
    let last = performance.now();
    let id = requestAnimationFrame(function frame(now) {
      const sim = useSimStore.getState();
      sim.playContact((now - last) / 1000);
      sim.tick(now);
      last = now;
      id = requestAnimationFrame(frame);
    });
    return () => cancelAnimationFrame(id);
  }, [moving]);
  return null;
}

/** "Vậy vì sao đau?", in the chart's place. */
function Why({ sim }: Sim) {
  return (
    <div className="mt-4" data-testid="sim-why">
      <Card>
        <h3 className="mt-0 mb-1.5 text-[17px] leading-[1.35] font-bold">{sim.why.title}</h3>
        <p className="m-0 max-w-(--text-max)">
          <Inline text={sim.why.text} />
        </p>
        <p className="mt-3 mb-0 max-w-(--text-max) text-[14px] text-muted">
          <Inline text={sim.note} />
        </p>
      </Card>
    </div>
  );
}

export const contactUi: DriverUi<ContactSimulation> = { Controls, Readout, Ticker, Chart: Why };
