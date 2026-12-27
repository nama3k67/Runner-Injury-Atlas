import type { Simulation as SimulationContent, Term } from '@atlas/content-schema';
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
import still from '../../../../docs/design/assets/stage-day.webp';
import stillPhone from '../../../../docs/design/assets/stage-phone.webp';
import { modelFor } from '../models/registry';
import { type CameraView, type Layer, useSimStore } from '../simStore';
import { Popover } from './Popover';
import { ToggleGroup } from './ToggleGroup';

const AnatomyScene = lazy(() => import('./AnatomyScene'));

// Labels and swatch colours from legacy v0.3.
const LAYER_UI: Readonly<Record<Layer, { label: string; colour: string }>> = {
  bone: { label: 'Xương', colour: '#e8dcc4' },
  muscle: { label: 'Cơ', colour: '#d06a6a' },
  itb: { label: 'Dải chậu chày', colour: '#7cc4f5' },
  fat: { label: 'Lớp mỡ', colour: '#f2cf63' },
};

// Camera preset buttons, in the guide's order and words.
const VIEWS: readonly { name: CameraView; label: string }[] = [
  { name: 'lateral', label: 'Cả chân' },
  { name: 'knee', label: 'Gối' },
  { name: 'hip', label: 'Hông' },
  { name: 'front', label: 'Phía trước' },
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

/** What to show on the model, behind one "Tùy chọn" button next to the view buttons (#200). */
function Options({ sim }: { sim: SimulationContent }) {
  const model = modelFor(sim);
  const labels = useSimStore((s) => s.labels);
  const tension = useSimStore((s) => s.tension);
  const layers = useSimStore((s) => s.layers);
  const { toggleLayer, toggleLabels, toggleTension } = useSimStore.getState();
  return (
    <Popover label="Tùy chọn" onStage>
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
      <p className="mt-3 mb-0 text-[14px] text-muted">
        Bấm vào một cấu trúc trên mô hình để đọc về nó.
      </p>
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

/** In or out of the zone, over the scene. Its own subscriber, so the canvas does not re-render. */
function Readout({ sim }: { sim: SimulationContent }) {
  const model = modelFor(sim);
  const hot = useSimStore((s) => inZone(Math.round(s.knee), model.zone(sim)));
  const loadShown = useSimStore((s) => s.mode === 'manual');
  if (!loadShown && !model.runLoad) return null;
  return (
    <p className={hot ? 'readout hot' : 'readout'} data-testid="sim-zone">
      {hot ? model.copy.zoneInside : model.copy.zoneOutside}
    </p>
  );
}

/**
 * In place of the scene when 3D cannot start. The pictures show the ITBS knee, so only that model
 * gets them; any other gets the message alone. A working scene never downloads them.
 */
function Still({ model }: { model: SimulationContent['model'] }) {
  const message = 'Trình duyệt này không chạy được mô hình 3D.';
  if (model !== 'itb-compression')
    return (
      <p role="alert" className="stage-msg">
        {message}
      </p>
    );
  return (
    <div role="alert">
      <picture>
        <source media="(max-width: 900px)" srcSet={stillPhone} />
        <img
          src={still}
          alt="Mô hình 3D gối phải nhìn từ mặt ngoài, gập 25 độ. Vùng đỏ là nơi dải chậu chày ép lên lớp mỡ."
          className="absolute inset-0 h-full w-full object-cover"
        />
      </picture>
      <p className="absolute inset-x-3.5 bottom-3.5 m-0 rounded-lg bg-stage-bg px-3 py-2 text-[14px]">
        {message} Ảnh tĩnh: gối bị hội chứng dải chậu chày (ITBS), gập 25°.
      </p>
    </div>
  );
}

export function Stage({
  sim,
  structures,
  terms,
}: {
  sim: SimulationContent;
  structures: Readonly<Record<string, string>>;
  terms: ReadonlyMap<string, Term>;
}) {
  const [state, setState] = useState<StageState>('loading');
  const ready = useCallback(() => setState('ready'), []);
  const failed = useCallback(() => setState('error'), []);
  const tip = useRef<HTMLDivElement>(null);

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
    <div className="stage" data-testid="sim-stage" data-state={state}>
      {state === 'error' ? (
        <Still model={sim.model} />
      ) : (
        <>
          <SceneBoundary onError={failed}>
            <Suspense fallback={null}>
              <AnatomyScene sim={sim} structures={structures} onHover={hover} onReady={ready} />
            </Suspense>
          </SceneBoundary>
          <div className="hud">
            <ViewButtons />
            <Options sim={sim} />
          </div>
          <Readout sim={sim} />
          <p
            className="pointer-events-none absolute bottom-3.5 left-4 m-0 text-[14px] max-phone:hidden"
            data-testid="sim-drag-hint"
          >
            Kéo để xoay · Cuộn để phóng to · Bấm vào một cấu trúc để đọc về nó
          </p>
          <div className="tip" ref={tip} role="tooltip" data-testid="sim-tip" hidden />
          {state === 'loading' && <p className="stage-msg">Đang tải mô hình giải phẫu…</p>}
        </>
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
