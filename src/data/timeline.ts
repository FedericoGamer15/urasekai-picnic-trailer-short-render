/**
 * timeline.ts — Única fuente de verdad de tiempos y escenas del proyecto.
 * Regla anti-solapamiento: cada SCENE_DURATIONS[i] debe ser >= (vo[key].seconds + 0.55) * FPS.
 * s4 incluye +30 frames (0.50s) al final para corte a pantalla negra con silencio absoluto antes de s5.
 */
export const FPS = 60;

export const SCENE_KEYS = ["s0", "s1", "s2", "s3", "s4", "s5"] as const;

export const SCENE_DURATIONS = [437, 603, 546, 568, 553, 465] as const; // TOTAL = 3172 (52.87s)

export const SCENE_START: number[] = SCENE_DURATIONS.reduce<number[]>((acc, _d, i) => {
  acc.push(i === 0 ? 0 : acc[i - 1] + SCENE_DURATIONS[i - 1]);
  return acc;
}, []);

export const TOTAL_FRAMES = SCENE_DURATIONS.reduce((a, b) => a + b, 0);

export const sceneWindow = (index: number) => ({
  from: SCENE_START[index] ?? 0,
  durationInFrames: SCENE_DURATIONS[index] ?? 240,
});
