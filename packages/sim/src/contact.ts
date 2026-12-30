import { clamp, smoothstep } from './index';

// One foot contact, from landing (0) to leaving the ground (1): the pull on the Achilles tendon
// and the pose of the lower leg (#248, ADR 0021). QUALITATIVE illustrations, as in index.ts.

export const CONTACT_WAYS = ['walk', 'slow', 'fast'] as const;
/** The three ways of moving a reader can choose: walking, running slowly, running fast. */
export type ContactWay = (typeof CONTACT_WAYS)[number];

export interface PullParams {
  /** Moment of the contact (0..1) at which the pull is largest. */
  peakAt: number;
  /** The largest pull. Only the ratio between ways of moving means anything. */
  peak: number;
}

/**
 * The pull on the tendon at a moment of the contact, in the unit of `peak`. The time and the
 * height of the peak come from the sources; the smooth rise and fall around it is a drawing.
 */
export const contactPull = (moment: number, { peakAt, peak }: PullParams): number =>
  peak * smoothstep(0, peakAt, moment) * smoothstep(1, peakAt, moment);

/** The part of the contact a moment belongs to, as the reader sees it named. */
export type ContactStage = 'land' | 'load' | 'peak' | 'push';
/** The foot is flat from here on, in every way of moving (`CONTACT_POSES`). */
const FOOT_FLAT = 0.16;
/** This close to the peak counts as the peak. */
const PEAK_REACH = 0.05;
export function contactStage(moment: number, peakAt: number): ContactStage {
  if (moment < FOOT_FLAT) return 'land';
  if (moment < peakAt - PEAK_REACH) return 'load';
  return moment <= peakAt + PEAK_REACH ? 'peak' : 'push';
}

/** One contact takes this long on screen: slow motion, the same for every way of moving. */
const CONTACT_SECONDS = 2.4;
/** The moment after `dtSec` of play. It starts over at landing. */
export const advanceContact = (moment: number, dtSec: number): number =>
  (moment + clamp(dtSec, 0, 0.05) / CONTACT_SECONDS) % 1;

export interface ContactPose {
  /** Pitch of the foot against the ground (deg). Positive: heel up. Negative: toes up. */
  footDeg: number;
  /** Lean of the shank (deg). Positive: forward. */
  shankDeg: number;
}
export interface ContactKeyframe extends ContactPose {
  /** Moment of the contact, 0..1. First keyframe must be 0, last must be 1. */
  at: number;
}

const poses = (rows: readonly (readonly [number, number, number])[]): readonly ContactKeyframe[] =>
  rows.map(([at, footDeg, shankDeg]) => ({ at, footDeg, shankDeg }));

const RUN = poses([
  [0, -8, 0],
  [0.16, 0, 8],
  [0.5, 1, 23],
  [0.62, 8, 29],
  [0.8, 26, 34],
  [1, 46, 36],
]);

/** How the leg moves in each way of moving. A drawing the maintainer approved (#248), not data. */
export const CONTACT_POSES: Readonly<Record<ContactWay, readonly ContactKeyframe[]>> = {
  walk: poses([
    [0, -18, -14],
    [0.16, 0, -6],
    [0.5, 1, 6],
    [0.78, 14, 24],
    [1, 44, 32],
  ]),
  slow: RUN,
  fast: RUN,
};

/**
 * The pose at a moment: a monotone cubic through the keyframes (Fritsch-Butland slopes). It does
 * not stop at each keyframe, and it never overshoots one, so the foot stays above the ground.
 */
export function contactPose(keyframes: readonly ContactKeyframe[], moment: number): ContactPose {
  const m = clamp(moment, 0, 1);
  const i = Math.max(
    1,
    keyframes.findIndex((k) => m <= k.at),
  );
  const a = keyframes[i - 1];
  const b = keyframes[i];
  if (!a || !b) throw new Error('contactPose: needs keyframes from 0 to 1');
  const slope = (j: number, key: keyof ContactPose): number => {
    const [p, q] = [keyframes[j], keyframes[j + 1]];
    return p && q ? (q[key] - p[key]) / (q.at - p.at) : NaN;
  };
  /** Speed at a keyframe: a mean of the slopes beside it, 0 where the direction turns. */
  const speed = (j: number, key: keyof ContactPose): number => {
    const [before, after] = [slope(j - 1, key), slope(j, key)];
    if (Number.isNaN(before)) return after;
    if (Number.isNaN(after)) return before;
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  };
  const h = b.at - a.at;
  const t = (m - a.at) / h;
  const at = (key: keyof ContactPose): number =>
    a[key] * (1 + 2 * t) * (1 - t) ** 2 +
    b[key] * t * t * (3 - 2 * t) +
    h * (speed(i - 1, key) * t * (1 - t) ** 2 + speed(i, key) * t * t * (t - 1));
  return { footDeg: at('footDeg'), shankDeg: at('shankDeg') };
}

/** Above the bottom of the tendon (cm): below the first it moves with the heel, above the second with the shank. */
const HEEL_CM = 5;
const SHANK_CM = 12;

/** Skin weights of the tendon and the calf by height, so the tendon bends at the ankle, untorn. */
export function lowerLegWeights(y: number, tendonBottom: number): { foot: number; shank: number } {
  const shank = smoothstep(HEEL_CM, SHANK_CM, y - tendonBottom);
  return { foot: 1 - shank, shank };
}
