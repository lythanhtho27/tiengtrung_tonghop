"""Pha 1: Dùng Ollama local (qwen3:30b) soạn kịch bản cho chế độ Phản xạ & Podcast."""
import json
import os
import random
import re
import subprocess
import sys
import time
import requests
from pypinyin import pinyin, Style

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPTS_DIR = os.path.join(HERE, "scripts")
DEFAULT_LLM = "qwen3:30b-a3b-instruct-2507-q4_K_M"
OLLAMA_URL = "http://127.0.0.1:11434"


def ensure_ollama():
    """Đảm bảo Ollama server đang chạy trên localhost:11434."""
    try:
        r = requests.get(f"{OLLAMA_URL}/api/tags", timeout=3)
        if r.status_code == 200:
            return
    except requests.RequestException:
        pass
    print("Đang khởi động Ollama server...")
    subprocess.Popen(["ollama", "serve"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(20):
        time.sleep(0.8)
        try:
            r = requests.get(f"{OLLAMA_URL}/api/tags", timeout=2)
            if r.status_code == 200:
                return
        except requests.RequestException:
            pass
    raise RuntimeError("Không kết nối được Ollama tại http://127.0.0.1:11434")


def release_ollama_vram(model: str):
    """Giải phóng VRAM của Ollama trước khi nạp Qwen3-TTS lên GPU."""
    try:
        requests.post(
            f"{OLLAMA_URL}/api/generate",
            json={"model": model, "keep_alive": 0},
            timeout=10,
        )
        time.sleep(1.5)
    except requests.RequestException:
        pass


def _strip_think(text: str) -> str:
    text = re.sub(r"<think>.*?</think>", "", text, flags=re.S).strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    return text.strip()


def _ollama_json(model: str, messages: list, temperature: float = 0.4) -> dict:
    payload = {
        "model": model,
        "messages": messages,
        "stream": False,
        "think": False,
        "format": "json",
        "options": {"temperature": temperature, "num_ctx": 8192},
    }
    r = requests.post(f"{OLLAMA_URL}/api/chat", json=payload, timeout=300)
    r.raise_for_status()
    raw = r.json().get("message", {}).get("content", "")
    cleaned = _strip_think(raw)
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        m = re.search(r"\{.*\}", cleaned, flags=re.S)
        if m:
            return json.loads(m.group(0))
        raise RuntimeError(f"Ollama trả JSON không hợp lệ:\n{cleaned[:500]}")


def to_pinyin(zh: str) -> str:
    """Sinh pinyin có dấu từ chuỗi chữ Hán."""
    if not zh:
        return ""
    parts = pinyin(zh, style=Style.TONE, heteronym=False)
    out = []
    for p in parts:
        tok = p[0]
        if tok in ("，", "。", "？", "！", "、", "：", "；", "“", "”", ",", ".", "?", "!"):
            if out:
                out[-1] = out[-1] + tok
            else:
                out.append(tok)
        else:
            out.append(tok)
    return " ".join(out)


def _clean_vi_fallback(vi: str) -> str:
    t = re.sub(r"\([^)]*\)", "", vi or "").strip()
    t = t.replace("/", ", ")
    t = re.sub(r"\s+", " ", t).strip(" ,.;")
    return t or vi


def _generate_phanxa_script(unit: dict, model: str) -> dict:
    lv = unit["level"]
    un = unit["unit_num"]
    words = unit["words"]

    word_payload = []
    for w in words:
        word_payload.append({
            "hz": w["spoken"],
            "py": w["py"],
            "vi": w["vi"],
            "hv": w["hv"],
            "is_ff": w["is_ff"],
            "collocs": w["collocs"][:3],
            "ex_raw": w["ex"],
            "exvi_raw": w["exvi"],
            "doc_ex": w["doc_ex"],
            "doc_exvi": w["doc_exvi"],
        })

    sys_prompt = (
        "Bạn là chuyên gia biên soạn audio học từ vựng tiếng Trung (HSK) cho người Việt. "
        "Hãy trả về đúng định dạng JSON, không thêm lời bình ngoài JSON."
    )
    user_prompt = (
        f"Hãy chuẩn bị nội dung cho {len(words)} từ vựng HSK {lv} (Bài {un}) dùng cho audio luyện phản xạ.\n"
        "Với mỗi từ trong danh sách đầu vào, trả về đúng 1 phần tử trong mảng `items` theo đúng thứ tự:\n"
        "- `hz`: giữ nguyên chữ Hán đầu vào.\n"
        "- `vi_spoken`: nghĩa tiếng Việt thật ngắn gọn, tự nhiên để đọc thành tiếng (tối đa 1–2 nghĩa chính, bỏ ký hiệu '/', bỏ ngoặc đơn giải thích dài dòng, đổi '%' thành 'phần trăm').\n"
        "- `hv_note`: nếu là từ Hán Việt dễ nhớ nghĩa (vd 'an toàn', 'bảo vệ'), viết rất ngắn dạng 'Hán Việt: ...'; nếu `is_ff` là true, viết 'Chú ý: Hán Việt dễ hiểu nhầm nghĩa'; nếu âm Hán Việt không giúp nhớ nghĩa thì để chuỗi rỗng ''.\n"
        "- `colloc`: 1 cụm kết hợp tự nhiên 2–5 chữ Hán chứa từ đó (ưu tiên từ `collocs` nếu có, không dùng dấu gạch chéo hoặc ký hiệu ~).\n"
        "- `ex_zh`: 1 câu ví dụ ngắn (7–18 chữ Hán), tự nhiên, chuẩn ngữ pháp, đúng trình độ HSK {lv} trở xuống, BẮT BUỘC chứa từ `hz` (nếu `ex_raw` hoặc `doc_ex` đã tự nhiên và đúng từ thì có thể dùng hoặc rút gọn lại cho hay; tránh câu lỗi hoặc cụt).\n"
        "- `ex_vi`: bản dịch tiếng Việt tự nhiên, ngắn gọn của `ex_zh` (không viết hoa toàn bộ chữ cái, đọc trôi chảy).\n\n"
        "Đầu ra JSON: {\"items\": [...]}\n\n"
        f"Danh sách từ:\n{json.dumps(word_payload, ensure_ascii=False)}"
    )

    data = _ollama_json(model, [
        {"role": "system", "content": sys_prompt},
        {"role": "user", "content": user_prompt},
    ], temperature=0.35)

    by_hz = {it.get("hz", ""): it for it in data.get("items", []) if isinstance(it, dict)}
    items = []
    for i, w in enumerate(words):
        raw_list = data.get("items", [])
        it = by_hz.get(w["spoken"]) or (raw_list[i] if i < len(raw_list) and isinstance(raw_list[i], dict) else {})
        ex_zh = (it.get("ex_zh") or w["doc_ex"] or w["ex"] or "").strip()
        ex_vi = (it.get("ex_vi") or w["doc_exvi"] or w["exvi"] or "").strip()
        if w["spoken"] not in ex_zh and w["ex"] and w["spoken"] in w["ex"]:
            ex_zh, ex_vi = w["ex"], w["exvi"]
        vi_sp = (it.get("vi_spoken") or _clean_vi_fallback(w["vi"])).replace("%", " phần trăm").strip()
        hv_note = (it.get("hv_note") or "").strip()
        colloc = (it.get("colloc") or (w["collocs"][0] if w["collocs"] else "")).strip()
        items.append({
            "hz": w["spoken"],
            "py": w["py"],
            "vi": w["vi"],
            "hv": w["hv"],
            "vi_spoken": vi_sp,
            "hv_note": hv_note,
            "colloc": colloc,
            "ex_zh": ex_zh,
            "ex_vi": ex_vi,
            "ex_py": to_pinyin(ex_zh),
        })

    cues = []
    cues.append({
        "sec": "intro", "kind": "intro", "spk": "vi", "lang": "vi", "speed": 1.0,
        "zh": "", "py": "",
        "vi": f"HSK cấp {lv}, bài {un}: gồm {len(items)} từ vựng, chế độ luyện nghe phản xạ.",
        "pause_ms": 900, "chime": "section",
    })

    # Phần 1: Nạp từ
    for idx, it in enumerate(items, 1):
        zh_spk = "f" if idx % 2 == 1 else "m"
        cues.append({
            "sec": "learn", "kind": "word", "spk": "f", "lang": "zh", "speed": 0.85,
            "w": it["hz"], "zh": it["hz"], "py": it["py"], "vi": it["vi_spoken"],
            "pause_ms": 1500,
        })
        vi_explain = it["vi_spoken"] + (f". {it['hv_note']}." if it["hv_note"] else "")
        cues.append({
            "sec": "learn", "kind": "meaning", "spk": "vi", "lang": "vi", "speed": 1.0,
            "w": it["hz"], "zh": it["hz"], "py": it["py"], "vi": vi_explain,
            "pause_ms": 400,
        })
        if it["colloc"] and it["colloc"] != it["hz"]:
            cues.append({
                "sec": "learn", "kind": "colloc", "spk": zh_spk, "lang": "zh", "speed": 1.0,
                "w": it["hz"], "zh": it["colloc"], "py": to_pinyin(it["colloc"]), "vi": it["vi_spoken"],
                "pause_ms": 900,
            })
        if it["ex_zh"]:
            cues.append({
                "sec": "learn", "kind": "example", "spk": zh_spk, "lang": "zh", "speed": 1.0,
                "w": it["hz"], "zh": it["ex_zh"], "py": it["ex_py"], "vi": it["ex_vi"],
                "pause_ms": 2500,
            })
            cues.append({
                "sec": "learn", "kind": "example_vi", "spk": "vi", "lang": "vi", "speed": 1.0,
                "w": it["hz"], "zh": it["ex_zh"], "py": it["ex_py"], "vi": it["ex_vi"],
                "pause_ms": 400,
            })
            cues.append({
                "sec": "learn", "kind": "example_repeat", "spk": "m" if zh_spk == "f" else "f",
                "lang": "zh", "speed": 1.0,
                "w": it["hz"], "zh": it["ex_zh"], "py": it["ex_py"], "vi": it["ex_vi"],
                "pause_ms": 700, "chime": "word" if idx < len(items) else None,
            })

    # Phần 2: Ôn ngược Việt -> Trung
    cues.append({
        "sec": "recall", "kind": "section_intro", "spk": "vi", "lang": "vi", "speed": 1.0,
        "zh": "", "py": "",
        "vi": "Phần hai: ôn ngược từ tiếng Việt sang tiếng Trung. Bạn hãy tự nói tiếng Trung trong khoảng lặng.",
        "pause_ms": 1000, "chime": "section",
    })
    shuffled = items[:]
    random.Random(lv * 1000 + un).shuffle(shuffled)
    for idx, it in enumerate(shuffled, 1):
        cues.append({
            "sec": "recall", "kind": "prompt_vi", "spk": "vi", "lang": "vi", "speed": 1.0,
            "w": it["hz"], "zh": "", "py": "", "vi": it["vi_spoken"],
            "pause_ms": 2500,
        })
        cues.append({
            "sec": "recall", "kind": "answer_zh", "spk": "f" if idx % 2 == 1 else "m",
            "lang": "zh", "speed": 1.0,
            "w": it["hz"], "zh": it["hz"], "py": it["py"], "vi": it["vi_spoken"],
            "pause_ms": 700,
        })
        cues.append({
            "sec": "recall", "kind": "answer_zh2", "spk": "m" if idx % 2 == 1 else "f",
            "lang": "zh", "speed": 1.0,
            "w": it["hz"], "zh": it["hz"], "py": it["py"], "vi": it["vi_spoken"],
            "pause_ms": 800, "chime": "word" if idx < len(shuffled) else None,
        })

    cues.append({
        "sec": "outro", "kind": "outro", "spk": "vi", "lang": "vi", "speed": 1.0,
        "zh": "", "py": "",
        "vi": f"Bạn đã hoàn thành bài {un}, HSK cấp {lv}. Hẹn gặp lại ở bài tiếp theo.",
        "pause_ms": 500,
    })

    return {
        "id": f"hsk{lv}_bai{un:02d}_phanxa",
        "level": lv,
        "unit": un,
        "mode": "phanxa",
        "title": f"HSK {lv} · Bài {un} — Nghe phản xạ",
        "words": items,
        "cues": cues,
    }


def _generate_podcast_script(unit: dict, model: str) -> dict:
    lv = unit["level"]
    un = unit["unit_num"]
    words = unit["words"]
    target_list = [{"hz": w["spoken"], "py": w["py"], "vi": _clean_vi_fallback(w["vi"])} for w in words]

    sys_prompt = (
        "Bạn là biên kịch podcast dạy tiếng Trung cho người Việt. "
        "Hãy viết hội thoại tự nhiên, đời thường, không gượng gạo, dùng từ vựng trong phạm vi HSK {lv} trở xuống. "
        "Trả về đúng định dạng JSON hợp lệ."
    ).replace("{lv}", str(lv))

    user_prompt = (
        f"Hãy tạo 1 tập Mini-Podcast cho HSK {lv} Bài {un} gồm {len(target_list)} từ mục tiêu:\n"
        f"{json.dumps(target_list, ensure_ascii=False)}\n\n"
        "Yêu cầu:\n"
        "1. `title_vi`: tiêu đề tiếng Việt ngắn gọn hấp dẫn cho câu chuyện/hội thoại.\n"
        "2. `scene_vi`: 1–2 câu giới thiệu bối cảnh tình huống bằng tiếng Việt (tự nhiên để đọc mở đầu).\n"
        "3. `dialogue`: mảng 10–14 lượt thoại giữa 2 người bạn: `spk` là 'f' (Tiểu Mỹ) hoặc 'm' (Tiểu Minh). "
        "BẮT BUỘC phải xuất hiện TẤT CẢ các từ trong danh sách mục tiêu (đúng mặt chữ Hán) một cách tự nhiên. "
        "Mỗi lượt gồm `spk`, `zh` (1–2 câu ngắn tự nhiên), `vi` (dịch tiếng Việt tự nhiên).\n"
        "4. `vocab`: mảng giải thích cho ĐÚNG {n} từ mục tiêu theo thứ tự xuất hiện (hoặc danh sách), mỗi mục gồm: "
        "`hz`, `vi_spoken` (nghĩa ngắn gọn để đọc), `usage_vi` (1 câu ngắn tiếng Việt giải thích cách dùng thực tế trong hội thoại), "
        "`quote_zh` (1 câu ngắn trích hoặc biến thể đơn giản chứa từ đó), `quote_vi` (dịch tiếng Việt).\n\n"
        "Đầu ra JSON: {\"title_vi\": \"...\", \"scene_vi\": \"...\", \"dialogue\": [...], \"vocab\": [...]}"
    ).replace("{n}", str(len(target_list)))

    messages = [
        {"role": "system", "content": sys_prompt},
        {"role": "user", "content": user_prompt},
    ]
    data = _ollama_json(model, messages, temperature=0.6)

    # Kiểm tra đủ 100% từ mục tiêu trong hội thoại; thiếu thì nhắc LLM sửa tối đa 2 lần
    for attempt in range(2):
        dlg_text = "\n".join(d.get("zh", "") for d in data.get("dialogue", []))
        missing = [w["spoken"] for w in words if w["spoken"] not in dlg_text]
        if not missing:
            break
        print(f"  [Podcast] Lượt {attempt+1} thiếu {len(missing)} từ: {missing}, yêu cầu bổ sung...")
        messages.append({"role": "assistant", "content": json.dumps(data, ensure_ascii=False)})
        messages.append({
            "role": "user",
            "content": (
                f"Hội thoại hiện đang thiếu các từ bắt buộc sau: {json.dumps(missing, ensure_ascii=False)}. "
                "Hãy chỉnh sửa hoặc thêm 1–2 lượt thoại vào `dialogue` (và cập nhật `vocab` nếu thiếu) để TẤT CẢ "
                "các từ này xuất hiện đầy đủ, tự nhiên trong `dialogue`. Trả về trọn bộ JSON như cấu trúc cũ."
            ),
        })
        data = _ollama_json(model, messages, temperature=0.55)

    dialogue = [d for d in data.get("dialogue", []) if d.get("zh")]
    vocab_map = {v.get("hz", ""): v for v in data.get("vocab", []) if isinstance(v, dict)}
    vocab_items = []
    for w in words:
        v = vocab_map.get(w["spoken"], {})
        q_zh = (v.get("quote_zh") or w["doc_ex"] or w["ex"] or "").strip()
        q_vi = (v.get("quote_vi") or w["doc_exvi"] or w["exvi"] or "").strip()
        vi_sp = (v.get("vi_spoken") or _clean_vi_fallback(w["vi"])).replace("%", " phần trăm").strip()
        usage_vi = (v.get("usage_vi") or "").strip()
        vocab_items.append({
            "hz": w["spoken"],
            "py": w["py"],
            "vi": w["vi"],
            "hv": w["hv"],
            "vi_spoken": vi_sp,
            "usage_vi": usage_vi,
            "quote_zh": q_zh,
            "quote_py": to_pinyin(q_zh),
            "quote_vi": q_vi,
        })

    title_vi = (data.get("title_vi") or f"Hội thoại HSK {lv} Bài {un}").strip()
    scene_vi = (data.get("scene_vi") or f"Hôm nay chúng ta cùng nghe hội thoại luyện {len(words)} từ vựng HSK {lv}.").strip()

    cues = []
    cues.append({
        "sec": "intro", "kind": "intro", "spk": "vi", "lang": "vi", "speed": 1.0,
        "zh": "", "py": "",
        "vi": f"Podcast HSK {lv}, bài {un}: {title_vi}. {scene_vi} Phần một: nghe hội thoại tốc độ chậm.",
        "pause_ms": 900, "chime": "section",
    })

    # Phần 1: Hội thoại chậm (0.85x)
    for d in dialogue:
        spk = "f" if d.get("spk") == "f" else "m"
        zh = d.get("zh", "").strip()
        vi = d.get("vi", "").strip()
        cues.append({
            "sec": "dialog_slow", "kind": "line", "spk": spk, "lang": "zh", "speed": 0.85,
            "zh": zh, "py": to_pinyin(zh), "vi": vi,
            "pause_ms": 700,
        })

    # Phần 2: Giải thích từ vựng theo mạch bài
    cues.append({
        "sec": "vocab_breakdown", "kind": "section_intro", "spk": "vi", "lang": "vi", "speed": 1.0,
        "zh": "", "py": "",
        "vi": "Phần hai: giải thích các từ vựng chính trong hội thoại.",
        "pause_ms": 800, "chime": "section",
    })
    for idx, it in enumerate(vocab_items, 1):
        zh_spk = "f" if idx % 2 == 1 else "m"
        cues.append({
            "sec": "vocab_breakdown", "kind": "word", "spk": zh_spk, "lang": "zh", "speed": 0.9,
            "w": it["hz"], "zh": it["hz"], "py": it["py"], "vi": it["vi_spoken"],
            "pause_ms": 600,
        })
        explain = f"{it['vi_spoken']}." + (f" {it['usage_vi']}" if it["usage_vi"] else "")
        cues.append({
            "sec": "vocab_breakdown", "kind": "meaning", "spk": "vi", "lang": "vi", "speed": 1.0,
            "w": it["hz"], "zh": it["hz"], "py": it["py"], "vi": explain,
            "pause_ms": 400,
        })
        if it["quote_zh"]:
            cues.append({
                "sec": "vocab_breakdown", "kind": "example", "spk": "m" if zh_spk == "f" else "f",
                "lang": "zh", "speed": 1.0,
                "w": it["hz"], "zh": it["quote_zh"], "py": it["quote_py"], "vi": it["quote_vi"],
                "pause_ms": 1800, "chime": "word" if idx < len(vocab_items) else None,
            })

    # Phần 3: Nghe lại tốc độ chuẩn (1.0x)
    cues.append({
        "sec": "dialog_normal", "kind": "section_intro", "spk": "vi", "lang": "vi", "speed": 1.0,
        "zh": "", "py": "",
        "vi": "Phần ba: nghe lại toàn bộ hội thoại với tốc độ tự nhiên.",
        "pause_ms": 800, "chime": "section",
    })
    for d in dialogue:
        spk = "f" if d.get("spk") == "f" else "m"
        zh = d.get("zh", "").strip()
        vi = d.get("vi", "").strip()
        cues.append({
            "sec": "dialog_normal", "kind": "line", "spk": spk, "lang": "zh", "speed": 1.0,
            "zh": zh, "py": to_pinyin(zh), "vi": vi,
            "pause_ms": 450,
        })

    cues.append({
        "sec": "outro", "kind": "outro", "spk": "vi", "lang": "vi", "speed": 1.0,
        "zh": "", "py": "",
        "vi": f"Hết tập podcast HSK {lv} bài {un}. Hãy nghe lại nếu cần luyện phản xạ tự nhiên hơn.",
        "pause_ms": 500,
    })

    return {
        "id": f"hsk{lv}_bai{un:02d}_podcast",
        "level": lv,
        "unit": un,
        "mode": "podcast",
        "title": f"HSK {lv} · Bài {un} — Podcast: {title_vi}",
        "scene_vi": scene_vi,
        "words": vocab_items,
        "cues": cues,
    }


def build_script(unit: dict, mode: str, model: str = DEFAULT_LLM, force: bool = False) -> dict:
    """Soạn (hoặc đọc cache) kịch bản cho 1 tập và trả về dict."""
    os.makedirs(SCRIPTS_DIR, exist_ok=True)
    lv, un = unit["level"], unit["unit_num"]
    out_path = os.path.join(SCRIPTS_DIR, f"hsk{lv}_bai{un:02d}_{mode}.json")
    if not force and os.path.exists(out_path):
        with open(out_path, "r", encoding="utf-8") as f:
            return json.load(f)

    ensure_ollama()
    if mode == "phanxa":
        script = _generate_phanxa_script(unit, model)
    elif mode == "podcast":
        script = _generate_podcast_script(unit, model)
    else:
        raise ValueError(f"Mode không hợp lệ: {mode}")

    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(script, f, ensure_ascii=False, indent=2)
    return script
