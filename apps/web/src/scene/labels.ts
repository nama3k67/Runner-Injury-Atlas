import type { Layer } from '../simStore';

// Kept free of three.js so the page bundle and tests can use it without the scene chunk.

export interface LabelSpec {
  text: string;
  /** Detail labels on small landmarks; shown only up close. */
  near: boolean;
  /** Ends at its anchor instead of sitting on it: the narration points at the small dot beside it. */
  before?: boolean;
  /** The layer of the labelled structure: hiding the layer hides the label. */
  layer: Layer;
}

/**
 * Every scene label, keyed by the structure it names: short forms of the dictionary names
 * (ITBS ones from legacy v0.3). Each rig anchors the ones its scene shows.
 */
export const LABELS: Readonly<Record<string, LabelSpec>> = {
  itb: { text: 'Dải chậu chày', near: false, layer: 'itb' },
  tfl: { text: 'Cơ căng mạc đùi', near: false, layer: 'muscle' },
  gmax: { text: 'Cơ mông lớn', near: false, layer: 'muscle' },
  gmed: { text: 'Cơ mông nhỡ', near: false, layer: 'muscle' },
  vl: { text: 'Cơ rộng ngoài', near: false, layer: 'muscle' },
  lfe: { text: 'Mỏm lồi cầu ngoài', near: true, layer: 'bone' },
  fatpad: { text: 'Lớp mỡ', near: true, layer: 'fat' },
  gerdy: { text: 'Lồi củ Gerdy', near: true, layer: 'bone' },
  kaplan: { text: 'Sợi Kaplan', near: true, layer: 'itb' },
  patella: { text: 'Xương bánh chè', near: false, layer: 'bone' },
  // PFPS: everything worth naming is at the knee, so from afar only the patella is named.
  rf: { text: 'Cơ thẳng đùi', near: true, layer: 'muscle' },
  // The two tendons are drawn by the PFPS rig: BodyParts3D lacks them.
  patellarTendon: { text: 'Gân bánh chè', near: true, layer: 'muscle' },
  quadTendon: { text: 'Gân cơ tứ đầu', near: true, layer: 'muscle' },
  // Achilles: plain names, not the dictionary's, because these parts have no term (ADR 0021).
  calf: { text: 'Bắp chân', near: false, layer: 'muscle' },
  achilles: { text: 'Gân Achilles', near: false, layer: 'muscle' },
  soreSpot: { text: 'Chỗ hay đau', near: false, layer: 'muscle', before: true },
  heelBone: { text: 'Xương gót', near: false, layer: 'bone' },
};

// Camera-to-target distances (cm) from v0.3. The ranges overlap, so mid-zoom shows both kinds.
const NEAR_MAX = 80;
const FAR_MIN = 34;

/** Whether a label shows at this camera distance; v0.3 swaps detail and overview labels with zoom. */
export const labelShown = (near: boolean, distance: number, labelsOn: boolean): boolean =>
  labelsOn && (near ? distance < NEAR_MAX : distance > FAR_MIN);

export type LabelState = 'hidden' | 'normal' | 'focus' | 'dim';

/**
 * How one label shows this frame. `focus` is the structure being narrated or selected: its
 * label shows at any distance and in front of the others, which step back. With
 * labels off, only a `narrated` focus (the tour's) shows, as part of the narration.
 */
export function labelState(
  id: string,
  o: {
    near: boolean;
    distance: number;
    labelsOn: boolean;
    focus: string | null;
    /** The focus comes from the tour, not from the reader's selection. */
    narrated: boolean;
  },
): LabelState {
  if (id === o.focus && (o.labelsOn || o.narrated)) return 'focus';
  if (!o.labelsOn) return 'hidden';
  if (!labelShown(o.near, o.distance, true)) return 'hidden';
  return o.focus === null ? 'normal' : 'dim';
}
