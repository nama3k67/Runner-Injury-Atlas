import type { Simulation } from '@atlas/content-schema';
import type { Band, Zone } from '@atlas/sim';
import type * as THREE from 'three';
import type { CameraPreset } from '../scene/itbsRig';
import type { CameraView, Layer, LayerVisibility } from '../simStore';

/** What the scene needs from a model's rig. Every rig builds one from the anatomy GLB. */
export interface Rig {
  root: THREE.Group;
  /**
   * Pose the rig and recolour tissue. Call once per frame. With `loadShown` false the tissue
   * is drawn as at zero load (see `SimModel.runLoad`).
   */
  update(kneeDeg: number, hipDropDeg: number, fibreView?: boolean, loadShown?: boolean): void;
  /** Show or hide whole layers. Cheap enough to call every frame. */
  showLayers(layers: LayerVisibility): void;
  /**
   * Where each label sits; each anchor follows its bone and its layer. `near` overrides the
   * label's own: a scene may name a structure only up close that another names from afar.
   */
  labelAnchors: readonly { id: string; object: THREE.Object3D; near?: boolean }[];
  /** Term of the nearest visible structure under the ray, or null. */
  pick(raycaster: THREE.Raycaster): string | null;
  /** Pulse one structure (a term id), or none. Call every frame after `update`. */
  highlight(structure: string | null, seconds: number): void;
  dispose(): void;
}

/** Insight text by knee band, and an optional line once the hip drops far enough. */
export interface ModelInsight {
  bands: readonly (Band & { text: string })[];
  hip?: { minDeg: number; text: string };
}

/**
 * One simulation model (ADR 0017, decision 3): everything the page asks of it, so no
 * component reads a model's own fields or compares an injury slug.
 */
export interface SimModel<S extends Simulation = Simulation> {
  buildRig(gltfScene: THREE.Object3D, sim: S): Rig;
  /** The knee band the model highlights on the slider, the readout and the gait chart. */
  zone(sim: S): Zone;
  /** The illustrated load at this pose, 0–1, for the meter. */
  load(sim: S, kneeDeg: number, hipDropDeg: number): number;
  /** What the meter prints next to the bar. */
  loadText(sim: S, kneeDeg: number, hipDropDeg: number): string;
  /** Upper end of the hip-drop slider, or null when the model has no hip control. */
  hipMaxDeg(sim: S): number | null;
  insight(sim: S): ModelInsight | undefined;
  /** Camera presets this model frames its own way, over the shared ones. */
  cameras?: Partial<Record<CameraView, CameraPreset>>;
  /** The layer toggles this model offers. */
  layers: readonly Layer[];
  /** Whether the "Sợi căng" fibre view exists for this model. */
  fibreView: boolean;
  /**
   * Whether the load illustration follows the knee while a run mode plays: the meter, the
   * tissue tint and the zone line of the readout (#157, #160).
   */
  runLoad: boolean;
  /** Reader-facing words that belong to this model. */
  copy: {
    /** The highlighted knee band, as the reader sees it named: "vùng ép". */
    zone: string;
    /** The readout over the scene inside and outside that band. */
    zoneInside: string;
    zoneOutside: string;
    meter: string;
    /** Second paragraph of the insight while a run mode plays: the moment to watch, and why. */
    runHint: string;
    /** What in the scene is illustration, under the viewer. */
    illustration: string;
  };
}
