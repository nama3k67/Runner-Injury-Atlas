import { bestVertex } from '@atlas/sim';
import * as THREE from 'three';
import meta from '../../public/anatomy/leg-right.meta.json';
import type { KneeRig } from '../models/types';
import type { CameraView } from '../simStore';
import type { CameraPreset } from './itbsRig';
import { LABELS } from './labels';
import { buildLeg, HIP, PIVOT, vec } from './leg';

// The patellofemoral rig (ADR 0017), on the leg the ITBS scene stands on too. It tints the
// leg's patella with the load, and draws the patellar and quadriceps tendons, which
// BodyParts3D lacks, between pipeline landmarks.

/** The parts this rig shows: the whole leg but the ITB. */
export const PF_PARTS: ReadonlySet<string> = new Set([
  'pelvisR',
  'pelvisL',
  'sacrum',
  'femur',
  'patella',
  'tibia',
  'fibula',
  'talus',
  'calcaneus',
  'navicular',
  'cuboid',
  'cun1',
  'cun2',
  'cun3',
  'mt1',
  'mt2',
  'mt3',
  'mt4',
  'mt5',
  'gmax',
  'gmed',
  'tfl',
  'bfl',
  'bfs',
  'rf',
  'vl',
  'vm',
  'vi',
]);

/** Hip and hamstring muscles drawn see-through, so the quadriceps read first. */
const CONTEXT_MUSCLES: ReadonlySet<string> = new Set(['gmax', 'gmed', 'tfl', 'bfl', 'bfs']);

const PATELLA_REST = new THREE.Color(0xe6dcc6);
const PATELLA_HOT = new THREE.Color(0xff6b4a);
const CONTACT_HOT = new THREE.Color(0xef4444);
const TENDON = 0xd9e7f2;
const point = (key: 'patellaBase' | 'patellaApex' | 'tibialTuberosity' | 'quadTendonTop') =>
  vec(meta[key]);

/** A unit cylinder along +y, stretched each frame between two points. */
function band(radius: number, material: THREE.Material): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(radius, radius, 1, 14, 1, false).translate(0, 0.5, 0);
  return new THREE.Mesh(geo, material);
}
const UP = new THREE.Vector3(0, 1, 0);
function stretch(mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3): void {
  const d = b.clone().sub(a);
  mesh.position.copy(a);
  mesh.scale.set(1, d.length(), 1);
  mesh.quaternion.setFromUnitVectors(UP, d.normalize());
}

/**
 * Builds the patellofemoral scene. `load(kneeDeg)` is the model's illustrated joint load,
 * 0–1, which colours the patella and the contact behind it.
 */
export function buildPfRig(gltfScene: THREE.Object3D, load: (kneeDeg: number) => number): KneeRig {
  const leg = buildLeg(gltfScene, { parts: PF_PARTS, context: CONTEXT_MUSCLES });
  const { root, femur, tibia, patella, patellaPivot, byLayer, disposables, source } = leg;
  if (!patella) throw new Error('leg-right.glb: the patellofemoral scene needs the patella');
  const patellaMat = patella.material;

  // Where the back of the patella meets the groove: a flattened glow behind it.
  const pos = patella.geometry.getAttribute('position');
  const back = new THREE.Vector3();
  let n = 0;
  if (pos) {
    let maxZ = -Infinity;
    for (let i = 0; i < pos.count; i++) maxZ = Math.max(maxZ, pos.getZ(i));
    for (let i = 0; i < pos.count; i++) {
      if (pos.getZ(i) > maxZ - 0.5) {
        back.add(new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)));
        n++;
      }
    }
  }
  if (n > 0) back.divideScalar(n);
  const contactGeo = new THREE.SphereGeometry(1, 24, 16);
  const contactMat = new THREE.MeshStandardMaterial({
    color: CONTACT_HOT,
    emissive: CONTACT_HOT,
    emissiveIntensity: 0.6,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const contact = new THREE.Mesh(contactGeo, contactMat);
  contact.name = 'pf-contact';
  contact.scale.set(1.3, 1.5, 0.35);
  contact.position.copy(back).sub(PIVOT);
  patellaPivot.add(contact);
  byLayer.bone.push(contact);
  disposables.push(contactGeo, contactMat);

  // The tendons: illustrations between landmarks, restretched every frame.
  const tendonMat = new THREE.MeshStandardMaterial({ color: TENDON, roughness: 0.4 });
  const patellar = band(0.55, tendonMat);
  patellar.name = 'patellar-tendon';
  const quadriceps = band(0.65, tendonMat);
  quadriceps.name = 'quadriceps-tendon';
  root.add(patellar, quadriceps);
  byLayer.muscle.push(patellar, quadriceps);
  disposables.push(tendonMat, patellar.geometry, quadriceps.geometry);

  // Landmarks carried by the bone they belong to.
  const carry = (parent: THREE.Object3D, world: THREE.Vector3, origin: THREE.Vector3) => {
    const o = new THREE.Object3D();
    o.position.copy(world).sub(origin);
    parent.add(o);
    return o;
  };
  const apexAt = carry(patella, point('patellaApex'), new THREE.Vector3());
  const baseAt = carry(patella, point('patellaBase'), new THREE.Vector3());
  const tuberosityAt = carry(tibia, point('tibialTuberosity'), PIVOT);
  const quadTopAt = carry(femur, point('quadTendonTop'), HIP);

  // Label anchors, carried by the bone they name or sit on. The patella and the quadriceps are
  // labelled on the lateral side, the tendons on the medial side, so the knee is not crowded.
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const surface = (part: string, score: (v: { x: number; y: number; z: number }) => number) => {
    const p = source[part]?.getAttribute('position');
    const best = p ? bestVertex(p.array, score) : null;
    return best ? V(best.x, best.y, best.z) : null;
  };
  const near = (y: number, at: number) => Math.abs(y - at) < 1.2;
  const labelAt: Record<
    string,
    { parent: THREE.Object3D; origin: THREE.Vector3; world: THREE.Vector3 }
  > = {
    patella: { parent: patella, origin: V(0, 0, 0), world: V(5.4, -1.8, -4.6) },
    rf: {
      parent: femur,
      origin: HIP,
      world:
        surface('rf', (v) => (near(v.y, 8) ? -v.z : -Infinity))?.add(V(0, 0, -0.6)) ??
        V(2.5, 8, -8.5),
    },
    vl: {
      parent: femur,
      origin: HIP,
      world:
        surface('vl', (v) => (near(v.y, 6) ? v.x : -Infinity))?.add(V(0.6, 0, -0.4)) ??
        V(7.5, 6, -3),
    },
    quadTendon: { parent: femur, origin: HIP, world: V(-2.2, 2.8, -5.6) },
    patellarTendon: { parent: tibia, origin: PIVOT, world: V(-2.2, -5, -4.4) },
  };
  const labelAnchors = Object.entries(labelAt).flatMap(([id, at]) => {
    const spec = LABELS[id];
    if (!spec) return [];
    const object = carry(at.parent, at.world, at.origin);
    object.name = `label-${id}`;
    byLayer[spec.layer].push(object);
    // The vastus lateralis is an ITBS overview label; here it is named only at the knee.
    return [{ id, object, near: id === 'vl' ? true : undefined }];
  });

  const a = new THREE.Vector3();
  const b = new THREE.Vector3();

  return {
    root,
    labelAnchors,
    update(kneeDeg, _hipDropDeg, _fibreView, loadShown = true) {
      leg.pose(kneeDeg, 0);
      root.updateMatrixWorld(true);

      stretch(
        patellar,
        root.worldToLocal(apexAt.getWorldPosition(a)),
        root.worldToLocal(tuberosityAt.getWorldPosition(b)),
      );
      stretch(
        quadriceps,
        root.worldToLocal(quadTopAt.getWorldPosition(a)),
        root.worldToLocal(baseAt.getWorldPosition(b)),
      );

      const l = loadShown ? Math.min(1, Math.max(0, load(kneeDeg))) : 0;
      patellaMat.color.copy(PATELLA_REST).lerp(PATELLA_HOT, l * 0.6);
      contactMat.opacity = 0.15 + 0.75 * l;
      contact.scale.set(1.0 + 0.6 * l, 1.2 + 0.6 * l, 0.35);
    },
    showLayers: leg.showLayers,
    pick: leg.pick,
    highlight: leg.highlight,
    dispose: leg.dispose,
  };
}

/**
 * Views this scene frames its own way. The knee close-up looks at the patella from half-way
 * between front and side, so it reads at 0° and stays mid-frame, clear of the tour's caption,
 * as the knee bends to 90°. The ITBS close-up looks at the lateral epicondyle instead.
 */
export const PF_CAMERAS: Partial<Record<CameraView, CameraPreset>> = {
  knee: {
    target: point('patellaBase')
      .lerp(point('patellaApex'), 0.5)
      .add(new THREE.Vector3(0, -3, 2)),
    direction: new THREE.Vector3(0.9, 0.12, -0.8),
    height: 28,
    widthRatio: 1,
  },
};

/** For tests: the landmarks the rig hangs the tendons on, in world space at rest. */
export const PF_LANDMARKS = {
  patellaBase: point('patellaBase'),
  patellaApex: point('patellaApex'),
  tibialTuberosity: point('tibialTuberosity'),
  quadTendonTop: point('quadTendonTop'),
};
