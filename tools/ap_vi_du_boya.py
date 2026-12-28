# -*- coding: utf-8 -*-
"""
Chèn câu ví dụ đã soạn vào từ vựng Boya (boya_learning/boya_data.json + .js).

Nguồn (sửa ở đây, đừng sửa thẳng boya_data):
  tools/ra_vi_du/boya_vi_du.tsv   id, từ, câu mới, bản dịch
  tools/ra_vi_du/boya_sua.json    {id: {"xoa": [ví dụ cũ bị hỏng], "thay": {ví dụ cũ: ví dụ đã sửa}, "hz"/"py"/"type"/"mean": giá trị đúng}}
Kết quả ở mỗi từ: examples[0] = câu mới (từ được thay bằng ～), ex_py = pinyin, ex_vi = bản dịch; ví dụ gốc của sách nằm sau.
Chạy lại nhiều lần vẫn ra như nhau. tools/scratch/merge_all_books.py tự gọi script này sau khi ghép sách.

Chạy:  python -X utf8 tools/ap_vi_du_boya.py   (cần pypinyin, jieba), rồi chạy lại build_dict, build_luyen_tap, build_boya_tier, build_vocab_extra, build_doc_them.
"""
import json, os, re
import jieba
from pypinyin import pinyin, Style
jieba.setLogLevel(60)

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(HERE, "ra_vi_du")
DATA = os.path.join(ROOT, "boya_learning", "boya_data")
HAN = re.compile(r"[㐀-鿿]")


def clean_hz(s):           # giống cleanHz() trong boya_learning.js
    return re.sub(r"[（(][^）)]*[）)]", "", re.sub(r"[*＊※]", "", s or "")).strip()


def tach(zh, tu=""):
    """Tách từ, giữ nguyên từ đang học thành một mảnh nếu jieba không cắt ngang nó."""
    if tu and len(tu) > 1 and tu in zh:
        out = []
        for i, part in enumerate(zh.split(tu)):
            if i:
                out.append(tu)
            out += [t for t in jieba.cut(part) if t]
        return out
    return list(jieba.cut(zh))


def cau_pinyin(zh, tu="", py=""):
    """Pinyin cả câu, viết liền theo từ; từ đang học dùng pinyin của mục từ."""
    toks, out = tach(zh, tu), []
    py = re.sub(r"[\s\-·]+", "", py.lower()) if re.fullmatch(r"[a-zA-Züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ\s\-·'’]+", py or "") else ""
    # pypinyin đọc cả câu để chọn âm cho chữ đa âm
    pys = [p[0] for p in pinyin([t for t in toks], style=Style.TONE, errors=lambda x: list(x))]
    k = 0
    for t in toks:
        n = len(t)
        seg = pys[k:k + n]
        k += n
        if not HAN.search(t):
            out.append(t.strip())
        elif t == tu and py:
            out.append(py)
        else:
            s = ""
            for x in seg:
                s += ("'" if s and re.match(r"[aāáǎàoōóǒòeēéěè]", x) else "") + x
            out.append(s)
    s = " ".join(x for x in out if x)
    s = re.sub(r"\s*([，。！？；：、])\s*", lambda m: {"，": ", ", "。": ". ", "！": "! ", "？": "? ", "；": "; ", "：": ": ", "、": ", "}[m.group(1)], s)
    s = re.sub(r"\s*([”’）》…])", r"\1", s)
    s = re.sub(r"([“‘（《])\s*", r"\1", s)
    s = re.sub(r"\s+", " ", s).strip()
    s = re.sub(r"(^[“‘《]?|[.!?]”?\s+[“‘]?|: [“‘])(\w)", lambda m: m.group(1) + m.group(2).upper(), s)
    return s


def dau_nga(zh, tu):
    """Thay từ đang học bằng ～ (để làm câu điền từ); không chắc thì để nguyên câu."""
    if not tu or tu not in zh or "～" in tu:
        return zh
    if len(tu) > 1:
        return zh.replace(tu, "～")
    toks = list(jieba.cut(zh))
    if tu in toks:
        return "".join("～" if t == tu else t for t in toks)
    return zh.replace(tu, "～") if zh.count(tu) == 1 else zh


def main():
    data = json.load(open(DATA + ".json", encoding="utf-8"))
    moi = {}
    for i, line in enumerate(open(os.path.join(SRC, "boya_vi_du.tsv"), encoding="utf-8")):
        c = line.rstrip("\n").split("\t")
        if i and len(c) == 4:
            moi[c[0]] = c[1:]
    sua = json.load(open(os.path.join(SRC, "boya_sua.json"), encoding="utf-8"))
    dung, n_xoa, n_thay, n_tu = set(), 0, 0, 0
    for b in data["books"]:
        for l in b["lessons"]:
            for w in l.get("words", []):
                ex = list(w.get("examples") or [])
                if w.pop("ex_vi", None) is not None:      # đã chèn ở lần chạy trước: gỡ ra làm lại
                    ex = ex[1:]
                    w.pop("ex_py", None)
                f = sua.get(w["id"], {})
                thay, xoa = f.get("thay", {}), set(f.get("xoa", []))
                n_xoa += sum(e in xoa for e in ex)
                n_thay += sum(e in thay for e in ex)
                ex = [thay.get(e, e) for e in ex if e not in xoa]
                for k in ("hz", "py", "type", "mean"):
                    if k in f:
                        w[k] = f[k]
                        n_tu += 1
                m = moi.get(w["id"])
                if m:
                    tu = clean_hz(w["hz"])
                    ex = [dau_nga(m[1], tu)] + ex
                    w["ex_py"], w["ex_vi"] = cau_pinyin(m[1], tu, w.get("py", "")), m[2]
                    dung.add(w["id"])
                w["examples"] = ex
    thieu = (set(moi) - dung) | {i for i in sua if not any(True for b in data["books"] for l in b["lessons"] for w in l["words"] if w["id"] == i)}
    if thieu:
        raise SystemExit("Không thấy id: " + ", ".join(sorted(thieu)[:20]))
    with open(DATA + ".json", "w", encoding="utf-8", newline="\n") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    with open(DATA + ".js", "w", encoding="utf-8", newline="\n") as f:
        f.write("window.BOYA_DATA = ")
        json.dump(data, f, ensure_ascii=False)
        f.write(";\n")
    print(f"Boya: {len(dung)} câu mới; lần này xóa {n_xoa}, thay {n_thay} ví dụ cũ; {n_tu} chỗ sửa từ/pinyin/nghĩa")


if __name__ == "__main__":
    main()
