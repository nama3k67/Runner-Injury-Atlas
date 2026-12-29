import type { Simulation as SimulationContent, Term } from '@atlas/content-schema';
import { bandIndex } from '@atlas/sim';
import { memo } from 'react';
import { useCapture } from '../analytics';
import { modelFor } from '../models/registry';
import { gaitModesOf, RUN_MODE_LABEL } from '../runModes';
import { settledPose, useSimStore } from '../simStore';
import { Inline } from './RichText';
import type { Props } from './Simulation';
import { Slider } from './Slider';
import { TermPanel } from './TermPanel';
import { ToggleGroup } from './ToggleGroup';
import { Narration } from './Tour';

const KNEE_MAX_DEG = 90;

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
  return (
    <aside className="side" aria-label="Bảng điều khiển" data-testid="sim-panel">
      <Narration tour={tour} slug={injury.slug} />
      {term ? (
        <TermPanel term={term} terms={terms} slug={injury.slug} />
      ) : (
        <Controls sim={sim} slug={injury.slug} />
      )}
    </aside>
  );
}

// Only this subtree subscribes to the pose, so dragging a slider never re-renders the stage.
// It answers one question, what happens at this knee angle; everything else lives elsewhere (#93).
function Controls({ sim, slug }: { sim: SimulationContent; slug: string }) {
  const knee = useSimStore((s) => Math.round(s.knee));
  const hip = useSimStore((s) => s.hip);
  const mode = useSimStore((s) => s.mode);
  const reading = useSimStore((s) => s.tour?.status === 'playing');
  const { setKnee, setHip, setMode, userPause } = useSimStore.getState();
  const capture = useCapture();

  // Without `runLoad` the meter and its text compare two exercises. Beside a narrated line about one
  // of them, "less than the machine" sounds like the opposite, so they wait until it stops (#249).
  const model = modelFor(sim);
  const pressure = Math.round(model.load(sim, knee, hip) * 100);
  const hipMax = model.hipMaxDeg(sim);
  const { minDeg, maxDeg } = model.zone(sim);

  return (
    <>
      <Slider
        label="Góc gập gối"
        value={knee}
        valueText={<span data-testid="sim-knee">{knee}°</span>}
        max={KNEE_MAX_DEG}
        step={1}
        zone={{ min: minDeg, max: maxDeg, label: model.copy.zone }}
        onChange={(deg) => {
          userPause('knee');
          if (mode !== 'manual') setMode('manual');
          setKnee(deg);
        }}
      />
      <div>
        <h3 className="mt-0 mb-1.5 text-[16px] leading-[1.3] font-bold">Xem gối khi chạy</h3>
        <ToggleGroup
          label="Xem gối khi chạy"
          options={gaitModesOf(sim.gait).map((m) => ({
            id: m,
            label: RUN_MODE_LABEL[m],
            pressed: mode === m,
            onPress: () => {
              userPause('knee');
              // The slider is the manual control: pressing the playing mode hands it back.
              setMode(mode === m ? 'manual' : m);
              if (mode !== m) capture('run_mode_selected', { injury_slug: slug, run_mode: m });
            },
          }))}
        />
      </div>
      {hipMax !== null && (
        <Slider
          label="Độ sụp hông bên đối diện"
          value={hip}
          valueText={`${hip}°`}
          max={hipMax}
          step={0.5}
          onChange={(deg) => {
            userPause('hip');
            setHip(deg);
          }}
        />
      )}
      {!(reading && mode === 'manual' && !model.runLoad) && (
        <div
          className="flex flex-col gap-2 rounded-xl bg-panel2 px-4 py-3.5 text-[15px]"
          data-testid="sim-insight-card"
        >
          {(mode === 'manual' || model.runLoad) && (
            <div className="meter">
              <span id="sim-meter-label">{model.copy.meter}</span>
              <meter aria-labelledby="sim-meter-label" min={0} max={100} value={pressure} />
              <strong className="ml-auto whitespace-nowrap" data-testid="sim-compression">
                {model.loadText(sim, knee, hip)}
              </strong>
            </div>
          )}
          <Insight sim={sim} />
        </div>
      )}
    </>
  );
}

/**
 * What happens at the current knee angle (or the one an ease is going to), or in the run mode that plays: the text and sources of
 * `simulation.json`. The selector returns the band, not the angle, so the text (and the screen
 * reader's announcement) changes only when the band does.
 */
const Insight = memo(function Insight({ sim }: { sim: SimulationContent }) {
  const insight = modelFor(sim).insight(sim);
  const mode = useSimStore((s) => s.mode);
  const band = useSimStore((s) => (insight ? bandIndex(insight.bands, settledPose(s).knee) : -1));
  const hipDropped = useSimStore(
    (s) => insight?.hip !== undefined && settledPose(s).hip >= insight.hip.minDeg,
  );
  const running = mode === 'manual' ? undefined : sim.gait[mode];
  const text = running ? running.explanation : insight?.bands[band]?.text;
  return (
    <div className="flex flex-col gap-2" aria-live="polite" data-testid="sim-insight">
      {text && (
        <p className="m-0">
          <Inline text={text} />
        </p>
      )}
      {!running && hipDropped && insight?.hip && (
        <p className="m-0" data-testid="sim-insight-hip">
          <strong className="text-warn">+ Hông rơi từ {insight.hip.minDeg}° trở lên:</strong>{' '}
          <Inline text={insight.hip.text} />
        </p>
      )}
    </div>
  );
});
