import {
  bestVertex,
  CONTACT_POSES,
  type ContactPose,
  type ContactWay,
  clamp,
  contactPose,
  lowerLegWeights,
} from '@atlas/sim';
import * as THREE from 'three';
import meta from '../../public/anatomy/achilles-right.meta.json';
import type { ContactRig } from '../models/types';
import { type CameraView, LAYERS, type Layer } from '../simStore';
import type { CameraPreset } from './itbsRig';
import { LABELS } from './labels';
import { HIGHLIGHT, materialFor, vec } from './leg';

// The lower leg through one foot contact (#248, ADR 0021). Its rest pose is standing, with the
// ankle pivot at the origin. The foot and the shank turn on their own: the foot about the heel
// while the toes are up, then about the ball of the foot while the heel lifts and the toes stay
// flat on the ground. The shank hangs on the ankle. The tendon and the calf are skinned to both.

const TOE_AXIS = vec(meta.toeAxis).normalize();
const TOE_JOINTS = meta.toeJoints.map((j) => vec(j));
/** The foremost toe joint: rolling over it lifts the others a little and pushes none into the ground. */
const BACKWARD = TOE_AXIS.clone().cross(new THREE.Vector3(0, 1, 0));
const BALL = TOE_JOINTS.reduce((a, b) => (b.dot(BACKWARD) < a.dot(BACKWARD) ? b : a));
/** From each toe joint to the middle of the toe's last bone (cm). */
const TOE_LENGTHS = [
  meta.bounds.dp1,
  meta.bounds.dp2,
  meta.bounds.dp3,
  meta.bounds.dp4,
  meta.bounds.dp5,
].map(([min, max], i) =>
  vec(min)
    .lerp(vec(max), 0.5)
    .distanceTo(TOE_JOINTS[i] ?? new THREE.Vector3()),
);
const SIDE = new THREE.Vector3(1, 0, 0);
const TENDON_BOTTOM = meta.bounds.achilles[0]?.[1] ?? 0;
const D = THREE.MathUtils.degToRad;

/** The floor under the bones: a little lower than the bones, for the flesh of the sole. */
export const ACHILLES_GROUND_Y =
  Math.min(...Object.values(meta.bounds).map(([min]) => min?.[1] ?? 0)) - 0.4;

const TENDON_REST = new THREE.Color(0xf5dfa8);
const TENDON_TAUT = new THREE.Color(0xffb020);
const TENDON_PEAK = new THREE.Color(0xf4511e);
const SORE_SPOT = new THREE.Color(0xffc21a);
/** Where the pain of the middle of the tendon sits: 2-7 cm above the heel bone (r36). */
const SORE_SPOT_CM = 4.5;

/** Cream at rest, amber half-way, orange-red at the strongest pull (`load` 0..1). */
export function tendonColour(load: number, out = new THREE.Color()): THREE.Color {
  const l = clamp(load, 0, 1);
  return l < 0.5
    ? out.lerpColors(TENDON_REST, TENDON_TAUT, l * 2)
    : out.lerpColors(TENDON_TAUT, TENDON_PEAK, l * 2 - 1);
}

/** The toe a bone belongs to (0..4), or -1: `pp`, `mp` and `dp` are the rows of toe bones. */
const toeOf = (part: string): number => {
  const m = /^[pmd]p([1-5])$/.exec(part);
  return m ? Number(m[1]) - 1 : -1;
};
const ON_SHANK: ReadonlySet<string> = new Set(['tibia', 'fibula']);

/**
 * Builds the scene. `load(moment, way)` is the model's illustrated pull, 0..1, which colours the
 * tendon. Geometry is cloned, so the loader cache stays intact.
 */
export function buildAchillesRig(
  gltfScene: THREE.Object3D,
  load: (moment: number, way: ContactWay) => number,
): ContactRig {
  const root = new THREE.Group();
  const foot = new THREE.Bone();
  foot.name = 'foot';
  const shank = new THREE.Bone();
  shank.name = 'shank';
  root.add(foot, shank);
  const toes = TOE_JOINTS.map((joint) => {
    const toe = new THREE.Group();
    toe.position.copy(joint);
    foot.add(toe);
    return toe;
  });
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton([foot, shank]);

  const byLayer: Record<Layer, THREE.Object3D[]> = { bone: [], muscle: [], itb: [], fat: [] };
  const disposables: { dispose(): void }[] = [skeleton];
  const glows = new Map<string, { material: THREE.MeshStandardMaterial; rest: THREE.Color }[]>();
  const glow = (part: string, material: THREE.MeshStandardMaterial) => {
    glows.set(part, [...(glows.get(part) ?? []), { material, rest: material.emissive.clone() }]);
  };
  const source: Record<string, THREE.BufferGeometry> = {};
  gltfScene.traverse((o) => {
    if (o instanceof THREE.Mesh) source[o.name] = o.geometry;
  });

  let tendon: THREE.MeshStandardMaterial | null = null;
  for (const [part, group] of Object.entries(meta.parts)) {
    const original = source[part];
    if (!original) continue;
    const geo = original.clone();
    geo.deleteAttribute('uv');
    if (!geo.getAttribute('normal')) geo.computeVertexNormals();
    const material =
      group === 'tendon'
        ? new THREE.MeshStandardMaterial({ color: TENDON_REST, roughness: 0.42 })
        : materialFor(part, group, false);
    disposables.push(geo, material);

    if (group === 'bone') {
      const mesh = new THREE.Mesh(geo, material);
      mesh.name = part;
      const toe = toes[toeOf(part)];
      if (toe) mesh.position.copy(toe.position).negate();
      (toe ?? (ON_SHANK.has(part) ? shank : foot)).add(mesh);
      byLayer.bone.push(mesh);
      if (part === 'calcaneus') glow('heelBone', material);
      continue;
    }
    skinToAnkle(geo);
    const mesh = new THREE.SkinnedMesh(geo, material);
    mesh.name = part;
    // Its bounds are those of the rest pose; the push-off would be culled at the screen's edge.
    mesh.frustumCulled = false;
    root.add(mesh);
    mesh.bind(skeleton, new THREE.Matrix4());
    byLayer.muscle.push(mesh);
    if (group === 'tendon') tendon = material;
    glow(group === 'tendon' ? 'achilles' : 'calf', material);
  }
  if (!tendon) throw new Error('achilles-right.glb: the scene needs the tendon');
  const tendonMaterial = tendon;

  // Points that ride on the skin, as a vertex at that height does.
  const riders: { object: THREE.Object3D; rest: THREE.Vector3 }[] = [];
  const ride = (object: THREE.Object3D, rest: THREE.Vector3, layer: Layer) => {
    riders.push({ object, rest });
    root.add(object);
    byLayer[layer].push(object);
    return object;
  };
  /** The surface point of a part near a height that lies furthest along `along`. */
  const surface = (part: string, y: number, along: THREE.Vector3): THREE.Vector3 => {
    const p = source[part]?.getAttribute('position');
    const best = p
      ? bestVertex(p.array, (v) =>
          Math.abs(v.y - y) < 1 ? v.x * along.x + v.z * along.z : -Infinity,
        )
      : null;
    return best ? new THREE.Vector3(best.x, best.y, best.z) : new THREE.Vector3(0, y, 4);
  };

  const spotAt = surface(
    'achilles',
    vec(meta.tendonHeel).y + SORE_SPOT_CM,
    new THREE.Vector3(0.7, 0, 0.7),
  );
  const spotGeo = new THREE.SphereGeometry(0.55, 24, 16);
  const spotMaterial = new THREE.MeshStandardMaterial({
    color: SORE_SPOT,
    emissive: SORE_SPOT,
    emissiveIntensity: 0.35,
    roughness: 0.4,
  });
  const spot = new THREE.Mesh(spotGeo, spotMaterial);
  spot.name = 'sore-spot';
  disposables.push(spotGeo, spotMaterial);
  ride(spot, spotAt, 'muscle');

  // Labels stand off the skin, behind the leg, where the side view has room.
  const out = (v: THREE.Vector3, x: number, y: number, z: number) =>
    v.clone().add(new THREE.Vector3(x, y, z));
  const BACK = new THREE.Vector3(0.3, 0, 1);
  const labelAt: Readonly<Record<string, THREE.Vector3>> = {
    calf: out(surface('gastrocLateral', 18.5, BACK), 0, 0, 1),
    achilles: out(surface('achilles', 10, BACK), 0, 0, 2.5),
    soreSpot: out(spotAt, 0, 0, 1.6),
    heelBone: out(vec(meta.tendonHeel), 0, -1.6, 2),
  };
  const labelAnchors = Object.entries(labelAt).flatMap(([id, at]) => {
    const spec = LABELS[id];
    if (!spec) return [];
    const object = new THREE.Object3D();
    object.name = `label-${id}`;
    return [{ id, object: ride(object, at, spec.layer) }];
  });

  // The lowest point of the heel bone: the foot rolls over it while the toes are up.
  const calcaneus = source.calcaneus?.getAttribute('position');
  const lowest = calcaneus ? bestVertex(calcaneus.array, (v) => -v.y) : null;
  const heel = lowest ? new THREE.Vector3(lowest.x, lowest.y, lowest.z) : vec(meta.tendonHeel);

  const p = new THREE.Vector3();
  const dip = new THREE.Quaternion();
  const pose = ({ footDeg, shankDeg }: ContactPose) => {
    const lifted = footDeg > 0;
    const pivot = lifted ? BALL : heel;
    foot.quaternion.setFromAxisAngle(lifted ? TOE_AXIS : SIDE, -D(footDeg));
    foot.position.copy(pivot).sub(p.copy(pivot).applyQuaternion(foot.quaternion));
    toes.forEach((toe, i) => {
      toe.quaternion.identity();
      if (!lifted) return;
      // Undo the foot's turn, so the toe lies flat, then dip it until its tip is on the ground.
      const rise =
        p
          .copy(toe.position)
          .applyMatrix4(foot.matrix.compose(foot.position, foot.quaternion, foot.scale)).y -
        toe.position.y;
      toe.quaternion
        .copy(foot.quaternion)
        .invert()
        .multiply(dip.setFromAxisAngle(TOE_AXIS, -Math.asin(rise / (TOE_LENGTHS[i] ?? 5))));
    });
    shank.quaternion.setFromAxisAngle(SIDE, -D(shankDeg));
    shank.position.copy(foot.position);
    root.updateMatrixWorld(true);
    for (const { object, rest } of riders) {
      const w = lowerLegWeights(rest.y, TENDON_BOTTOM);
      object.position
        .copy(rest)
        .applyMatrix4(foot.matrix)
        .multiplyScalar(w.foot)
        .addScaledVector(p.copy(rest).applyMatrix4(shank.matrix), w.shank);
    }
  };

  return {
    root,
    labelAnchors,
    update(moment, way) {
      pose(contactPose(CONTACT_POSES[way], moment));
      tendonColour(load(moment, way), tendonMaterial.color);
    },
    showLayers(layers) {
      for (const layer of LAYERS) for (const o of byLayer[layer]) o.visible = layers[layer];
    },
    // None of these parts has a dictionary term, so a click opens nothing (ADR 0021).
    pick: () => null,
    highlight(structure, seconds) {
      const pulse = 0.5 + 0.5 * Math.sin(seconds * 5.5);
      for (const [part, materials] of glows)
        for (const { material, rest } of materials) {
          material.emissive.copy(rest);
          if (part === structure) material.emissive.lerp(HIGHLIGHT, 0.25 + 0.25 * pulse);
        }
      spot.scale.setScalar(structure === 'soreSpot' ? 1.7 + 0.3 * pulse : 1);
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}

function skinToAnkle(geo: THREE.BufferGeometry): void {
  const pos = geo.getAttribute('position');
  const index = new Uint16Array(pos.count * 4);
  const weight = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) {
    const w = lowerLegWeights(pos.getY(i), TENDON_BOTTOM);
    index.set([0, 1, 0, 0], i * 4);
    weight.set([w.foot, w.shank, 0, 0], i * 4);
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(index, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4));
}

/**
 * From the outer side. It frames the foot and the lower calf: the calf muscle's upper end hangs
 * free, because this model has no thigh bone for it to hold on to.
 */
export const ACHILLES_CAMERAS: Partial<Record<CameraView, CameraPreset>> = {
  lateral: {
    target: new THREE.Vector3(0, 11.4, -2.8),
    direction: new THREE.Vector3(1, 0.08, 0.25),
    height: 40,
    // On a phone the buttons and the moment's name take the top and the bottom of the frame.
    widthRatio: 1.11,
  },
};
