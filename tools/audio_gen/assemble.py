"""Pha 3: Ghép WAV, chèn khoảng nghỉ + âm báo, chuẩn hóa loudnorm, xuất MP3 + LRC + manifest."""
import json
import os
import subprocess
import sys
import tempfile
import numpy as np
import soundfile as sf
from mutagen.id3 import ID3, TIT2, TPE1, TALB, TRCK, ID3NoHeaderError

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.abspath(os.path.join(HERE, "..", ".."))
MANIFESTS_DIR = os.path.join(HERE, "manifests")
AUDIO_OUT_ROOT = os.path.join(ROOT_DIR, "audio", "hsk_nghe")
SAMPLE_RATE = 24000


def _make_chime_word(sr: int = SAMPLE_RATE) -> np.ndarray:
    dur = 0.18
    t = np.linspace(0, dur, int(sr * dur), endpoint=False, dtype=np.float32)
    env = np.minimum(t / 0.01, 1.0) * np.exp(-t * 20.0)
    wave = 0.11 * env * np.sin(2 * np.pi * 659.25 * t)
    return wave.astype(np.float32)


def _make_chime_section(sr: int = SAMPLE_RATE) -> np.ndarray:
    dur = 0.46
    n = int(sr * dur)
    t = np.linspace(0, dur, n, endpoint=False, dtype=np.float32)
    # Nốt 1: C5 (523.25 Hz)
    env1 = np.minimum(t / 0.012, 1.0) * np.exp(-t * 10.0)
    w1 = 0.12 * env1 * np.sin(2 * np.pi * 523.25 * t)
    # Nốt 2: E5 (659.25 Hz) trễ 0.13s
    t2 = np.maximum(t - 0.13, 0.0)
    mask2 = (t >= 0.13).astype(np.float32)
    env2 = mask2 * np.minimum(t2 / 0.012, 1.0) * np.exp(-t2 * 9.0)
    w2 = 0.12 * env2 * np.sin(2 * np.pi * 659.25 * t2)
    return (w1 + w2).astype(np.float32)


def _load_audio_24k(path: str) -> np.ndarray:
    data, sr = sf.read(path, dtype="float32")
    if data.ndim > 1:
        data = np.mean(data, axis=1)
    if sr != SAMPLE_RATE:
        from scipy.signal import resample_poly
        from math import gcd
        g = gcd(SAMPLE_RATE, sr)
        data = resample_poly(data, SAMPLE_RATE // g, sr // g).astype(np.float32)
    # Normalize nhẹ đầu vào từng đoạn để đồng đều giữa TTS Việt và Trung
    peak = float(np.max(np.abs(data))) if len(data) else 0.0
    if peak > 1e-4:
        rms = float(np.sqrt(np.mean(data ** 2)))
        if rms > 1e-4:
            target_rms = 0.12
            gain = min(target_rms / rms, 0.92 / peak)
            data = data * gain
    return data.astype(np.float32)


def _fmt_lrc_time(ms: int) -> str:
    ms = max(0, int(ms))
    total_cs = round(ms / 10)
    cs = total_cs % 100
    total_s = total_cs // 100
    s = total_s % 60
    m = total_s // 60
    return f"{m:02d}:{s:02d}.{cs:02d}"


def _probe_duration_ms(mp3_path: str) -> int:
    res = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", mp3_path],
        capture_output=True, text=True, check=True,
    )
    return int(round(float(res.stdout.strip()) * 1000))


def assemble_episode(script: dict, wav_map: dict) -> dict:
    """Ghép toàn bộ cues của script thành MP3 + LRC + manifest JSON."""
    os.makedirs(MANIFESTS_DIR, exist_ok=True)
    lv = int(script["level"])
    un = int(script["unit"])
    mode = script["mode"]
    ep_id = script["id"]

    out_dir = os.path.join(AUDIO_OUT_ROOT, f"hsk{lv}")
    os.makedirs(out_dir, exist_ok=True)
    mp3_name = f"{ep_id}.mp3"
    lrc_name = f"{ep_id}.lrc"
    mp3_path = os.path.join(out_dir, mp3_name)
    lrc_path = os.path.join(out_dir, lrc_name)

    chime_word = _make_chime_word()
    chime_section = _make_chime_section()

    chunks = [np.zeros(int(SAMPLE_RATE * 0.25), dtype=np.float32)]
    cur_samples = len(chunks[0])
    manifest_cues = []

    for idx, cue in enumerate(script["cues"]):
        wav_path = wav_map.get(idx)
        if not wav_path or not os.path.exists(wav_path):
            raise FileNotFoundError(f"Thiếu file WAV cho cue {idx}: {cue}")
        speech = _load_audio_24k(wav_path)
        t0_ms = int(round(cur_samples * 1000 / SAMPLE_RATE))

        chunks.append(speech)
        cur_samples += len(speech)

        pause_ms = int(cue.get("pause_ms", 500))
        if pause_ms > 0:
            sil = np.zeros(int(SAMPLE_RATE * pause_ms / 1000.0), dtype=np.float32)
            chunks.append(sil)
            cur_samples += len(sil)

        chime = cue.get("chime")
        if chime == "word":
            chunks.append(chime_word)
            cur_samples += len(chime_word)
            tail = np.zeros(int(SAMPLE_RATE * 0.35), dtype=np.float32)
            chunks.append(tail)
            cur_samples += len(tail)
        elif chime == "section":
            chunks.append(chime_section)
            cur_samples += len(chime_section)
            tail = np.zeros(int(SAMPLE_RATE * 0.45), dtype=np.float32)
            chunks.append(tail)
            cur_samples += len(tail)

        t1_ms = int(round(cur_samples * 1000 / SAMPLE_RATE))
        manifest_cues.append({
            "t0": t0_ms,
            "t1": t1_ms,
            "sec": cue.get("sec", ""),
            "kind": cue.get("kind", ""),
            "spk": cue.get("spk", ""),
            "lang": cue.get("lang", ""),
            "w": cue.get("w", ""),
            "zh": cue.get("zh", ""),
            "py": cue.get("py", ""),
            "vi": cue.get("vi", ""),
        })

    tail_end = np.zeros(int(SAMPLE_RATE * 0.4), dtype=np.float32)
    chunks.append(tail_end)
    combined = np.concatenate(chunks)

    fd, tmp_wav = tempfile.mkstemp(suffix=".wav")
    os.close(fd)
    try:
        sf.write(tmp_wav, combined, SAMPLE_RATE)
        subprocess.run([
            "ffmpeg", "-y", "-loglevel", "error",
            "-i", tmp_wav,
            "-af", "loudnorm=I=-16:TP=-1.5:LRA=11",
            "-c:a", "libmp3lame", "-b:a", "128k", "-ar", str(SAMPLE_RATE), "-ac", "1",
            mp3_path,
        ], check=True)
    finally:
        if os.path.exists(tmp_wav):
            os.remove(tmp_wav)

    # Gắn ID3 tags chuẩn UTF-8
    try:
        tags = ID3(mp3_path)
    except ID3NoHeaderError:
        tags = ID3()
    tags.add(TIT2(encoding=3, text=script["title"]))
    tags.add(TPE1(encoding=3, text="HSK Local AI"))
    tags.add(TALB(encoding=3, text=f"HSK {lv} · Nghe từ vựng"))
    tags.add(TRCK(encoding=3, text=str(un)))
    tags.save(mp3_path)

    duration_ms = _probe_duration_ms(mp3_path)

    # Xuất file .lrc đồng bộ thời gian
    lrc_lines = [
        f"[ti:{script['title']}]",
        "[ar:HSK Local AI]",
        f"[al:HSK {lv} · Nghe từ vựng]",
        "",
    ]
    for c in manifest_cues:
        ts = _fmt_lrc_time(c["t0"])
        if c["zh"] and c["vi"]:
            txt = f"{c['zh']} ({c['py']}) — {c['vi']}" if c["py"] else f"{c['zh']} — {c['vi']}"
        elif c["zh"]:
            txt = f"{c['zh']} ({c['py']})" if c["py"] else c["zh"]
        else:
            txt = c["vi"]
        lrc_lines.append(f"[{ts}] {txt}")

    with open(lrc_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lrc_lines) + "\n")

    rel_mp3 = f"audio/hsk_nghe/hsk{lv}/{mp3_name}"
    rel_lrc = f"audio/hsk_nghe/hsk{lv}/{lrc_name}"
    manifest = {
        "id": ep_id,
        "level": lv,
        "unit": un,
        "mode": mode,
        "title": script["title"],
        "scene_vi": script.get("scene_vi", ""),
        "mp3": rel_mp3,
        "lrc": rel_lrc,
        "duration_ms": duration_ms,
        "words": script["words"],
        "cues": manifest_cues,
    }
    manifest_path = os.path.join(MANIFESTS_DIR, f"{ep_id}.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    return manifest
