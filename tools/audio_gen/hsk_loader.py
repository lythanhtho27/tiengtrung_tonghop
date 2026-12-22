"""Nạp dữ liệu từ vựng HSK 1–6 khớp 100% quy tắc chia bài của hsk_lotrinh/hsk_lotrinh.js."""
import json
import os
import re
import sys

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
HSK_VOCAB_JS = os.path.join(ROOT_DIR, "hsk_lotrinh", "hsk_vocab_data.js")
VOCAB_EXTRA_JS = os.path.join(ROOT_DIR, "shared", "vocab_extra.js")
DOC_SENTS_JS = os.path.join(ROOT_DIR, "doc_them", "doc_sents.js")

UNIT_SIZE = {1: 10, 2: 10, 3: 10, 4: 15, 5: 20, 6: 20}


def clean_hanzi(s: str) -> str:
    """Làm sạch chữ Hán giống hệt cleanHanzi() trong hsk_lotrinh.js."""
    t = re.sub(r"[（(]([^）)]*)[）)](?=[\u4e00-\u9fff])", r"\1", s)
    t = re.sub(r"\s*[（(][^）)]*[）)]\s*", "", t)
    t = re.sub(r"\s+", "", t).strip()
    return t or s


def spoken_hanzi(clean: str) -> str:
    """Chuẩn hóa chữ Hán để đọc TTS (vd '儿子/女儿' -> '儿子')."""
    if "/" in clean:
        return clean.split("/", 1)[0].strip()
    return clean


def _load_js_json(path: str, marker: str, open_ch: str, close_ch: str):
    with open(path, "r", encoding="utf-8") as f:
        text = f.read()
    idx = text.index(marker) + len(marker)
    start = text.index(open_ch, idx)
    end = text.rindex(close_ch) + 1
    body = text[start:end]
    body = re.sub(r",\s*([\]}])", r"\1", body)
    return json.loads(body)


def load_extras():
    """Đọc HOC_EXTRA (colloc, ff, sep, mw, ant) và DOC_SENTS."""
    extra = {}
    if os.path.exists(VOCAB_EXTRA_JS):
        extra = _load_js_json(VOCAB_EXTRA_JS, "window.HOC_EXTRA = ", "{", "}")
    doc_sents = {"t": [], "s": [], "w": {}}
    if os.path.exists(DOC_SENTS_JS):
        doc_sents = _load_js_json(DOC_SENTS_JS, "window.DOC_SENTS = ", "{", "}")
    return extra, doc_sents


def _pick_doc_sent(word: str, doc_sents: dict):
    """Tìm một câu ví dụ ngắn, rõ từ kho truyện doc_sents.js nếu cần bổ sung."""
    idxs = doc_sents.get("w", {}).get(word) or []
    s_list = doc_sents.get("s", [])
    best = None
    for idx in idxs:
        if 0 <= idx < len(s_list):
            zh, vi, is_series = s_list[idx]
            if not vi or len(zh) < 6 or len(zh) > 24:
                continue
            # Ưu tiên bài đọc ngắn (không phải truyện dài) và độ dài 10-18 chữ
            score = (0 if is_series else 10) - abs(len(zh) - 13)
            if best is None or score > best[0]:
                best = (score, zh, vi)
    return (best[1], best[2]) if best else ("", "")


def load_all_levels():
    """Trả về dict {level: [unit_dict, ...]} khớp hsk_lotrinh.js."""
    raw = _load_js_json(HSK_VOCAB_JS, "window.HSK_VOCAB = ", "[", "]")
    extra, doc_sents = load_extras()
    colloc_map = extra.get("colloc", {})
    ff_set = set(extra.get("ff", {}).keys()) if isinstance(extra.get("ff"), dict) else set(extra.get("ff", []))
    sep_map = extra.get("sep", {})
    mw_map = extra.get("mw", {})
    ant_map = extra.get("ant", {})

    words_by_lv = {lv: [] for lv in range(1, 7)}
    for r in raw:
        lv = int(r[0])
        hz = r[1]
        cl = clean_hanzi(hz)
        sp = spoken_hanzi(cl)
        doc_zh, doc_vi = _pick_doc_sent(sp, doc_sents)
        words_by_lv[lv].append({
            "id": f"{lv}-{hz}",
            "level": lv,
            "hz": hz,
            "clean": cl,
            "spoken": sp,
            "py": r[2],
            "vi": r[3],
            "ex": r[4] or "",
            "expy": r[5] or "",
            "exvi": r[6] or "",
            "hv": r[7] if len(r) > 7 else "",
            "collocs": colloc_map.get(sp, []) or colloc_map.get(cl, []),
            "is_ff": (sp in ff_set) or (cl in ff_set),
            "sep": sep_map.get(sp) or sep_map.get(cl),
            "mw": mw_map.get(sp) or mw_map.get(cl),
            "ant": ant_map.get(sp) or ant_map.get(cl),
            "doc_ex": doc_zh,
            "doc_exvi": doc_vi,
        })

    levels = {}
    for lv in range(1, 7):
        lst = words_by_lv[lv]
        size = UNIT_SIZE[lv]
        units = []
        for i in range(0, len(lst), size):
            units.append({
                "key": f"{lv}-{len(units)}",
                "level": lv,
                "unit_num": len(units) + 1,  # 1-indexed khớp UI "Bài N"
                "words": lst[i:i + size],
            })
        if len(units) > 1 and len(units[-1]["words"]) < size / 2:
            last = units.pop()
            units[-1]["words"].extend(last["words"])
        levels[lv] = units
    return levels


def get_unit(level: int, unit_num: int):
    """Lấy 1 bài theo (level 1..6, unit_num 1-indexed)."""
    levels = load_all_levels()
    units = levels.get(int(level), [])
    idx = int(unit_num) - 1
    if idx < 0 or idx >= len(units):
        raise ValueError(f"HSK {level} chỉ có {len(units)} bài, không có bài {unit_num}")
    return units[idx]


if __name__ == "__main__":
    lv4 = load_all_levels()[4]
    print(f"HSK 4: {len(lv4)} bài, Bài 1 có {len(lv4[0]['words'])} từ:")
    for w in lv4[0]["words"]:
        print(f"  {w['spoken']} ({w['py']}) - {w['vi']} | collocs={w['collocs'][:2]} | ff={w['is_ff']}")
