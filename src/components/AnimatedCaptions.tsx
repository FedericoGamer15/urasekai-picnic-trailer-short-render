import React, { useMemo } from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont } from "@remotion/google-fonts/PatrickHand";
import voData from "../data/vo.json";
import { SCENE_KEYS, SCENE_START } from "../data/timeline";

const { fontFamily: patrickHandFamily } = loadFont();

interface WordTiming {
  text: string;
  start: number;
  end: number;
}

interface SceneVo {
  text: string;
  seconds: number;
  words: WordTiming[];
}

interface TimedWord {
  text: string;
  startFrame: number;
  endFrame: number;
  sceneIndex: number;
}

interface PhraseGroup {
  words: TimedWord[];
  startFrame: number;
  endFrame: number;
}

const MAX_CHARS = 22;

const HIGHLIGHT_WORDS: Record<string, string> = {
  // Sospecha / anomalías / peligro
  sospechosa: "#E84A4A",
  imposible: "#E84A4A",
  leyendas: "#E84A4A",
  hasshakusama: "#E84A4A",
  hasshaku: "#E84A4A",
  desapareció: "#E84A4A",
  peor: "#E84A4A",
  intacta: "#E84A4A",

  // Detalles físicos / Otro Lado
  urasekai: "#4DA6FF",
  picnic: "#4DA6FF",
  sorawo: "#4DA6FF",
  toriko: "#4DA6FF",
  ojo: "#4DA6FF",
  azul: "#4DA6FF",
  mano: "#4DA6FF",
  transparenta: "#4DA6FF",
  kisaragi: "#4DA6FF",
  puerta: "#4DA6FF",

  // Giros / énfasis deadpan / CTA enlace abajo a la izquierda
  supuestamente: "#F5D547",
  esperen: "#F5D547",
  parecer: "#F5D547",
  casualmente: "#F5D547",
  soldados: "#F5D547",
  artefactos: "#F5D547",
  doce: "#F5D547",
  aprieta: "#F5D547",
  enlace: "#F5D547",
  abajo: "#F5D547",
  izquierda: "#F5D547",
  completo: "#F5D547",
};

const cleanWord = (w: string) =>
  w.toLowerCase().replace(/[^a-záéíóúüñ0-9]/gi, "");

export const AnimatedCaptions: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const groups = useMemo<PhraseGroup[]>(() => {
    const typedVo = voData as Record<string, SceneVo>;
    const allWords: TimedWord[] = [];
    SCENE_KEYS.forEach((key, sIdx) => {
      const scene = typedVo[key];
      if (!scene?.words) return;
      const baseFrame = SCENE_START[sIdx] ?? 0;
      for (const w of scene.words) {
        allWords.push({
          text: w.text,
          startFrame: baseFrame + Math.round(w.start * fps),
          endFrame: baseFrame + Math.round(w.end * fps),
          sceneIndex: sIdx,
        });
      }
    });

    const res: PhraseGroup[] = [];
    let cur: TimedWord[] = [];
    let chars = 0;

    const flush = () => {
      if (cur.length > 0) {
        res.push({
          words: cur,
          startFrame: cur[0].startFrame,
          endFrame: cur[cur.length - 1].endFrame,
        });
        cur = [];
        chars = 0;
      }
    };

    for (let i = 0; i < allWords.length; i++) {
      const w = allWords[i];
      const gap = i > 0 ? w.startFrame - allWords[i - 1].endFrame : 0;
      if (
        cur.length > 0 &&
        (chars + w.text.length > MAX_CHARS ||
          cur[0].sceneIndex !== w.sceneIndex ||
          gap > 16)
      ) {
        flush();
      }
      cur.push(w);
      chars += w.text.length + 1;
      if (/[.,!?;:…]$/.test(w.text) && i < allWords.length - 1) {
        flush();
      }
    }
    flush();

    return res.map((g, i) => {
      const next = res[i + 1];
      const hold =
        next && next.startFrame - g.endFrame < 14
          ? next.startFrame
          : g.endFrame + 12;
      return { ...g, endFrame: Math.max(hold, g.endFrame + 6) };
    });
  }, [fps]);

  const activeGroup = groups.find(
    (g) => frame >= g.startFrame - 2 && frame < g.endFrame
  );
  if (!activeGroup) return null;

  return (
    <div
      style={{
        position: "absolute",
        left: 64,
        right: 112,
        bottom: 615,
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        alignItems: "center",
        gap: "8px 18px",
        pointerEvents: "none",
        zIndex: 900,
      }}
    >
      {activeGroup.words.map((w, idx) => {
        const isActive = frame >= w.startFrame && frame <= Math.max(w.endFrame, w.startFrame + 6);
        const spoken = frame >= w.startFrame;
        const keyColor = HIGHLIGHT_WORDS[cleanWord(w.text)];
        const pop = isActive
          ? spring({
              frame: frame - w.startFrame,
              fps,
              config: { damping: 11, stiffness: 240, mass: 0.6 },
            })
          : 0;
        const scale = isActive ? 1 + pop * 0.14 : 1;

        return (
          <span
            key={`${w.text}-${idx}`}
            style={{
              fontFamily: `${patrickHandFamily}, "Patrick Hand", "Trebuchet MS", sans-serif`,
              fontWeight: 700,
              fontSize: 54,
              lineHeight: 1.08,
              color: keyColor ?? (isActive ? "#F5D547" : spoken ? "#F5EFE1" : "rgba(245,239,225,0.85)"),
              WebkitTextStroke: "11px #141210",
              paintOrder: "stroke fill",
              display: "inline-block",
              transform: `scale(${scale}) translateY(${isActive ? -4 : 0}px)`,
            }}
          >
            {w.text}
          </span>
        );
      })}
    </div>
  );
};

export default AnimatedCaptions;
