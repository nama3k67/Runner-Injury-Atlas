import { runModeSchema } from '@atlas/content-schema';
import { describe, expect, it } from 'vitest';
import { RUN_MODE_UI, RUN_MODES } from './runModes';

describe('run modes (#97)', () => {
  it('lists every mode of the content schema, in its order', () => {
    expect(RUN_MODES).toEqual(runModeSchema.options);
  });

  it('keeps the v0.3 labels, names and chart colours', () => {
    expect(RUN_MODE_UI).toEqual({
      manual: { label: 'Tay' },
      flat: { label: 'Đường phẳng', name: 'đường phẳng, pace dễ', colour: '#7cc4f5' },
      down: { label: 'Xuống dốc', name: 'xuống dốc', colour: '#f5a524' },
      fast: { label: 'Chạy nhanh', name: 'chạy nhanh', colour: '#34d399' },
    });
  });
});
