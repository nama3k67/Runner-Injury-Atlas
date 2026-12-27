import type { Injury, Region } from '@atlas/content-schema';

/** What the home page shows of an injury. */
export type HomeInjury = Pick<Injury, 'slug' | 'title' | 'regions'>;

/** The four headings of the list (HOME-2), from the hip down. */
const AREAS = [
  { id: 'hip', name: 'Hông, đùi' },
  { id: 'knee', name: 'Gối' },
  { id: 'shin', name: 'Cẳng chân' },
  { id: 'foot', name: 'Cổ chân, bàn chân' },
] as const;
export type AreaId = (typeof AREAS)[number]['id'];

/**
 * Every region of ADR 0020: its name, its heading, and its place on docs/design/assets/legs.svg in
 * that drawing's own units. The near leg shows its outer side; the far leg shows the inner side of
 * the knee and the shin. Regions no injury names yet are here too, so a new page needs no change.
 */
export const SPOT: Record<Region, { name: string; area: AreaId; x: number; y: number }> = {
  hip: { name: 'Hông', area: 'hip', x: 499, y: 169 },
  'thigh-posterior': { name: 'Mặt sau đùi', area: 'hip', x: 520, y: 378 },
  'knee-anterior': { name: 'Mặt trước gối', area: 'knee', x: 660, y: 520 },
  'knee-lateral': { name: 'Mặt ngoài gối', area: 'knee', x: 612, y: 484 },
  'knee-posterior': { name: 'Mặt sau gối', area: 'knee', x: 562, y: 524 },
  'knee-medial': { name: 'Mặt trong gối', area: 'knee', x: 492, y: 500 },
  shin: { name: 'Mặt trước cẳng chân', area: 'shin', x: 333, y: 489 },
  calf: { name: 'Bắp chân', area: 'shin', x: 546, y: 618 },
  achilles: { name: 'Phía trên gót chân', area: 'foot', x: 550, y: 762 },
  ankle: { name: 'Cổ chân', area: 'foot', x: 588, y: 814 },
  heel: { name: 'Gót chân', area: 'foot', x: 540, y: 890 },
  foot: { name: 'Bàn chân', area: 'foot', x: 662, y: 867 },
};

/** The areas that have an injury. Each injury once, under the area of its first region. */
export const listByArea = <T extends HomeInjury>(injuries: readonly T[]) =>
  AREAS.map((area) => ({
    ...area,
    injuries: injuries.filter(({ regions: [first] }) => first && SPOT[first].area === area.id),
  })).filter((area) => area.injuries.length > 0);

/** The spots to draw: one for each region an injury names, with every injury felt there. */
export const spotsWith = <T extends HomeInjury>(injuries: readonly T[]) =>
  (Object.keys(SPOT) as Region[])
    .map((region) => ({
      region,
      ...SPOT[region],
      injuries: injuries.filter((i) => i.regions.includes(region)),
    }))
    .filter((spot) => spot.injuries.length > 0);

/** The spot picked when the page opens: the first injury of the list. */
export const firstRegion = (injuries: readonly HomeInjury[]): Region | undefined =>
  listByArea(injuries)[0]?.injuries[0]?.regions[0];

/** The spot closest to a point of the drawing. */
export const nearest = (
  spots: readonly { region: Region; x: number; y: number }[],
  x: number,
  y: number,
): Region | undefined =>
  spots
    .map((s) => ({ region: s.region, d: Math.hypot(s.x - x, s.y - y) }))
    .sort((a, b) => a.d - b.d)[0]?.region;
