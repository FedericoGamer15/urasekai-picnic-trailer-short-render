#!/usr/bin/env python3
"""
preflight_check.py
Auditoría rápida pre-push (<1s) para evitar errores en GitHub Actions o límites de YouTube Shorts.

Verifica 7 invariantes:
  1. Todas las rutas `manhwa/...`, `assets/...` y `audio/...` referenciadas en `src/` existen en `public/`.
  2. Todas las claves `SCENE_KEYS` de `src/data/timeline.ts` tienen `<key>.wav` no vacío y entrada en `vo.json`,
     con `SCENE_DURATIONS[i] >= ceil((vo[key].seconds + 0.50) * FPS)`.
  3. `public/audio/music.wav` existe y su duración coincide con `TOTAL_FRAMES / FPS` (±0.50s).
  4. `TOTAL_FRAMES` en `src/data/timeline.ts` coincide exactamente con `.github/workflows/render.yml`.
  5. Si `--max-seconds > 0`, `TOTAL_FRAMES / FPS <= max_seconds` (ej. 59.0s para YouTube Shorts).
  6. Existen `package-lock.json`, `World2DAudio` en `src/Root.tsx` y `-ac 2` en `scripts/loudnorm.py`.
  7. Si es un repo git, no hay `public/audio/vo/*.mp3` ni `node_modules/` rastreados.

Uso:
    python scripts/preflight_check.py --project-dir . --max-seconds 59.0
"""

from __future__ import annotations

import argparse
import json
import math
import re
import subprocess
import sys
import wave
from pathlib import Path


def _wav_duration(path: Path) -> float:
    with wave.open(str(path), "rb") as w:
        return w.getnframes() / max(1, w.getframerate())


def _parse_timeline(timeline_path: Path) -> tuple[int, list[str], list[int]]:
    text = timeline_path.read_text(encoding="utf-8")
    fps_m = re.search(r"export\s+const\s+FPS\s*=\s*(\d+)", text)
    keys_m = re.search(r"export\s+const\s+SCENE_KEYS\s*=\s*\[([^\]]+)\]", text, re.S)
    durs_m = re.search(r"export\s+const\s+SCENE_DURATIONS\s*=\s*\[([^\]]+)\]", text, re.S)
    if not (fps_m and keys_m and durs_m):
        raise ValueError("No se pudieron leer FPS, SCENE_KEYS o SCENE_DURATIONS en src/data/timeline.ts")
    fps = int(fps_m.group(1))
    keys = re.findall(r'["\']([^"\']+)["\']', keys_m.group(1))
    durs = [int(n) for n in re.findall(r"\d+", durs_m.group(1))]
    if len(keys) != len(durs):
        raise ValueError(f"SCENE_KEYS ({len(keys)}) y SCENE_DURATIONS ({len(durs)}) tienen distinta longitud")
    return fps, keys, durs


def run_checks(project_dir: Path, max_seconds: float) -> list[str]:
    failures: list[str] = []
    pub = project_dir / "public"
    src_dir = project_dir / "src"

    # 1. Referencias estáticas en src/
    static_refs: set[str] = set()
    for tsx in src_dir.rglob("*.ts*"):
        txt = tsx.read_text(encoding="utf-8")
        for m in re.finditer(r'["\'](manhwa/[^"\']+|assets/[^"\']+|audio/[^"\']+)["\']', txt):
            rel = m.group(1)
            if "${" not in rel:
                static_refs.add(rel)
    missing_assets = sorted(r for r in static_refs if not (pub / r).exists())
    if missing_assets:
        failures.append(f"Faltan {len(missing_assets)} assets en public/: {missing_assets[:8]}")
    else:
        print(f"[OK] 1. {len(static_refs)} referencias estáticas de src/ presentes en public/")

    # 2. Timeline + VO sin solapamientos
    fps, scene_keys, scene_durs = _parse_timeline(src_dir / "data" / "timeline.ts")
    total_frames = sum(scene_durs)
    total_sec = total_frames / fps
    vo_data = json.loads((src_dir / "data" / "vo.json").read_text(encoding="utf-8"))
    vo_issues = []
    for key, dur_frames in zip(scene_keys, scene_durs):
        wav = pub / "audio" / "vo" / f"{key}.wav"
        if not wav.exists() or wav.stat().st_size < 1024:
            vo_issues.append(f"{key}.wav ausente o vacío")
            continue
        vo_sec = float((vo_data.get(key) or {}).get("seconds") or 0)
        if vo_sec <= 0:
            vo_issues.append(f"{key} sin seconds en vo.json")
            continue
        min_frames = math.ceil((vo_sec + 0.50) * fps)
        if dur_frames < min_frames:
            vo_issues.append(f"{key}: {dur_frames}f < mínimo {min_frames}f ({vo_sec:.2f}s + 0.50s)")
    if vo_issues:
        failures.append("Problemas VO/timeline: " + "; ".join(vo_issues))
    else:
        print(f"[OK] 2. {len(scene_keys)} escenas VO validadas sin solapamientos")

    # 3. Duración music.wav
    music_wav = pub / "audio" / "music.wav"
    if not music_wav.exists() or music_wav.stat().st_size < 4096:
        failures.append("Falta public/audio/music.wav o está vacío")
    else:
        mdur = _wav_duration(music_wav)
        if abs(mdur - total_sec) > 0.50:
            failures.append(f"music.wav dura {mdur:.2f}s vs timeline {total_sec:.2f}s (diferencia > 0.50s)")
        else:
            print(f"[OK] 3. music.wav sincronizado ({mdur:.2f}s vs {total_sec:.2f}s)")

    # 4. Sincronía TOTAL_FRAMES con render.yml
    yml_path = project_dir / ".github" / "workflows" / "render.yml"
    yml_text = yml_path.read_text(encoding="utf-8") if yml_path.exists() else ""
    yml_m = re.search(r'TOTAL_FRAMES:\s*"?(\d+)"?', yml_text)
    if not yml_m:
        failures.append("No se encontró TOTAL_FRAMES en .github/workflows/render.yml")
    elif int(yml_m.group(1)) != total_frames:
        failures.append(f"TOTAL_FRAMES desincronizado: timeline.ts={total_frames} vs render.yml={yml_m.group(1)}")
    else:
        print(f"[OK] 4. TOTAL_FRAMES sincronizado ({total_frames} frames)")

    # 5. Límite YouTube Shorts / duración máxima
    if max_seconds > 0:
        if total_sec > max_seconds:
            failures.append(f"Duración {total_sec:.2f}s excede límite --max-seconds {max_seconds:.1f}s")
        else:
            print(f"[OK] 5. Duración {total_sec:.2f}s dentro del límite <= {max_seconds:.1f}s")

    # 6. Lockfile, World2DAudio, loudnorm estéreo, sin pip install en CI
    infra_issues = []
    if not (project_dir / "package-lock.json").exists():
        infra_issues.append("falta package-lock.json (npm ci fallará en CI)")
    root_tsx = (src_dir / "Root.tsx").read_text(encoding="utf-8")
    if "World2DAudio" not in root_tsx:
        infra_issues.append("falta composición World2DAudio en src/Root.tsx")
    loudnorm_py = (project_dir / "scripts" / "loudnorm.py").read_text(encoding="utf-8")
    if '"-ac", "2"' not in loudnorm_py and '"-ac","2"' not in loudnorm_py:
        infra_issues.append("falta '-ac', '2' en scripts/loudnorm.py")
    if "pip install" in yml_text:
        infra_issues.append("render.yml aún contiene 'pip install' (riesgo PEP 668 en Ubuntu 24.04)")
    if infra_issues:
        failures.append("Infraestructura CI: " + "; ".join(infra_issues))
    else:
        print("[OK] 6. package-lock.json, World2DAudio, loudnorm estéreo y render.yml listos")

    # 7. Verificación git (sin *.mp3 ni node_modules rastreados)
    if (project_dir / ".git").exists():
        tracked = subprocess.check_output(["git", "-C", str(project_dir), "ls-files"], text=True).splitlines()
        bad = [f for f in tracked if f.endswith(".mp3") or f.startswith("node_modules/")]
        if bad:
            failures.append(f"Archivos indebidos rastreados en git: {bad[:5]}")
        else:
            print(f"[OK] 7. Git limpio ({len(tracked)} archivos rastreados, cero .mp3 o node_modules)")

    return failures


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser(description="Auditoría rápida pre-push para proyectos Manhwa Video Studio.")
    p.add_argument("--project-dir", default=".", help="Carpeta del proyecto Remotion (default: .).")
    p.add_argument("--max-seconds", type=float, default=59.0, help="Límite máximo en segundos (0 = sin límite; default: 59.0).")
    args = p.parse_args()

    proj = Path(args.project_dir).resolve()
    failures = run_checks(proj, args.max_seconds)
    if failures:
        print("\n[FAIL] Auditoría preflight falló:")
        for f in failures:
            print(f"  - {f}")
        raise SystemExit(1)
    print("\n[READY] Todas las verificaciones pre-push pasaron.")


if __name__ == "__main__":
    main()
