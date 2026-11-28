import type { NarrationManifest } from '@atlas/content-schema';
import { describe, expect, it } from 'vitest';
import { audioUrl, BROWSER_VOICE, chooseVoice, voiceGroups } from './narration';

const lines = { 's1-l1': { textSha256: 'a'.repeat(64), settings: {} } };
const manifest: NarrationManifest = {
  voices: {
    'hai-dang': { label: 'Hải Đăng', gender: 'nam', region: 'bac', lines },
    'ngoc-tran': { label: 'Ngọc Trân', gender: 'nu', region: 'trung', lines },
    'ngoc-huyen': { label: 'Ngọc Huyền', gender: 'nu', region: 'bac', lines },
    'truc-ly': { label: 'Trúc Ly', gender: 'nu', region: 'bac', lines: {} },
  },
};

describe('voiceGroups', () => {
  it('groups voices by region, then gender, keeping manifest order inside a group', () => {
    expect(voiceGroups(manifest)).toEqual([
      {
        label: 'Giọng nữ miền Bắc',
        voices: [
          { id: 'ngoc-huyen', label: 'Ngọc Huyền' },
          { id: 'truc-ly', label: 'Trúc Ly' },
        ],
      },
      { label: 'Giọng nam miền Bắc', voices: [{ id: 'hai-dang', label: 'Hải Đăng' }] },
      { label: 'Giọng nữ miền Trung', voices: [{ id: 'ngoc-tran', label: 'Ngọc Trân' }] },
    ]);
  });
  it('is empty without a manifest', () => {
    expect(voiceGroups(null)).toEqual([]);
  });
});

describe('chooseVoice', () => {
  it('keeps a stored voice the manifest still has, and the browser voice', () => {
    expect(chooseVoice('truc-ly', manifest)).toBe('truc-ly');
    expect(chooseVoice(BROWSER_VOICE, manifest)).toBe(BROWSER_VOICE);
  });
  it('falls back to the first voice in the menu, or the browser voice without recordings', () => {
    expect(chooseVoice(null, manifest)).toBe('ngoc-huyen');
    expect(chooseVoice('gone', manifest)).toBe('ngoc-huyen');
    expect(chooseVoice('truc-ly', null)).toBe(BROWSER_VOICE);
    expect(chooseVoice(null, { voices: {} })).toBe(BROWSER_VOICE);
  });
});

describe('audioUrl', () => {
  it('points at the recorded line of the chosen voice', () => {
    expect(audioUrl('itbs', manifest, 'ngoc-huyen', 's1-l1')).toBe(
      '/narration/itbs/ngoc-huyen/s1-l1.ogg',
    );
  });
  it('is null for the browser voice, an unknown voice, or a line the voice has not recorded', () => {
    expect(audioUrl('itbs', manifest, BROWSER_VOICE, 's1-l1')).toBeNull();
    expect(audioUrl('itbs', manifest, 'gone', 's1-l1')).toBeNull();
    expect(audioUrl('itbs', manifest, 'truc-ly', 's1-l1')).toBeNull();
    expect(audioUrl('itbs', null, 'ngoc-huyen', 's1-l1')).toBeNull();
  });
});
