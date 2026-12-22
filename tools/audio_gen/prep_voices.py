"""Tạo 2 mẫu giọng tiếng Trung chuẩn (nữ zh_f, nam zh_m) từ audio giáo trình Boya có sẵn.

Chạy tự động hoặc thủ công qua:
  python tools/audio_gen/prep_voices.py
"""
import json
import os
import re
import subprocess
import sys
import tempfile

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.abspath(os.path.join(HERE, "..", ".."))
VOICES_DIR = os.path.join(HERE, "voices")
VOICES_JSON = os.path.join(VOICES_DIR, "voices.json")
PHAT_AM_PY = r"D:\Tho\Chinese\local_ai\phat_am\.venv\Scripts\python.exe"


def _detect_silences(audio_path: str, noise_db: str = "-32dB", min_dur: float = 0.25):
    cmd = [
        "ffmpeg", "-hide_banner", "-i", audio_path,
        "-af", f"silencedetect=noise={noise_db}:d={min_dur}",
        "-f", "null", "-"
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    starts = [float(x) for x in re.findall(r"silence_start:\s*([0-9.]+)", res.stderr)]
    ends = [float(x) for x in re.findall(r"silence_end:\s*([0-9.]+)", res.stderr)]
    return list(zip(starts, ends))


def _find_clean_window(audio_path: str, target_min_s: float, target_max_s: float, min_len: float = 6.0, max_len: float = 9.0):
    """Chọn đoạn 6–9 giây bắt đầu/kết thúc tại khoảng lặng trong [target_min_s, target_max_s]."""
    silences = _detect_silences(audio_path)
    # Điểm ranh giới an toàn là giữa mỗi khoảng lặng
    cuts = [round((s + e) / 2, 3) for s, e in silences if target_min_s <= (s + e) / 2 <= target_max_s]
    best = None
    for i, t0 in enumerate(cuts):
        for t1 in cuts[i + 1:]:
            dur = t1 - t0
            if min_len <= dur <= max_len:
                # Ưu tiên khoảng ~7.5s
                score = -abs(dur - 7.5)
                if best is None or score > best[0]:
                    best = (score, t0, t1)
    if best:
        return best[1], best[2]
    return target_min_s, min(target_max_s, target_min_s + 7.5)


def _transcribe_zh(wav_path: str) -> str:
    """Chạy FunASR paraformer-zh từ venv phat_am để lấy transcript tiếng Trung."""
    code = (
        "import logging, json, sys; logging.disable(logging.WARNING); "
        "from funasr import AutoModel; "
        "m = AutoModel(model='paraformer-zh', disable_update=True, device='cpu', hub='hf'); "
        "r = m.generate(input=sys.argv[1]); "
        "txt = (r[0].get('text','') if r else '').replace(' ', ''); "
        "print(json.dumps({'text': txt}, ensure_ascii=False))"
    )
    res = subprocess.run([PHAT_AM_PY, "-c", code, wav_path], capture_output=True, text=True, encoding="utf-8")
    if res.returncode != 0:
        raise RuntimeError(f"FunASR lỗi: {res.stderr}")
    for line in reversed(res.stdout.strip().splitlines()):
        if line.startswith("{"):
            return json.loads(line)["text"]
    raise RuntimeError(f"Không đọc được output FunASR: {res.stdout}")


def _extract_wav24k(src_mp3: str, t0: float, t1: float, out_wav: str):
    subprocess.run([
        "ffmpeg", "-y", "-loglevel", "error",
        "-ss", f"{t0:.3f}", "-to", f"{t1:.3f}", "-i", src_mp3,
        "-ac", "1", "-ar", "24000", "-af", "highpass=f=70,loudnorm=I=-18:TP=-2:LRA=9",
        out_wav
    ], check=True)


def ensure_voices(force: bool = False) -> dict:
    """Chuẩn bị voices.json cùng zh_f.wav và zh_m.wav (24kHz mono)."""
    os.makedirs(VOICES_DIR, exist_ok=True)
    if not force and os.path.exists(VOICES_JSON):
        with open(VOICES_JSON, "r", encoding="utf-8") as f:
            data = json.load(f)
        if all(os.path.exists(data[k]["wav"]) and len(data[k]["ref_text"]) >= 10 for k in ("f", "m") if k in data):
            return data

    # Nguồn chuẩn đã đo F0:
    # - 第01课 Bai Khoa.mp3 (6..30s): giọng nam (~115 Hz)
    # - 第03课 Bai Khoa.mp3 (16..44s): giọng nữ (~198-206 Hz)
    src_m = os.path.join(ROOT_DIR, "audio", "Trung cap 1", "第01课 Bai Khoa.mp3")
    src_f = os.path.join(ROOT_DIR, "audio", "Trung cap 1", "第03课 Bai Khoa.mp3")

    t0_m, t1_m = _find_clean_window(src_m, 6.0, 29.0)
    t0_f, t1_f = _find_clean_window(src_f, 16.0, 44.0)

    wav_m = os.path.join(VOICES_DIR, "zh_m.wav")
    wav_f = os.path.join(VOICES_DIR, "zh_f.wav")
    _extract_wav24k(src_m, t0_m, t1_m, wav_m)
    _extract_wav24k(src_f, t0_f, t1_f, wav_f)

    ref_m = _transcribe_zh(wav_m)
    ref_f = _transcribe_zh(wav_f)
    if len(ref_m) < 10 or len(ref_f) < 10:
        raise RuntimeError(f"Transcript mẫu giọng quá ngắn: m={ref_m!r}, f={ref_f!r}")

    data = {
        "f": {"wav": wav_f, "ref_text": ref_f, "src": "Trung cap 1/第03课 Bai Khoa.mp3", "t0": t0_f, "t1": t1_f},
        "m": {"wav": wav_m, "ref_text": ref_m, "src": "Trung cap 1/第01课 Bai Khoa.mp3", "t0": t0_m, "t1": t1_m},
    }
    with open(VOICES_JSON, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    return data


if __name__ == "__main__":
    info = ensure_voices(force="--force" in sys.argv)
    print(json.dumps(info, ensure_ascii=False, indent=2))
