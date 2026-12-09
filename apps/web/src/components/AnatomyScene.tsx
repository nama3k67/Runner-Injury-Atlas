import type { Simulation } from '@atlas/content-schema';
import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import { PMREMGenerator, Raycaster, Vector2, type Vector3 } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { modelFor } from '../models/registry';
import type { Rig } from '../models/types';
import { ENVIRONMENT_INTENSITY, roomEnvironment } from '../scene/environment';
import { CAMERA_PRESETS, cameraPose, FOOT_Y } from '../scene/itbsRig';
import { LABELS, labelState } from '../scene/labels';
import { isClick } from '../scene/picking';
import { useSimStore } from '../simStore';

interface Props {
  sim: Simulation;
  /** Term id -> the structure to highlight when that term is open. */
  structures: Readonly<Record<string, string>>;
  /** Term under the mouse (null when none), at canvas-relative pixels. */
  onHover: (term: string | null, x: number, y: number) => void;
  onReady: () => void;
}

const GLB_URL = '/anatomy/leg-right.glb';
const FOV = 30;

export default function AnatomyScene(props: Props) {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ fov: FOV, near: 0.5, far: 900 }}
      gl={{ antialias: true, alpha: true, toneMappingExposure: 1.05 }}
    >
      <RoomLighting />
      <hemisphereLight args={[0xdbe8ff, 0x1a2030, 0.55]} />
      <directionalLight color={0xfff4e6} intensity={1.5} position={[80, 60, -50]} />
      <directionalLight color={0x8ccaf5} intensity={0.9} position={[-60, 30, 70]} />
      <directionalLight color={0xffffff} intensity={0.35} position={[20, -40, -80]} />
      {/* Pale lines at low opacity: lighter than whatever backdrop is behind the transparent
          canvas (dark, or navy in the light theme, #178). On dark they give the v0.3 colours. */}
      <gridHelper
        args={[120, 24, 0x7eb2ff, 0x4267a2]}
        position={[0, FOOT_Y - 0.3, 0]}
        material-transparent
        material-opacity={0.2}
      />
      <Suspense fallback={null}>
        <Leg {...props} />
      </Suspense>
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        minDistance={8}
        maxDistance={420}
      />
      <CameraRig sim={props.sim} />
    </Canvas>
  );
}

function Leg({ sim, structures, onHover, onReady }: Props) {
  const gltf = useLoader(GLTFLoader, GLB_URL);
  const model = modelFor(sim);
  const rig = useMemo(() => model.buildRig(gltf.scene, sim), [gltf, model, sim]);

  useEffect(() => {
    onReady();
    return () => rig.dispose();
  }, [rig, onReady]);

  usePicking(rig, onHover);
  useLabels(rig, structures);

  useFrame(({ clock }) => {
    const { knee, hip, layers, selected, highlight, tension, mode } = useSimStore.getState();
    rig.update(knee, hip, tension, mode === 'manual' || model.runLoad);
    rig.showLayers(layers);
    const term = selected ?? highlight;
    rig.highlight(term === null ? null : (structures[term] ?? null), clock.elapsedTime);
  });

  return <primitive object={rig.root} />;
}

/**
 * HTML labels pinned to the rig's anchors, drawn by three's CSS2DRenderer over the canvas (v0.3).
 * The label of the structure being narrated or selected stands out; during a tour, other labels
 * under the caption are hidden so the caption stays readable.
 */
function useLabels(rig: Rig, structures: Props['structures']) {
  const gl = useThree((s) => s.gl);
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  const labels = useRef<{
    renderer: CSS2DRenderer;
    items: { id: string; object: CSS2DObject; near: boolean }[];
  }>(null);

  useEffect(() => {
    const host = gl.domElement.parentElement;
    if (!host) return;
    const renderer = new CSS2DRenderer();
    renderer.domElement.className = 'labels';
    host.appendChild(renderer.domElement);
    const items = rig.labelAnchors.flatMap(({ id, object: anchor, near: nearOverride }) => {
      const spec = LABELS[id];
      if (!spec) return [];
      const near = nearOverride ?? spec.near;
      const el = document.createElement('div');
      el.className = near ? 'lbl lbl-near' : 'lbl';
      el.textContent = spec.text;
      const object = new CSS2DObject(el);
      anchor.add(object);
      return [{ id, object, near }];
    });
    labels.current = { renderer, items };
    return () => {
      for (const { object } of items) {
        object.removeFromParent();
        object.element.remove();
      }
      renderer.domElement.remove();
      labels.current = null;
    };
  }, [gl, rig]);

  useEffect(() => {
    labels.current?.renderer.setSize(width, height);
  }, [width, height]);

  useFrame(({ scene, camera, controls }) => {
    const l = labels.current;
    if (!l) return;
    const target = (controls as OrbitControlsImpl | null)?.target;
    const distance = target ? camera.position.distanceTo(target) : Infinity;
    const { labels: labelsOn, selected, highlight } = useSimStore.getState();
    const term = selected ?? highlight;
    const focus = term === null ? null : (structures[term] ?? null);
    const narrated = selected === null && highlight !== null;
    const caption = l.renderer.domElement.parentElement
      ?.closest('.stage')
      ?.querySelector('.tour-cap')
      ?.getBoundingClientRect();
    // Draw first, then measure: CSS2DRenderer places the labels as it renders.
    const states = l.items.map((item) =>
      labelState(item.id, {
        near: item.near,
        distance,
        labelsOn,
        focus,
        narrated,
        underCaption: false,
      }),
    );
    l.items.forEach((item, i) => {
      item.object.visible = states[i] !== 'hidden';
    });
    l.renderer.render(scene, camera);
    l.items.forEach((item, i) => {
      const el = item.object.element;
      let state = states[i];
      if (
        caption &&
        state !== 'hidden' &&
        state !== 'focus' &&
        overlaps(el.getBoundingClientRect(), caption)
      ) {
        state = labelState(item.id, {
          near: item.near,
          distance,
          labelsOn,
          focus,
          narrated,
          underCaption: true,
        });
      }
      el.classList.toggle('lbl-focus', state === 'focus');
      el.classList.toggle('lbl-dim', state === 'dim');
      el.classList.toggle('lbl-off', state === 'hidden');
      // The renderer restacks labels by depth on every render: put the narrated one on top.
      if (state === 'focus') el.style.zIndex = '1000';
    });
  });
}

const overlaps = (a: DOMRect, b: DOMRect): boolean =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

const HOVER_INTERVAL_MS = 90;

/** Click or tap opens the term under the pointer; an orbit drag does not. Hover reports the term. */
function usePicking(rig: Rig, onHover: Props['onHover']) {
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    const el = gl.domElement;
    const raycaster = new Raycaster();
    const ndc = new Vector2();
    let down: { x: number; y: number } | null = null;
    let latest: PointerEvent | null = null;
    let timer: number | undefined;

    const termUnder = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      // A click can land before the first frame has rendered the camera's matrices.
      camera.updateMatrixWorld();
      raycaster.setFromCamera(ndc, camera);
      return rig.pick(raycaster);
    };
    // Open hand says "drag me", as in v0.3; the pointing hand marks something to click.
    el.style.cursor = 'grab';
    const clearHover = () => {
      latest = null;
      el.style.cursor = 'grab';
      onHover(null, 0, 0);
    };
    const onDown = (e: PointerEvent) => {
      down = { x: e.clientX, y: e.clientY };
      clearHover();
      el.style.cursor = 'grabbing';
    };
    const onUp = (e: PointerEvent) => {
      const click = down !== null && isClick(down, { x: e.clientX, y: e.clientY });
      down = null;
      el.style.cursor = 'grab';
      if (!click) return;
      const term = termUnder(e);
      if (term) useSimStore.getState().select(term);
    };
    // Raycasting skinned meshes walks every vertex, so hover is throttled and skipped mid-drag.
    // The trailing call matters: without it a pointer that stops shows the term it left behind.
    const flushHover = () => {
      timer = undefined;
      const e = latest;
      if (!e) return;
      latest = null;
      const term = termUnder(e);
      el.style.cursor = term ? 'pointer' : 'grab';
      const r = el.getBoundingClientRect();
      onHover(term, e.clientX - r.left, e.clientY - r.top);
      timer = window.setTimeout(flushHover, HOVER_INTERVAL_MS);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || down) return;
      latest = e;
      if (timer === undefined) flushHover();
    };

    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', clearHover);
    return () => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', clearHover);
      window.clearTimeout(timer);
    };
  }, [gl, camera, rig, onHover]);
}

function RoomLighting() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const pmrem = new PMREMGenerator(gl);
    const env = pmrem.fromScene(roomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = ENVIRONMENT_INTENSITY;
    return () => {
      scene.environment = null;
      scene.environmentIntensity = 1;
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}

const CAMERA_MOVE_MS = 700;

interface CameraMove {
  fromPosition: Vector3;
  fromTarget: Vector3;
  toPosition: Vector3;
  toTarget: Vector3;
  startMs: number;
}

/**
 * Moves the camera to the preset in the store. Glides on a request, snaps on resize, and stops
 * refitting once the reader orbits (v0.3), until the next preset request.
 */
function CameraRig({ sim }: { sim: Simulation }) {
  const cameras = modelFor(sim).cameras;
  const presets = useMemo(() => ({ ...CAMERA_PRESETS, ...cameras }), [cameras]);
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  const move = useRef<CameraMove | null>(null);
  const orbited = useRef(false);

  useEffect(() => {
    if (!controls) return;
    const onStart = () => {
      orbited.current = true;
      move.current = null;
    };
    controls.addEventListener('start', onStart);
    return () => controls.removeEventListener('start', onStart);
  }, [controls]);

  useEffect(() => {
    if (!controls || orbited.current || move.current) return;
    const aspect = width / Math.max(1, height);
    const pose = cameraPose(useSimStore.getState().view.name, FOV, aspect, presets);
    camera.position.copy(pose.position);
    controls.target.copy(pose.target);
    controls.update();
  }, [camera, controls, width, height, presets]);

  useEffect(() => {
    if (!controls) return;
    return useSimStore.subscribe((state, prev) => {
      if (state.view === prev.view) return;
      const { width: w, height: h } = controls.domElement?.getBoundingClientRect() ?? {
        width,
        height,
      };
      const pose = cameraPose(state.view.name, FOV, w / Math.max(1, h), presets);
      orbited.current = false;
      move.current = {
        fromPosition: camera.position.clone(),
        fromTarget: controls.target.clone(),
        toPosition: pose.position,
        toTarget: pose.target,
        startMs: performance.now(),
      };
    });
  }, [camera, controls, width, height, presets]);

  useFrame(() => {
    const m = move.current;
    if (!m || !controls) return;
    const t = Math.min(1, (performance.now() - m.startMs) / CAMERA_MOVE_MS);
    const eased = 1 - (1 - t) ** 3;
    camera.position.lerpVectors(m.fromPosition, m.toPosition, eased);
    controls.target.lerpVectors(m.fromTarget, m.toTarget, eased);
    if (t >= 1) move.current = null;
  });

  return null;
}
