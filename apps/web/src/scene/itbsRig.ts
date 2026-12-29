import {
  bestVertex,
  type CompressionParams,
  compression,
  compressionArrows,
  fatPadPlacement,
  fatPadState,
  fibreTension,
  fitDistance,
  ITB_COMPRESSION_MORPH,
  itbAnteriority,
  itbHeat,
  itbVertexFeatures,
  kaplanFibres,
  pelvicBar,
  type Vec3,
} from '@atlas/sim';
import * as THREE from 'three';
import meta from '../../public/anatomy/leg-right.meta.json';
import type { KneeRig } from '../models/types';
import type { CameraView } from '../simStore';
import { LABELS } from './labels';
import { buildLeg, HIP, PIVOT, vec } from './leg';

// Imperative three.js on purpose (ADR 0002): skinning and per-vertex colour run every
// frame and must not go through React. Ported from legacy/v0.3 (updateRig, prepITB, paintITB).

type Triple = readonly number[];

const bounds: Readonly<Record<string, readonly Triple[]>> = meta.bounds;
const minY = (part: string): number => vec(bounds[part]?.[0]).y;
const v3 = (p: Vec3): THREE.Vector3 => new THREE.Vector3(p.x, p.y, p.z);

const LFE = vec(meta.lfe);
const GERDY = vec(meta.gerdy);
const anchors: Readonly<Record<string, Triple>> = meta.anchors;
const anchor = (id: string): THREE.Vector3 => vec(anchors[id]);
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);

export const FOOT_Y = Math.min(minY('calcaneus'), minY('mt1'));
const CREST = vec(meta.crestTop);
const crestY = CREST.y;
const SACRUM_MID_X = (vec(bounds.sacrum?.[0]).x + vec(bounds.sacrum?.[1]).x) / 2;

export interface CameraPreset {
  target: THREE.Vector3;
  /** From the target towards the camera. */
  direction: THREE.Vector3;
  /** Height of the box to fit, and its width as a share of that height. */
  height: number;
  widthRatio: number;
}

const legMidY = (crestY + FOOT_Y) / 2;
const legHeight = crestY - FOOT_Y + 6;

/** Camera presets from legacy v0.3 (CAMS). */
export const CAMERA_PRESETS: Readonly<Record<CameraView, CameraPreset>> = {
  lateral: {
    target: new THREE.Vector3(2, legMidY, -1),
    direction: new THREE.Vector3(1, 0.05, -0.38),
    height: legHeight,
    widthRatio: 0.42,
  },
  front: {
    target: new THREE.Vector3(-4, legMidY + 2.5, -1),
    direction: new THREE.Vector3(0.16, 0.05, -1),
    height: legHeight + 9,
    widthRatio: 0.6,
  },
  knee: {
    target: LFE.clone().add(new THREE.Vector3(-1.5, -1.2, -0.6)),
    direction: new THREE.Vector3(0.88, 0.06, -0.48),
    height: 22,
    widthRatio: 1,
  },
  hip: {
    target: HIP.clone().add(new THREE.Vector3(2, 5, 0)),
    direction: new THREE.Vector3(0.82, 0.14, -0.56),
    height: 36,
    widthRatio: 1,
  },
};

/** Where the camera stands to frame `view` on a screen of the given aspect. */
export function cameraPose(
  view: CameraView,
  fovDeg: number,
  aspect: number,
  presets: Readonly<Record<CameraView, CameraPreset>> = CAMERA_PRESETS,
): { position: THREE.Vector3; target: THREE.Vector3 } {
  const p = presets[view];
  const distance = fitDistance(p.height, p.widthRatio, fovDeg, aspect);
  const position = p.target.clone().addScaledVector(p.direction.clone().normalize(), distance);
  return { position, target: p.target.clone() };
}

/** Muscles drawn see-through: in the ITBS scene they are context for the ITB and the hip muscles. */
const CONTEXT_MUSCLES: ReadonlySet<string> = new Set(['rf', 'bfl', 'bfs']);

/** The ITB: see-through, its colour painted per vertex from the compression. */
function itbMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.32,
    metalness: 0,
    sheen: 0.6,
    sheenColor: new THREE.Color(0xbfe3ff),
    clearcoat: 0.35,
    clearcoatRoughness: 0.4,
    transparent: true,
    opacity: 0.86,
    side: THREE.DoubleSide,
    emissive: 0x0a1a28,
  });
}

/** A cylinder from `a` to `b` (same space). Caller owns and disposes the geometry. */
export function cylinderBetween(
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  material: THREE.Material,
  radialSegments = 8,
): THREE.Mesh {
  const d = b.clone().sub(a);
  const geo = new THREE.CylinderGeometry(radius, radius, d.length(), radialSegments);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(a).addScaledVector(d, 0.5);
  mesh.quaternion.setFromUnitVectors(Y, d.normalize());
  return mesh;
}

interface ItbPaint {
  colours: THREE.BufferAttribute;
  distal: Float32Array;
  knee: Float32Array;
  anterior: Float32Array;
}

function prepareItb(geo: THREE.BufferGeometry): ItbPaint {
  const pos = geo.getAttribute('position');
  const distal = new Float32Array(pos.count);
  const knee = new Float32Array(pos.count);
  const morph = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const f = itbVertexFeatures({ x: pos.getX(i), y: pos.getY(i), z: pos.getZ(i) }, LFE, PIVOT.y);
    distal[i] = f.distal;
    knee[i] = f.knee;
    morph.set(
      [ITB_COMPRESSION_MORPH.x * f.knee, ITB_COMPRESSION_MORPH.y, ITB_COMPRESSION_MORPH.z * f.knee],
      i * 3,
    );
  }
  geo.morphAttributes.position = [new THREE.Float32BufferAttribute(morph, 3)];
  geo.morphTargetsRelative = true;
  const colours = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);
  geo.setAttribute('color', colours);
  return { colours, distal, knee, anterior: itbAnteriority(pos.array) };
}

const ITB_BASE = new THREE.Color(0xc9dcea);
const ITB_TENSE = new THREE.Color(0xf5a524);
const ITB_HOT = new THREE.Color(0xff3b30);
const FAT_REST = new THREE.Color(0xf2cf63);
const FAT_HOT = new THREE.Color(0xef4444);
const FAT_GLOW = new THREE.Color(0x7a0a0a);
const BLACK = new THREE.Color(0x000000);

/** The ITBS rig is a `KneeRig` (models/types.ts); the alias keeps its name readable here. */
export type ItbsRig = KneeRig;

/**
 * The parts this rig skins and colours. The GLB also carries parts for other injuries
 * (vastus medialis and intermedius for patellofemoral pain), which stay out of the ITBS
 * scene. Each model's rig lists its own parts (ADR 0017).
 */
export const ITBS_PARTS: ReadonlySet<string> = new Set([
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
  'vl',
  'rf',
  'bfl',
  'bfs',
  'itb',
]);

/** Builds the ITBS scene on the shared leg: the ITB, the fat pad and the hip-drop bar. */
export function buildItbsRig(gltfScene: THREE.Object3D, params: CompressionParams): ItbsRig {
  const leg = buildLeg(gltfScene, { parts: ITBS_PARTS, context: CONTEXT_MUSCLES });
  const { root, pelvis, femur, tibia, source, byLayer, pickables, disposables } = leg;
  const glow = (term: string, material: THREE.MeshStandardMaterial, rest = true) =>
    leg.glows.push({ term, material, rest: rest ? material.emissive.clone() : null });

  let itbPaint: ItbPaint | null = null;
  const itbMesh = leg.skin('itb', itbMaterial(), 'itb', (geo) => {
    itbPaint = prepareItb(geo);
  });
  if (itbMesh) itbMesh.renderOrder = 3;

  const itbPos = source.itb?.getAttribute('position');
  const femurPos = source.femur?.getAttribute('position');
  const pad = fatPadPlacement(itbPos ? itbPos.array : [], femurPos ? femurPos.array : [], LFE);
  const padRest = new THREE.Vector3(pad.center.x, pad.center.y, pad.center.z).sub(HIP);
  const fatGeo = new THREE.SphereGeometry(1, 28, 18);
  const fatMat = new THREE.MeshStandardMaterial({ color: FAT_REST, roughness: 0.45 });
  const fat = new THREE.Mesh(fatGeo, fatMat);
  fat.name = 'fatpad';
  fat.scale.set(pad.halfWidth, 1.05, 1.25);
  fat.position.copy(padRest);
  femur.add(fat);
  byLayer.fat.push(fat);
  fat.userData.term = 'fatpad';
  pickables.push(fat);
  glow('fatpad', fatMat, false);
  disposables.push(fatGeo, fatMat);

  // Illustrations, not in BodyParts3D (the page says so). Ported from legacy/v0.3.
  const kaplanMat = new THREE.MeshStandardMaterial({
    color: 0x9fd6fa,
    roughness: 0.4,
    emissive: 0x0d2233,
  });
  const kaplan = new THREE.Group();
  kaplan.name = 'kaplan';
  for (const f of kaplanFibres(femurPos ? femurPos.array : [], itbPos ? itbPos.array : [], LFE)) {
    const strand = cylinderBetween(v3(f.a).sub(HIP), v3(f.b).sub(HIP), 0.11, kaplanMat);
    kaplan.add(strand);
    disposables.push(strand.geometry);
  }
  femur.add(kaplan);
  byLayer.itb.push(kaplan);
  kaplan.userData.term = 'kaplan';
  pickables.push(kaplan);
  glow('kaplan', kaplanMat);

  // Invisible pick targets for the bony landmarks; they fade in only while selected (v0.3).
  const markers: { term: string; material: THREE.MeshStandardMaterial }[] = [];
  for (const [term, bone, at, radius] of [
    ['lfe', femur, LFE.clone().sub(HIP), 0.85],
    ['gerdy', tibia, GERDY.clone().sub(PIVOT), 0.75],
  ] as const) {
    const geo = new THREE.SphereGeometry(radius, 20, 14);
    const material = new THREE.MeshStandardMaterial({
      color: 0xfff1c9,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const marker = new THREE.Mesh(geo, material);
    marker.name = `${term}-marker`;
    marker.userData.term = term;
    marker.position.copy(at);
    bone.add(marker);
    byLayer.bone.push(marker);
    pickables.push(marker);
    markers.push({ term, material });
    disposables.push(geo, material);
  }
  disposables.push(kaplanMat);

  // Outer group follows the fat layer; the inner one shows only under compression.
  const arrowMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x5a0b0b });
  const coneGeo = new THREE.ConeGeometry(0.42, 1.1, 14).rotateZ(Math.PI / 2).translate(-0.55, 0, 0);
  const shaftGeo = new THREE.CylinderGeometry(0.13, 0.13, 1.4, 8)
    .rotateZ(Math.PI / 2)
    .translate(0.6, 0, 0);
  const arrows = new THREE.Group();
  arrows.name = 'compression-arrows';
  for (const p of pad.arrowAnchors) {
    const arrow = new THREE.Group();
    arrow.add(new THREE.Mesh(coneGeo, arrowMat), new THREE.Mesh(shaftGeo, arrowMat));
    arrow.position.copy(v3(p)).sub(HIP);
    arrows.add(arrow);
  }
  const arrowsLayer = new THREE.Group();
  arrowsLayer.add(arrows);
  femur.add(arrowsLayer);
  byLayer.fat.push(arrowsLayer);
  disposables.push(arrowMat, coneGeo, shaftGeo);

  // Bar on the pelvis tilts with hip drop; the dashed line stays level as the reference.
  const crests = pelvicBar(CREST, SACRUM_MID_X);
  const barMat = new THREE.MeshStandardMaterial({ color: 0xf5a524, emissive: 0x3a2600 });
  const bar = cylinderBetween(v3(crests.a).sub(HIP), v3(crests.b).sub(HIP), 0.28, barMat, 10);
  bar.name = 'pelvic-bar';
  pelvis.add(bar);
  const levelGeo = new THREE.BufferGeometry().setFromPoints([v3(crests.a), v3(crests.b)]);
  const levelMat = new THREE.LineDashedMaterial({ color: 0x4b5f80, dashSize: 1.2, gapSize: 0.9 });
  const level = new THREE.Line(levelGeo, levelMat);
  level.name = 'pelvic-level';
  level.computeLineDistances();
  root.add(level);
  byLayer.bone.push(bar, level);
  disposables.push(barMat, bar.geometry, levelGeo, levelMat);

  const tmp = new THREE.Color();
  let paintedKey = '';

  function paintItb(kneeDeg: number, hipDropDeg: number, c: number, fibreView: boolean): void {
    if (!itbPaint) return;
    // Knee angle matters on its own only for the fibre view; otherwise it acts through `c`.
    const key = `${fibreView ? kneeDeg : '-'}|${hipDropDeg}|${c.toFixed(3)}`;
    if (key === paintedKey) return;
    paintedKey = key;
    const { colours, distal, knee, anterior } = itbPaint;
    for (let i = 0; i < colours.count; i++) {
      const d = distal[i] ?? 0;
      const heat = itbHeat(
        { distal: d, knee: knee[i] ?? 0 },
        hipDropDeg,
        params.hipDropMaxDeg,
        c,
        fibreView ? fibreTension(anterior[i] ?? 0, d, kneeDeg) : 0,
      );
      tmp.copy(ITB_BASE).lerp(ITB_TENSE, heat.tense).lerp(ITB_HOT, heat.hot);
      colours.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    colours.needsUpdate = true;
  }

  // Label anchors, as in v0.3: muscle labels sit on the real surface where the geometry has it
  // (placeSynthetic), the rest at fixed offsets. Positions are world-space at rest.
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const surface = (part: string, score: (v: { x: number; y: number; z: number }) => number) => {
    const pos = source[part]?.getAttribute('position');
    const best = pos ? bestVertex(pos.array, score) : null;
    return best ? v3(best) : null;
  };
  const near = (y: number, at: number, within: number) => Math.abs(y - at) < within;
  const kaplanStrand = kaplan.children[1] ?? kaplan.children[0];
  const labelAt: Record<string, { bone: THREE.Bone; world: THREE.Vector3 }> = {
    itb: {
      bone: femur,
      world:
        surface('itb', (v) => (near(v.y, HIP.y * 0.62, 1.2) ? v.x : -Infinity))?.add(
          V(0.6, 0, 0),
        ) ?? anchor('itb').add(V(0.4, -6, 0)),
    },
    tfl: {
      bone: femur,
      world:
        surface('tfl', (v) => (near(v.y, HIP.y + 1, 1.5) ? v.x - v.z * 0.3 : -Infinity))?.add(
          V(0.6, 0, -0.4),
        ) ?? anchor('tfl').add(V(0.5, 1, -1.5)),
    },
    gmax: {
      bone: femur,
      world:
        surface('gmax', (v) => (near(v.y, HIP.y + 2, 1.5) ? v.z + v.x * 0.3 : -Infinity))?.add(
          V(0.4, 0, 0.8),
        ) ?? anchor('gmax').add(V(0.5, -2, 3.5)),
    },
    gmed: {
      bone: pelvis,
      world:
        surface('gmed', (v) => (v.y > HIP.y + 7 ? v.x + v.y * 0.05 : -Infinity))?.add(
          V(0.6, 0.6, 0),
        ) ?? anchor('gmed').add(V(0.5, 4, 0)),
    },
    vl: {
      bone: femur,
      world:
        surface('vl', (v) => (near(v.y, HIP.y * 0.4, 1.2) ? v.x - v.z * 0.4 : -Infinity))?.add(
          V(0.5, 0, -0.5),
        ) ?? anchor('vl').add(V(0.6, -4, -1)),
    },
    lfe: { bone: femur, world: LFE.clone().add(V(0.4, 1.4, 2.4)) },
    fatpad: { bone: femur, world: v3(pad.center).add(V(1.4, -1.6, -0.8)) },
    gerdy: { bone: tibia, world: GERDY.clone().add(V(1.2, -0.6, -1.6)) },
    kaplan: {
      bone: femur,
      world: kaplanStrand
        ? kaplanStrand.position
            .clone()
            .add(HIP)
            .add(V(0.4, 0.6, 1.6))
        : LFE.clone().add(V(1.6, 4.2, 2.6)),
    },
  };
  const boneOrigin = (bone: THREE.Bone) => (bone === tibia ? PIVOT : HIP);
  const labelAnchors = Object.entries(LABELS).flatMap(([id, spec]) => {
    const at = labelAt[id];
    if (!at) return [];
    const object = new THREE.Object3D();
    object.name = `label-${id}`;
    object.position.copy(at.world).sub(boneOrigin(at.bone));
    at.bone.add(object);
    byLayer[spec.layer].push(object);
    return [{ id, object }];
  });

  return {
    root,
    labelAnchors,
    update(kneeDeg, hipDropDeg, fibreView = false, loadShown = true) {
      leg.pose(kneeDeg, hipDropDeg);

      const c = loadShown ? compression(kneeDeg, hipDropDeg, params) : 0;
      const influences = itbMesh?.morphTargetInfluences;
      if (influences) influences[0] = c;
      paintItb(kneeDeg, hipDropDeg, c, fibreView);

      const s = fatPadState(c);
      fat.scale.x = pad.halfWidth * s.widthScale;
      fat.position.copy(padRest).addScaledVector(X, s.shiftX);
      fatMat.color.copy(FAT_REST).lerp(FAT_HOT, s.heat);
      fatMat.emissive.copy(BLACK).lerp(FAT_GLOW, c);

      const a = compressionArrows(c);
      arrows.visible = a.visible;
      for (const arrow of arrows.children) arrow.scale.setScalar(a.scale);
    },
    showLayers: leg.showLayers,
    pick: leg.pick,
    highlight(structure, seconds) {
      leg.highlight(structure, seconds);
      const pulse = 0.5 + 0.5 * Math.sin(seconds * 5.5);
      for (const m of markers) m.material.opacity = m.term === structure ? 0.35 + 0.35 * pulse : 0;
    },
    dispose: leg.dispose,
  };
}
