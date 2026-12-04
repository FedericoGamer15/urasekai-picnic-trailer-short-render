// Renderiza fotogramas específicos como PNG en un único bundle para revisión rápida (QA).
// Ejecuta desde la raíz del proyecto Remotion:
//   node scripts/stills.mjs 45 1855 2220 3210            -> out/stills/f0045.png ...
// Variables opcionales: COMP=<id> (default: ManhwaVideo o primera), SCALE=0.5, GL=swangle, ENTRY=src/index.ts
import { bundle } from "@remotion/bundler";
import { getCompositions, renderStill } from "@remotion/renderer";
import { mkdirSync } from "node:fs";
import path from "node:path";

const frames = process.argv.slice(2).map(Number).filter((n) => !Number.isNaN(n));
if (frames.length === 0) {
  console.error("Uso: node scripts/stills.mjs <frame1> <frame2> ...");
  process.exit(1);
}

const outDir = path.resolve("out/stills");
mkdirSync(outDir, { recursive: true });

const serveUrl = await bundle({ entryPoint: path.resolve(process.env.ENTRY ?? "src/index.ts") });
const port = Number(process.env.PORT ?? 3124);
const chromiumOptions = { gl: process.env.GL ?? "swangle" };
const comps = await getCompositions(serveUrl, { port, chromiumOptions });
const targetId = process.env.COMP ?? "ManhwaVideo";
const composition = comps.find((c) => c.id === targetId) ?? (process.env.COMP ? undefined : comps[0]);
if (!composition) throw new Error(`Composición no encontrada: ${targetId}`);

for (const fr of frames) {
  const frame = Math.max(0, Math.min(composition.durationInFrames - 1, fr));
  const output = path.join(outDir, `f${String(frame).padStart(4, "0")}.png`);
  await renderStill({
    serveUrl,
    composition,
    frame,
    output,
    scale: Number(process.env.SCALE ?? 0.5),
    port,
    chromiumOptions,
  });
  console.log(output);
}
