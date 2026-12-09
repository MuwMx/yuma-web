/*
 * YumaPlayer (2026) | Original work by MuwMix / GPL-3.0 License
 */

export interface LyricLine {
  timeSec: number;
  text: string;
}

export interface SynthPreset {
  bpm: number;
  chords: number[][];
  bassNotes: number[];
  cutoffHz: number;
}

export interface DemoTrack {
  id: string;
  title: string;
  artist: string;
  codecSpec: string;
  loudnessSpec: string;
  coverUrl?: string;
  canvasVideoUrl?: string;
  ttmlUrl?: string;
  audioUrls: readonly string[];
  loopStartSec: number;
  loopDurationSec: number;
  lyrics: readonly LyricLine[];
  synthPreset: SynthPreset;
  isUserTrack?: boolean;
  revokeUrls?: readonly string[];
}

export const DEFAULT_SYNTH_PRESET: SynthPreset = {
  bpm: 86,
  chords: [
    [220.0, 261.63, 329.63, 392.0],
    [174.61, 220.0, 261.63, 329.63],
    [196.0, 246.94, 293.66, 392.0],
    [164.81, 196.0, 246.94, 329.63],
  ],
  bassNotes: [55.0, 43.65, 49.0, 41.2],
  cutoffHz: 1120,
};

const BUILTIN_TRACKS: readonly DemoTrack[] = [
  {
    id: "demons-shot",
    title: "DEMON'S SHOT",
    artist: "Aiobahn +81 · DEMONDICE",
    codecSpec: "AAC · 192 kbps · STEREO",
    loudnessSpec: "-13.5 LUFS",
    coverUrl: "/assets/aistudio/demons_shot_cover.jpg",
    canvasVideoUrl: "/assets/aistudio/init_0e4a3b98.mp4",
    ttmlUrl: "/assets/aistudio/demons_shot_preview.ttml",
    audioUrls: ["/assets/aistudio/demons_shot_preview_f4181815.m4a"],
    loopStartSec: 0,
    loopDurationSec: 33,
    lyrics: [],
    synthPreset: {
      bpm: 132,
      chords: [
        [246.94, 293.66, 369.99, 440.0],
        [196.0, 246.94, 293.66, 369.99],
        [220.0, 277.18, 329.63, 440.0],
        [185.0, 220.0, 277.18, 369.99],
      ],
      bassNotes: [61.74, 49.0, 55.0, 46.25],
      cutoffHz: 1480,
    },
  },
  {
    id: "1",
    title: "LUZ ROJA (Slowed)",
    artist: "bxkq",
    codecSpec: "MP3 · 192 kbps · STEREO",
    loudnessSpec: "-14.0 LUFS",
    coverUrl: "/assets/aistudio/____________6a29ba66.png",
    ttmlUrl: "/assets/aistudio/luz_roja_preview.ttml",
    audioUrls: ["/assets/aistudio/luz_roja_preview_75262554.mp3"],
    loopStartSec: 0,
    loopDurationSec: 26,
    lyrics: [],
    synthPreset: {
      bpm: 84,
      chords: [
        [220.0, 261.63, 329.63, 392.0],
        [174.61, 220.0, 261.63, 329.63],
        [196.0, 246.94, 293.66, 392.0],
        [164.81, 196.0, 246.94, 329.63],
      ],
      bassNotes: [55.0, 43.65, 49.0, 41.2],
      cutoffHz: 1150,
    },
  },
  {
    id: "2",
    title: "OYASA (Slowed)",
    artist: "DJ RAYO MUSIC · MUSICROLE · CRYSTALBOY",
    codecSpec: "OPUS · 160 kbps · STEREO",
    loudnessSpec: "-13.8 LUFS",
    coverUrl: "/assets/aistudio/____________5ac518fe.png",
    audioUrls: ["/assets/aistudio/oyasa_preview_d1907abd.opus"],
    loopStartSec: 0,
    loopDurationSec: 26,
    lyrics: [],
    synthPreset: {
      bpm: 92,
      chords: [
        [196.0, 233.08, 293.66, 349.23],
        [155.56, 196.0, 233.08, 349.23],
        [174.61, 220.0, 261.63, 349.23],
        [146.83, 174.61, 220.0, 293.66],
      ],
      bassNotes: [49.0, 38.89, 43.65, 36.71],
      cutoffHz: 1320,
    },
  },
  {
    id: "3",
    title: "ELOY 2 (Super Slowed)",
    artist: "NVXUS",
    codecSpec: "OPUS · 160 kbps · STEREO",
    loudnessSpec: "-14.2 LUFS",
    coverUrl: "/assets/aistudio/____________b1bf8123.png",
    audioUrls: ["/assets/aistudio/eloy2_preview_26bc3518.opus"],
    loopStartSec: 0,
    loopDurationSec: 38,
    lyrics: [],
    synthPreset: {
      bpm: 76,
      chords: [
        [164.81, 196.0, 246.94, 329.63],
        [130.81, 164.81, 196.0, 246.94],
        [146.83, 174.61, 220.0, 261.63],
        [123.47, 146.83, 196.0, 246.94],
      ],
      bassNotes: [41.2, 32.7, 36.71, 30.87],
      cutoffHz: 980,
    },
  },
];

// Dynamically discover any extra local tracks & matching cover art placed in src/assets/tracks/
const discoveredAudio = import.meta.glob<string>(
  "/src/assets/tracks/*.{mp3,ogg,opus,wav,flac}",
  { eager: true, import: "default" }
);

const discoveredCovers = import.meta.glob<string>(
  "/src/assets/tracks/*.{png,jpg,jpeg,webp}",
  { eager: true, import: "default" }
);

function basenameWithoutExt(path: string): string {
  const file = path.split("/").pop() ?? path;
  return file.replace(/\.[^.]+$/, "");
}

function buildDynamicCatalog(): readonly DemoTrack[] {
  const coverByStem = new Map<string, string>();
  for (const [path, url] of Object.entries(discoveredCovers)) {
    coverByStem.set(basenameWithoutExt(path).toLowerCase(), url);
  }

  const extraTracks: DemoTrack[] = Object.entries(discoveredAudio).map(
    ([path, url], idx) => {
      const stem = basenameWithoutExt(path);
      const parts = stem.split(" - ");
      const title = (parts[0] ?? stem).replace(/_/g, " ").trim();
      const artist = (parts[1] ?? "Local Library").replace(/_/g, " ").trim();
      const ext = path.split(".").pop()?.toUpperCase() ?? "AUDIO";
      const coverUrl = coverByStem.get(stem.toLowerCase());

      return {
        id: `custom-${idx + 1}`,
        title,
        artist,
        codecSpec: `${ext} · LOCAL · STEREO`,
        loudnessSpec: "-14.0 LUFS",
        coverUrl,
        audioUrls: [url],
        loopStartSec: 0,
        loopDurationSec: 40,
        lyrics: [],
        synthPreset: DEFAULT_SYNTH_PRESET,
      };
    }
  );

  return [...BUILTIN_TRACKS, ...extraTracks];
}

export const DEMO_TRACKS: readonly DemoTrack[] = buildDynamicCatalog();
