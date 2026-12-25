"""Đổi kịch bản viết tay sang JSON: python -X utf8 tools/story_audio/kich_ban.py 5   (hoặc nhiều cấp)
cast_hsk<cấp>.txt → cast_hsk<cấp>.json;  tools/comics/panels_hsk<cấp>.txt → panels_hsk<cấp>.json. Bài chỉ có trong JSON (không có trong txt) được giữ.
panels: "## bài", mỗi dòng một khung: <câu bắt đầu> | <nhãn tiếng Việt> | <mô tả tiếng Anh>. Viết tắt nhân vật: {X} 小柚 {Q} 青松 {A} 阿杰 {N} 牛主编 {M} 米可 {L} 柳奶奶 {D} 鹿远山 {S} 苏棠 {C} 秦朗 {G} 顾先生 {H} 灰羽 {R} 罗总 {W} 安安 {P} 大山 {B} 白老师 {Y} 小雨.
cast: một dòng có thể ghi nhiều lời thoại, ngăn bằng " / ". """
import json, os, re, sys
import gen_story_audio as g
AB = dict(X="xiaoyou", Q="qingsong", A="ajie", N="niu", M="mike", L="liu", D="lu", S="sutang", C="qinlang", G="gu", H="huiyu", R="luo", W="anan", P="dashan", B="bai", Y="xiaoyu")
CM = os.path.join(g.ROOT, "tools", "comics")


def blocks(path):
    out, k = {}, None
    for ln in open(path, encoding="utf-8") if os.path.exists(path) else []:
        ln = ln.strip()
        if ln.startswith("## "):
            k = ln[3:].strip()
            out[k] = []
        elif ln and not ln.startswith("#"):
            out[k] += [ln] if "|" in ln or ln[0] == "=" else [x.strip() for x in ln.split(" / ")]
    return out


# Khung không ghi nơi chốn thì Z-Image vẽ nền trơn, trắng (HSK 6, 12/2026) → mượn bối cảnh của khung gần nhất trong bài
NOI = re.compile(r"^[^:]*?\b(?:in|at|inside|near|on) ((?:a|an|the) (?!crowd|table|wedding table|door|apartment door)[^:{]+):")
CO_NOI = re.compile(r"\b(room|street|door|doorway|gate|car|office|kitchen|basement|corridor|hall|hallway|house|building|barn|forest|yard|courtyard|garden|river|lake|"
                    r"lakeside|seaside|waterfall|harbor|marsh|island|tunnel|beach|road|roadside|lane|path|field|mountain|hill|hillside|roof|shop|restaurant|station|bus|boat|ship|train|"
                    r"market|canteen|campus|corridor|park|terrace|airport|taxi|elevator|pool|petrol station|mall|market|stage|backstage|theater|museum|bridge|bed|bedroom|cave|village|town|city|library|school|classroom|workshop|attic|tent|counter|warehouse|"
                    r"factory|studio|balcony|stairs?|staircase|upstairs|inn|temple|park|snow|rain|screen|storybook|dreamy|newsroom|mine|well|(?:brick|old) wall)s?\b", re.I)
XUA = re.compile(r"\b(sepia|flashback)\b", re.I)


def them_nen(out):
    def noi(pr):
        m = re.search(r"\{@\w+\}", pr) or NOI.match(pr)
        return m and m.group(m.re.groups).strip()
    pr = [x["prompt"] for x in out]
    for i, x in enumerate(out):
        if noi(pr[i]) or CO_NOI.search(pr[i]):
            continue
        near = [j for j in sorted(range(len(pr)), key=lambda j: (abs(j - i) > 2, j > i, abs(j - i))) if j != i and noi(pr[j]) and bool(XUA.search(pr[j])) == bool(XUA.search(pr[i]))]
        x["prompt"] = "%s. Background scenery behind them: %s" % (pr[i].rstrip(". "), noi(pr[near[0]]) if near else
                                                    "a richly detailed old Chinese town" if not XUA.search(pr[i]) else "a richly detailed old wooden room of the 1970s")


def main():
    S, err = g.stories(), 0
    people = g.rd(os.path.join(CM, "characters_hsk.json"))
    for lv in sys.argv[1:]:
        p = os.path.join(g.HERE, "cast_hsk%s.json" % lv)
        d = g.rd(p, {"_note": "Sinh từ cast_hsk%s.txt bằng kich_ban.py" % lv})
        for k, ls in blocks(p[:-4] + "txt").items():
            e = {"q": [["dan", ""] if x == "-" else [AB.get(x.split(":")[0], x.split(":")[0]), x.split(":", 1)[1].strip() + "。"] for x in ls if x[0] != "="]}
            say = dict(tuple(t.strip() for t in x[1:].split("=>")) for x in ls if x[0] == "=")
            if say:
                e["say"] = say
            d[k] = e
            n = sum(x[0].count("“") for para in S[k]["p"] for x in para)
            bad = [w for w, _ in e["q"] if w not in g.VOICES["voices"]]
            if n != len(e["q"]) or bad:
                err += 1
                print("!!", k, "thoại %d / kịch bản %d" % (n, len(e["q"])), bad)
        json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        p = os.path.join(CM, "panels_hsk%s.json" % lv)
        d = g.rd(p, {"series": "hsk" + lv, "chars_file": "characters_hsk.json", "title": "Truyện nhỏ lộ trình HSK " + lv, "chapters": {}})
        for k, ls in blocks(p[:-4] + "txt").items():
            n, out = sum(len(x) for x in S[k]["p"]), []
            for i, ln in enumerate(ls):
                a, tag, pr = [x.strip() for x in ln.split("|", 2)]
                pr = re.sub(r"\{([A-Z])\}", lambda m: "{" + AB[m.group(1)] + "}", pr)
                for x in re.findall(r"\{(@?\w+)\}", pr):
                    if x.lstrip("@") not in people["places" if x[0] == "@" else "characters"]:
                        err += 1
                        print("!!", k, "chưa tả", x)
                out.append({"n": i + 1, "sents": [int(a)], "tag": tag, "prompt": pr})
            them_nen(out)
            st = [x["sents"][0] for x in out]
            if st != sorted(set(st)) or st[0] != 0 or st[-1] >= n:
                err += 1
                print("!!", k, "câu bắt đầu sai", st, "truyện có", n)
            d["chapters"][k] = out
        json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print("HSK", lv, "xong,", err, "lỗi")


main()
