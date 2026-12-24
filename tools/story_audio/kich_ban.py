"""Đổi kịch bản viết tay sang JSON: python -X utf8 tools/story_audio/kich_ban.py 5   (hoặc nhiều cấp)
cast_hsk<cấp>.txt → cast_hsk<cấp>.json;  tools/comics/panels_hsk<cấp>.txt → panels_hsk<cấp>.json. Bài chỉ có trong JSON (không có trong txt) được giữ.
panels: "## bài", mỗi dòng một khung: <câu bắt đầu> | <nhãn tiếng Việt> | <mô tả tiếng Anh>. Viết tắt nhân vật: {X} 小柚 {Q} 青松 {A} 阿杰 {N} 牛主编 {M} 米可 {L} 柳奶奶 {D} 鹿远山 {S} 苏棠 {C} 秦朗 {G} 顾先生 {H} 灰羽 {R} 罗总.
cast: một dòng có thể ghi nhiều lời thoại, ngăn bằng " / ". """
import json, os, re, sys
import gen_story_audio as g
AB = dict(X="xiaoyou", Q="qingsong", A="ajie", N="niu", M="mike", L="liu", D="lu", S="sutang", C="qinlang", G="gu", H="huiyu", R="luo")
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
            st = [x["sents"][0] for x in out]
            if st != sorted(set(st)) or st[0] != 0 or st[-1] >= n:
                err += 1
                print("!!", k, "câu bắt đầu sai", st, "truyện có", n)
            d["chapters"][k] = out
        json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print("HSK", lv, "xong,", err, "lỗi")


main()
