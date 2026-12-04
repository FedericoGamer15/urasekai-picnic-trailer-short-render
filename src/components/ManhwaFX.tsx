import React from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

const easeCubic = Easing.inOut(Easing.cubic);

/** Sacudida determinista de cámara con decaimiento exponencial. */
export const calcShake = (
  frame: number,
  triggerFrame: number,
  amp = 14,
  tau = 14
): { x: number; y: number } => {
  if (frame < triggerFrame) return { x: 0, y: 0 };
  const dt = frame - triggerFrame;
  const k = amp * Math.exp(-dt / tau);
  return {
    x: k * Math.sin(dt * 2.35),
    y: k * Math.cos(dt * 3.05),
  };
};

export interface ParallaxPanelProps {
  /** Modo multi-capa Canva PRO: fondo limpio (0.25x). */
  bgSrc?: string;
  /** Modo multi-capa Canva PRO: plano medio opcional (1.0x). */
  midSrc?: string;
  /** Modo multi-capa Canva PRO: personaje u objeto aislado RGBA (1.65x). */
  fgSrc?: string;
  /** Modo auto-backdrop cuando la viñeta aún no fue separada en capas. */
  panelSrc?: string;
  /** Duración en frames de la escena/secuencia local. */
  durationInFrames: number;
  bgScale?: number;
  fgScale?: number;
  fgX?: number;
  fgY?: number;
  /** Ancho explícito del recorte FG (evita depender del tamaño intrínseco del PNG). */
  fgFitWidth?: number | string;
  /** Anclaje del primer plano para evitar bordes cortados flotando en el lienzo. */
  fgAnchor?: "center" | "bottom" | "bottom-left" | "bottom-right";
  /** Degradado inferior suave para fundir cortes inferiores de torso/colina con la zona de subtítulos. */
  bottomFade?: boolean | string;
  panelWidth?: number;
  panelHeight?: number;
  panX?: [number, number];
  panY?: [number, number];
  zoom?: [number, number];
  tilt3dDeg?: [number, number];
  fgBobAmp?: number;
  fgEntrance?: "none" | "pop" | "slide-up" | "slide-left" | "slide-right";
  borderColor?: string;
  borderWidth?: number;
  ambientBlur?: number;
  children?: React.ReactNode;
}

/**
 * Contenedor de paralaje 2.5D para Motion-Comic:
 *  - Si recibe `bgSrc` + `fgSrc` (capas separadas con Canva PRO), anima fondo (0.25x),
 *    plano medio (1.0x) y primer plano (1.65x) con perspectiva 3D y respiración orgánica.
 *  - Si recibe `panelSrc` único, genera un fondo ambiental desenfocado a pantalla completa (0.35x)
 *    + viñeta flotante entintada (1.0x) eliminando franjas negras vacías.
 */
export const ParallaxPanel: React.FC<ParallaxPanelProps> = ({
  bgSrc,
  midSrc,
  fgSrc,
  panelSrc,
  durationInFrames,
  bgScale = 1.16,
  fgScale = 1.0,
  fgX = 0,
  fgY = 0,
  fgFitWidth,
  fgAnchor = "center",
  bottomFade = false,
  panelWidth = 940,
  panelHeight = 1100,
  panX = [-32, 32],
  panY = [14, -14],
  zoom = [1.0, 1.08],
  tilt3dDeg = [-2.2, 2.2],
  fgBobAmp = 6,
  fgEntrance = "pop",
  borderColor = "#141210",
  borderWidth = 6,
  ambientBlur = 24,
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const end = Math.max(1, durationInFrames);

  const camX = interpolate(frame, [0, end], panX, {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easeCubic,
  });
  const camY = interpolate(frame, [0, end], panY, {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easeCubic,
  });
  const camZoom = interpolate(frame, [0, end], zoom, {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easeCubic,
  });
  const rotY = interpolate(frame, [0, end], tilt3dDeg, {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easeCubic,
  });

  const enterSp = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 150, mass: 0.75 },
  });

  const fgBob = Math.sin(frame * 0.08) * fgBobAmp;
  const fgOffX =
    fgEntrance === "slide-left"
      ? (1 - enterSp) * -180
      : fgEntrance === "slide-right"
      ? (1 - enterSp) * 180
      : 0;
  const fgOffY = fgEntrance === "slide-up" ? (1 - enterSp) * 140 : 0;
  const fgPopScale = fgEntrance === "pop" ? interpolate(enterSp, [0, 1], [0.88, 1]) : 1;

  const isMultiLayer = Boolean(bgSrc || fgSrc);
  const backdropSource = bgSrc || panelSrc;
  const fgAlign = fgAnchor === "center" ? "center" : "flex-end";
  const fgJustify =
    fgAnchor === "bottom-left"
      ? "flex-start"
      : fgAnchor === "bottom-right"
      ? "flex-end"
      : "center";
  const fadeGradient =
    typeof bottomFade === "string"
      ? bottomFade
      : "linear-gradient(180deg, rgba(20,18,16,0) 0%, rgba(20,18,16,0.78) 42%, #141210 100%)";

  return (
    <AbsoluteFill
      style={{
        overflow: "hidden",
        perspective: 1200,
        backgroundColor: "#141210",
      }}
    >
      {/* Capa 1: Fondo ambiental o Clean Background Plate (parallax 0.25x - 0.35x) */}
      {backdropSource && (
        <Img
          src={staticFile(backdropSource)}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            filter: isMultiLayer
              ? undefined
              : `blur(${ambientBlur}px) brightness(0.45) saturate(1.15)`,
            transform: `translate3d(${camX * (isMultiLayer ? 0.25 : 0.35)}px, ${
              camY * (isMultiLayer ? 0.25 : 0.35)
            }px, 0) scale(${isMultiLayer ? bgScale * camZoom : 1.24 * camZoom})`,
          }}
        />
      )}

      {/* Capa 2: Plano medio o viñeta flotante entintada (parallax 1.0x) */}
      <AbsoluteFill
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transform: `translate3d(${camX}px, ${camY}px, 0) rotateY(${rotY}deg) scale(${camZoom})`,
          transformStyle: "preserve-3d",
        }}
      >
        {midSrc && (
          <Img
            src={staticFile(midSrc)}
            style={{
              position: "absolute",
              maxWidth: "102%",
              maxHeight: "94%",
              objectFit: "contain",
            }}
          />
        )}

        {!isMultiLayer && panelSrc && (
          <div
            style={{
              width: panelWidth,
              maxWidth: "92%",
              maxHeight: panelHeight,
              border: `${borderWidth}px solid ${borderColor}`,
              boxShadow: "0 24px 60px rgba(0, 0, 0, 0.72)",
              overflow: "hidden",
              backgroundColor: "#0E0D0B",
              transform: `scale(${interpolate(enterSp, [0, 1], [0.95, 1])})`,
            }}
          >
            <Img
              src={staticFile(panelSrc)}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "contain",
                display: "block",
              }}
            />
          </div>
        )}
      </AbsoluteFill>

      {/* Capa 3: Primer plano aislado RGBA de Canva PRO (parallax 1.65x + respiración) */}
      {fgSrc && (
        <AbsoluteFill
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: fgAlign,
            justifyContent: fgJustify,
            pointerEvents: "none",
            transform: `translate3d(${fgX + camX * 1.65 + fgOffX}px, ${
              fgY + camY * 1.65 + fgOffY + fgBob
            }px, 0) rotateY(${rotY * 1.2}deg) scale(${fgScale * fgPopScale * (camZoom * 1.02)})`,
          }}
        >
          <Img
            src={staticFile(fgSrc)}
            style={{
              width: fgFitWidth,
              maxWidth: fgFitWidth ? "none" : "98%",
              maxHeight: fgFitWidth ? "none" : "92%",
              objectFit: "contain",
              filter: "drop-shadow(0 18px 34px rgba(0, 0, 0, 0.55))",
            }}
          />
        </AbsoluteFill>
      )}

      {bottomFade && (
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: 540,
            background: fadeGradient,
            pointerEvents: "none",
          }}
        />
      )}

      {children}
    </AbsoluteFill>
  );
};

export interface CascadeScrollPanelProps {
  src: string;
  panelWidth: number;
  panelHeight: number;
  durationInFrames: number;
  backdropSrc?: string;
  targetWidth?: number;
  zoom?: number;
  fromY?: number;
  toY?: number;
  paddingTop?: number;
  paddingBottom?: number;
}

/**
 * Desplazamiento vertical cinematográfico sobre una tira webtoon larga en cascada.
 */
export const CascadeScrollPanel: React.FC<CascadeScrollPanelProps> = ({
  src,
  panelWidth,
  panelHeight,
  durationInFrames,
  backdropSrc,
  targetWidth = 980,
  zoom = 1.02,
  fromY,
  toY,
  paddingTop = 120,
  paddingBottom = 180,
}) => {
  const frame = useCurrentFrame();
  const renderedH = (panelHeight / Math.max(1, panelWidth)) * targetWidth * zoom;
  const maxTravel = Math.max(0, renderedH - (1920 - paddingTop - paddingBottom));
  const startY = fromY ?? paddingTop;
  const endY = toY ?? paddingTop - maxTravel;

  const y = interpolate(frame, [0, Math.max(1, durationInFrames)], [startY, endY], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easeCubic,
  });

  return (
    <AbsoluteFill style={{ overflow: "hidden", backgroundColor: "#12100E" }}>
      <Img
        src={staticFile(backdropSrc || src)}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          filter: "blur(26px) brightness(0.38) saturate(1.1)",
          transform: "scale(1.18)",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: (1080 - targetWidth * zoom) / 2,
          top: y,
          width: targetWidth * zoom,
          border: "6px solid #141210",
          boxShadow: "0 24px 64px rgba(0, 0, 0, 0.78)",
          backgroundColor: "#FFFFFF",
        }}
      >
        <Img
          src={staticFile(src)}
          style={{
            width: "100%",
            height: renderedH,
            display: "block",
          }}
        />
      </div>
    </AbsoluteFill>
  );
};

export interface KenBurnsPanelProps {
  src: string;
  durationInFrames: number;
  fromScale?: number;
  toScale?: number;
  fromX?: number;
  toX?: number;
  fromY?: number;
  toY?: number;
  mode?: "cover" | "framed";
  frameWidth?: number;
  frameHeight?: number;
}

/**
 * Paneo y zoom Ken Burns determinista sobre viñetas panorámicas o verticales.
 */
export const KenBurnsPanel: React.FC<KenBurnsPanelProps> = ({
  src,
  durationInFrames,
  fromScale = 1.0,
  toScale = 1.14,
  fromX = 0,
  toX = 0,
  fromY = 0,
  toY = 0,
  mode = "framed",
  frameWidth = 960,
  frameHeight = 1280,
}) => {
  const frame = useCurrentFrame();
  const end = Math.max(1, durationInFrames);
  const scale = interpolate(frame, [0, end], [fromScale, toScale], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easeCubic,
  });
  const tx = interpolate(frame, [0, end], [fromX, toX], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easeCubic,
  });
  const ty = interpolate(frame, [0, end], [fromY, toY], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easeCubic,
  });

  if (mode === "cover") {
    return (
      <AbsoluteFill style={{ overflow: "hidden", backgroundColor: "#141210" }}>
        <Img
          src={staticFile(src)}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transform: `translate(${tx}px, ${ty}px) scale(${scale})`,
          }}
        />
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill style={{ overflow: "hidden", backgroundColor: "#141210" }}>
      <Img
        src={staticFile(src)}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          filter: "blur(24px) brightness(0.42)",
          transform: `translate(${tx * 0.3}px, ${ty * 0.3}px) scale(1.2)`,
        }}
      />
      <AbsoluteFill style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div
          style={{
            width: frameWidth,
            maxWidth: "92%",
            maxHeight: frameHeight,
            border: "6px solid #141210",
            boxShadow: "0 24px 64px rgba(0,0,0,0.75)",
            overflow: "hidden",
            backgroundColor: "#141210",
          }}
        >
          <Img
            src={staticFile(src)}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "contain",
              display: "block",
              transform: `translate(${tx}px, ${ty}px) scale(${scale})`,
            }}
          />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export interface ComicPanelFrameProps {
  entrance?: "slam" | "slide-left" | "slide-right" | "pop" | "diagonal";
  delayFrames?: number;
  width?: number | string;
  height?: number | string;
  x?: number;
  y?: number;
  rotation?: number;
  borderColor?: string;
  borderWidth?: number;
  children: React.ReactNode;
}

/**
 * Marco entintado de viñeta con entrada física por resorte (`spring`).
 */
export const ComicPanelFrame: React.FC<ComicPanelFrameProps> = ({
  entrance = "slam",
  delayFrames = 0,
  width = 900,
  height = "auto",
  x = 0,
  y = 0,
  rotation = 0,
  borderColor = "#141210",
  borderWidth = 6,
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const local = Math.max(0, frame - delayFrames);
  const sp = spring({
    frame: local,
    fps,
    config:
      entrance === "slam"
        ? { damping: 11, stiffness: 220, mass: 0.7 }
        : { damping: 14, stiffness: 160, mass: 0.8 },
  });

  let tx = x;
  let ty = y;
  let sc = 1;
  if (entrance === "slam") {
    sc = interpolate(sp, [0, 1], [1.24, 1]);
  } else if (entrance === "pop") {
    sc = interpolate(sp, [0, 1], [0.72, 1]);
  } else if (entrance === "slide-left") {
    tx += interpolate(sp, [0, 1], [-720, 0]);
  } else if (entrance === "slide-right") {
    tx += interpolate(sp, [0, 1], [720, 0]);
  } else if (entrance === "diagonal") {
    tx += interpolate(sp, [0, 1], [-480, 0]);
    ty += interpolate(sp, [0, 1], [320, 0]);
  }

  return (
    <div
      style={{
        width,
        height,
        border: `${borderWidth}px solid ${borderColor}`,
        boxShadow: "0 20px 52px rgba(0,0,0,0.72)",
        overflow: "hidden",
        backgroundColor: "#141210",
        opacity: Math.min(1, local / 4),
        transform: `translate(${tx}px, ${ty}px) rotate(${rotation}deg) scale(${sc})`,
      }}
    >
      {children}
    </div>
  );
};

export const ImpactShake: React.FC<{
  triggerFrame: number;
  amp?: number;
  tau?: number;
  children: React.ReactNode;
}> = ({ triggerFrame, amp = 16, tau = 12, children }) => {
  const frame = useCurrentFrame();
  const s = calcShake(frame, triggerFrame, amp, tau);
  return (
    <AbsoluteFill style={{ transform: `translate(${s.x}px, ${s.y}px)` }}>
      {children}
    </AbsoluteFill>
  );
};

export const HitFlash: React.FC<{
  triggerFrame: number;
  duration?: number;
  color?: string;
  maxOpacity?: number;
}> = ({ triggerFrame, duration = 12, color = "#FFF6E5", maxOpacity = 0.75 }) => {
  const frame = useCurrentFrame();
  if (frame < triggerFrame || frame >= triggerFrame + duration) return null;
  const opacity = interpolate(frame, [triggerFrame, triggerFrame + duration], [maxOpacity, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <AbsoluteFill
      style={{
        backgroundColor: color,
        opacity,
        pointerEvents: "none",
        mixBlendMode: "screen",
      }}
    />
  );
};

export const SpeedLinesOverlay: React.FC<{
  mode?: "radial" | "vertical";
  color?: string;
  opacity?: number;
  stepDivisor?: number;
}> = ({ mode = "radial", color = "#FFF8E7", opacity = 0.34, stepDivisor = 3 }) => {
  const frame = useCurrentFrame();
  const step = Math.floor(frame / Math.max(1, stepDivisor));

  if (mode === "vertical") {
    const lines = Array.from({ length: 18 }, (_, i) => {
      const x = ((i * 67 + step * 29) % 1060) + 10;
      const y = ((i * 193 + step * 110) % 1400) - 200;
      const h = 240 + ((i * 71) % 360);
      const w = 2 + (i % 3);
      return { x, y, h, w };
    });
    return (
      <svg
        width={1080}
        height={1920}
        viewBox="0 0 1080 1920"
        style={{ position: "absolute", inset: 0, pointerEvents: "none", opacity }}
      >
        {lines.map((l, idx) => (
          <rect key={idx} x={l.x} y={l.y} width={l.w} height={l.h} fill={color} rx={2} />
        ))}
      </svg>
    );
  }

  const rays = Array.from({ length: 32 }, (_, i) => {
    const angle = (i / 32) * Math.PI * 2 + (step % 4) * 0.04;
    const inner = 360 + ((i * 37 + step * 23) % 140);
    const outer = 1280;
    const x1 = 540 + Math.cos(angle) * inner;
    const y1 = 960 + Math.sin(angle) * inner;
    const x2 = 540 + Math.cos(angle) * outer;
    const y2 = 960 + Math.sin(angle) * outer;
    return { x1, y1, x2, y2, sw: 2 + (i % 4) };
  });

  return (
    <svg
      width={1080}
      height={1920}
      viewBox="0 0 1080 1920"
      style={{ position: "absolute", inset: 0, pointerEvents: "none", opacity }}
    >
      {rays.map((r, idx) => (
        <line
          key={idx}
          x1={r.x1}
          y1={r.y1}
          x2={r.x2}
          y2={r.y2}
          stroke={color}
          strokeWidth={r.sw}
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
};

export const AtmosphereOverlay: React.FC<{
  tint?: string;
  vignetteOpacity?: number;
  dustCount?: number;
  vfxLightSrc?: string;
}> = ({
  tint = "rgba(255, 196, 120, 0.05)",
  vignetteOpacity = 0.55,
  dustCount = 14,
  vfxLightSrc,
}) => {
  const frame = useCurrentFrame();
  const motes = Array.from({ length: dustCount }, (_, i) => {
    const baseX = ((i * 173 + 80) % 980) + 50;
    const speed = 0.9 + (i % 4) * 0.45;
    const y = 1960 - (((frame * speed + i * 140) % 2000));
    const x = baseX + Math.sin(frame * 0.03 + i) * 24;
    const r = 2 + (i % 4);
    const a = 0.16 + ((i % 3) * 0.08);
    return { x, y, r, a };
  });

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill style={{ backgroundColor: tint, mixBlendMode: "screen" }} />
      {vfxLightSrc && (
        <Img
          src={staticFile(vfxLightSrc)}
          style={{
            position: "absolute",
            left: -140,
            top: -120,
            width: 780,
            height: 780,
            opacity: 0.22 + Math.sin(frame * 0.04) * 0.05,
            mixBlendMode: "screen",
          }}
        />
      )}
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0 }}>
        {motes.map((m, idx) => (
          <circle key={idx} cx={m.x} cy={m.y} r={m.r} fill="#FFE9C7" opacity={m.a} />
        ))}
      </svg>
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse at center, rgba(0,0,0,0) 52%, rgba(10,8,6,${vignetteOpacity}) 100%)`,
        }}
      />
    </AbsoluteFill>
  );
};

export const ChapterStamp: React.FC<{
  label: string;
  sublabel?: string;
  durationInFrames?: number;
}> = ({ label, sublabel, durationInFrames = 150 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (frame > durationInFrames) return null;

  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 180, mass: 0.7 } });
  const fadeOut = interpolate(frame, [Math.max(1, durationInFrames - 20), durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        top: 96,
        left: 60,
        padding: "12px 22px",
        backgroundColor: "rgba(20, 18, 16, 0.88)",
        border: "3px solid #F5D547",
        borderRadius: 10,
        boxShadow: "0 10px 28px rgba(0,0,0,0.5)",
        opacity: enter * fadeOut,
        transform: `translateY(${(1 - enter) * -24}px)`,
        pointerEvents: "none",
      }}
    >
      <div style={{ color: "#F5D547", fontSize: 26, fontWeight: 800, letterSpacing: 1.5 }}>{label}</div>
      {sublabel && <div style={{ color: "#F5EFE1", fontSize: 20, marginTop: 2 }}>{sublabel}</div>}
    </div>
  );
};

/** Insignia editorial fija en la zona superior segura (nunca choca con subtítulos inferiores). */
export const CalloutBadge: React.FC<{
  title: string;
  subtitle: string;
  accent?: string;
  durationInFrames?: number;
}> = ({ title, subtitle, accent = "#66B2FF", durationInFrames = 140 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (frame > durationInFrames) return null;

  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 180, mass: 0.7 } });
  const fadeOut = interpolate(frame, [Math.max(1, durationInFrames - 18), durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        top: 102,
        left: 60,
        right: 60,
        padding: "14px 22px",
        backgroundColor: "rgba(20, 18, 16, 0.90)",
        border: `3px solid ${accent}`,
        borderRadius: 12,
        boxShadow: "0 12px 30px rgba(0, 0, 0, 0.58)",
        opacity: enter * fadeOut,
        transform: `translateY(${(1 - enter) * -18}px)`,
        pointerEvents: "none",
      }}
    >
      <div style={{ color: accent, fontSize: 22, fontWeight: 800, letterSpacing: 1.4 }}>{title}</div>
      <div style={{ color: "#F5EFE1", fontSize: 26, fontWeight: 700, marginTop: 4 }}>{subtitle}</div>
    </div>
  );
};

/** Resplandor radial suave (`closest-side`) sin bordes rectangulares visibles para fuego o magia. */
export const SoftRadialGlow: React.FC<{
  left?: number;
  top?: number;
  width?: number;
  height?: number;
  center?: string;
  innerColor?: string;
  midColor?: string;
  opacity?: number;
  scale?: number;
}> = ({
  left = -60,
  top = 440,
  width = 640,
  height = 820,
  center = "42% 68%",
  innerColor = "rgba(255, 225, 130, 0.85)",
  midColor = "rgba(255, 135, 35, 0.42)",
  opacity = 0.7,
  scale = 1,
}) => (
  <div
    style={{
      position: "absolute",
      left,
      top,
      width,
      height,
      background: `radial-gradient(closest-side at ${center}, ${innerColor} 0%, ${midColor} 45%, rgba(255, 80, 10, 0) 100%)`,
      opacity,
      mixBlendMode: "screen",
      transform: `scale(${scale})`,
      pointerEvents: "none",
    }}
  />
);
