import { partWeights, patellaFlexDeg, rigPose } from '@atlas/sim';
import * as THREE from 'three';
import meta from '../../public/anatomy/leg-right.meta.json';
import type { Rig } from '../models/types';
import { LAYERS, type Layer } from '../simStore';
import { PART_TERM, termAt } from './picking';

// The leg every injury scene stands on: one skeleton (pelvis, femur, tibia) skinning the
// anatomy GLB's bones and muscles, drawn the same way in every scene. Each model's rig picks
// its parts and its context muscles, then adds its own structures on top (ADR 0017).

type Triple = readonly number[];

export function vec(a: Triple | undefined): THREE.Vector3 {
  const [x, y, z] = a ?? [];
  if (x === undefined || y === undefined || z === undefined) {
    throw new Error('anatomy metadata: expected an [x, y, z] vector');
  }
  return new THREE.Vector3(x, y, z);
}

export const HIP = vec(meta.hip);
export const PIVOT = vec(meta.pivot);
export const AXIS = vec(meta.axis).normalize();

/** The foot must travel posterior (+z) when the knee flexes, whatever the sign of the mesh axis. */
export const FLEX_SIGN = new THREE.Vector3(0, -30, 0).applyAxisAngle(AXIS, 0.3).z > 0 ? 1 : -1;

const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const D = THREE.MathUtils.degToRad;
// Bright enough to show on cream bone as well as red muscle; a dim blue vanished on the patella.
export const HIGHLIGHT = new THREE.Color(0x4db8ff);

const MUSCLE_COLOUR: Readonly<Record<string, number>> = {
  gmax: 0xa8423d,
  gmed: 0xb44c44,
  tfl: 0xc0584a,
  vl: 0xae463f,
  rf: 0x9a3f3a,
  bfl: 0x8f3a36,
  bfs: 0x8f3a36,
  vm: 0xb84a42,
  vi: 0x8f3a36,
  gastrocMedial: 0xae463f,
  gastrocLateral: 0xb84a42,
  soleus: 0x8f3a36,
};
const DIM_BONES = new Set(['navicular', 'cuboid', 'talus', 'calcaneus', 'pelvisL', 'sacrum']);

export function applySkinWeights(geo: THREE.BufferGeometry, part: string): void {
  const pos = geo.getAttribute('position');
  const index = new Uint16Array(pos.count * 4);
  const weight = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) {
    const w = partWeights(part, pos.getY(i), HIP.y, PIVOT.y);
    index.set([0, 1, 2, 0], i * 4);
    weight.set([w.pelvis, w.femur, w.tibia, 0], i * 4);
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(index, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4));
}

/** Bones and the injury's own muscles solid; context muscles see-through, so the focus reads first. */
export function materialFor(
  part: string,
  group: string,
  context: boolean,
): THREE.MeshStandardMaterial {
  if (group === 'bone') {
    const dim = DIM_BONES.has(part) || part.startsWith('mt') || part.startsWith('cun');
    return new THREE.MeshStandardMaterial(
      dim
        ? { color: 0xcfc6b2, roughness: 0.7, envMapIntensity: 0.5 }
        : { color: 0xe6dcc6, roughness: 0.62, metalness: 0, envMapIntensity: 0.7 },
    );
  }
  const color = MUSCLE_COLOUR[part] ?? 0xa8423d;
  return new THREE.MeshStandardMaterial(
    context
      ? {
          color,
          roughness: 0.55,
          transparent: true,
          opacity: 0.38,
          depthWrite: false,
          envMapIntensity: 0.4,
        }
      : { color, roughness: 0.5, metalness: 0, envMapIntensity: 0.6 },
  );
}

export interface LegSpec {
  /** GLB bones and muscles to draw. Parts of other groups (the ITB) are the rig's own. */
  parts: ReadonlySet<string>;
  /** Muscles drawn see-through, as context for the ones the injury is about. */
  context: ReadonlySet<string>;
}

export interface Leg extends Pick<Rig, 'showLayers' | 'pick' | 'dispose'> {
  root: THREE.Group;
  pelvis: THREE.Bone;
  femur: THREE.Bone;
  tibia: THREE.Bone;
  /** Null when the spec leaves the patella out. Rigs may recolour its material. */
  patella: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | null;
  /** The patella's pivot on the knee axis: things carried with the patella hang here. */
  patellaPivot: THREE.Object3D;
  /** The GLB's geometry by part name, uncloned: read it, do not change it. */
  source: Readonly<Record<string, THREE.BufferGeometry>>;
  byLayer: Record<Layer, THREE.Object3D[]>;
  pickables: THREE.Object3D[];
  /** `rest` is null when the rig rewrites the emissive every frame anyway. */
  glows: { term: string; material: THREE.MeshStandardMaterial; rest: THREE.Color | null }[];
  disposables: { dispose(): void }[];
  /** Skins one more GLB part on the leg's skeleton; `prepare` runs on the clone before skinning. */
  skin(
    part: string,
    material: THREE.Material,
    layer: Layer,
    prepare?: (geo: THREE.BufferGeometry) => void,
  ): THREE.SkinnedMesh | null;
  /** Bends the knee and drops the hip. */
  pose(kneeDeg: number, hipDropDeg: number): void;
  /** Pulses the selected structure; glows with a rest colour go back to it. */
  highlight(structure: string | null, seconds: number): void;
}

/** Builds the skinned leg from the anatomy GLB. Geometry is cloned, so the loader cache stays intact. */
export function buildLeg(gltfScene: THREE.Object3D, spec: LegSpec): Leg {
  const source: Record<string, THREE.BufferGeometry> = {};
  gltfScene.traverse((o) => {
    if (o instanceof THREE.Mesh) source[o.name] = o.geometry;
  });

  const root = new THREE.Group();
  const pelvis = new THREE.Bone();
  pelvis.position.copy(HIP);
  const femur = new THREE.Bone();
  pelvis.add(femur);
  const tibia = new THREE.Bone();
  tibia.position.copy(PIVOT).sub(HIP);
  femur.add(tibia);
  root.add(pelvis);
  root.updateMatrixWorld(true);
  // Bone inverses are taken from the current (rest) pose, so the skeleton must be built after the update above.
  const skeleton = new THREE.Skeleton([pelvis, femur, tibia]);

  const disposables: { dispose(): void }[] = [];
  const byLayer: Record<Layer, THREE.Object3D[]> = { bone: [], muscle: [], itb: [], fat: [] };
  const skinned: THREE.SkinnedMesh[] = [];
  const pickables: THREE.Object3D[] = [];
  const glows: Leg['glows'] = [];

  function skin(
    part: string,
    material: THREE.Material,
    layer: Layer,
    prepare?: (geo: THREE.BufferGeometry) => void,
  ): THREE.SkinnedMesh | null {
    const original = source[part];
    if (!original) return null;
    const geo = original.clone();
    geo.deleteAttribute('uv');
    if (!geo.getAttribute('normal')) geo.computeVertexNormals();
    prepare?.(geo);
    applySkinWeights(geo, part);
    const mesh = new THREE.SkinnedMesh(geo, material);
    mesh.name = part;
    mesh.frustumCulled = false;
    root.add(mesh);
    mesh.bind(skeleton, new THREE.Matrix4());
    skinned.push(mesh);
    byLayer[layer].push(mesh);
    const term = PART_TERM[part];
    if (term) {
      mesh.userData.term = term;
      pickables.push(mesh);
      if (material instanceof THREE.MeshStandardMaterial) {
        glows.push({ term, material, rest: material.emissive.clone() });
      }
    }
    disposables.push(geo, material);
    return mesh;
  }

  for (const [part, group] of Object.entries(meta.parts)) {
    if (!spec.parts.has(part) || part === 'patella') continue;
    if (group !== 'bone' && group !== 'muscle') continue;
    skin(part, materialFor(part, group, spec.context.has(part)), group);
  }

  // The patella is not skinned: it turns on its own pivot on the knee axis by a share of knee
  // flexion, gliding down the femoral groove (an illustration, ADR 0003). The same in every scene.
  const patellaPivot = new THREE.Object3D();
  patellaPivot.position.copy(PIVOT).sub(HIP);
  femur.add(patellaPivot);
  const patellaSource = spec.parts.has('patella') ? source.patella : undefined;
  let patella: Leg['patella'] = null;
  if (patellaSource) {
    const geo = patellaSource.clone();
    geo.deleteAttribute('uv');
    if (!geo.getAttribute('normal')) geo.computeVertexNormals();
    const material = materialFor('patella', 'bone', false);
    patella = new THREE.Mesh(geo, material);
    patella.name = 'patella';
    patella.position.copy(PIVOT).negate();
    patellaPivot.add(patella);
    byLayer.bone.push(patella);
    const term = PART_TERM.patella;
    if (term) {
      patella.userData.term = term;
      pickables.push(patella);
      glows.push({ term, material, rest: material.emissive.clone() });
    }
    disposables.push(geo, material);
  }

  const flex = new THREE.Quaternion();
  const screw = new THREE.Quaternion();
  let poseKey = '';
  let boundsKey = '';

  return {
    root,
    pelvis,
    femur,
    tibia,
    patella,
    patellaPivot,
    source,
    byLayer,
    pickables,
    glows,
    disposables,
    skin,
    pose(kneeDeg, hipDropDeg) {
      poseKey = `${kneeDeg}|${hipDropDeg}`;
      const pose = rigPose(kneeDeg, hipDropDeg);
      flex.setFromAxisAngle(AXIS, FLEX_SIGN * D(pose.tibiaFlexDeg));
      screw.setFromAxisAngle(Y, D(pose.tibiaRotDeg));
      tibia.quaternion.copy(flex).multiply(screw);
      pelvis.quaternion.setFromAxisAngle(Z, D(pose.pelvisRollDeg));
      femur.quaternion.setFromAxisAngle(Z, D(pose.femurRollDeg));
      patellaPivot.quaternion.setFromAxisAngle(AXIS, FLEX_SIGN * D(patellaFlexDeg(kneeDeg)));
    },
    showLayers(layers) {
      for (const layer of LAYERS) for (const o of byLayer[layer]) o.visible = layers[layer];
    },
    pick(raycaster) {
      root.updateMatrixWorld();
      // three caches skinned bounds from the pose of the first raycast; stale bounds miss moved bones.
      if (boundsKey !== poseKey) {
        for (const m of skinned) {
          m.computeBoundingSphere();
          m.computeBoundingBox();
        }
        boundsKey = poseKey;
      }
      return termAt(raycaster.intersectObjects(pickables, true));
    },
    highlight(structure, seconds) {
      const pulse = 0.5 + 0.5 * Math.sin(seconds * 5.5);
      for (const g of glows) {
        if (g.rest) g.material.emissive.copy(g.rest);
        if (g.term === structure) g.material.emissive.lerp(HIGHLIGHT, 0.5 + 0.5 * pulse);
      }
    },
    dispose() {
      for (const d of disposables) d.dispose();
      skeleton.dispose();
    },
  };
}
