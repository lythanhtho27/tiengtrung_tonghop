"""Gắn tranh minh họa bài khóa Boya vào web.

    python tools/comics/build_boya_art.py

- Kịch bản: tools/comics/panels_boya_<quyển>.json, mỗi "chương" là một phần bài khóa, khóa "<lesson_id>_r<chỉ số phần>"
  (ví dụ "tc1_bai1_r0"); mỗi khung {n, paras, tag, prompt}. `paras` là chỉ số đoạn = thứ tự các <span class="block">
  không rỗng trong chinese_html (giống parseBoyaReading của Đọc thêm).
- Vẽ: python tools/comics/gen_comics.py boya_tc1 --sd --width 960 --height 544 → tools/comics/raw/boya_tc1/<khóa>_p<n>.png
- Script này đổi ảnh sang WebP rộng 960px vào boya_learning/art/<quyển>/ và ghi lại boya_learning/boya_art.js
  (window.BOYA_ART = {lesson_id: {chỉ số phần: {chỉ số đoạn: {src, tag, pos, zoom, first}}}}, src tính từ boya_learning/).
  Đoạn thứ 2+ của cùng một khung dùng lại ảnh với góc cắt khác; `first` = đoạn đầu của khung (chỉ đoạn này hiện tranh ở Boya Learning).
"""
import glob
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_comics import CROPS, convert  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
WEB = os.path.join(ROOT, "boya_learning")
DATA_JS = os.path.join(WEB, "boya_art.js")


def main():
    art, n_img, n_new, missing = {}, 0, 0, []
    for path in sorted(glob.glob(os.path.join(HERE, "panels_boya_*.json"))):
        series = os.path.basename(path)[len("panels_"):-len(".json")]   # boya_tc1
        book = series[len("boya_"):]
        panels = json.load(open(path, encoding="utf-8"))
        raw = os.path.join(HERE, "raw", series)
        out = os.path.join(WEB, "art", book)
        os.makedirs(out, exist_ok=True)
        for key, lst in panels["chapters"].items():
            m = re.match(r"^(.+)_r(\d+)$", key)
            lid, ri = m.group(1), m.group(2)
            for pn in lst:
                name = "%s_p%d" % (key, pn["n"])
                src = next((os.path.join(raw, name + e) for e in (".png", ".jpg", ".jpeg", ".webp")
                            if os.path.exists(os.path.join(raw, name + e))), None)
                if not src:
                    missing.append(name)
                    continue
                if convert(src, os.path.join(out, name + ".webp")):
                    n_new += 1
                n_img += 1
                rel = "art/%s/%s.webp" % (book, name)
                for k, p in enumerate(pn["paras"]):
                    pos, zoom = CROPS[min(k, len(CROPS) - 1)]
                    art.setdefault(lid, {}).setdefault(ri, {})[str(p)] = {
                        "src": rel, "tag": pn["tag"], "pos": pos, "zoom": zoom, "first": k == 0}
    with open(DATA_JS, "w", encoding="utf-8", newline="\n") as f:
        f.write("/* SINH TỰ ĐỘNG bởi tools/comics/build_boya_art.py — không sửa tay. Tranh minh họa bài khóa Boya. */\n")
        f.write("window.BOYA_ART = " + json.dumps(art, ensure_ascii=False, separators=(",", ":")) + ";\n")
    size = sum(os.path.getsize(p) for p in glob.glob(os.path.join(WEB, "art", "*", "*.webp"))) / 1048576
    print("Boya: %d tranh (%d mới đổi) cho %d bài, thiếu ảnh %d khung, thư mục art %.1f MB"
          % (n_img, n_new, len(art), len(missing), size))
    if missing:
        print("  thiếu:", " ".join(missing[:30]) + (" …" if len(missing) > 30 else ""))


if __name__ == "__main__":
    main()
