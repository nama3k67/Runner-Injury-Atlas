/**
 * Pure simulation maths for the atlas. No DOM, no three.js: everything here is
 * deterministic and unit-tested, so the 3D scene only has to draw the result.
 *
 * The numbers are QUALITATIVE illustrations anchored on published findings
 * (see content/injuries/itbs/simulation.json for sources), not measurements.
 */

export const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

/** Hermite smoothstep from `a` to `b`. Works with a > b (descending ramp). */
export function smoothstep(a: number, b: number, x: number): number {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

export interface CompressionParams {
  /** Knee flexion angle (deg) where compression peaks. */
  peakDeg: number;
  /** Width of the bell curve (deg). */
  widthDeg: number;
  /** Compression at the peak with a level pelvis (0..1). */
  baseline: number;
  /** Extra compression added at maximum hip drop (0..1). baseline + hipDropGain <= 1. */
  hipDropGain: number;
  hipDropMaxDeg: number;
}

/**
 * Illustrative compression (0..1) of the fat pad under the ITB for a knee
 * flexion angle and a contralateral pelvic drop angle.
 */
export function compression(kneeDeg: number, hipDropDeg: number, p: CompressionParams): number {
  const bell = Math.exp(-(((kneeDeg - p.peakDeg) / p.widthDeg) ** 2));
  const hip = clamp(hipDropDeg, 0, p.hipDropMaxDeg) / p.hipDropMaxDeg;
  return bell * (p.baseline + p.hipDropGain * hip);
}

export interface Zone {
  minDeg: number;
  maxDeg: number;
}

export const inZone = (kneeDeg: number, zone: Zone): boolean =>
  kneeDeg >= zone.minDeg && kneeDeg <= zone.maxDeg;

/** A knee-angle band, whole degrees, both ends included (as v0.3: 20–30° holds 30°). */
export interface Band {
  minDeg: number;
  maxDeg: number;
}

/**
 * Index of the band that holds `kneeDeg`, after rounding to a whole degree as the readout does.
 * Bands are sorted and contiguous (the content schema checks it); -1 if none holds the angle.
 */
export const bandIndex = (bands: readonly Band[], kneeDeg: number): number => {
  const deg = Math.round(kneeDeg);
  return bands.findIndex((b) => deg >= b.minDeg && deg <= b.maxDeg);
};

export interface GaitKeyframe {
  /** Position in the stride, 0..1. First keyframe must be 0, last must be 1. */
  phase: number;
  deg: number;
}

/** Knee flexion angle at a stride phase, cosine-eased between keyframes. */
export function gaitAngle(keyframes: readonly GaitKeyframe[], phase: number): number {
  const first = keyframes[0];
  if (!first) throw new Error('gaitAngle: no keyframes');
  const ph = ((phase % 1) + 1) % 1;
  for (let i = 0; i < keyframes.length - 1; i++) {
    const a = keyframes[i];
    const b = keyframes[i + 1];
    if (!a || !b) continue;
    if (ph >= a.phase && ph <= b.phase) {
      const t = (ph - a.phase) / (b.phase - a.phase);
      const eased = (1 - Math.cos(Math.PI * t)) / 2;
      return a.deg + (b.deg - a.deg) * eased;
    }
  }
  return first.deg;
}

/** `n + 1` evenly spaced points of a stride, phase 0 to 1, for drawing the curve. */
export const sampleGait = (keyframes: readonly GaitKeyframe[], n: number): GaitKeyframe[] =>
  Array.from({ length: n + 1 }, (_, i) => ({ phase: i / n, deg: gaitAngle(keyframes, i / n) }));

/** One stride takes this long on screen: slow motion, as v0.3. */
const STRIDE_SECONDS = 2.6;
/** Longest frame step, so a hidden tab or a stall does not jump the stride. */
const MAX_FRAME_SECONDS = 0.05;

/** Stride phase after `dtSec` of animation, wrapped to 0..1. */
export const advancePhase = (phase: number, dtSec: number): number =>
  (phase + Math.min(MAX_FRAME_SECONDS, Math.max(0, dtSec)) / STRIDE_SECONDS) % 1;

/** Fraction of the stance phase (0..stanceEnd) spent inside the zone. */
export function stanceShareInZone(
  keyframes: readonly GaitKeyframe[],
  stanceEnd: number,
  zone: Zone,
  samples = 200,
): number {
  let hits = 0;
  for (let i = 0; i <= samples; i++) {
    if (inZone(gaitAngle(keyframes, (i / samples) * stanceEnd), zone)) hits++;
  }
  return hits / (samples + 1);
}

/** Where the knee sits against the zone at foot strike (phase 0), for the gait chart's verdict. */
export function touchdownVerdict(
  keyframes: readonly GaitKeyframe[],
  zone: Zone,
): { deg: number; where: 'below' | 'in' | 'above' } {
  const deg = gaitAngle(keyframes, 0);
  const where = inZone(deg, zone) ? 'in' : deg < zone.minDeg ? 'below' : 'above';
  return { deg: Math.round(deg), where };
}

export interface SkinWeights {
  pelvis: number;
  femur: number;
  tibia: number;
}

/**
 * Blend weights for a soft-tissue vertex (muscle, ITB) by its height, so the
 * tissue bends across the hip and knee instead of tearing. Units: cm, y up.
 */
export function softTissueWeights(y: number, hipY: number, kneeY: number): SkinWeights {
  const tibia = smoothstep(kneeY + 2.2, kneeY - 2.0, y);
  const pelvis = smoothstep(hipY - 2.5, hipY + 4.5, y) * (1 - tibia);
  const femur = Math.max(0, 1 - tibia - pelvis);
  return { pelvis, femur, tibia };
}

export type Segment = keyof SkinWeights;

/** Bones follow one segment rigidly; anything not listed is soft tissue and is blended. */
const RIGID_SEGMENT: Readonly<Record<string, Segment>> = {
  pelvisR: 'pelvis',
  pelvisL: 'pelvis',
  sacrum: 'pelvis',
  femur: 'femur',
  patella: 'tibia',
  tibia: 'tibia',
  fibula: 'tibia',
  talus: 'tibia',
  calcaneus: 'tibia',
  navicular: 'tibia',
  cuboid: 'tibia',
  cun1: 'tibia',
  cun2: 'tibia',
  cun3: 'tibia',
  mt1: 'tibia',
  mt2: 'tibia',
  mt3: 'tibia',
  mt4: 'tibia',
  mt5: 'tibia',
};

/** Skin weights for a vertex of an anatomy part (names from leg-right.meta.json). */
export function partWeights(part: string, y: number, hipY: number, kneeY: number): SkinWeights {
  const rigid = RIGID_SEGMENT[part];
  if (!rigid) return softTissueWeights(y, hipY, kneeY);
  return { pelvis: 0, femur: 0, tibia: 0, [rigid]: 1 };
}

export interface RigPose {
  /** Flexion about the knee axis. */
  tibiaFlexDeg: number;
  /** Tibial internal rotation that accompanies flexion (reverse screw-home). */
  tibiaRotDeg: number;
  /** Contralateral pelvic drop, about the forward axis. */
  pelvisRollDeg: number;
  /** Femur relative to the pelvis: the hip adducts as the pelvis drops. */
  femurRollDeg: number;
}

export function rigPose(kneeDeg: number, hipDropDeg: number): RigPose {
  return {
    tibiaFlexDeg: kneeDeg,
    tibiaRotDeg: 9 * smoothstep(0, 60, kneeDeg),
    pelvisRollDeg: hipDropDeg,
    femurRollDeg: -1.6 * hipDropDeg,
  };
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface ItbVertexFeatures {
  /** 1 near the knee, 0 towards the hip. */
  distal: number;
  /** How much this vertex sits over the lateral epicondyle, where the fat pad is squeezed. */
  knee: number;
}

/** Per-vertex ITB features in rest pose (cm, y up, +x lateral). */
export function itbVertexFeatures(p: Vec3, lfe: Vec3, kneeY: number): ItbVertexFeatures {
  const lateral = p.x > lfe.x - 1.2 ? 1 : 0;
  return {
    distal: smoothstep(16, 4, p.y - kneeY),
    knee:
      Math.exp(-(((p.y - lfe.y) / 2.2) ** 2)) * Math.exp(-(((p.z - lfe.z) / 2.8) ** 2)) * lateral,
  };
}

/** ITB morph target: displacement (cm) per unit of `knee` at full compression. */
export const ITB_COMPRESSION_MORPH: Readonly<Vec3> = { x: -0.42, y: 0, z: 0.06 };

/** Colour mix for an ITB vertex: `tense` towards amber, `hot` towards red (both 0..1). */
export function itbHeat(
  f: ItbVertexFeatures,
  hipDropDeg: number,
  hipDropMaxDeg: number,
  compression: number,
  /** From `fibreTension`, when the "Sợi căng" view is on. */
  fibre = 0,
): { tense: number; hot: number } {
  const hip = clamp(hipDropDeg, 0, hipDropMaxDeg) / hipDropMaxDeg;
  return {
    tense: Math.min(1, Math.max(fibre, hip * (0.3 + 0.45 * f.distal))),
    hot: Math.min(1, compression * f.knee * 1.15),
  };
}

/**
 * Tension of one ITB fibre (0..1), as illustrated in v0.3: front fibres are taut with the knee
 * straight and slacken by ~38°, back fibres take up tension from ~12° to ~55°. The swap is the
 * "slide" illusion. Qualitative, not a measurement.
 */
export function fibreTension(anterior: number, distal: number, kneeDeg: number): number {
  const front = smoothstep(0.35, 0.75, anterior) * clamp(1 - kneeDeg / 38, 0, 1);
  const back = smoothstep(0.65, 0.25, anterior) * smoothstep(12, 55, kneeDeg);
  return (front + back) * distal * 0.95;
}

const ANTERIORITY_BAND_CM = 0.6;

/**
 * How far forward each ITB vertex sits across the band's width at its height: 1 at the front
 * (smallest z), 0 at the back. Positions are a flat xyz array.
 */
export function itbAnteriority(pos: ArrayLike<number>): Float32Array {
  const n = Math.floor(pos.length / 3);
  let yMin = Infinity;
  for (let i = 0; i < n; i++) yMin = Math.min(yMin, pos[i * 3 + 1] ?? 0);
  const band = (i: number) => Math.floor(((pos[i * 3 + 1] ?? 0) - yMin) / ANTERIORITY_BAND_CM);
  const zMin = new Map<number, number>();
  const zMax = new Map<number, number>();
  for (let i = 0; i < n; i++) {
    const b = band(i);
    const z = pos[i * 3 + 2] ?? 0;
    zMin.set(b, Math.min(zMin.get(b) ?? Infinity, z));
    zMax.set(b, Math.max(zMax.get(b) ?? -Infinity, z));
  }
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const b = band(i);
    const hi = zMax.get(b) ?? 0;
    const width = Math.max(0.01, hi - (zMin.get(b) ?? 0));
    out[i] = clamp((hi - (pos[i * 3 + 2] ?? 0)) / width, 0, 1);
  }
  return out;
}

export interface FatPadPlacement {
  center: Vec3;
  /** Half the gap between femur and ITB, clamped to a visible range (cm). */
  halfWidth: number;
  /** Bases of the three compression arrows, just outside the ITB, bottom to top. */
  arrowAnchors: Vec3[];
}

/**
 * Places the synthetic fat pad (not in BodyParts3D) in the gap between the
 * femur and the ITB at epicondyle height. Positions are flat xyz arrays.
 */
export function fatPadPlacement(
  itbPos: ArrayLike<number>,
  femurPos: ArrayLike<number>,
  lfe: Vec3,
): FatPadPlacement {
  const nearY = (pos: ArrayLike<number>, i: number) =>
    Math.abs((pos[i + 1] ?? Infinity) - lfe.y) < 0.8;

  let zSum = 0;
  let zCount = 0;
  for (let i = 0; i < itbPos.length; i += 3) {
    if (nearY(itbPos, i)) {
      zSum += itbPos[i + 2] ?? 0;
      zCount++;
    }
  }
  const zc = zCount ? zSum / zCount : lfe.z;
  const nearZ = (pos: ArrayLike<number>, i: number) =>
    Math.abs((pos[i + 2] ?? Infinity) - zc) < 0.9;

  let xi = Infinity;
  for (let i = 0; i < itbPos.length; i += 3) {
    if (nearY(itbPos, i) && nearZ(itbPos, i)) xi = Math.min(xi, itbPos[i] ?? Infinity);
  }
  let xf = -Infinity;
  for (let i = 0; i < femurPos.length; i += 3) {
    if (nearY(femurPos, i) && nearZ(femurPos, i)) xf = Math.max(xf, femurPos[i] ?? -Infinity);
  }
  if (xi === Infinity) xi = lfe.x + 0.6;
  if (xf === -Infinity) xf = lfe.x;

  const gap = xi - xf;
  const arrowX = Math.max(xi, xf) + 2.2;
  return {
    center: { x: gap > 0.3 ? (xi + xf) / 2 : xf + 0.18, y: lfe.y - 0.2, z: zc + 0.3 },
    halfWidth: clamp(gap / 2, 0.16, 0.42),
    arrowAnchors: [-1, 0, 1].map((j) => ({
      x: arrowX,
      y: lfe.y + j * 1.1,
      z: zc + 0.3 + j * 0.2,
    })),
  };
}

/** Compression arrows show only once the squeeze is noticeable, and grow with it. */
export function compressionArrows(compression: number): { visible: boolean; scale: number } {
  return { visible: compression > 0.18, scale: 0.45 + 0.55 * compression };
}

export interface LineSegment {
  a: Vec3;
  b: Vec3;
}

/** Heights above the lateral epicondyle (cm) of the illustrated Kaplan fibre bundles. */
const KAPLAN_HEIGHTS = [2.4, 3.6, 4.8];

/**
 * Illustrative Kaplan fibres (not in BodyParts3D): at each height, a strand from the most
 * lateral femur point to the most medial ITB point. A height with no vertices on either
 * surface is skipped. Positions are flat xyz arrays; segments are in the same space.
 */
export function kaplanFibres(
  femurPos: ArrayLike<number>,
  itbPos: ArrayLike<number>,
  lfe: Vec3,
): LineSegment[] {
  const extreme = (pos: ArrayLike<number>, y: number, minZ: number, sign: 1 | -1) => {
    let best: Vec3 | null = null;
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i] ?? 0;
      const py = pos[i + 1] ?? Infinity;
      const z = pos[i + 2] ?? -Infinity;
      if (Math.abs(py - y) < 0.35 && z > minZ && (!best || sign * (x - best.x) > 0)) {
        best = { x, y: py, z };
      }
    }
    return best;
  };

  const fibres: LineSegment[] = [];
  for (const dy of KAPLAN_HEIGHTS) {
    const y = lfe.y + dy;
    const femur = extreme(femurPos, y, lfe.z - 0.5, 1);
    const itb = extreme(itbPos, y, lfe.z - 1.5, -1);
    if (!femur || !itb) continue;
    fibres.push({
      a: femur,
      b: { x: Math.max(itb.x, femur.x + 0.4) + 0.1, y: itb.y - 0.4, z: itb.z },
    });
  }
  return fibres;
}

/** Bar across both iliac crests, mirrored about the sacrum midline, to show pelvic drop. */
export function pelvicBar(crestTop: Vec3, midlineX: number): LineSegment {
  const y = crestTop.y + 0.6;
  return {
    a: { x: crestTop.x + 0.6, y, z: crestTop.z },
    b: { x: 2 * midlineX - crestTop.x - 0.6, y, z: crestTop.z },
  };
}

/** Fat pad response to compression: flattens across its width, shifts medially, reddens. */
export function fatPadState(compression: number): {
  widthScale: number;
  shiftX: number;
  heat: number;
} {
  return {
    widthScale: 1 - 0.5 * compression,
    shiftX: -0.1 * compression,
    heat: Math.min(1, compression * 1.25),
  };
}

/** Camera distance that fits a box of height `h` and width `h * widthRatio` in view. */
export function fitDistance(h: number, widthRatio: number, fovDeg: number, aspect: number): number {
  const tf = Math.tan(((fovDeg / 2) * Math.PI) / 180);
  return Math.max(h / 2 / tf, (h * widthRatio) / 2 / (tf * aspect)) * 1.05;
}

/** The vertex of a flat xyz array with the highest score. Scores of -Infinity never win. */
export function bestVertex(pos: ArrayLike<number>, score: (v: Vec3) => number): Vec3 | null {
  let best: Vec3 | null = null;
  let bestScore = -Infinity;
  for (let i = 0; i + 2 < pos.length; i += 3) {
    const v = { x: pos[i] ?? 0, y: pos[i + 1] ?? 0, z: pos[i + 2] ?? 0 };
    const s = score(v);
    if (s > bestScore) {
      bestScore = s;
      best = v;
    }
  }
  return best;
}

/** A straight band between two points, drawn as a capsule. */
export interface Band3 {
  from: Vec3;
  to: Vec3;
  /** Half the band's thickness in cm. Illustrative. */
  radius: number;
}

export interface PatellofemoralLandmarks {
  patellaBase: Vec3;
  patellaApex: Vec3;
  tibialTuberosity: Vec3;
  quadTendonTop: Vec3;
}

/**
 * Where to draw the patellar and quadriceps tendons. BodyParts3D has neither as a
 * structure of its own, so they are illustrations placed from pipeline landmarks
 * (ADR 0003, ADR 0017). The radius is a drawing choice, not anatomy.
 */
export function tendonBands(
  l: PatellofemoralLandmarks,
  radius = 0.5,
): { patellar: Band3; quadriceps: Band3 } {
  return {
    patellar: { from: l.patellaApex, to: l.tibialTuberosity, radius },
    quadriceps: { from: l.quadTendonTop, to: l.patellaBase, radius: radius * 1.2 },
  };
}

/**
 * How far the patella turns about the knee axis, as a share of knee flexion. An
 * illustration of the patella gliding down the trochlear groove as the knee bends, not a
 * measured patellar kinematic (ADR 0003).
 */
export const PATELLA_FLEX_RATIO = 0.7;

export function patellaFlexDeg(kneeDeg: number): number {
  return PATELLA_FLEX_RATIO * kneeDeg;
}

export interface CurvePoint {
  deg: number;
  value: number;
}

/** Linear interpolation through points sorted by angle; flat beyond the ends. */
export function curveAt(points: readonly CurvePoint[], deg: number): number {
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return 0;
  if (deg <= first.deg) return first.value;
  if (deg >= last.deg) return last.value;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (a && b && deg <= b.deg)
      return a.value + ((b.value - a.value) * (deg - a.deg)) / (b.deg - a.deg);
  }
  return last.value;
}

/** A curve scaled so that the largest value of any of `all` is 1. */
export function relativeTo(
  points: readonly CurvePoint[],
  all: readonly (readonly CurvePoint[])[],
  deg: number,
): number {
  const max = Math.max(...all.flat().map((p) => p.value));
  return max > 0 ? curveAt(points, deg) / max : 0;
}

export * from './contact';
