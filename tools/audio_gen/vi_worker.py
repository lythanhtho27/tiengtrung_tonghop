"""Worker tổng hợp giọng tiếng Việt 100% offline bằng VieNeu-TTS (chạy trong .venv_vi)."""
import json
import os
import sys
import numpy as np
import soundfile as sf

os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

HERE = os.path.dirname(os.path.abspath(__file__))
CONFIG_PATH = os.path.join(HERE, "vi_config.json")


def _normalize_text(text: str) -> str:
    t = (text or "").strip()
    if t and t[-1] not in ".!?…":
        t += "."
    return t


def main():
    if len(sys.argv) < 2:
        print("Usage: vi_worker.py <tasks.json>", file=sys.stderr)
        sys.exit(1)

    with open(sys.argv[1], "r", encoding="utf-8") as f:
        tasks = json.load(f)

    todo = [t for t in tasks if not os.path.exists(t["out_wav"])]
    if not todo:
        print("VI TTS: tất cả đoạn tiếng Việt đã có trong cache.")
        return

    cfg = {"engine": "vieneu", "voice": "Trúc Ly"}
    if os.path.exists(CONFIG_PATH):
        with open(CONFIG_PATH, "r", encoding="utf-8") as f:
            cfg = json.load(f)

    from vieneu import Vieneu
    tts = Vieneu()
    voice_data = tts.get_preset_voice(cfg.get("voice", "Trúc Ly"))
    sr = getattr(tts, "sample_rate", 48000)

    print(f"VI TTS ({cfg.get('voice')}): đang tạo {len(todo)} đoạn...")
    for idx, item in enumerate(todo, 1):
        txt = _normalize_text(item["text"])
        audio = tts.infer(text=txt, voice=voice_data, apply_watermark=False)
        audio = np.asarray(audio, dtype=np.float32)
        if audio.ndim > 1:
            audio = np.mean(audio, axis=1)
        # Cắt khoảng lặng thừa đầu/cuối (giữ biên 40ms)
        abs_a = np.abs(audio)
        thresh = max(0.008, float(np.max(abs_a)) * 0.02) if len(abs_a) else 0.01
        nz = np.where(abs_a > thresh)[0]
        if len(nz):
            pad = int(sr * 0.04)
            s0 = max(0, int(nz[0]) - pad)
            s1 = min(len(audio), int(nz[-1]) + pad)
            audio = audio[s0:s1]
        os.makedirs(os.path.dirname(item["out_wav"]), exist_ok=True)
        sf.write(item["out_wav"], audio, sr)
        if idx % 10 == 0 or idx == len(todo):
            print(f"  VI TTS: {idx}/{len(todo)}")


if __name__ == "__main__":
    main()
