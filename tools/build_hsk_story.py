# -*- coding: utf-8 -*-
"""Sinh hsk_lotrinh/hsk_story_data.js từ truyện nhỏ viết tay cho từng bài HSK (tools/hsk_story_src/hsk*_*.json).

    python -X utf8 tools/build_hsk_story.py

Mỗi truyện dùng đủ các từ của một bài trong lộ trình HSK (quy cách ở tools/hsk_story_src/BRIEF.md).
Kết quả: window.HSK_STORIES = {"<cấp>-<số bài từ 0>": {t, tv, p: [[[zh, vi, pinyin], …], …]}}
Cần pypinyin, jieba (pinyin theo từ cho đúng thanh của chữ đa âm).
"""
import glob, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(HERE, "hsk_story_src")
OUT = os.path.join(ROOT, "hsk_lotrinh", "hsk_story_data.js")
HAN = re.compile(r"[㐀-鿿]")

sys.path.insert(0, SRC)
from check import main as check_main  # noqa: E402  (kiểm tra đủ từ, độ dài, định dạng)

# Tên riêng trong truyện: đọc đúng (tránh đa âm) và không tách khi sinh pinyin
NAMES = {"小柚": "Xiǎo Yòu", "青松": "Qīngsōng", "阿杰": "Ā Jié", "牛主编": "Niú zhǔbiān", "米可": "Mǐ Kě",
         "柳奶奶": "Liǔ nǎinai", "桃溪": "Táoxī", "鹿远山": "Lù Yuǎnshān", "远山": "Yuǎnshān",
         "秦朗": "Qín Lǎng", "苏棠": "Sū Táng", "顾先生": "Gù xiānsheng", "灰羽": "Huī Yǔ", "罗总": "Luó zǒng",
         "安安": "Ān'ān", "大山": "Dàshān", "白老师": "Bái lǎoshī", "小雨": "Xiǎo Yǔ", "阿虎": "Ā Hǔ"}


def pinyin_of(zh, jieba, lazy_pinyin, Style):
    out, buf = [], []

    def flush():
        if buf:
            out.append(" ".join(buf)); buf.clear()
    for tok in jieba.cut(zh):
        if tok in NAMES:
            buf.append(NAMES[tok]); continue
        if HAN.search(tok):
            buf.append("".join(lazy_pinyin(tok, style=Style.TONE)))
        elif tok.strip():
            flush()
            if out:
                out[-1] += tok.strip()
            else:
                out.append(tok.strip())
        # khoảng trắng bỏ qua
    flush()
    s = " ".join(out)
    s = re.sub(r"\s+([，。！？、；：”’）》,.!?;:])", r"\1", s)
    s = re.sub(r"([“‘（《])\s+", r"\1", s)
    return s


def main():
    try:
        import jieba
        from pypinyin import lazy_pinyin, Style
    except ImportError:
        sys.exit("Cần cài: pip install pypinyin jieba")
    jieba.setLogLevel(60)
    for n in NAMES:
        jieba.add_word(n)
    files = sorted(glob.glob(os.path.join(SRC, "hsk[0-9]_*.json")))
    if not files:
        sys.exit("Không có file truyện trong " + SRC)
    # kiểm tra trước, có lỗi "!!" thì vẫn build nhưng báo
    check_main(files)
    data = {}
    for f in files:
        for st in json.load(open(f, encoding="utf-8")):
            key = "%d-%d" % (st["lv"], st["unit"])
            if key in data:
                print("!! trùng bài", key, "trong", os.path.basename(f))
            paras = []
            for p in st["paras"]:
                paras.append([[s["zh"], s["vi"], pinyin_of(s["zh"], jieba, lazy_pinyin, Style)] for s in p])
            data[key] = {"t": st["title"], "tv": st.get("title_vi", ""), "p": paras}
    keys = sorted(data, key=lambda k: tuple(map(int, k.split("-"))))
    with open(OUT, "w", encoding="utf-8", newline="\n") as fo:
        fo.write("// Sinh tự động bởi tools/build_hsk_story.py từ tools/hsk_story_src/*.json — không sửa tay.\n")
        fo.write("// Truyện nhỏ cho từng bài lộ trình HSK: key \"<cấp>-<bài từ 0>\" -> {t, tv, p: [[[zh, vi, pinyin], …] đoạn, …]}\n")
        fo.write("window.HSK_STORIES = {\n")
        fo.write(",\n".join('"%s":%s' % (k, json.dumps(data[k], ensure_ascii=False, separators=(",", ":"))) for k in keys))
        fo.write("\n};\n")
    by = {}
    for k in keys:
        by.setdefault(k.split("-")[0], []).append(int(k.split("-")[1]))
    print("Đã ghi", os.path.relpath(OUT, ROOT), "·", len(keys), "truyện ·",
          ", ".join("HSK %s: %d bài" % (lv, len(v)) for lv, v in sorted(by.items())),
          "·", os.path.getsize(OUT) // 1024, "KB")


if __name__ == "__main__":
    main()
