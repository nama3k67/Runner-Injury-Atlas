import { patellaFlexDeg, rigPose } from '@atlas/sim';
import * as THREE from 'three';
import meta from '../../public/anatomy/leg-right.meta.json';
import type { Rig } from '../models/types';
import { LAYERS, type Layer } from '../simStore';
import { AXIS, applySkinWeights, FLEX_SIGN, HIP, PIVOT, vec } from './itbsRig';
import { PART_TERM, termAt } from './picking';

// The patellofemoral rig (ADR 0017). Same three-bone skeleton as the ITBS rig; the patella
// turns about the knee axis by a share of knee flexion (an illustration), and the patellar
// and quadriceps tendons, which BodyParts3D lacks, are drawn between pipeline landmarks.

/** The parts this rig shows: the leg's bones and the four parts of the quadriceps. */
export const PF_PARTS: ReadonlySet<string> = new Set([
  'femur',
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
  'rf',
  'vl',
  'vm',
  'vi',
]);

const QUAD_COLOUR: Readonly<Record<string, number>> = {
  rf: 0x9a3f3a,
  vl: 0xae463f,
  vm: 0xb84a42,
  vi: 0x8f3a36,
};
const BONE = 0xe6dcc6;
const PATELLA_REST = new THREE.Color(0xe6dcc6);
const PATELLA_HOT = new THREE.Color(0xff6b4a);
const CONTACT_HOT = new THREE.Color(0xef4444);
const TENDON = 0xd9e7f2;
const HIGHLIGHT = new THREE.Color(0x1f5f8f);
const D = THREE.MathUtils.degToRad;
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
export function buildPfRig(gltfScene: THREE.Object3D, load: (kneeDeg: number) => number): Rig {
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
  const skeleton = new THREE.Skeleton([pelvis, femur, tibia]);

  const disposables: { dispose(): void }[] = [];
  const byLayer: Record<Layer, THREE.Object3D[]> = { bone: [], muscle: [], itb: [], fat: [] };
  const skinned: THREE.SkinnedMesh[] = [];
  const pickables: THREE.Object3D[] = [];
  const glows: { term: string; material: THREE.MeshStandardMaterial; rest: THREE.Color }[] = [];

  for (const [part, group] of Object.entries(meta.parts)) {
    if (!PF_PARTS.has(part)) continue;
    const original = source[part];
    if (!original) continue;
    const geo = original.clone();
    geo.deleteAttribute('uv');
    if (!geo.getAttribute('normal')) geo.computeVertexNormals();
    applySkinWeights(geo, part);
    const material = new THREE.MeshStandardMaterial(
      group === 'bone'
        ? { color: BONE, roughness: 0.62, envMapIntensity: 0.7 }
        : {
            color: QUAD_COLOUR[part] ?? 0xa8423d,
            roughness: 0.55,
            transparent: true,
            opacity: 0.55,
            depthWrite: false,
            envMapIntensity: 0.5,
          },
    );
    const mesh = new THREE.SkinnedMesh(geo, material);
    mesh.name = part;
    mesh.frustumCulled = false;
    root.add(mesh);
    mesh.bind(skeleton, new THREE.Matrix4());
    skinned.push(mesh);
    if (group === 'bone' || group === 'muscle') byLayer[group].push(mesh);
    const term = PART_TERM[part];
    if (term) {
      mesh.userData.term = term;
      pickables.push(mesh);
      glows.push({ term, material, rest: material.emissive.clone() });
    }
    disposables.push(geo, material);
  }

  // The patella turns about the knee axis on its own pivot, a child of the femur.
  const patellaPivot = new THREE.Object3D();
  patellaPivot.position.copy(PIVOT).sub(HIP);
  femur.add(patellaPivot);
  const patellaGeo = source.patella?.clone() ?? new THREE.BufferGeometry();
  patellaGeo.deleteAttribute('uv');
  if (!patellaGeo.getAttribute('normal')) patellaGeo.computeVertexNormals();
  const patellaMat = new THREE.MeshStandardMaterial({ color: PATELLA_REST, roughness: 0.5 });
  const patella = new THREE.Mesh(patellaGeo, patellaMat);
  patella.name = 'patella';
  patella.position.copy(PIVOT).negate();
  patellaPivot.add(patella);
  byLayer.bone.push(patella);
  const patellaTerm = PART_TERM.patella;
  if (patellaTerm) {
    patella.userData.term = patellaTerm;
    pickables.push(patella);
    glows.push({ term: patellaTerm, material: patellaMat, rest: patellaMat.emissive.clone() });
  }
  disposables.push(patellaGeo, patellaMat);

  // Where the back of the patella meets the groove: a flattened glow behind it.
  const pos = patellaGeo.getAttribute('position');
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

  const flex = new THREE.Quaternion();
  const screw = new THREE.Quaternion();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  let poseKey = '';
  let boundsKey = '';

  return {
    root,
    labelAnchors: [],
    update(kneeDeg, _hipDropDeg, _fibreView, loadShown = true) {
      poseKey = `${kneeDeg}`;
      const pose = rigPose(kneeDeg, 0);
      flex.setFromAxisAngle(AXIS, FLEX_SIGN * D(pose.tibiaFlexDeg));
      screw.setFromAxisAngle(UP, D(pose.tibiaRotDeg));
      tibia.quaternion.copy(flex).multiply(screw);
      patellaPivot.quaternion.setFromAxisAngle(AXIS, FLEX_SIGN * D(patellaFlexDeg(kneeDeg)));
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
    showLayers(layers) {
      for (const layer of LAYERS) for (const o of byLayer[layer]) o.visible = layers[layer];
    },
    pick(raycaster) {
      root.updateMatrixWorld();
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
        g.material.emissive.copy(g.rest);
        if (g.term === structure) g.material.emissive.lerp(HIGHLIGHT, 0.5 + 0.5 * pulse);
      }
    },
    dispose() {
      for (const d of disposables) d.dispose();
      skeleton.dispose();
    },
  };
}

/** For tests: the landmarks the rig hangs the tendons on, in world space at rest. */
export const PF_LANDMARKS = {
  patellaBase: point('patellaBase'),
  patellaApex: point('patellaApex'),
  tibialTuberosity: point('tibialTuberosity'),
  quadTendonTop: point('quadTendonTop'),
};
