import React from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Freeze,
  Img,
  OffthreadVideo,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  AtmosphereOverlay,
  HitFlash,
  ImpactShake,
  ParallaxPanel,
  SoftRadialGlow,
} from "./ManhwaFX";
import { FPS, SCENE_START, TOTAL_FRAMES, sceneWindow } from "../data/timeline";

export { FPS, TOTAL_FRAMES };

export interface World2DProps {
  muteSfx?: boolean;
}

const easeCubic = Easing.inOut(Easing.cubic);

interface AnimeClipFrameProps {
  videoSrc: string;
  bgSrc: string;
  durationInFrames: number;
  zoom?: [number, number];
  panX?: [number, number];
  tiltDeg?: [number, number];
  accentBorder?: string;
  flashAt?: number;
  desaturate?: boolean;
  playbackRate?: number;
  freezeAt?: number;
  startFrom?: number;
  overlayBgVideoSrc?: string;
}

/**
 * Contenedor transformativo 9:16 para micro-clips del anime sin franjas negras,
 * compatible con doble exposición fantasmal en B&N y congelado forense determinista.
 */
const AnimeClipFrame: React.FC<AnimeClipFrameProps> = ({
  videoSrc,
  bgSrc,
  durationInFrames,
  zoom = [1.03, 1.12],
  panX = [-12, 12],
  tiltDeg = [-1.0, 1.0],
  accentBorder = "#27272A",
  flashAt,
  desaturate = false,
  playbackRate = 1,
  freezeAt,
  startFrom = 0,
  overlayBgVideoSrc,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const end = Math.max(1, durationInFrames);

  const enter = spring({
    frame,
    fps,
    config: { damping: 15, stiffness: 185, mass: 0.7 },
  });
  const scale = interpolate(frame, [0, end], zoom, {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easeCubic,
  });
  const tx = interpolate(frame, [0, end], panX, {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easeCubic,
  });
  const rot = interpolate(frame, [0, end], tiltDeg, {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easeCubic,
  });
  const enterScale = interpolate(enter, [0, 1], [0.96, 1]);

  const videoContent = (
    <div style={{ width: "100%", height: "100%", transform: `scale(${scale})`, position: "relative" }}>
      <OffthreadVideo
        src={staticFile(videoSrc)}
        muted
        startFrom={startFrom}
        playbackRate={playbackRate}
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
      />
      {overlayBgVideoSrc && (
        <OffthreadVideo
          src={staticFile(overlayBgVideoSrc)}
          muted
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            opacity: 0.42,
            filter: "grayscale(100%) contrast(1.18)",
          }}
        />
      )}
    </div>
  );

  return (
    <AbsoluteFill style={{ overflow: "hidden", backgroundColor: "#09090B" }}>
      <Img
        src={staticFile(bgSrc)}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          transform: `translate3d(${tx * 0.28}px, 0, 0) scale(1.14)`,
          filter: desaturate ? "grayscale(100%) brightness(0.68)" : "brightness(0.78)",
        }}
      />

      <AbsoluteFill
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          paddingBottom: 240,
        }}
      >
        <div
          style={{
            width: 960,
            height: 540,
            border: `2px solid ${accentBorder}`,
            borderRadius: 6,
            overflow: "hidden",
            backgroundColor: "#09090B",
            transform: `translate3d(${tx}px, 0, 0) rotate(${rot}deg) scale(${enterScale})`,
            filter: desaturate ? "grayscale(100%) contrast(1.14)" : "contrast(1.06)",
          }}
        >
          {freezeAt !== undefined ? (
            <Freeze frame={freezeAt}>{videoContent}</Freeze>
          ) : (
            videoContent
          )}
        </div>
      </AbsoluteFill>

      {flashAt !== undefined && (
        <HitFlash triggerFrame={flashAt} duration={9} color="#DDEEFF" maxOpacity={0.55} />
      )}
    </AbsoluteFill>
  );
};

/**
 * Lupa Forense Circular estilo Otra Semana en Cartoon (aparición seca con zoom interior).
 */
const ForensicMagnifier: React.FC<{
  videoSrc: string;
  size?: number;
  zoom?: number;
  top?: number;
  left?: number;
  freezeAt?: number;
}> = ({ videoSrc, size = 320, zoom = 1.78, top = 640, left = 380, freezeAt = 32 }) => (
  <div
    style={{
      position: "absolute",
      top,
      left,
      width: size,
      height: size,
      borderRadius: "50%",
      overflow: "hidden",
      border: "4px solid #F5D547",
      backgroundColor: "#09090B",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 60,
    }}
  >
    <Freeze frame={freezeAt}>
      <OffthreadVideo
        src={staticFile(videoSrc)}
        muted
        style={{
          width: 960,
          height: 540,
          objectFit: "cover",
          transform: `scale(${zoom})`,
        }}
      />
    </Freeze>
  </div>
);

/**
 * Círculo rojo dibujado a mano retardado sobre evidencia congelada.
 */
const HandDrawnRedCircle: React.FC<{
  cx?: number;
  cy?: number;
  rx?: number;
  ry?: number;
  top?: number;
  left?: number;
}> = ({ cx = 190, cy = 130, rx = 165, ry = 105, top = 695, left = 350 }) => {
  const frame = useCurrentFrame();
  const circumference = 980;
  const draw = interpolate(frame, [0, 12], [circumference, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <svg
      width={cx * 2}
      height={cy * 2}
      viewBox={`0 0 ${cx * 2} ${cy * 2}`}
      style={{ position: "absolute", top, left, zIndex: 65, pointerEvents: "none" }}
    >
      <ellipse
        cx={cx}
        cy={cy}
        rx={rx}
        ry={ry}
        fill="none"
        stroke="#DC2626"
        strokeWidth={7}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={draw}
        transform={`rotate(-8 ${cx} ${cy})`}
      />
    </svg>
  );
};

/**
 * Sello rojo estampado sobre congelado B&N ("NO APROBADO" / "EXPEDIENTE").
 */
const StampVerdictOverlay: React.FC<{ label: string; sublabel: string }> = ({
  label,
  sublabel,
}) => {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, 4], [1.38, 1.0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <AbsoluteFill
      style={{
        justifyContent: "center",
        alignItems: "center",
        paddingBottom: 240,
        pointerEvents: "none",
        zIndex: 70,
      }}
    >
      <div
        style={{
          transform: `rotate(-10deg) scale(${scale})`,
          border: "6px solid #DC2626",
          borderRadius: 6,
          padding: "14px 30px",
          backgroundColor: "rgba(9, 9, 11, 0.90)",
          textAlign: "center",
        }}
      >
        <div
          style={{
            fontSize: 54,
            fontWeight: 800,
            letterSpacing: "-0.02em",
            color: "#DC2626",
            lineHeight: 1.05,
          }}
        >
          {label}
        </div>
        <div
          style={{
            fontSize: 18,
            fontWeight: 700,
            letterSpacing: "0.08em",
            color: "#FAFAFA",
            marginTop: 6,
            textTransform: "uppercase",
          }}
        >
          {sublabel}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/**
 * Rótulo discreto de archivo arriba a la izquierda (fuera de la UI de YouTube Shorts).
 */
const ArchivalTag: React.FC<{ kicker: string; title: string }> = ({ kicker, title }) => (
  <div
    style={{
      position: "absolute",
      top: 225,
      left: 60,
      backgroundColor: "rgba(9, 9, 11, 0.88)",
      border: "1px solid #27272A",
      borderRadius: 6,
      padding: "10px 16px",
      zIndex: 55,
    }}
  >
    <div
      style={{
        fontSize: 15,
        fontWeight: 700,
        letterSpacing: "0.08em",
        color: "#F5D547",
        textTransform: "uppercase",
        marginBottom: 2,
      }}
    >
      {kicker}
    </div>
    <div
      style={{
        fontSize: 24,
        fontWeight: 700,
        letterSpacing: "-0.02em",
        color: "#FAFAFA",
      }}
    >
      {title}
    </div>
  </div>
);

/**
 * Puntero sobrio hacia el botón "Video relacionado" abajo a la izquierda de YouTube Shorts.
 */
const BottomLeftLinkPointer: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 190, mass: 0.7 },
  });
  const bounce = Math.sin(frame * 0.22) * 8;

  return (
    <div
      style={{
        position: "absolute",
        left: 48,
        bottom: 395,
        zIndex: 920,
        opacity: interpolate(enter, [0, 1], [0, 1]),
        transform: `translate3d(0, ${interpolate(enter, [0, 1], [18, 0])}px, 0)`,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          backgroundColor: "#141210",
          border: "2px solid #F5D547",
          borderRadius: 6,
          padding: "14px 20px",
          maxWidth: 460,
        }}
      >
        <div
          style={{
            fontSize: 15,
            fontWeight: 700,
            letterSpacing: "0.08em",
            color: "#F5D547",
            textTransform: "uppercase",
            marginBottom: 4,
          }}
        >
          RESUMEN COMPLETO · 2 MIN 32 SEG
        </div>
        <div
          style={{
            fontSize: 28,
            fontWeight: 700,
            letterSpacing: "-0.02em",
            color: "#FAFAFA",
            lineHeight: 1.15,
          }}
        >
          Aprieta el enlace acá abajo
        </div>
      </div>

      <svg
        width={96}
        height={88}
        viewBox="0 0 96 88"
        style={{
          marginLeft: 18,
          marginTop: 6,
          transform: `translate3d(${-bounce * 0.35}px, ${bounce}px, 0)`,
        }}
      >
        <path
          d="M52 6 C46 34, 34 52, 22 76"
          fill="none"
          stroke="#F5D547"
          strokeWidth={6}
          strokeLinecap="round"
        />
        <path
          d="M12 58 L21 78 L42 68"
          fill="none"
          stroke="#F5D547"
          strokeWidth={6}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};

type ShotSpec =
  | {
      kind: "clip";
      frames: number;
      video: string;
      bg: string;
      zoom?: [number, number];
      panX?: [number, number];
      accentBorder?: string;
      flashAt?: number;
      desaturate?: boolean;
      playbackRate?: number;
      freezeAt?: number;
      startFrom?: number;
      overlayBgVideo?: string;
    }
  | {
      kind: "parallax";
      frames: number;
      bg: string;
      fg: string;
      fgWidth: number;
      fgY?: number;
      fgAnchor?: "center" | "bottom" | "bottom-left" | "bottom-right";
      entrance?: "pop" | "none" | "slide-up" | "slide-left" | "slide-right";
    };

const SHOTS_BY_SCENE: Record<number, ShotSpec[]> = {
  // s0 (437f): prado tranquilo -> corte seco portal azul inquietante
  0: [
    { kind: "clip", frames: 285, video: "manhwa/clips/c_cat_meadow.mp4", bg: "manhwa/clips/c_cat_meadow_bg.jpg", zoom: [1.02, 1.10], panX: [-12, 12] },
    { kind: "clip", frames: 152, video: "manhwa/clips/c_blue_burst.mp4", bg: "manhwa/clips/c_blue_burst_bg.jpg", zoom: [1.05, 1.18], flashAt: 8, accentBorder: "#4DA6FF" },
  ],
  // s1 (603f): Sorawo en ruinas -> torii rojo -> sonrisa oscura en el pasto
  1: [
    { kind: "clip", frames: 215, video: "manhwa/clips/c_duo_park.mp4", bg: "manhwa/clips/c_duo_park_bg.jpg", zoom: [1.02, 1.11] },
    { kind: "clip", frames: 195, video: "manhwa/clips/c_torii_red.mp4", bg: "manhwa/clips/c_torii_red_bg.jpg", zoom: [1.04, 1.16], accentBorder: "#DC2626" },
    { kind: "clip", frames: 193, video: "manhwa/clips/c_dark_smile.mp4", bg: "manhwa/clips/c_dark_smile_bg.jpg", zoom: [1.05, 1.17], desaturate: true },
  ],
  // s2 (546f): Ping-Pong A/B seco (0.60s) -> Lupa forense ojo azul -> Congelado mano translúcida
  2: [
    { kind: "clip", frames: 36, video: "manhwa/clips/c_eye_glitch.mp4", bg: "manhwa/clips/c_eye_glitch_bg.jpg", zoom: [1.02, 1.05], panX: [0, 0], startFrom: 56 },
    { kind: "clip", frames: 36, video: "manhwa/clips/c_hasshaku_sil.mp4", bg: "manhwa/clips/c_hasshaku_sil_bg.jpg", zoom: [1.02, 1.05], panX: [0, 0], startFrom: 60 },
    { kind: "clip", frames: 36, video: "manhwa/clips/c_eye_glitch.mp4", bg: "manhwa/clips/c_eye_glitch_bg.jpg", zoom: [1.05, 1.08], panX: [0, 0], startFrom: 62 },
    { kind: "clip", frames: 42, video: "manhwa/clips/c_hasshaku_sil.mp4", bg: "manhwa/clips/c_hasshaku_sil_bg.jpg", zoom: [1.05, 1.08], panX: [0, 0], startFrom: 66 },
    { kind: "clip", frames: 216, video: "manhwa/clips/c_hasshaku_sil.mp4", bg: "manhwa/clips/c_hasshaku_sil_bg.jpg", zoom: [1.02, 1.02], panX: [0, 0], freezeAt: 72, accentBorder: "#4DA6FF" },
    { kind: "clip", frames: 180, video: "manhwa/clips/c_translucent.mp4", bg: "manhwa/clips/c_translucent_bg.jpg", zoom: [1.0, 1.0], panX: [0, 0], freezeAt: 32, accentBorder: "#DC2626" },
  ],
  // s3 (568f): Doble exposición B&N -> soldados en la niebla -> marines disparando
  3: [
    { kind: "clip", frames: 200, video: "manhwa/clips/c_hall_dark.mp4", bg: "manhwa/clips/c_hall_dark_bg.jpg", zoom: [1.02, 1.12], desaturate: true, overlayBgVideo: "manhwa/clips/c_crimson_horror.mp4" },
    { kind: "clip", frames: 185, video: "manhwa/clips/c_soldiers_haze.mp4", bg: "manhwa/clips/c_soldiers_haze_bg.jpg", zoom: [1.03, 1.13] },
    { kind: "clip", frames: 183, video: "manhwa/clips/c_marines_2.mp4", bg: "manhwa/clips/c_marines_2_bg.jpg", zoom: [1.04, 1.14], flashAt: 18 },
  ],
  // s4 (553f): artefactos -> disparo (congelado B&N + sello) -> ojos rojos -> 30f pantalla negra
  4: [
    { kind: "clip", frames: 170, video: "manhwa/clips/c_rift_red.mp4", bg: "manhwa/clips/c_rift_red_bg.jpg", zoom: [1.02, 1.12], accentBorder: "#F5D547" },
    { kind: "clip", frames: 90, video: "manhwa/clips/c_shoot_dark.mp4", bg: "manhwa/clips/c_shoot_dark_bg.jpg", zoom: [1.04, 1.12] },
    { kind: "clip", frames: 110, video: "manhwa/clips/c_shoot_dark.mp4", bg: "manhwa/clips/c_shoot_dark_bg.jpg", zoom: [1.0, 1.0], panX: [0, 0], desaturate: true, freezeAt: 28, accentBorder: "#DC2626" },
    { kind: "clip", frames: 153, video: "manhwa/clips/c_red_eyes_dark.mp4", bg: "manhwa/clips/c_red_eyes_dark_bg.jpg", zoom: [1.03, 1.15], accentBorder: "#DC2626" },
  ],
  // s5 (465f): logo -> portal -> caída Sorawo con puntero CTA abajo a la izquierda
  5: [
    { kind: "clip", frames: 145, video: "manhwa/clips/c_logo.mp4", bg: "manhwa/clips/c_logo_bg.jpg", zoom: [1.02, 1.09], accentBorder: "#4DA6FF" },
    { kind: "clip", frames: 150, video: "manhwa/clips/c_blue_portal_2.mp4", bg: "manhwa/clips/c_blue_portal_2_bg.jpg", zoom: [1.03, 1.12] },
    { kind: "clip", frames: 170, video: "manhwa/clips/c_sorawo_fall.mp4", bg: "manhwa/clips/c_sorawo_fall_bg.jpg", zoom: [1.04, 1.15], playbackRate: 0.72, accentBorder: "#F5D547" },
  ],
};

const renderSceneShots = (shots: ShotSpec[]) => {
  let cursor = 0;
  return shots.map((shot, idx) => {
    const start = cursor;
    cursor += shot.frames;
    if (shot.kind === "clip") {
      return (
        <Sequence key={idx} from={start} durationInFrames={shot.frames}>
          <AnimeClipFrame
            videoSrc={shot.video}
            bgSrc={shot.bg}
            durationInFrames={shot.frames}
            zoom={shot.zoom}
            panX={shot.panX}
            accentBorder={shot.accentBorder}
            flashAt={shot.flashAt}
            desaturate={shot.desaturate}
            playbackRate={shot.playbackRate}
            freezeAt={shot.freezeAt}
            startFrom={shot.startFrom}
            overlayBgVideoSrc={shot.overlayBgVideo}
          />
        </Sequence>
      );
    }
    return (
      <Sequence key={idx} from={start} durationInFrames={shot.frames}>
        <ParallaxPanel
          bgSrc={shot.bg}
          fgSrc={shot.fg}
          durationInFrames={shot.frames}
          fgAnchor={shot.fgAnchor ?? "bottom"}
          fgFitWidth={shot.fgWidth}
          fgY={shot.fgY ?? 0}
          fgEntrance={shot.entrance ?? "pop"}
          bottomFade
        />
      </Sequence>
    );
  });
};

/**
 * SfxLayer calibrado con economía Tiranos Temblad (<= 1 SFX cada ~3s, cero saturación).
 */
export const SfxLayer: React.FC = () => {
  const s = SCENE_START;
  return (
    <>
      <Sequence from={s[0] + 285} durationInFrames={40}>
        <Audio src={staticFile("assets/audio/sfx/glitches/electrical_powerdown.wav")} volume={0.62} />
      </Sequence>

      <Sequence from={s[2] + 276} durationInFrames={25}>
        <Audio src={staticFile("assets/audio/sfx/ui/click2.wav")} volume={0.68} />
      </Sequence>
      <Sequence from={s[2] + 374} durationInFrames={25}>
        <Audio src={staticFile("assets/audio/sfx/ui/switch2.wav")} volume={0.65} />
      </Sequence>

      <Sequence from={s[3] + 15} durationInFrames={90}>
        <Audio src={staticFile("assets/audio/sfx/ambience/tension_riser.wav")} volume={0.45} />
      </Sequence>

      <Sequence from={s[4] + 260} durationInFrames={40}>
        <Audio src={staticFile("assets/audio/sfx/impacts/sub_impact_thud.wav")} volume={0.72} />
      </Sequence>
      <Sequence from={s[4] + 520} durationInFrames={30}>
        <Audio src={staticFile("assets/audio/sfx/glitches/electrical_powerdown.wav")} volume={0.65} />
      </Sequence>

      <Sequence from={s[5] + 215} durationInFrames={25}>
        <Audio src={staticFile("assets/audio/sfx/ui/click2.wav")} volume={0.68} />
      </Sequence>
    </>
  );
};

export const World2D: React.FC<World2DProps> = ({ muteSfx = false }) => {
  const w0 = sceneWindow(0);
  const w1 = sceneWindow(1);
  const w2 = sceneWindow(2);
  const w3 = sceneWindow(3);
  const w4 = sceneWindow(4);
  const w5 = sceneWindow(5);

  return (
    <AbsoluteFill style={{ backgroundColor: "#09090B", overflow: "hidden" }}>
      {!muteSfx && <SfxLayer />}

      <Sequence from={w0.from} durationInFrames={w0.durationInFrames}>
        {renderSceneShots(SHOTS_BY_SCENE[0])}
        <ArchivalTag kicker="EXPEDIENTE 01" title="URASEKAI PICNIC" />
      </Sequence>

      <Sequence from={w1.from} durationInFrames={w1.durationInFrames}>
        {renderSceneShots(SHOTS_BY_SCENE[1])}
        <ArchivalTag kicker="ARCHIVO" title="RUINAS Y LEYENDAS URBANAS" />
      </Sequence>

      <Sequence from={w2.from} durationInFrames={w2.durationInFrames}>
        {renderSceneShots(SHOTS_BY_SCENE[2])}
        <ArchivalTag kicker="INDICIO #1" title="SECUELAS FÍSICAS" />
        <Sequence from={276} durationInFrames={90}>
          <ForensicMagnifier videoSrc="manhwa/clips/c_hasshaku_sil.mp4" freezeAt={72} left={420} top={645} zoom={1.75} />
        </Sequence>
        <Sequence from={374} durationInFrames={172}>
          <HandDrawnRedCircle />
        </Sequence>
      </Sequence>

      <Sequence from={w3.from} durationInFrames={w3.durationInFrames}>
        {renderSceneShots(SHOTS_BY_SCENE[3])}
        <ArchivalTag kicker="INVESTIGACIÓN" title="HASSHAKU · KISARAGI" />
      </Sequence>

      <Sequence from={w4.from} durationInFrames={w4.durationInFrames}>
        {renderSceneShots(SHOTS_BY_SCENE[4])}
        <Sequence from={0} durationInFrames={523}>
          <ArchivalTag kicker="VEREDICTO" title="EXPEDIENTE ALTO RIESGO" />
        </Sequence>
        <Sequence from={260} durationInFrames={110}>
          <StampVerdictOverlay label="NO APROBADO" sublabel="EXPEDIENTE ALTO RIESGO" />
        </Sequence>
      </Sequence>

      <Sequence from={w5.from} durationInFrames={w5.durationInFrames}>
        <ImpactShake triggerFrame={2} amp={6} tau={10}>
          {renderSceneShots(SHOTS_BY_SCENE[5])}
          <ArchivalTag kicker="ANIME · 12 EPISODIOS" title="RESUMEN COMPLETO DISPONIBLE" />
          <SoftRadialGlow
            left={220}
            top={360}
            width={640}
            height={640}
            innerColor="rgba(77,166,255,0.28)"
            midColor="rgba(77,166,255,0.10)"
            opacity={0.4}
          />
          <Sequence from={215} durationInFrames={250}>
            <BottomLeftLinkPointer />
          </Sequence>
        </ImpactShake>
      </Sequence>

      <AtmosphereOverlay tint="rgba(77, 166, 255, 0.03)" vignetteOpacity={0.52} dustCount={8} />

      <Sequence from={w4.from + 523} durationInFrames={30}>
        <AbsoluteFill style={{ backgroundColor: "#09090B", zIndex: 999 }} />
      </Sequence>
    </AbsoluteFill>
  );
};

export default World2D;
