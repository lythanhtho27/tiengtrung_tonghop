"""Gom toàn bộ manifests/*.json thành nghe_tuvung/audio_data.js để chạy trực tiếp qua file://."""
import glob
import json
import os
import sys
from datetime import datetime

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.abspath(os.path.join(HERE, "..", ".."))
MANIFESTS_DIR = os.path.join(HERE, "manifests")
OUT_JS = os.path.join(ROOT_DIR, "nghe_tuvung", "audio_data.js")


def build_web_data() -> int:
    os.makedirs(os.path.dirname(OUT_JS), exist_ok=True)
    files = sorted(glob.glob(os.path.join(MANIFESTS_DIR, "*.json")))
    episodes = []
    for p in files:
        with open(p, "r", encoding="utf-8") as f:
            ep = json.load(f)
        # Chỉ đưa vào web nếu file MP3 thật sự tồn tại
        mp3_abs = os.path.join(ROOT_DIR, ep["mp3"].replace("/", os.sep))
        if os.path.exists(mp3_abs):
            episodes.append(ep)

    episodes.sort(key=lambda e: (int(e["level"]), int(e["unit"]), 0 if e["mode"] == "phanxa" else 1))
    payload = {
        "generatedAt": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "episodes": episodes,
    }
    js_body = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    with open(OUT_JS, "w", encoding="utf-8") as f:
        f.write("/* Tự động sinh bởi tools/audio_gen/build_web_data.py — không sửa tay */\n")
        f.write(f"window.NGHE_TUVUNG_DATA = {js_body};\n")
    print(f"Đã ghi {OUT_JS}: {len(episodes)} tập.")
    return len(episodes)


if __name__ == "__main__":
    build_web_data()
