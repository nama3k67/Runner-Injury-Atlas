import { describe, expect, it } from 'vitest';
import { LABELS, labelShown, labelState } from './labels';

describe('labelShown', () => {
  it('shows detail labels only up close and the big structures only from afar (v0.3)', () => {
    expect(labelShown(true, 60, true)).toBe(true);
    expect(labelShown(true, 90, true)).toBe(false);
    expect(labelShown(false, 60, true)).toBe(true);
    expect(labelShown(false, 30, true)).toBe(false);
  });

  it('hides every label when labels are switched off', () => {
    expect(labelShown(true, 60, false)).toBe(false);
    expect(labelShown(false, 60, false)).toBe(false);
  });
});

describe('labelState', () => {
  const base = {
    near: false,
    distance: 60,
    labelsOn: true,
    focus: null,
    narrated: false,
    underCaption: false,
  };

  it('shows every label plainly when nothing is narrated or selected', () => {
    expect(labelState('vl', base)).toBe('normal');
  });

  it('lifts the narrated label and dims the rest', () => {
    expect(labelState('patella', { ...base, focus: 'patella' })).toBe('focus');
    expect(labelState('rf', { ...base, focus: 'patella' })).toBe('dim');
  });

  it('shows the narrated label even at a distance its kind would hide it', () => {
    expect(labelState('kaplan', { ...base, near: true, distance: 200, focus: 'kaplan' })).toBe(
      'focus',
    );
    expect(labelState('gerdy', { ...base, near: true, distance: 200, focus: 'kaplan' })).toBe(
      'hidden',
    );
  });

  it('hides other labels under the tour caption, never the narrated one', () => {
    expect(labelState('gerdy', { ...base, underCaption: true })).toBe('hidden');
    expect(labelState('kaplan', { ...base, focus: 'kaplan', underCaption: true })).toBe('focus');
  });

  it('with labels off, shows only the label the tour is reading', () => {
    const off = { ...base, labelsOn: false, focus: 'kaplan' };
    expect(labelState('kaplan', { ...off, narrated: true })).toBe('focus');
    expect(labelState('gerdy', { ...off, narrated: true })).toBe('hidden');
    // A structure the reader selected is not narration: off means off.
    expect(labelState('kaplan', off)).toBe('hidden');
  });
});

describe('LABELS', () => {
  it('marks the small landmarks and the PFPS knee structures as detail, shown only up close', () => {
    const near = Object.entries(LABELS)
      .filter(([, l]) => l.near)
      .map(([id]) => id)
      .sort();
    expect(near).toEqual([
      'fatpad',
      'gerdy',
      'kaplan',
      'lfe',
      'patellarTendon',
      'quadTendon',
      'rf',
    ]);
  });
});
