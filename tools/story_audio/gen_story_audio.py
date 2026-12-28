"""Tạo audio AI (offline) cho truyện nhỏ lộ trình HSK, kèm mốc thời gian từng chữ → trang hsk_truyen/.

Chạy từ thư mục gốc (PY = tools/audio_gen/.venv, PA = local_ai/phat_am/.venv):
  PY  gen_story_audio.py design              vẽ giọng mẫu cho nhân vật còn thiếu (GPU, VoiceDesign)
  PY  gen_story_audio.py tts 4-0 4-1         đọc từng câu (GPU, đọc nhái giọng mẫu; câu đã có thì bỏ qua)
  PA  gen_story_audio.py align 4-0 4-1       nghe kiểm tra + căn từng chữ (CPU)
  PY  gen_story_audio.py build 4-0 4-1       ghép MP3 + ghi hsk_truyen/data/<bài>.js và truyen_index.js
Cách nói từng câu (cảm xúc, ngắt nghỉ) nằm trong cast_hsk*.json; nghe thử mọi giọng: nghe_thu.html.
Câu kiểm tra không đạt: align ghi vào cache/bad.json, chạy lại tts (đọc bản khác) rồi align; tối đa TAKES bản, build lấy bản tốt nhất.
Nguồn: hsk_lotrinh/hsk_story_data.js, cast_hsk*.json (ai nói câu nào), tools/comics/panels_hsk*.json (tranh).
"""
import difflib, glob, hashlib, json, os, re, subprocess, sys
sys.stdout.reconfigure(encoding="utf-8")
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
CACHE = os.path.join(HERE, "cache")
VDIR = os.path.join(HERE, "voices")
OUT = os.path.join(ROOT, "hsk_truyen", "data")
HUB = os.environ.get("QWEN_TTS_HUB", r"D:\AI_Models\huggingface\hub")
SR, TAKES, OK, SIM = 24000, 5, 0.9, 0.3      # SIM: độ giống giọng nhân vật tối thiểu (đã trừ giọng trung bình; người khác nhau ~ 0)
GAP_SEG, GAP_SENT, GAP_PARA, LEAD = 0.35, 0.7, 1.2, 0.4     # giây lặng: giữa lời dẫn–thoại, giữa câu, giữa đoạn, đầu bài
PACE, FAST, PEAK = 4.8, 5.5, 8.0     # người dẫn (chữ/giây): tốc độ đích; quá FAST cả câu hoặc quá PEAK ở một khúc 6 chữ thì đọc lại
                                     # (đo 12/2026: người dùng thấy câu 6,1 là nhanh, các câu ~5,2 thì ổn)
HAN = re.compile(r"[\u4e00-\u9fff]")


def rd(p, default=None):
    if default is not None and not os.path.exists(p):
        return default
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def wr(p, d):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False)


VOICES = rd(os.path.join(HERE, "voices.json"))


def stories():
    s = open(os.path.join(ROOT, "hsk_lotrinh", "hsk_story_data.js"), encoding="utf-8").read()
    return json.loads(re.sub(r",\s*}\s*$", "}", s[s.index("{", s.index("window.HSK_STORIES")):s.rindex("}") + 1]))


def cast_of(key):
    c = rd(os.path.join(HERE, "cast_hsk%s.json" % key.split("-")[0]))
    if key not in c:
        sys.exit("Chưa có người nói cho %s trong cast_hsk%s.json" % (key, key.split("-")[0]))
    return c[key]


def styled(who, how):
    return VOICES["voices"][who]["desc"] + VOICES["style"] + ("现在的语气：" + how if how else "")


def segments(key, st):
    """[{s: câu, p: đoạn, a, b: vị trí chữ trong câu, who, text, id}]; phần không có chữ Hán bị bỏ."""
    C = cast_of(key)
    cast, dan, say, qi, out, si = C["q"], C.get("nguoi_dan", "dan_nam" if int(key.split("-")[1]) % 2 else "dan"), C.get("say", {}), 0, [], 0
    noi = None                                       # lời thoại chưa đóng ngoặc, nói tiếp ở câu sau
    for pi, para in enumerate(st["p"]):
        for x in para:
            zh = x[0]
            for m in re.finditer(r"^[^”]*”?|“[^”]*”?|[^“]+" if noi else r"“[^”]*”?|[^“]+", zh):
                t = m.group(0)
                if noi and m.start() == 0:
                    (who, how), a, b = noi, 0, m.end() - t.endswith("”")
                    noi = None if t.endswith("”") else noi
                elif t.startswith("“"):
                    if qi >= len(cast):
                        sys.exit("%s: có nhiều lời thoại hơn cast (%d)" % (key, len(cast)))
                    (who, how), qi, a, b = cast[qi], qi + 1, m.start() + 1, m.end() - t.endswith("”")
                    noi = None if t.endswith("”") else (who, how)
                else:
                    who, how, a, b = dan, "", m.start(), m.end()
                if who == "dan":                     # tên riêng, chữ viết trong ngoặc: người dẫn đọc liền với lời kể
                    who, how = dan, ""
                    if out and out[-1]["s"] == si and out[-1]["who"] == dan:
                        a = out.pop()["a"]
                elif who == dan and out and out[-1]["s"] == si and out[-1]["who"] == dan:
                    a = out.pop()["a"]
                if HAN.search(zh[a:b]):
                    if who not in VOICES["voices"]:
                        sys.exit("%s: không có giọng %r" % (key, who))
                    txt = re.sub("[“”]", "", zh[a:b]).strip("，：、 ")
                    if txt[-1] not in "。！？…":
                        txt += "。"
                    if txt in say:
                        if HAN.findall(re.sub("〔.*?〕", "", say[txt])) != HAN.findall(txt):
                            sys.exit("%s: 'say' khác chữ với truyện: %s" % (key, txt))
                        txt = say[txt]
                    ident = hashlib.sha1("|".join([who, VOICES["voices"][who]["desc"], VOICES["voices"][who]["ref"], how, txt]).encode()).hexdigest()[:16]
                    out.append(dict(s=si, p=pi, a=a, b=b, who=who, how=how, text=txt, id=ident))
            si += 1
    if qi != len(cast):
        sys.exit("%s: truyện có %d lời thoại, cast có %d" % (key, qi, len(cast)))
    return out


def snap(name):
    d = glob.glob(os.path.join(HUB, "models--Qwen--" + name, "snapshots", "*"))
    if not d:
        sys.exit("Thiếu model %s trong %s" % (name, HUB))
    return d[0]


def load_model(name):
    import torch
    from qwen_tts import Qwen3TTSModel
    free = torch.cuda.mem_get_info()[0] / 2 ** 30
    if free < 7:
        sys.exit("GPU chỉ còn trống %.1fGB (cần 7GB), có chương trình khác đang dùng. Chờ nó xong rồi chạy lại." % free)
    return Qwen3TTSModel.from_pretrained(snap(name), device_map="cuda:0", dtype=torch.bfloat16,
                                         attn_implementation="sdpa", local_files_only=True), torch


def trim(a):
    import numpy as np
    nz = np.where(np.abs(a) > max(0.006, float(np.abs(a).max()) * 0.02))[0]
    return a[max(0, nz[0] - SR // 20):nz[-1] + SR // 12] if len(nz) else a


def refs():
    """{giọng: (câu mẫu, mô tả)}"""
    return {k: (v["ref"], styled(k, "")) for k, v in VOICES["voices"].items()}


def vwav(k):
    return os.path.join(VDIR, k + ".wav")


def embed(m, files):
    import torch
    e = [m.create_voice_clone_prompt(ref_audio=f, x_vector_only_mode=True)[0].ref_spk_embedding.float().flatten().cpu() for f in files]
    return torch.nn.functional.normalize(torch.stack(e), dim=1)


def speak(m, torch, jobs, seed, call):
    """jobs: [(file ra, câu, tham số)]; đọc theo mẻ 8 câu dài gần nhau."""
    import time
    import soundfile as sf
    t0, total, jobs = time.time(), 0, sorted(jobs, key=lambda x: len(x[1]))
    for i in range(0, len(jobs), 8):
        part = jobs[i:i + 8]
        # 12,5 token = 1 giây. Có câu model đọc mãi không dừng, để mặc định 2048 token thì tràn bộ nhớ GPU và kẹt cả giờ (HSK 6, 12/2026)
        cap = 75 + 8 * len(part[-1][1])
        torch.manual_seed(seed)
        ws, sr = call(part, cap)
        ws = list(ws)
        for lan in range(1, 4):
            dai = [j for j, w in enumerate(ws) if len(w) / sr * 12.5 > cap - 4]
            if not dai:
                break
            print("  đọc không dừng, đọc lại lần %d: %s" % (lan, " | ".join(part[j][1] for j in dai)), flush=True)
            torch.cuda.empty_cache()
            torch.manual_seed(seed + 1000 * lan)
            for j, w in zip(dai, call([part[j] for j in dai], cap)[0]):
                ws[j] = w
        torch.cuda.empty_cache()
        for (f, _, _), w in zip(part, ws):
            w = trim(w)
            sf.write(f, w, sr)
            total += len(w) / sr
        print("  %d/%d câu, %.0fs audio, %.0fs máy" % (min(i + 8, len(jobs)), len(jobs), total, time.time() - t0), flush=True)


def by_design(m):
    return lambda part, cap: m.generate_voice_design(max_new_tokens=cap, text=[x[1] for x in part], instruct=[x[2] for x in part], language=["Chinese"] * len(part))


def design(_):
    R = refs()
    todo = [k for k in R if not os.path.exists(vwav(k))]
    if not todo:
        return print("Đủ giọng mẫu.")
    m, torch = load_model("Qwen3-TTS-12Hz-1.7B-VoiceDesign")
    speak(m, torch, [(vwav(k),) + R[k] for k in todo], 7, by_design(m))


def wav(i, take):
    return os.path.join(CACHE, "%s_%d.wav" % (i, take))


def ntakes(i):
    n = 0
    while os.path.exists(wav(i, n)):
        n += 1
    return n


def plain(t):
    return re.sub("[〔〕]", "", t)


def tts(keys):
    """Người dẫn: nhái một mẫu kể chuyện (chỉ đạo từng câu / nhiều mẫu tâm trạng thì bị lạc giọng). Nhân vật: chỉ đạo cảm xúc từng câu, 2 bản, chấm độ giống
    giọng gốc; cả hai lạc giọng thì thêm bản nhái mẫu."""
    ST, bad, new = stories(), rd(os.path.join(CACHE, "bad.json"), {}), {}
    segs = {g["id"]: g for k in keys for g in segments(k, ST[k])}
    for i, g in segs.items():
        n = ntakes(i)
        if n == 0 or (bad.get(i) == n and n < TAKES):
            new[i] = n
        elif not os.path.exists(os.path.join(CACHE, i + ".sim.json")):      # lần trước bị ngắt giữa chừng
            new[i] = n
    if not new:
        return print("Không có câu nào cần đọc.")
    os.makedirs(CACHE, exist_ok=True)
    R, line = refs(), lambda i: segs[i]["who"].startswith("dan")
    acted = [i for i in new if not line(i)]
    if acted:
        m, torch = load_model("Qwen3-TTS-12Hz-1.7B-VoiceDesign")
        for t in (0, 1):
            jobs = [(wav(i, new[i] + t), plain(segs[i]["text"]), styled(segs[i]["who"], segs[i]["how"])) for i in acted if new[i] + t < TAKES]
            if jobs:
                speak(m, torch, jobs, 100 + t + max(new[i] for i in acted), by_design(m))
        del m
        import gc
        gc.collect()
        torch.cuda.empty_cache()
    m, torch = load_model("Qwen3-TTS-12Hz-1.7B-Base")
    prompts = {}

    def prompt(g):
        k = g["who"]
        if k not in prompts:
            prompts[k] = m.create_voice_clone_prompt(ref_audio=vwav(k), ref_text=R[k][0])[0]
        return prompts[k]
    clone = lambda part, cap: m.generate_voice_clone(max_new_tokens=cap, text=[x[1] for x in part], language=["Chinese"] * len(part), voice_clone_prompt=[x[2] for x in part])
    names = [k for k in VOICES["voices"] if os.path.exists(vwav(k))]
    E = embed(m, [vwav(k) for k in names])
    mean = E.mean(0)
    C = torch.nn.functional.normalize(E - mean, dim=1)

    def score(i):
        n = ntakes(i)
        e = torch.nn.functional.normalize(embed(m, [wav(i, t) for t in range(n)]) - mean, dim=1)
        sims = [round(float(x), 2) for x in e @ C[names.index(segs[i]["who"])]]
        wr(os.path.join(CACHE, i + ".sim.json"), sims)
        return sims
    jobs = [(wav(i, new[i]), plain(segs[i]["text"]), prompt(segs[i])) for i in new if line(i)]
    for i in acted:
        if max(score(i)) < SIM and ntakes(i) < TAKES:
            print("  lạc giọng, đọc thêm bản nhái mẫu:", segs[i]["who"], segs[i]["text"])
            jobs.append((wav(i, ntakes(i)), plain(segs[i]["text"]), prompt(segs[i])))
    if jobs:
        speak(m, torch, jobs, 100 + max(new.values()), clone)
    for i in new:
        print("  %-9s giống %s  %s" % (segs[i]["who"], score(i), segs[i]["text"]))


def align(keys):
    import logging
    logging.disable(logging.WARNING)
    from funasr import AutoModel
    from pypinyin import lazy_pinyin
    kw = dict(disable_update=True, disable_pbar=True, device="cpu", hub="hf")
    asr, fa = AutoModel(model="paraformer-zh", **kw), AutoModel(model="fa-zh", **kw)
    ST, bad = stories(), rd(os.path.join(CACHE, "bad.json"), {})
    han = lambda s: "".join(HAN.findall(s))
    for k in keys:
        for g in segments(k, ST[k]):
            n = 0
            while os.path.exists(wav(g["id"], n)):
                f = wav(g["id"], n)
                n += 1
                if os.path.exists(f + ".json"):
                    continue
                exp = han(re.sub("〔.*?〕", "", g["text"]))
                r = asr.generate(input=f)
                heard = han(r[0].get("text", "")) if r else ""
                score = difflib.SequenceMatcher(None, lazy_pinyin(exp), lazy_pinyin(heard)).ratio()
                r = fa.generate(input=(f, exp), data_type=("sound", "text"))
                ts = r[0].get("timestamp", []) if r else []
                if len(ts) != len(exp):
                    score, ts = 0, []
                wr(f + ".json", dict(score=round(score, 3), heard=heard, ts=ts))
                if score < OK:
                    print("!!", k, g["who"], "bản", n - 1, "%.2f" % score, exp, "| nghe:", heard)
            M = [rd(wav(g["id"], i) + ".json") for i in range(n)]
            good = [m for m in M if m["score"] >= OK]
            P = [pace(m["ts"]) for m in good]
            fast = g["who"].startswith("dan") and good and n < 2 and not any(      # đọc lại 1 lần thôi: giọng vốn ~5,5; build giãn về ≤ 5,1
                a <= FAST and b <= PEAK for a, b in P)
            if fast:
                print("~~", k, "người dẫn đọc nhanh", " | ".join("%.1f/%.1f" % x for x in P), g["text"])
            if not good or fast:
                bad[g["id"]] = n
            else:
                bad.pop(g["id"], None)
    wr(os.path.join(CACHE, "bad.json"), bad)
    now = {g["id"] for k in keys for g in segments(k, ST[k])}
    print("Căn chữ xong. Còn %d câu chưa đạt." % len(now & set(bad)))


def pace(ts):
    """(tốc độ chung không tính chỗ ngừng, tốc độ khúc 6 chữ nhanh nhất), chữ/giây."""
    if len(ts) < 6:
        return PACE, PACE
    t = [x[0] / 1000 for x in ts]
    gap = [min(b - a, 0.35) for a, b in zip(t, t[1:])]
    return len(gap) / sum(gap), max(5 / sum(gap[i:i + 5]) for i in range(len(gap) - 4))


def pace_cost(ts):
    avg, top = pace(ts)
    return round(abs(avg - PACE) + max(0, top - 7), 2)


def panels(key):
    p = os.path.join(ROOT, "tools", "comics", "panels_hsk%s.json" % key.split("-")[0])
    lst = rd(p, {}).get("chapters", {}).get(key, []) if os.path.exists(p) else []
    out = []
    for x in lst:
        name = "%s_p%d" % (key, x["n"])
        raw = os.path.join(ROOT, "tools", "comics", "raw", "hsk" + key.split("-")[0], name + ".png")
        dst = os.path.join(ROOT, "hsk_truyen", "art", name + ".webp")
        if os.path.exists(raw) and (not os.path.exists(dst) or os.path.getmtime(dst) < os.path.getmtime(raw)):
            from PIL import Image
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            Image.open(raw).convert("RGB").save(dst, "WEBP", quality=80, method=6)
        if os.path.exists(dst):
            out.append([name, x["sents"][0], x["tag"]])
    return out


def build(keys):
    import numpy as np
    import soundfile as sf
    ST = stories()
    for k in keys:
        st, parts, now, sents, last = ST[k], [np.zeros(int(LEAD * SR), "float32")], LEAD, [], None
        flat = [x for p in st["p"] for x in p]
        for i, x in enumerate(flat):
            sents.append(dict(zh=x[0], vi=x[1], py=x[2], p=0, a=0, b=0, g=[], t=[]))
        for g in segments(k, st):
            takes = [i for i in range(TAKES) if os.path.exists(wav(g["id"], i) + ".json")]
            if not takes:
                sys.exit("%s: câu chưa đọc / chưa căn chữ: %s" % (k, g["text"]))
            sims = rd(os.path.join(CACHE, g["id"] + ".sim.json"), [])   # có thể thiếu bản cuối nếu lần đọc trước bị ngắt
            sc = {i: rd(wav(g["id"], i) + ".json")["score"] for i in takes}     # đọc đúng trước, rồi tới giống giọng nhân vật
            lead = g["who"].startswith("dan")       # người dẫn: chọn bản có tốc độ vừa nhất
            best = max(takes, key=lambda i: (min(sc[i], OK), -pace_cost(rd(wav(g["id"], i) + ".json")["ts"]) if lead else sims[i] if i < len(sims) else -1))
            meta = rd(wav(g["id"], best) + ".json")
            if not meta["ts"]:
                sys.exit("%s: không căn được chữ: %s" % (k, g["text"]))
            a, _ = sf.read(wav(g["id"], best), dtype="float32")
            slow = min(1, max(0.85, min(5.1 / pace(meta["ts"])[0], 7.5 / pace(meta["ts"])[1]))) if lead and meta["ts"] else 1
            if slow < 0.98:                          # vẫn hơi nhanh: giãn nhẹ, giữ cao độ
                tmp = os.path.join(CACHE, "gian.wav")
                subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav(g["id"], best), "-af", "atempo=%.3f" % slow, tmp], check=True)
                a, _ = sf.read(tmp, dtype="float32")
                meta["ts"] = [[t[0] / slow, t[1] / slow] for t in meta["ts"]]
            rms = float(np.sqrt(np.mean(a[np.abs(a) > 0.01] ** 2)))     # các giọng to bằng nhau
            a = np.clip(a * min(4.0, 0.09 / max(rms, 1e-4)), -0.97, 0.97)
            if last:
                gap = GAP_PARA if g["p"] != last["p"] else GAP_SENT if g["s"] != last["s"] else GAP_SEG
                parts.append(np.zeros(int(gap * SR), "float32"))
                now += int(gap * SR) / SR
            s = sents[g["s"]]
            s["p"] = g["p"]
            if not s["g"]:
                s["a"] = round(now, 2)
            s["g"].append([VOICES["voices"][g["who"]]["name"], g["a"], g["b"]])
            idx = [i for i in range(g["a"], g["b"]) if HAN.match(s["zh"][i])]
            s["t"] += [[i, round(now + t[0] / 1000, 2)] for i, t in zip(idx, meta["ts"])]
            parts.append(a)
            now += len(a) / SR
            s["b"] = round(now, 2)
            last = g
        parts.append(np.zeros(SR // 2, "float32"))
        tmp = os.path.join(CACHE, k + ".wav")
        sf.write(tmp, np.concatenate(parts), SR)
        os.makedirs(OUT, exist_ok=True)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp, "-ac", "1", "-b:a", "48k", os.path.join(OUT, k + ".mp3")], check=True)
        os.remove(tmp)
        d = dict(t=st["t"], tv=st["tv"], dur=round(now + 0.5, 1), s=sents, pn=panels(k))
        with open(os.path.join(OUT, k + ".js"), "w", encoding="utf-8") as f:
            f.write("/* SINH TỰ ĐỘNG bởi tools/story_audio/gen_story_audio.py — không sửa tay. */\n(window.HSK_TRUYEN = window.HSK_TRUYEN || {})[%s] = %s;\n"
                    % (json.dumps(k), json.dumps(d, ensure_ascii=False, separators=(",", ":"))))
        print(k, "%.0fs" % d["dur"], len(d["pn"]), "tranh", "%dKB" % (os.path.getsize(os.path.join(OUT, k + ".mp3")) // 1024))
    # mục lục = mọi bài đã có file
    idx = {}
    for f in glob.glob(os.path.join(OUT, "*.js")):
        s = open(f, encoding="utf-8").read()
        d = json.loads(s[s.index("] = ") + 4:s.rindex(";")])
        idx[os.path.basename(f)[:-3]] = [d["t"], d["tv"], d["dur"], d["pn"][0][0] if d["pn"] else "",
                                          len({p[0] for p in d["pn"]}), os.path.getsize(f[:-2] + "mp3")]
    with open(os.path.join(ROOT, "hsk_truyen", "truyen_index.js"), "w", encoding="utf-8") as f:
        f.write("/* SINH TỰ ĐỘNG bởi tools/story_audio/gen_story_audio.py: {bài: [tên, tên Việt, giây, tranh bìa, số tranh (_p1.._pN), số byte mp3]} — hai số cuối để shared/pwa.js tải offline */\nwindow.HSK_TRUYEN_INDEX = %s;\n"
                % json.dumps(dict(sorted(idx.items(), key=lambda x: [int(v) for v in x[0].split("-")])), ensure_ascii=False, separators=(",", ":")))


if __name__ == "__main__":
    cmd = dict(design=design, tts=tts, align=align, build=build).get(sys.argv[1] if len(sys.argv) > 1 else "")
    cmd(sys.argv[2:]) if cmd else print(__doc__)
