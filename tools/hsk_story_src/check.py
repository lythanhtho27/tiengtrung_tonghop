# -*- coding: utf-8 -*-
"""Kiểm tra file truyện nhỏ HSK (quy cách ở BRIEF.md).

    python -X utf8 tools/hsk_story_src/check.py tools/hsk_story_src/hsk4_a.json [...]

Dòng bắt đầu bằng "!!" là lỗi phải sửa (thiếu từ của bài, sai độ dài, sai định dạng).
Dòng "~ ngoài cấp" chỉ là cảnh báo: từ có thể vượt cấp (jieba tách từ nên có thể báo nhầm).
"""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
LEN = {1: (50, 110), 2: (70, 130), 3: (100, 170), 4: (140, 220), 5: (200, 300), 6: (260, 380)}
CAST = ["小柚", "青松", "阿杰", "牛主编", "米可", "柳奶奶", "桃溪镇", "桃溪", "桃溪晚报", "柳家茶馆", "鹿远山", "桃溪往事",
        "秦朗", "苏棠", "顾先生", "灰羽", "罗总", "春江图", "桃溪剧院", "江城",            # HSK 6 (BRIEF_HSK6.md)
        "安安", "大山", "白老师", "小雨", "阿虎"]                                               # HSK 1–3 (BRIEF_HSK1_3.md)
HAN = re.compile(r"[㐀-鿿]")


def clean(h):
    t = re.sub(r"[（(]([^）)]*)[）)](?=[一-鿿])", r"\1", h)
    t = re.sub(r"\s*[（(][^）)]*[）)]\s*", "", t)
    return re.sub(r"\s+", "", t).strip() or h


def hsk_rows():
    s = open(os.path.join(ROOT, "hsk_lotrinh", "hsk_vocab_data.js"), encoding="utf-8").read()
    a = s[s.index("window.HSK_VOCAB = ") + len("window.HSK_VOCAB = "):].strip().rstrip(";")
    return json.loads(re.sub(r",\s*\]\s*$", "]", a))


def allowed_set(rows, lv):
    out = set(CAST)
    for r in rows:
        if r[0] <= lv:
            for p in re.split(r"[/／|、，,]", clean(r[1])):
                if p:
                    out.add(p)
    return out


def splittable(w, ok):
    """w ghép được từ các từ trong ok (mỗi phần ≥ 1 chữ có trong ok)?"""
    n = len(w)
    can = [True] + [False] * n
    for i in range(1, n + 1):
        for j in range(max(0, i - 4), i):
            if can[j] and w[j:i] in ok:
                can[i] = True
                break
    return can[n]


def main(files):
    try:
        import jieba
        jieba.setLogLevel(60)
        for w in CAST:
            jieba.add_word(w)
    except ImportError:
        jieba = None
        print("(không có jieba: bỏ qua kiểm tra từ ngoài cấp)")
    rows = hsk_rows()
    units = {lv: json.load(open(os.path.join(HERE, f"units_hsk{lv}.json"), encoding="utf-8")) for lv in LEN}
    allowed = {lv: allowed_set(rows, lv) for lv in LEN}
    errs = 0
    for f in files:
        try:
            data = json.load(open(f, encoding="utf-8"))
        except Exception as e:
            print(f"!! {f}: JSON lỗi: {e}")
            errs += 1
            continue
        print(f"== {f}: {len(data)} truyện")
        for st in data:
            lv, u = st.get("lv"), st.get("unit")
            tag = f"HSK{lv} bài {u}"
            if lv not in units or not isinstance(u, int) or not (0 <= u < len(units[lv])):
                print(f"!! {tag}: lv/unit không hợp lệ"); errs += 1; continue
            if not st.get("title") or not st.get("title_vi"):
                print(f"!! {tag}: thiếu title/title_vi"); errs += 1
            paras = st.get("paras")
            if not isinstance(paras, list) or not (2 <= len(paras) <= 6):
                print(f"!! {tag}: paras phải là mảng 2–6 đoạn"); errs += 1; continue
            text = ""
            bad = False
            for p in paras:
                if not isinstance(p, list) or not p:
                    bad = True; continue
                for x in p:
                    if not isinstance(x, dict) or not x.get("zh") or not x.get("vi"):
                        bad = True; continue
                    text += x["zh"]
            if bad:
                print(f"!! {tag}: mỗi đoạn là mảng câu {{zh, vi}} (đều không rỗng)"); errs += 1
            n = len(HAN.findall(text))
            lo, hi = LEN[lv]
            words = [w["hz"] for w in units[lv][u]["words"]]
            miss = [w for w in words if not any(p in text for p in w.split("/"))]
            line = f"   {tag} «{st.get('title','')}» {n} chữ"
            if miss:
                print(f"!! {tag}: thiếu từ của bài: {' '.join(miss)}"); errs += 1
            if not (lo <= n <= hi):
                print(f"!! {tag}: độ dài {n} chữ Hán, cần {lo}–{hi}"); errs += 1
            if jieba:
                ok = allowed[lv] | set(words)
                beyond = []
                for w in jieba.lcut(text):
                    # bỏ qua từ 1 chữ (danh sách HSK hay chỉ có dạng ghép, báo nhầm nhiều) và số thứ tự 第…
                    if len(w) < 2 or not HAN.search(w) or w in ok or re.match(r"^第[一二三四五六七八九十百几]", w) or splittable(w, ok):
                        continue
                    if w not in beyond:
                        beyond.append(w)
                if beyond:
                    line += f"  ~ ngoài cấp: {' '.join(beyond[:12])}"
            print(line)
    print("Xong." if not errs else f"Còn {errs} lỗi !!")
    return errs


if __name__ == "__main__":
    sys.exit(1 if main(sys.argv[1:]) else 0)
