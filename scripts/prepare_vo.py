"""Normaliza la narración, recorta el silencio y exporta duraciones + tiempos por palabra.

Lee public/audio/vo/<locucion>.mp3 + scripts/out/vo-timings.json (generados por voiceover.py)
y guarda public/audio/vo/<locucion>.wav y src/data/vo.json. Además imprime un bloque listo
para copiar a src/data/timeline.ts con validación automática de límite de duración.

Uso (en la raíz del proyecto):
    python scripts/prepare_vo.py
    python scripts/prepare_vo.py --fps 60 --pad 0.62 --max-seconds 59.0
"""

import argparse
import json
import math
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
import soundfile as sf


def clean_text_for_display(text: str) -> str:
    """Elimina etiquetas de emoción entre corchetes [tag] para visualización en subtítulos."""
    cleaned = re.sub(r"\[.*?\]", "", text).strip()
    return re.sub(r"\s+", " ", cleaned)


ROOT = Path.cwd()  # ejecutar desde la raíz del proyecto Remotion
VO = ROOT / "public" / "audio" / "vo"
TIMINGS_PATH = ROOT / "scripts" / "out" / "vo-timings.json"
OUT_JSON = ROOT / "src" / "data" / "vo.json"

SR = 48000
TARGET_RMS_DB = -17.0
FADE = 0.012


def load(path: Path) -> np.ndarray:
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
        capture_output=True,
        check=True,
    ).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def trim_bounds(x: np.ndarray) -> tuple[int, int]:
    idx = np.flatnonzero(np.abs(x) > 10 ** (-42 / 20))
    if len(idx) == 0:
        return 0, len(x)
    return max(idx[0] - int(0.015 * SR), 0), min(idx[-1] + int(0.08 * SR), len(x))


def normalize(x: np.ndarray) -> np.ndarray:
    speech = x[np.abs(x) > 10 ** (-45 / 20)]
    rms = np.sqrt(np.mean(speech**2)) if len(speech) else 1.0
    y = x * (10 ** (TARGET_RMS_DB / 20) / rms)
    peak = np.max(np.abs(y))
    return y * (0.89 / peak) if peak > 0.89 else y


def fade(x: np.ndarray) -> np.ndarray:
    n = min(int(FADE * SR), len(x) // 2)
    ramp = np.linspace(0, 1, n, dtype=np.float32)
    x[:n] *= ramp
    x[-n:] *= ramp[::-1]
    return x


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser(description="Prepara VO normalizada, vo.json y propuesta de timeline.ts.")
    p.add_argument("--fps", type=int, default=60, help="FPS del proyecto Remotion (default: 60).")
    p.add_argument("--pad", type=float, default=0.62, help="Respiro en segundos por escena sobre el fin de voz (default: 0.62).")
    p.add_argument("--max-seconds", type=float, default=59.0, help="Duración máxima objetivo en segundos (0 = sin límite).")
    args = p.parse_args()

    timings = json.loads(TIMINGS_PATH.read_text(encoding="utf-8"))
    out = {}
    keys: list[str] = []
    durations_frames: list[int] = []

    for key, line in timings["lines"].items():
        x = normalize(load(VO / f"{key}.mp3"))
        a, b = trim_bounds(x)
        y = fade(x[a:b].copy())
        sf.write(VO / f"{key}.wav", y, SR, subtype="PCM_16")
        offset = a / SR
        sec = round(len(y) / SR, 3)
        out[key] = {
            "text": clean_text_for_display(line["text"]),
            "seconds": sec,
            "words": [
                {"text": w["text"], "start": round(max(w["start"] - offset, 0), 3), "end": round(w["end"] - offset, 3)}
                for w in line["words"]
            ],
        }
        frames = math.ceil((sec + args.pad) * args.fps)
        keys.append(key)
        durations_frames.append(frames)
        print(f"{key}: {sec:.3f}s -> {frames} frames (+{frames / args.fps - sec:.2f}s pad, recortado {offset * 1000:.0f} ms)")

    vo_total = sum(v["seconds"] for v in out.values())
    total_frames = sum(durations_frames)
    total_sec = total_frames / args.fps
    print(f"total voz: {vo_total:.2f}s | timeline sugerido: {total_frames} frames ({total_sec:.2f}s @ {args.fps}fps)")

    if args.max_seconds > 0:
        if total_sec <= args.max_seconds:
            print(f"[OK] Dentro del límite ({total_sec:.2f}s <= {args.max_seconds:.1f}s)")
        else:
            excess = total_sec - args.max_seconds
            print(f"[EXCEDE {args.max_seconds:.1f}s] Sobran {excess:.2f}s ({int(math.ceil(excess * args.fps))} frames); recorta frases y regenera con --only.")

    print("\n--- Bloque sugerido para src/data/timeline.ts ---")
    print(f"export const FPS = {args.fps};")
    print(f"export const SCENE_KEYS = {json.dumps(keys)} as const;")
    print(f"export const SCENE_DURATIONS = {json.dumps(durations_frames)} as const; // TOTAL = {total_frames} ({total_sec:.2f}s)")

    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
