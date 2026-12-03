# -*- coding: utf-8 -*-
"""
Sinh dữ liệu bổ trợ từ vựng & ngữ pháp dùng chung: shared/vocab_extra.js
  window.HOC_EXTRA = {
    poly:     { chữ: [[pinyin, [từ_vd1, ...]], ...] },   // chữ đa âm (≥ 2 cách đọc)
    colloc:   { từ: [cụm1, cụm2, cụm3] },                // cụm kết hợp hay gặp
    ant:      { từ: [trái1, ...] },                      // từ trái nghĩa
    ff:       { từ: "lưu ý khác Hán Việt" },             // Hán Việt lệch nghĩa
    sep:      { từ: "mẫu đúng/sai ngắn" },               // từ ly hợp (离合词)
    mw:       { danh_từ: "lượng từ" },                   // lượng từ đặc biệt
    freq:     { từ: số_lần },                            // tần suất trong kho truyện & Boya
    grammar:  [{ id, book, lesson, pat, label, explain, parts, zh, py, vi }, ...],
    clusters: [{ id, title, kind, desc, words, quiz }, ...]
  }

Chạy: python tools/build_vocab_extra.py
"""
import collections
import glob
import json
import math
import os
import re
import unicodedata
from pypinyin import pinyin, Style
import jieba

jieba.setLogLevel(60)

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
HAN_RE = re.compile(r"[㐀-鿿]")
ONLY_HAN_RE = re.compile(r"^[㐀-鿿]+$")

TONE_MAP = {
    "ā": "a", "á": "a", "ǎ": "a", "à": "a",
    "ē": "e", "é": "e", "ě": "e", "è": "e",
    "ī": "i", "í": "i", "ǐ": "i", "ì": "i",
    "ō": "o", "ó": "o", "ǒ": "o", "ò": "o",
    "ū": "u", "ú": "u", "ǔ": "u", "ù": "u",
    "ǖ": "v", "ǘ": "v", "ǚ": "v", "ǜ": "v", "ü": "v",
}
INITIAL_RE = r"(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?"
FINAL_RE = r"(?:iang|iong|uang|ang|eng|ing|ong|ian|iao|uai|uan|van|ue|ve|ai|ao|an|ei|en|er|ia|ie|in|iu|ou|ua|uo|ui|un|vn|a|o|e|i|u|v)"
SYL_RE = re.compile(f"^{INITIAL_RE}{FINAL_RE}$")


def load_js_assign(path):
    s = open(path, encoding="utf-8").read()
    s = s[s.index("=") + 1:].strip().rstrip(";")
    s = re.sub(r",\s*([\]}])", r"\1", s)
    return json.loads(s)


def base_py(s):
    s = unicodedata.normalize("NFC", s.lower())
    return "".join(TONE_MAP.get(c, c) for c in s)


def is_syl(b):
    return b in ("r", "m", "n", "ng") or bool(SYL_RE.match(b))


def split_pinyin(py, n):
    if not py or not n:
        return None
    s = unicodedata.normalize("NFC", str(py).lower())
    s = re.sub(r"[^a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü'\s\-]", " ", s)
    parts = [p for p in re.split(r"[\s'\-]+", s) if p]
    if not parts:
        return None
    memo = {}

    def split_chunk(ch):
        if ch in memo:
            return memo[ch]
        b = base_py(ch)
        res = []

        def go(pos, acc):
            if len(res) > 10:
                return
            if pos == len(b):
                res.append(list(acc))
                return
            for ln in range(min(6, len(b) - pos), 0, -1):
                piece = b[pos:pos + ln]
                if is_syl(piece):
                    acc.append(ch[pos:pos + ln])
                    go(pos + ln, acc)
                    acc.pop()

        go(0, [])
        memo[ch] = res
        return res

    options = [split_chunk(p) for p in parts]
    if any(not o for o in options):
        return None
    out = None

    def pick(k, acc):
        nonlocal out
        if out is not None:
            return
        if k == len(options):
            if len(acc) == n:
                out = list(acc)
            return
        for opt in options[k]:
            if len(acc) + len(opt) > n:
                continue
            pick(k + 1, acc + opt)

    pick(0, [])
    return out


def has_tone(syl):
    return any(c in TONE_MAP for c in unicodedata.normalize("NFC", syl.lower()))


def main():
    dict_data = load_js_assign(os.path.join(ROOT, "shared", "dict_vi.js"))
    dict_w = dict_data["w"]
    lt_data = load_js_assign(os.path.join(ROOT, "luyen_tap", "lt_data.js"))
    lt_words = lt_data["words"]
    games_data = load_js_assign(os.path.join(ROOT, "luyen_tap", "lt_games_data.js"))
    boya = json.load(open(os.path.join(ROOT, "boya_learning", "boya_data.json"), encoding="utf-8"))
    src = json.load(open(os.path.join(HERE, "vocab_extra_src.json"), encoding="utf-8"))

    # Tập từ giáo trình (ưu tiên khi chọn ví dụ) + cấp HSK nhỏ nhất
    hsk_lv = {}
    for wid, w in lt_words.items():
        m = re.match(r"^([1-6])-", wid)
        if m:
            hz = w[0]
            hsk_lv[hz] = min(hsk_lv.get(hz, 9), int(m.group(1)))

    # ------------------------------------------------------------------ 1. Tần suất từ trong truyện & bài khóa Boya
    max_len = dict_data.get("m", 8)
    freq = collections.Counter()
    corpus_texts = []

    for p in sorted(glob.glob(os.path.join(ROOT, "tools", "doc_them_src", "*.json"))):
        bn = os.path.basename(p)
        if bn.startswith("exam"):
            continue
        items = json.load(open(p, encoding="utf-8"))
        if not isinstance(items, list):
            continue
        for item in items:
            if not isinstance(item, dict):
                continue
            for para in item.get("paragraphs") or []:
                t = para.get("text") if isinstance(para, dict) else str(para)
                if t:
                    corpus_texts.append(t)

    for b in boya.get("books", []):
        for l in b.get("lessons", []):
            for r in l.get("readings", []):
                # lấy text sạch từ chinese_html nếu không có plain
                raw = re.sub(r"<rt>.*?</rt>", "", r.get("chinese_html", ""), flags=re.S)
                raw = re.sub(r"<[^>]+>", "", raw)
                if raw:
                    corpus_texts.append(raw)

    def segment_dict(text):
        out = []
        i, n = 0, len(text)
        while i < n:
            if not HAN_RE.match(text[i]):
                i += 1
                continue
            hit = None
            for ln in range(min(max_len, n - i), 1, -1):
                cand = text[i:i + ln]
                if cand in dict_w and ONLY_HAN_RE.match(cand):
                    hit = cand
                    break
            if hit:
                out.append(hit)
                i += len(hit)
            else:
                if text[i] in dict_w:
                    out.append(text[i])
                i += 1
        return out

    # Đếm tần suất + đồng xuất hiện 2 từ kề nhau cho collocation
    pair_cnt = collections.Counter()
    unigram_cnt = collections.Counter()
    total_toks = 0
    STOP = set("的了是在有和与就都也很太不没这那我你他她它们吗呢吧啊着过得地个一二三四五六七八九十百千万两每各某谁什么怎么哪儿这里那里因为所以如果虽然但是而且然后并把被让给向从到对往跟比还又再才只刚正已曾要会能可以想说看听做去来回上下进出开关")

    for txt in corpus_texts:
        toks = segment_dict(txt)
        for t in toks:
            if len(t) <= 4:
                freq[t] += 1
            unigram_cnt[t] += 1
            total_toks += 1
        # Chỉ xét cặp trong cùng đoạn ngắn không ngắt dấu câu
        for seg in re.split(r"[，。！？；：、“”‘’（）《》…\n,.!?;:\"'()]+", txt):
            stoks = segment_dict(seg)
            for idx in range(len(stoks) - 1):
                a, b = stoks[idx], stoks[idx + 1]
                if 1 <= len(a) <= 2 and 1 <= len(b) <= 2 and a not in STOP and b not in STOP and a != b:
                    if a in dict_w and b in dict_w and len(a) + len(b) >= 3:
                        pair_cnt[(a, b)] += 1

    # ------------------------------------------------------------------ 2. Chữ đa âm (poly)
    # Gồm chữ xuất hiện trong từ 1-4 chữ của dict_w với >= 2 âm tiết pinyin hợp lệ
    KEEP_NEUTRAL = {"得", "着", "了", "的", "地", "过"}
    py_cache = {}

    def valid_char_pys(ch):
        if ch not in py_cache:
            raw = pinyin(ch, style=Style.TONE, heteronym=True)[0]
            py_cache[ch] = {unicodedata.normalize("NFC", x.lower()) for x in raw}
        return py_cache[ch]

    char_readings = collections.defaultdict(lambda: collections.defaultdict(list))
    # Duyệt dict_w (bỏ từ dài > 4 hoặc ký tự đặc biệt)
    for hz, info in dict_w.items():
        if not ONLY_HAN_RE.match(hz) or len(hz) > 4:
            continue
        py = info[0]
        if not py:
            continue
        sp = split_pinyin(py, len(hz))
        if not sp:
            continue
        for ch, syl in zip(hz, sp):
            syl_n = unicodedata.normalize("NFC", syl.lower())
            if syl_n == "r" and ch == "儿":
                continue
            valids = valid_char_pys(ch)
            # Bỏ thanh nhẹ thông thường (như 妈妈, 朋友) trừ chữ đặc biệt
            if not has_tone(syl_n) and ch not in KEEP_NEUTRAL:
                continue
            # Bỏ biến điệu của 一 / 不 nếu chỉ đổi thanh
            if ch in ("一", "不"):
                continue
            # Xác nhận âm tiết có trong danh sách đọc của chữ (hoặc cùng gốc không dấu với chữ đặc biệt)
            base_valids = {base_py(v) for v in valids}
            if syl_n in valids or (ch in KEEP_NEUTRAL and base_py(syl_n) in base_valids):
                char_readings[ch][syl_n].append(hz)

    poly = {}
    for ch, rmap in char_readings.items():
        if len(rmap) < 2:
            continue
        # Loại trường hợp một cách đọc chỉ có 1 từ quá dài ít gặp mà thanh nhẹ trùng gốc
        items = []
        for syl, wlist in rmap.items():
            # sắp xếp từ ví dụ: ưu tiên từ HSK thấp, nhiều hơn 1 chữ nếu là từ ghép rõ nghĩa, tần suất cao
            uniq = sorted(
                set(wlist),
                key=lambda w: (hsk_lv.get(w, 9), 0 if len(w) == 2 else 1, -freq.get(w, 0), len(w), w)
            )
            items.append((syl, uniq[:3], len(uniq), max(freq.get(w, 0) for w in uniq)))
        # sắp xếp cách đọc phổ biến nhất lên đầu
        items.sort(key=lambda x: (-x[2], -x[3], x[0]))
        poly[ch] = [[x[0], x[1]] for x in items[:4]]

    # ------------------------------------------------------------------ 3. Cụm kết hợp (colloc)
    colloc_map = collections.defaultdict(list)

    def add_colloc(w, phrase):
        if not w or not phrase or w not in dict_w:
            return
        if not ONLY_HAN_RE.match(phrase) or len(phrase) < 2 or len(phrase) > 6:
            return
        if w not in phrase or phrase == w:
            return
        if phrase not in colloc_map[w]:
            colloc_map[w].append(phrase)

    # 3a. Từ lt_games_data.js
    for item in games_data.get("collocations", []):
        l, r = item.get("left", "").strip(), item.get("right", "").strip()
        ph = l + r
        if ONLY_HAN_RE.match(ph):
            add_colloc(l, ph)
            add_colloc(r, ph)

    # 3b. Từ boya_data.json (cụm có ～)
    for b in boya.get("books", []):
        for l in b.get("lessons", []):
            for w in l.get("words", []):
                hz = re.sub(r"[*（(].*", "", w.get("hz", "")).strip()
                if not ONLY_HAN_RE.match(hz) or hz not in dict_w:
                    continue
                for ex in w.get("examples", []):
                    if "～" not in ex or "/" not in ex:
                        continue
                    for part in ex.split("/"):
                        p = part.strip()
                        if "～" not in p or len(p) > 8:
                            continue
                        p = re.sub(r"[①②③④⑤（）()\s]", "", p).replace("～", hz)
                        if ONLY_HAN_RE.match(p) and 2 <= len(p) <= 5 and p != hz:
                            add_colloc(hz, p)

    # 3c. Bổ sung từ kho truyện (PMI cao, freq >= 5) cho các từ còn < 3 cụm
    scored_pairs = []
    for (a, b), cnt in pair_cnt.items():
        if cnt < 5:
            continue
        pa = unigram_cnt[a] / max(1, total_toks)
        pb = unigram_cnt[b] / max(1, total_toks)
        pab = cnt / max(1, total_toks)
        pmi = math.log2(pab / max(1e-12, pa * pb))
        if pmi >= 3.5:
            scored_pairs.append((pmi * math.log1p(cnt), a, b, a + b))
    scored_pairs.sort(reverse=True)
    for _, a, b, ph in scored_pairs:
        if len(colloc_map[a]) < 3 and len(a) >= 2:
            add_colloc(a, ph)
        if len(colloc_map[b]) < 3 and len(b) >= 2:
            add_colloc(b, ph)

    colloc = {k: v[:3] for k, v in colloc_map.items() if v}

    # ------------------------------------------------------------------ 4. Trái nghĩa (ant)
    ant_map = collections.defaultdict(list)

    def add_ant(a, b):
        if a == b or a not in dict_w or b not in dict_w:
            return
        if b not in ant_map[a] and len(ant_map[a]) < 2:
            ant_map[a].append(b)
        if a not in ant_map[b] and len(ant_map[b]) < 2:
            ant_map[b].append(a)

    for item in games_data.get("antonyms", []):
        add_ant(item.get("word", "").strip(), item.get("ant", "").strip())
    for pair in src.get("ant", []):
        if isinstance(pair, list) and len(pair) == 2:
            add_ant(pair[0].strip(), pair[1].strip())

    # ------------------------------------------------------------------ 5. Ngữ pháp Boya + bổ sung (grammar)
    grammar = []
    seen_pat = set()

    def push_gram(item):
        p = item["parts"]
        key = "|".join(p)
        if key in seen_pat:
            return
        zh = item["zh"]
        i1 = zh.find(p[0])
        if i1 < 0:
            return
        i2 = zh.find(p[1], i1 + len(p[0]))
        if i2 < 0:
            return
        seen_pat.add(key)
        grammar.append(item)

    for g in src.get("grammar_extra", []):
        push_gram(g)

    g_idx = 1
    for b in boya.get("books", []):
        bid = b.get("id", "").upper()
        for l in b.get("lessons", []):
            lnum = l.get("lesson_num", 0)
            for gr in l.get("grammar", []):
                pt = gr.get("point", "")
                # Lấy nhãn tiếng Việt trong ngoặc cuối cùng nếu có
                m_lbl = re.search(r"[\(（]([^\)）]{4,})[\)）]\s*$", pt)
                label = m_lbl.group(1).strip() if m_lbl else ""
                head = pt[:m_lbl.start()].strip() if m_lbl else pt.strip()
                # Bỏ chú thích tùy chọn ngắn kiểu (是), (接着) trong mẫu
                head = re.sub(r"[\(（][^\(（\)）]{1,4}[\)）]", "", head).strip()
                # Chỉ lấy mẫu có đúng 2 vế nối bằng …… hoặc ...
                m = re.match(r"^([㐀-鿿]{1,4})\s*[…\.]{2,}\s*([㐀-鿿]{1,4})(?:[…\.]{2,})?$", head)
                if not m:
                    continue
                p1, p2 = m.group(1), m.group(2)
                if p1 == p2 and len(p1) == 1 and p1 not in ("越",):
                    continue
                exs = gr.get("examples") or []
                picked_ex = None
                for ex in exs:
                    zh = (ex.get("zh") or "").strip()
                    vi = (ex.get("vi") or "").strip()
                    if not zh or not vi or len(zh) > 65:
                        continue
                    i1 = zh.find(p1)
                    if i1 >= 0 and zh.find(p2, i1 + len(p1)) >= 0:
                        picked_ex = ex
                        break
                if not picked_ex:
                    continue
                push_gram({
                    "id": f"gb_{b.get('id')}_{lnum}_{g_idx}",
                    "book": bid,
                    "lesson": lnum,
                    "pat": f"{p1}……{p2}",
                    "label": label,
                    "explain": (gr.get("explanation") or "").strip()[:220],
                    "parts": [p1, p2],
                    "zh": picked_ex["zh"].strip(),
                    "py": (picked_ex.get("pinyin") or "").strip(),
                    "vi": picked_ex["vi"].strip(),
                })
                g_idx += 1

    # ------------------------------------------------------------------ 6. Lọc freq cho gọn
    freq_out = {w: c for w, c in freq.items() if c >= 1 and 1 <= len(w) <= 4}

    out = {
        "poly": poly,
        "colloc": colloc,
        "ant": dict(ant_map),
        "ff": src.get("ff", {}),
        "sep": src.get("sep", {}),
        "mw": src.get("mw", {}),
        "freq": freq_out,
        "grammar": grammar,
        "clusters": src.get("clusters", []),
    }

    dst = os.path.join(ROOT, "shared", "vocab_extra.js")
    with open(dst, "w", encoding="utf-8") as f:
        f.write("/* Sinh tự động bởi tools/build_vocab_extra.py — không sửa tay */\nwindow.HOC_EXTRA = ")
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")

    size_kb = os.path.getsize(dst) / 1024
    print(
        f"{dst} ({size_kb:.1f} KB): "
        f"poly={len(poly)}, colloc={len(colloc)}, ant={len(ant_map)}, "
        f"ff={len(out['ff'])}, sep={len(out['sep'])}, mw={len(out['mw'])}, "
        f"freq={len(freq_out)}, grammar={len(grammar)}, clusters={len(out['clusters'])}"
    )


if __name__ == "__main__":
    main()
