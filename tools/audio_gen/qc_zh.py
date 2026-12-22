"""Auto-QC phát âm tiếng Trung bằng FunASR paraformer-zh (chạy trên CPU qua venv phat_am)."""
import difflib
import json
import logging
import os
import re
import sys

logging.disable(logging.WARNING)
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

from pypinyin import lazy_pinyin


def _hanzi(s: str) -> str:
    return "".join(ch for ch in (s or "") if "\u4e00" <= ch <= "\u9fff")


def _base_py(s: str) -> str:
    hz = _hanzi(s)
    if not hz:
        return ""
    return " ".join(lazy_pinyin(hz))


def main():
    if len(sys.argv) < 2:
        print("Usage: qc_zh.py <tasks.json>", file=sys.stderr)
        sys.exit(1)
    with open(sys.argv[1], "r", encoding="utf-8") as f:
        tasks = json.load(f)

    from funasr import AutoModel
    asr = AutoModel(model="paraformer-zh", disable_update=True, device="cpu", hub="hf")

    results = []
    for item in tasks:
        wav = item["wav"]
        exp = item["expected_zh"]
        kind = item.get("kind", "word")
        res = asr.generate(input=wav)
        heard = (res[0].get("text", "") if res else "").replace(" ", "")
        exp_py = _base_py(exp)
        heard_py = _base_py(heard)
        ratio = difflib.SequenceMatcher(None, exp_py.replace(" ", ""), heard_py.replace(" ", "")).ratio()
        if kind in ("word", "colloc"):
            ok = exp_py == heard_py
        else:
            ok = ratio >= 0.72
        results.append({
            "id": item["id"],
            "expected": exp,
            "heard": heard,
            "exp_py": exp_py,
            "heard_py": heard_py,
            "score": round(ratio, 3),
            "ok": ok,
        })

    print(json.dumps(results, ensure_ascii=False))


if __name__ == "__main__":
    main()
