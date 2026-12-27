import { type Injury, REGIONS, type Region } from '@atlas/content-schema';
import { describe, expect, it } from 'vitest';
import { firstRegion, listByArea, nearest, SPOT, spotsWith } from './regions';

const injury = (
  slug: string,
  ...regions: Region[]
): Pick<Injury, 'slug' | 'title' | 'regions'> => ({
  slug,
  title: { plain: slug, vi: slug, en: slug },
  regions,
});
const slugs = (list: { slug: string }[]) => list.map((i) => i.slug);

const injuries = [
  injury('achilles', 'achilles'),
  injury('itbs', 'knee-lateral'),
  injury('pfps', 'knee-anterior', 'knee-lateral'),
];

describe('the list (HOME-2)', () => {
  it('shows only areas that have an injury, from the hip down', () => {
    expect(listByArea(injuries).map((a) => [a.name, slugs(a.injuries)])).toEqual([
      ['Gối', ['itbs', 'pfps']],
      ['Cổ chân, bàn chân', ['achilles']],
    ]);
  });

  it('lists an injury once, under its first region', () => {
    const areas = listByArea([injury('a', 'calf', 'achilles')]);
    expect(areas.map((a) => a.name)).toEqual(['Cẳng chân']);
  });
});

describe('the spots (HOME-1)', () => {
  it('has a spot for each region an injury names, with every injury felt there', () => {
    expect(
      Object.fromEntries(spotsWith(injuries).map((s) => [s.region, slugs(s.injuries)])),
    ).toEqual({
      'knee-anterior': ['pfps'],
      'knee-lateral': ['itbs', 'pfps'],
      achilles: ['achilles'],
    });
  });

  it('starts on the first injury of the list', () => {
    expect(firstRegion(injuries)).toBe('knee-lateral');
    expect(firstRegion([])).toBeUndefined();
  });

  it('keeps all twelve regions far enough apart to tap on a phone', () => {
    // At 375 px the 620 units of the drawing are 69vw wide. 24 px is WCAG 2.2's least spacing.
    const scale = (0.69 * 375) / 620;
    for (const a of REGIONS)
      for (const b of REGIONS)
        if (a < b) {
          const gap = Math.hypot(SPOT[a].x - SPOT[b].x, SPOT[a].y - SPOT[b].y) * scale;
          expect(gap, `${a} – ${b}`).toBeGreaterThanOrEqual(24);
        }
  });

  it('picks the nearest spot, so overlapping targets never pick a neighbour', () => {
    const spots = spotsWith(REGIONS.map((r) => injury(r, r)));
    for (const { region, x, y } of spots) expect(nearest(spots, x + 5, y - 5)).toBe(region);
  });
});
