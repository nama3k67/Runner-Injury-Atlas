import type { ContactSimulation, KneeSimulation, Simulation } from '@atlas/content-schema';
import type { Band, ContactWay, Zone } from '@atlas/sim';
import type * as THREE from 'three';
import type { CameraPreset } from '../scene/itbsRig';
import type { CameraView, Layer, LayerVisibility, SimState } from '../simStore';

/** What the scene needs from a model's rig. Every rig builds one from the anatomy GLB. */
export interface Rig {
  root: THREE.Group;
  /** Pose the rig and recolour tissue from the store. Call once per frame. */
  frame(state: SimState): void;
  /** Show or hide whole layers. Cheap enough to call every frame. */
  showLayers(layers: LayerVisibility): void;
  /**
   * Where each label sits; each anchor follows its bone and its layer. `near` overrides the
   * label's own: a scene may name a structure only up close that another names from afar.
   */
  labelAnchors: readonly { id: string; object: THREE.Object3D; near?: boolean }[];
  /** Term of the nearest visible structure under the ray, or null. */
  pick(raycaster: THREE.Raycaster): string | null;
  /** Pulse one structure (a term id), or none. Call every frame after `frame`. */
  highlight(structure: string | null, seconds: number): void;
  dispose(): void;
}

/** A rig posed by the knee angle and the hip drop. `followKnee` turns it into a `Rig`. */
export interface KneeRig extends Omit<Rig, 'frame'> {
  /** With `loadShown` false the tissue is drawn as at zero load (see `KneeModel.runLoad`). */
  update(kneeDeg: number, hipDropDeg: number, fibreView?: boolean, loadShown?: boolean): void;
}

/** A rig posed by the moment in a foot contact (0..1) and the way of moving. */
export interface ContactRig extends Omit<Rig, 'frame'> {
  update(moment: number, way: ContactWay): void;
}

/** Insight text by knee band, and an optional line once the hip drops far enough. */
export interface ModelInsight {
  bands: readonly (Band & { text: string })[];
  hip?: { minDeg: number; text: string };
}

/**
 * What every simulation model gives the page (ADR 0017, decision 3), whatever drives it. No
 * component reads a model's own fields or compares an injury slug.
 */
interface BaseModel<S extends Simulation = Simulation> {
  /** The anatomy file the scene loads. A page downloads only its own model's file (ADR 0021). */
  glb: string;
  buildRig(gltfScene: THREE.Object3D, sim: S): Rig;
  /** Height of the ground grid in the rig's own coordinates (cm). */
  groundY: number;
  /** The camera buttons over the scene, in order. */
  views: readonly { name: CameraView; label: string }[];
  /** Camera presets this model frames its own way, over the shared ones. */
  cameras?: Partial<Record<CameraView, CameraPreset>>;
  /** The layer toggles this model offers. */
  layers: readonly Layer[];
  /** Whether the "Sợi căng" fibre view exists for this model. */
  fibreView: boolean;
  /**
   * The labels start on. For a model whose parts have no dictionary term, so that no click names
   * them. Elsewhere labels hide the parts they name, and start off.
   */
  labelsOn?: boolean;
  /** Reader-facing words that belong to this model. */
  copy: {
    /** What in the scene is illustration, under the viewer. */
    illustration: string;
  };
}

/** A model driven by the knee angle: a slider, run modes, and a chart of the stride. */
export interface KneeModel<S extends KneeSimulation = KneeSimulation> extends BaseModel<S> {
  driver: 'knee';
  /** The knee band the model highlights on the slider, the readout and the gait chart. */
  zone(sim: S): Zone;
  /** The illustrated load at this pose, 0–1, for the meter. */
  load(sim: S, kneeDeg: number, hipDropDeg: number): number;
  /** What the meter prints next to the bar. */
  loadText(sim: S, kneeDeg: number, hipDropDeg: number): string;
  /** Upper end of the hip-drop slider, or null when the model has no hip control. */
  hipMaxDeg(sim: S): number | null;
  insight(sim: S): ModelInsight | undefined;
  /**
   * Whether the load illustration follows the knee while a run mode plays: the meter, the
   * tissue tint and the zone line of the readout (#157, #160).
   */
  runLoad: boolean;
  copy: BaseModel<S>['copy'] & {
    /** The highlighted knee band, as the reader sees it named: "vùng ép". */
    zone: string;
    /** The readout over the scene inside and outside that band. */
    zoneInside: string;
    zoneOutside: string;
    meter: string;
  };
}

/** A model driven by the moment in a foot contact: ways of moving, a slider and play (ADR 0021). */
export interface ContactModel<S extends ContactSimulation = ContactSimulation>
  extends BaseModel<S> {
  driver: 'contact';
  /** The illustrated pull at this moment, 0-1, where 1 is the strongest of all ways of moving. */
  load(sim: S, moment: number, way: ContactWay): number;
}

/**
 * One simulation model. `driver` says what moves it (ADR 0021), and has one entry in
 * `components/drivers.ts`. For a simulation of any kind, only what every model has can be used.
 */
export type SimModel<S extends Simulation = Simulation> = [S] extends [KneeSimulation]
  ? KneeModel<S>
  : [S] extends [ContactSimulation]
    ? ContactModel<S>
    : BaseModel & { driver: 'knee' | 'contact' };
