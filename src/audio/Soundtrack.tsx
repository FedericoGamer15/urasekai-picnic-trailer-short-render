import React from "react";
import { Audio, Sequence, staticFile } from "remotion";
import voData from "../data/vo.json";
import { FPS, SCENE_DURATIONS, SCENE_KEYS, SCENE_START, TOTAL_FRAMES } from "../data/timeline";

const VO_WINDOWS = SCENE_KEYS.map((k, i) => {
  const start = SCENE_START[i] ?? 0;
  const sec = (voData as Record<string, { seconds?: number }>)[k]?.seconds ?? 3;
  return { start, end: start + Math.round(sec * FPS) };
});

/**
 * Ventanas de corte seco de música al 0% (método Tiranos Temblad):
 * - Corte 1 (0.45s = 27f): justo antes de "Pero no es un picnic cualquiera" en s0 (frames 272..299).
 * - Corte 2 (0.55s = 33f): cubriendo el corte a pantalla negra con silencio absoluto entre s4 y s5.
 */
const SILENCE_WINDOWS: Array<[number, number]> = [
  [272, 299],
  [(SCENE_START[4] ?? 2154) + 520, (SCENE_START[5] ?? 2707)],
];

const isMusicMuted = (frame: number): boolean =>
  SILENCE_WINDOWS.some(([startF, endF]) => frame >= startF && frame <= endF);

const musicVolume = (frame: number): number => {
  if (isMusicMuted(frame)) return 0;

  let duck = 0;
  const ramp = 12;
  for (const w of VO_WINDOWS) {
    const enter = Math.max(0, Math.min(1, (frame - (w.start - ramp)) / ramp));
    const leave = Math.max(0, Math.min(1, (w.end + ramp * 2 - frame) / (ramp * 2)));
    duck = Math.max(duck, Math.min(enter, leave));
  }
  const fadeOut = Math.min(1, Math.max(0, (TOTAL_FRAMES - frame) / 36));
  return (0.32 - (0.32 - 0.20) * duck) * fadeOut;
};

export const Soundtrack: React.FC = () => {
  return (
    <>
      <Audio src={staticFile("audio/music.wav")} volume={musicVolume} />

      {SCENE_KEYS.map((key, i) => (
        <Sequence
          key={key}
          from={SCENE_START[i] ?? 0}
          durationInFrames={SCENE_DURATIONS[i] ?? 240}
          layout="none"
        >
          <Audio src={staticFile(`audio/vo/${key}.wav`)} volume={1.0} />
        </Sequence>
      ))}
    </>
  );
};

export default Soundtrack;
