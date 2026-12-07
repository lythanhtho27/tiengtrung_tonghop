"""Sinh shared/boya_tier.js: chia tầng từ vựng Boya để ôn nhẹ bớt.

- "c" cốt lõi  : từ có trong HSK 1–6 (bản 2.0, hsk_lotrinh) hoặc là khung ngữ pháp có "……" → ôn đầy đủ
- "x" mở rộng  : từ ngoài HSK 1–6 → chỉ ôn nhận diện, khoảng cách ôn giãn ×1,5
- "p" tên riêng: is_proper trong boya_data.json → không ôn
Chỉ ghi id của tầng x và p (tầng c là mặc định), gom theo bài: {"tc1_1": [3, 7, ...]}.

Chạy: python tools/build_boya_tier.py  (chạy lại khi đổi boya_data.json hoặc hsk_vocab_data.js)
"""
import io, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BOYA = os.path.join(ROOT, "boya_learning", "boya_data.json")
HSK = os.path.join(ROOT, "hsk_lotrinh", "hsk_vocab_data.js")
OUT = os.path.join(ROOT, "shared", "boya_tier.js")
HAN = re.compile(r"[㐀-鿿]")


def han_only(s):
    return "".join(ch for ch in s if HAN.match(ch))


def variants(hz):
    """Các dạng của một mục từ: "猴（子）" -> {猴子, 猴}; bỏ ghi chú biên tập, dấu *, ※."""
    hz = re.sub(r"\(编者注[^)]*\)|（编者注[^）]*）", "", hz)
    full = re.sub(r"[（(]([^）)]*)[）)]", r"\1", hz)
    short = re.sub(r"[（(][^）)]*[）)]", "", hz)
    out = set()
    for v in (full, short):
        for part in re.split(r"[/、，,]", v):
            h = han_only(part)
            if h:
                out.add(h)
    return out


def load_hsk():
    t = io.open(HSK, encoding="utf-8").read()
    t = t[t.index("= [") + 2:]
    t = t[:t.rindex("]") + 1]
    t = re.sub(r",\s*\]$", "]", t)
    words = set()
    for r in json.loads(t):
        words |= variants(r[1])
    return words


def main():
    hsk = load_hsk()
    data = json.load(io.open(BOYA, encoding="utf-8"))
    tiers = {"x": {}, "p": {}}
    cnt = {"c": 0, "x": 0, "p": 0}
    for bk in data["books"]:
        for les in bk["lessons"]:
            for w in les["words"]:
                lid, n = w["id"].rsplit("_", 1)
                hz = w.get("hz") or ""
                if w.get("is_proper"):
                    t = "p"
                elif "…" in hz or "..." in hz or (variants(hz) & hsk):
                    t = "c"
                else:
                    t = "x"
                cnt[t] += 1
                if t != "c":
                    tiers[t].setdefault(lid, []).append(int(n))
    js = ("/* Sinh tự động bởi tools/build_boya_tier.py — không sửa tay.\n"
          "   Tầng từ vựng Boya: x = ngoài HSK 1–6 (ôn nhẹ), p = tên riêng (không ôn); id không có ở đây là cốt lõi. */\n"
          "window.HOC_BOYA_TIER = " + json.dumps(tiers, ensure_ascii=False, separators=(",", ":")) + ";\n")
    io.open(OUT, "w", encoding="utf-8", newline="\n").write(js)
    print("-> %s (%d KB): cốt lõi %d · mở rộng %d · tên riêng %d"
          % (os.path.relpath(OUT, ROOT), len(js.encode("utf-8")) // 1024, cnt["c"], cnt["x"], cnt["p"]))


if __name__ == "__main__":
    main()
