import { type NarrationManifest, narrationManifestSchema } from '@atlas/content-schema';
import { create } from 'zustand';

// Recorded tour narration (ADR 0014): which voices exist, which one the reader chose, and where
// a line's file is. The browser's voice is the last option and the fallback for any line.

export const BROWSER_VOICE = 'browser';
const STORAGE_KEY = 'atlas.narrationVoice';

const REGIONS = { bac: 'Miền Bắc', trung: 'Miền Trung', nam: 'Miền Nam' } as const;
const GENDERS = { nu: 'nữ', nam: 'nam' } as const;

export interface VoiceGroup {
  label: string;
  voices: { id: string; label: string }[];
}

/**
 * Menu groups by accent region. Inside a region, women's voices come first, then men's, each in
 * the manifest's order; the gender is shown in brackets after the name.
 */
export const voiceGroups = (manifest: NarrationManifest | null): VoiceGroup[] => {
  if (!manifest) return [];
  const groups: VoiceGroup[] = [];
  for (const region of Object.keys(REGIONS) as (keyof typeof REGIONS)[]) {
    const voices = (Object.keys(GENDERS) as (keyof typeof GENDERS)[]).flatMap((gender) =>
      Object.entries(manifest.voices)
        .filter(([, v]) => v.region === region && v.gender === gender)
        .map(([id, v]) => ({ id, label: `${v.label} (${GENDERS[gender]})` })),
    );
    if (voices.length) groups.push({ label: REGIONS[region], voices });
  }
  return groups;
};

/** The stored choice if it still exists, else the first recorded voice in the menu. */
export const chooseVoice = (stored: string | null, manifest: NarrationManifest | null): string => {
  if (stored === BROWSER_VOICE) return stored;
  if (stored && manifest && stored in manifest.voices) return stored;
  return voiceGroups(manifest)[0]?.voices[0]?.id ?? BROWSER_VOICE;
};

/** The recorded file of a line, or null when the browser's voice must read it. */
export const audioUrl = (
  slug: string,
  manifest: NarrationManifest | null,
  voice: string,
  lineId: string,
): string | null =>
  manifest?.voices[voice]?.lines[lineId] ? `/narration/${slug}/${voice}/${lineId}.ogg` : null;

interface NarrationState {
  manifest: NarrationManifest | null;
  voice: string;
  setVoice: (voice: string) => void;
}

export const useNarration = create<NarrationState>()((set) => ({
  manifest: null,
  voice: BROWSER_VOICE,
  setVoice: (voice) => {
    set({ voice });
    // The choice stays on this device (ADR 0008).
    try {
      localStorage.setItem(STORAGE_KEY, voice);
    } catch {
      // Storage can be off (private mode); the choice then lasts for this page only.
    }
  },
}));

const storedVoice = (): string | null => {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
};

/**
 * Read the injury's manifest. No manifest (no audio committed yet), a bad one, or a browser
 * that cannot play Ogg Opus all leave the browser's voice as the only option.
 */
export const loadNarration = async (slug: string) => {
  let manifest: NarrationManifest | null = null;
  if (new Audio().canPlayType('audio/ogg; codecs=opus') !== '') {
    try {
      const res = await fetch(`/narration/${slug}/manifest.json`);
      const parsed = res.ok ? narrationManifestSchema.safeParse(await res.json()) : null;
      manifest = parsed?.success ? parsed.data : null;
    } catch {
      manifest = null;
    }
  }
  useNarration.setState({ manifest, voice: chooseVoice(storedVoice(), manifest) });
};

let player: HTMLAudioElement | undefined;
/** One element for every line: iOS lets an element that played once play again without a tap. */
export const audioPlayer = (): HTMLAudioElement => {
  player ??= new Audio();
  return player;
};
