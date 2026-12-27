import type { Simulation as SimulationContent, Term, Tour } from '@atlas/content-schema';
import { inZone } from '@atlas/sim';
import {
  Component,
  lazy,
  type ReactNode,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { modelFor } from '../models/registry';
import { type CameraView, type Layer, useSimStore } from '../simStore';
import { Popover } from './Popover';
import { ToggleGroup } from './ToggleGroup';
import { TourPlayer } from './Tour';

const AnatomyScene = lazy(() => import('./AnatomyScene'));

// Labels and swatch colours from legacy v0.3.
const LAYER_UI: Readonly<Record<Layer, { label: string; colour: string }>> = {
  bone: { label: 'Xương', colour: '#e8dcc4' },
  muscle: { label: 'Cơ', colour: '#d06a6a' },
  itb: { label: 'Dải chậu chày', colour: '#7cc4f5' },
  fat: { label: 'Lớp mỡ', colour: '#f2cf63' },
};

// Camera preset buttons, labels from legacy v0.3.
const VIEWS: readonly { name: CameraView; label: string }[] = [
  { name: 'lateral', label: 'Mặt ngoài' },
  { name: 'front', label: 'Phía trước' },
  { name: 'knee', label: 'Cận gối' },
  { name: 'hip', label: 'Hông' },
];

type StageState = 'loading' | 'ready' | 'error';

const hasWebGL = (): boolean => {
  try {
    return document.createElement('canvas').getContext('webgl2') !== null;
  } catch {
    return false;
  }
};

/** A layer's colour next to its name. */
function Swatch({ colour, children }: { colour: string; children: string }) {
  return (
    <>
      <i className="h-2.5 w-2.5 rounded-[3px]" style={{ background: colour }} aria-hidden />
      {children}
    </>
  );
}

/** The layer toggles, behind a "Lớp" button on the stage next to the view buttons (#93). */
function LayerMenu({ sim }: { sim: SimulationContent }) {
  const model = modelFor(sim);
  const labels = useSimStore((s) => s.labels);
  const tension = useSimStore((s) => s.tension);
  const layers = useSimStore((s) => s.layers);
  const { toggleLayer, toggleLabels, toggleTension } = useSimStore.getState();
  return (
    <Popover label="Lớp" className="layer-menu">
      <ToggleGroup
        label="Lớp hiển thị"
        options={[
          ...model.layers.map((layer) => ({
            id: layer,
            label: <Swatch colour={LAYER_UI[layer].colour}>{LAYER_UI[layer].label}</Swatch>,
            pressed: layers[layer],
            onPress: () => toggleLayer(layer),
          })),
          {
            id: 'labels',
            label: <Swatch colour="#ffffff">Nhãn</Swatch>,
            pressed: labels,
            onPress: toggleLabels,
          },
          ...(model.fibreView
            ? [
                {
                  id: 'tension',
                  label: <Swatch colour="#f5a524">Sợi căng</Swatch>,
                  pressed: tension,
                  onPress: toggleTension,
                },
              ]
            : []),
        ]}
      />
    </Popover>
  );
}

/** Camera presets over the scene. Choosing one again brings the camera back after orbiting. */
function ViewButtons() {
  const view = useSimStore((s) => s.view.name);
  const { setView, userPause } = useSimStore.getState();
  return (
    <ToggleGroup
      label="Góc nhìn"
      variant="stage"
      options={VIEWS.map((v) => ({
        id: v.name,
        label: v.label,
        pressed: view === v.name,
        onPress: () => {
          userPause();
          setView(v.name);
        },
      }))}
    />
  );
}

/** Knee angle and zone over the scene. Its own subscriber, so the canvas does not re-render. */
function Readout({ sim }: { sim: SimulationContent }) {
  // Rounded in the selector: a run mode changes the knee every frame, the readout only per degree.
  const knee = useSimStore((s) => Math.round(s.knee));
  const loadShown = useSimStore((s) => s.mode === 'manual');
  const model = modelFor(sim);
  const hot = inZone(knee, model.zone(sim));
  return (
    <div className="readout">
      <div className="readout-angle">{knee}°</div>
      {(loadShown || model.runLoad) && (
        <div className={hot ? 'readout-zone hot' : 'readout-zone'} data-testid="sim-zone">
          {hot ? model.copy.zoneInside : model.copy.zoneOutside}
        </div>
      )}
    </div>
  );
}

export function Stage({
  sim,
  tour,
  slug,
  structures,
  terms,
}: {
  sim: SimulationContent;
  tour: Tour;
  slug: string;
  structures: Readonly<Record<string, string>>;
  terms: ReadonlyMap<string, Term>;
}) {
  const [state, setState] = useState<StageState>('loading');
  const ready = useCallback(() => setState('ready'), []);
  const failed = useCallback(() => setState('error'), []);
  const tip = useRef<HTMLDivElement>(null);
  const touring = useSimStore((s) => s.tour !== null);

  // Written straight to the DOM: hover fires many times a second and must not re-render the canvas.
  const hover = useCallback(
    (term: string | null, x: number, y: number) => {
      const el = tip.current;
      if (!el) return;
      const name = term === null ? undefined : terms.get(term)?.vi;
      el.hidden = name === undefined;
      if (name === undefined) return;
      el.textContent = name;
      el.style.transform = `translate(${x + 14}px, ${y + 10}px)`;
    },
    [terms],
  );

  useEffect(() => {
    if (!hasWebGL()) failed();
  }, [failed]);

  return (
    <div
      className="stage"
      data-testid="sim-stage"
      data-state={state}
      data-touring={touring || undefined}
    >
      {state !== 'error' && (
        <SceneBoundary onError={failed}>
          <Suspense fallback={null}>
            <AnatomyScene sim={sim} structures={structures} onHover={hover} onReady={ready} />
          </Suspense>
        </SceneBoundary>
      )}
      <div className="hud">
        <ViewButtons />
        <LayerMenu sim={sim} />
      </div>
      <Readout sim={sim} />
      <p className="stage-hint">
        Kéo để xoay · Shift, chuột phải hoặc hai ngón để dời · Cuộn/chụm để phóng to · Bấm vào cấu
        trúc để xem mục từ
      </p>
      <div className="tip" ref={tip} role="tooltip" data-testid="sim-tip" hidden />
      <TourPlayer tour={tour} slug={slug} />
      {state === 'loading' && <p className="stage-msg">Đang tải mô hình giải phẫu…</p>}
      {state === 'error' && (
        <p className="stage-msg" role="alert">
          Không tải được mô hình 3D trên trình duyệt này. Hãy thử Chrome, Edge hoặc Safari bản mới.
        </p>
      )}
    </div>
  );
}

class SceneBoundary extends Component<
  { onError: () => void; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: unknown) {
    console.error(error);
    this.props.onError();
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}
