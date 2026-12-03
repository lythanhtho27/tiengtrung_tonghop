"""Sinh ngu_phap/np_data.js từ tools/ngu_phap_src/np_*.json (bài tập ngữ pháp viết tay).

Cách dùng (từ thư mục gốc):
    python -X utf8 tools/build_ngu_phap.py                  # kiểm tra mọi file rồi sinh np_data.js
    python -X utf8 tools/build_ngu_phap.py --check FILE...  # chỉ kiểm tra các file chỉ định
Cần pypinyin + jieba để tính pinyin (khi --check thì không cần).
Quy cách viết: tools/ngu_phap_src/BRIEF.md
"""
import glob, io, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "tools", "ngu_phap_src")
OUT = os.path.join(ROOT, "ngu_phap", "np_data.js")

# Thứ tự nhóm hiển thị trên trang
CATS = ["Trợ từ & thời thể", "Bổ ngữ", "Câu đặc biệt", "So sánh", "Giới từ & trật tự từ",
        "Câu hỏi", "Động từ năng nguyện", "Số từ & lượng từ", "Phó từ", "Câu phức & liên từ",
        "Cấu trúc cố định", "Khác"]
TYPES = ("choose", "order", "pos", "error", "trans")
MIN_T = {"choose": 3, "order": 2, "pos": 2, "error": 1, "trans": 1}
LATIN = re.compile(r"[A-Za-z]")
BLANK = "＿＿"


def zh_ok(s):
    return isinstance(s, str) and s.strip() and not LATIN.search(s)


def fill_choose(q, opt):
    n = q.count(BLANK)
    if n == 1:
        return q.replace(BLANK, opt.replace("…", ""), 1)
    a, _, b = opt.partition("…")
    return q.replace(BLANK, a, 1).replace(BLANK, b, 1)


def full_of(e):
    t = e["t"]
    if t == "choose":
        return fill_choose(e["q"], e["opts"][e["a"]])
    if t in ("order", "trans"):
        return "".join(e["parts"])
    if t == "pos":
        q = e["q"]
        for k, m in enumerate("ABCD"):
            q = q.replace("{%s}" % m, e["word"] if k == e["a"] else "")
        return q
    if t == "error":
        return e["fix"]
    return ""


def check_point(p, where, errs, ids):
    def bad(msg):
        errs.append("%s [%s]: %s" % (where, p.get("id", "?"), msg))
    for f in ("id", "level", "cat", "title", "pattern", "explain", "points", "mistakes", "examples", "ex"):
        if f not in p:
            bad("thiếu trường " + f)
    if errs and errs[-1].endswith("ex"):
        return
    if not re.fullmatch(r"[a-z0-9-]+", str(p.get("id", ""))):
        bad("id chỉ dùng a-z 0-9 -")
    if p.get("id") in ids:
        bad("id trùng")
    ids.add(p.get("id"))
    if p.get("level") not in (3, 4, 5, 6):
        bad("level phải là 3/4/5/6")
    if p.get("cat") not in CATS:
        bad("cat không thuộc danh sách: " + str(p.get("cat")))
    for m in p.get("mistakes", []):
        if not (zh_ok(m.get("wrong")) and zh_ok(m.get("right")) and m.get("why")):
            bad("mistakes thiếu wrong/right/why hoặc có chữ Latin")
    for x in p.get("examples", []):
        if not (zh_ok(x.get("zh")) and x.get("vi")):
            bad("examples thiếu zh/vi")
    ex = p.get("ex", [])
    if len(ex) < 8:
        bad("cần ≥ 8 bài tập (hiện %d)" % len(ex))
    cnt = {t: 0 for t in TYPES}
    seen = set()
    for i, e in enumerate(ex):
        w = "ex[%d] %s" % (i, e.get("t"))
        t = e.get("t")
        if t not in TYPES:
            bad(w + ": dạng không hợp lệ"); continue
        cnt[t] += 1
        if not e.get("vi") or not e.get("why"):
            bad(w + ": thiếu vi hoặc why")
        try:
            if t == "choose":
                q, o, a = e["q"], e["opts"], e["a"]
                if q.count(BLANK) not in (1, 2): bad(w + ": q cần 1 hoặc 2 chỗ trống ＿＿")
                if not (3 <= len(o) <= 4): bad(w + ": cần 3–4 phương án")
                if not (0 <= a < len(o)): bad(w + ": a ngoài phạm vi")
                if len(set(o)) != len(o): bad(w + ": phương án trùng")
                if q.count(BLANK) == 2 and not all("…" in x for x in o): bad(w + ": 2 chỗ trống thì phương án dạng A…B")
                if not zh_ok(q.replace(BLANK, "")) or not all(zh_ok(x) for x in o): bad(w + ": chữ Latin trong câu")
            elif t in ("order", "trans"):
                ps = e["parts"]
                if not (3 <= len(ps) <= 8): bad(w + ": cần 3–8 mảnh")
                if not all(zh_ok(x) for x in ps): bad(w + ": mảnh rỗng hoặc có chữ Latin")
                if len(set(ps)) != len(ps): bad(w + ": mảnh trùng nhau")
                if t == "trans":
                    xs = e.get("extra", [])
                    if not (1 <= len(xs) <= 3): bad(w + ": trans cần 1–3 mảnh nhiễu (extra)")
                    if any(x in ps for x in xs): bad(w + ": mảnh nhiễu trùng mảnh đúng")
                for alt in e.get("alt", []):
                    if sorted(alt) != sorted("".join(ps)): bad(w + ": alt phải dùng đúng các mảnh: " + alt)
            elif t == "pos":
                q = e["q"]
                if [m for m in re.findall(r"\{([A-Z])\}", q)] != list("ABCD"): bad(w + ": q cần đủ {A}{B}{C}{D} theo thứ tự")
                if not (0 <= e["a"] <= 3): bad(w + ": a phải 0–3")
                if not zh_ok(e["word"]) or not zh_ok(re.sub(r"\{[A-D]\}", "", q)): bad(w + ": chữ Latin")
            elif t == "error":
                o, a = e["opts"], e["a"]
                if not (3 <= len(o) <= 4): bad(w + ": cần 3–4 câu")
                if not (0 <= a < len(o)): bad(w + ": a ngoài phạm vi")
                if not zh_ok(e.get("fix")) or not all(zh_ok(x) for x in o): bad(w + ": thiếu fix hoặc chữ Latin")
                if e.get("fix") == o[a]: bad(w + ": fix giống câu sai")
        except (KeyError, TypeError, IndexError) as ex_:
            bad(w + ": thiếu trường " + str(ex_))
            continue
        f = full_of(e)
        if f in seen: bad(w + ": câu trùng với bài khác trong điểm")
        seen.add(f)
    for t, n in MIN_T.items():
        if cnt[t] < n:
            bad("cần ≥ %d bài dạng %s (hiện %d)" % (n, t, cnt[t]))
    return cnt


def load(paths):
    pts, errs, ids = [], [], set()
    for path in paths:
        try:
            arr = json.load(io.open(path, encoding="utf-8"))
        except Exception as e:
            errs.append("%s: JSON lỗi: %s" % (path, e)); continue
        if not isinstance(arr, list):
            errs.append(path + ": file phải là một mảng JSON"); continue
        for p in arr:
            check_point(p, os.path.basename(path), errs, ids)
            p["_src"] = os.path.basename(path)
            pts.append(p)
    return pts, errs


def main():
    args = sys.argv[1:]
    check_only = "--check" in args
    files = [a for a in args if a != "--check"] or sorted(glob.glob(os.path.join(SRC, "np_*.json")))
    pts, errs = load(files)
    for e in errs:
        print("!!", e)
    n_ex = sum(len(p.get("ex", [])) for p in pts)
    print("%d điểm, %d bài tập, %d lỗi" % (len(pts), n_ex, len(errs)))
    if check_only or errs:
        sys.exit(1 if errs else 0)

    import jieba, logging
    from pypinyin import pinyin, Style
    jieba.setLogLevel(logging.WARNING)

    def py(s):
        out = []
        for w in jieba.cut(s):
            if re.search(r"[一-鿿]", w):
                out.append("".join(x[0] for x in pinyin(w, style=Style.TONE)))
            elif re.fullmatch(r"[，。？！：；、]", w):
                if out: out[-1] += {"，": ",", "。": ".", "？": "?", "！": "!", "：": ":", "；": ";", "、": ","}[w]
            elif w.strip() and not re.fullmatch(r"[“”‘’（）《》…—\s]+", w):
                out.append(w)
        s2 = " ".join(out)
        return s2[:1].upper() + s2[1:]

    out = []
    for p in pts:
        p.pop("_src", None)
        for x in p["examples"]:
            x["py"] = py(x["zh"])
        for e in p["ex"]:
            e["full"] = full_of(e)
            e["py"] = py(e["full"])
        out.append(p)
    order = {c: i for i, c in enumerate(CATS)}
    out.sort(key=lambda p: (p["level"], order.get(p["cat"], 99)))
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    js = ("// Sinh tự động bởi tools/build_ngu_phap.py từ tools/ngu_phap_src/np_*.json. Không sửa tay.\n"
          "window.NP_DATA = " + json.dumps({"cats": CATS, "points": out}, ensure_ascii=False, separators=(",", ":")) + ";\n")
    io.open(OUT, "w", encoding="utf-8", newline="\n").write(js)
    from collections import Counter
    print("Theo cấp:", dict(Counter(p["level"] for p in out)))
    print("Theo dạng:", dict(Counter(e["t"] for p in out for e in p["ex"])))
    print("Đã ghi", OUT, "(%d KB)" % (len(js.encode("utf-8")) // 1024))


if __name__ == "__main__":
    main()
