"""Công cụ CLI tạo file nghe học từ vựng HSK 100% offline (Phản xạ & Podcast).

Ví dụ chạy:
  tools\\audio_gen\\.venv\\Scripts\\python.exe tools\\audio_gen\\gen_hsk_audio.py --level 4 --units 1 --mode both
  tools\\audio_gen\\.venv\\Scripts\\python.exe tools\\audio_gen\\gen_hsk_audio.py --level 4 --units 1-5 --mode phanxa
"""
import argparse
import hashlib
import json
import os
import subprocess
import sys
import tempfile
import time

os.environ.setdefault("PYTHONIOENCODING", "utf-8")
os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import assemble
import build_web_data
import hsk_loader
import llm_script
import prep_voices

VI_PY = os.path.join(HERE, ".venv_vi", "Scripts", "python.exe")
VI_WORKER = os.path.join(HERE, "vi_worker.py")
PHAT_AM_PY = r"D:\Tho\Chinese\local_ai\phat_am\.venv\Scripts\python.exe"
QC_SCRIPT = os.path.join(HERE, "qc_zh.py")
CACHE_VI = os.path.join(HERE, "cache", "vi")
CACHE_ZH = os.path.join(HERE, "cache", "zh")
VI_CFG_PATH = os.path.join(HERE, "vi_config.json")


def _parse_range(spec: str, max_val: int) -> list:
    spec = spec.strip().lower()
    if spec == "all":
        return list(range(1, max_val + 1))
    out = []
    for part in spec.split(","):
        part = part.strip()
        if not part:
            continue
        if "-" in part:
            a, b = part.split("-", 1)
            out.extend(range(int(a), int(b) + 1))
        else:
            out.append(int(part))
    return sorted(set(x for x in out if 1 <= x <= max_val))


def _sha1(s: str) -> str:
    return hashlib.sha1(s.encode("utf-8")).hexdigest()[:16]


def _run_qc(tasks: list) -> dict:
    """Chạy qc_zh.py trên venv phat_am, trả về map id -> qc_result."""
    if not tasks:
        return {}
    fd, tmp_json = tempfile.mkstemp(suffix=".json")
    os.close(fd)
    try:
        with open(tmp_json, "w", encoding="utf-8") as f:
            json.dump(tasks, f, ensure_ascii=False)
        res = subprocess.run(
            [PHAT_AM_PY, QC_SCRIPT, tmp_json],
            capture_output=True, text=True, encoding="utf-8",
        )
        if res.returncode != 0:
            print(f"[Cảnh báo QC] Lỗi chạy FunASR: {res.stderr[:400]}")
            return {}
        for line in reversed(res.stdout.strip().splitlines()):
            if line.startswith("["):
                arr = json.loads(line)
                return {x["id"]: x for x in arr}
        return {}
    finally:
        if os.path.exists(tmp_json):
            os.remove(tmp_json)


def main():
    ap = argparse.ArgumentParser(description="Tạo file nghe học từ vựng HSK 100% offline")
    ap.add_argument("--level", default="4", help="Cấp HSK: vd 4 hoặc 1-6")
    ap.add_argument("--units", default="1", help="Số bài: vd 1, 1-5, 1,3,5, hoặc all")
    ap.add_argument("--mode", default="both", choices=["both", "phanxa", "podcast"], help="Chế độ audio")
    ap.add_argument("--llm-model", default=llm_script.DEFAULT_LLM, help="Model Ollama soạn kịch bản")
    ap.add_argument("--no-qc", action="store_true", help="Bỏ qua bước kiểm âm FunASR")
    ap.add_argument("--force-script", action="store_true", help="Tạo lại kịch bản LLM")
    ap.add_argument("--force-audio", action="store_true", help="Tạo lại audio TTS (bỏ qua cache)")
    args = ap.parse_args()

    t_start = time.time()
    all_levels = hsk_loader.load_all_levels()
    levels = _parse_range(args.level, 6)
    modes = ["phanxa", "podcast"] if args.mode == "both" else [args.mode]

    # ---------------- PHA 1: SOẠN KỊCH BẢN LLM ----------------
    print("=== PHA 1: SOẠN KỊCH BẢN BẰNG OLLAMA LOCAL ===")
    scripts = []
    used_ollama = False
    for lv in levels:
        max_u = len(all_levels[lv])
        unit_nums = _parse_range(args.units, max_u)
        for un in unit_nums:
            unit = all_levels[lv][un - 1]
            for mode in modes:
                script_path = os.path.join(llm_script.SCRIPTS_DIR, f"hsk{lv}_bai{un:02d}_{mode}.json")
                if args.force_script or not os.path.exists(script_path):
                    print(f"Đang soạn kịch bản HSK {lv} · Bài {un} ({mode})...")
                    used_ollama = True
                else:
                    print(f"Dùng kịch bản có sẵn: HSK {lv} · Bài {un} ({mode})")
                scripts.append(llm_script.build_script(unit, mode, model=args.llm_model, force=args.force_script))

    if used_ollama:
        print("Đang giải phóng VRAM Ollama trước khi chạy TTS...")
        llm_script.release_ollama_vram(args.llm_model)

    # ---------------- CHUẨN BỊ ĐƯỜNG DẪN CACHE ----------------
    os.makedirs(CACHE_VI, exist_ok=True)
    os.makedirs(CACHE_ZH, exist_ok=True)
    vi_cfg_str = open(VI_CFG_PATH, encoding="utf-8").read() if os.path.exists(VI_CFG_PATH) else "default"

    vi_tasks = {}
    zh_tasks = {}
    ep_wav_maps = []

    for sc in scripts:
        wmap = {}
        for idx, cue in enumerate(sc["cues"]):
            lang = cue.get("lang")
            if lang == "vi":
                txt = cue.get("vi", "").strip()
                key = _sha1(f"{vi_cfg_str}|{txt}")
                wav = os.path.join(CACHE_VI, f"{key}.wav")
                if args.force_audio and os.path.exists(wav):
                    os.remove(wav)
                vi_tasks[key] = {"id": key, "text": txt, "out_wav": wav}
                wmap[idx] = wav
            elif lang == "zh":
                txt = cue.get("zh", "").strip()
                spk = cue.get("spk", "f")
                spd = float(cue.get("speed", 1.0))
                key = _sha1(f"{spk}|{spd:.2f}|{txt}")
                wav = os.path.join(CACHE_ZH, f"{key}.wav")
                if args.force_audio and os.path.exists(wav):
                    os.remove(wav)
                zh_tasks[key] = {
                    "id": key, "text": txt, "spk": spk, "speed": spd,
                    "kind": cue.get("kind", "word"), "out_wav": wav,
                }
                wmap[idx] = wav
        ep_wav_maps.append((sc, wmap))

    # ---------------- PHA 2A: TIẾNG VIỆT (CPU OFFLINE) ----------------
    print(f"\n=== PHA 2A: TỔNG HỢP GIỌNG TIẾNG VIỆT ({len(vi_tasks)} đoạn) ===")
    missing_vi = [t for t in vi_tasks.values() if not os.path.exists(t["out_wav"])]
    if missing_vi:
        fd, vi_json = tempfile.mkstemp(suffix=".json")
        os.close(fd)
        try:
            with open(vi_json, "w", encoding="utf-8") as f:
                json.dump(missing_vi, f, ensure_ascii=False)
            subprocess.run([VI_PY, VI_WORKER, vi_json], check=True)
        finally:
            if os.path.exists(vi_json):
                os.remove(vi_json)
    else:
        print("Tất cả đoạn tiếng Việt đã có sẵn trong cache.")

    # ---------------- PHA 2B: TIẾNG TRUNG (GPU QWEN3-TTS + QC) ----------------
    print(f"\n=== PHA 2B: TỔNG HỢP GIỌNG TIẾNG TRUNG ({len(zh_tasks)} đoạn) ===")
    voices_meta = prep_voices.ensure_voices()
    missing_zh = [t for t in zh_tasks.values() if not os.path.exists(t["out_wav"])]

    tts_zh = None
    if missing_zh:
        import zh_tts
        tts_zh = zh_tts.QwenZhTTS(voices_meta)
        for i, t in enumerate(missing_zh, 1):
            tts_zh.synthesize(
                text=t["text"], spk=t["spk"], out_wav=t["out_wav"],
                speed=t["speed"], seed=42, is_word=(t["kind"] in ("word", "colloc")),
            )
            if i % 10 == 0 or i == len(missing_zh):
                print(f"  ZH TTS: {i}/{len(missing_zh)}")

    if not args.no_qc and zh_tasks:
        print("Đang chạy Auto-QC phát âm tiếng Trung bằng FunASR...")
        qc_list = [
            {"id": k, "wav": t["out_wav"], "expected_zh": t["text"], "kind": t["kind"]}
            for k, t in zh_tasks.items()
        ]
        qc_res = _run_qc(qc_list)
        if qc_res:
            words_qc = [v for k, v in qc_res.items() if zh_tasks[k]["kind"] in ("word", "colloc")]
            failed_words = [k for k, v in qc_res.items() if not v["ok"] and zh_tasks[k]["kind"] in ("word", "colloc")]
            sents_qc = [v for k, v in qc_res.items() if zh_tasks[k]["kind"] not in ("word", "colloc")]
            print(
                f"  QC lượt 1 — Từ/cụm: {len(words_qc)-len(failed_words)}/{len(words_qc)} đạt | "
                f"Câu: {sum(1 for x in sents_qc if x['ok'])}/{len(sents_qc)} đạt"
            )
            # Tự động sinh lại tối đa 2 lần cho các từ/cụm chưa khớp pinyin
            if failed_words:
                if tts_zh is None:
                    import zh_tts
                    tts_zh = zh_tts.QwenZhTTS(voices_meta)
                for retry_seed in (101, 202):
                    if not failed_words:
                        break
                    print(f"  Đang sinh lại {len(failed_words)} từ chưa đạt (seed={retry_seed})...")
                    cand_dir = tempfile.mkdtemp(prefix="qc_retry_")
                    retry_qc_tasks = []
                    cand_paths = {}
                    for k in failed_words:
                        t = zh_tasks[k]
                        cand_wav = os.path.join(cand_dir, f"{k}.wav")
                        tts_zh.synthesize(
                            text=t["text"], spk=t["spk"], out_wav=cand_wav,
                            speed=t["speed"], seed=retry_seed, is_word=True,
                        )
                        cand_paths[k] = cand_wav
                        retry_qc_tasks.append({
                            "id": k, "wav": cand_wav, "expected_zh": t["text"], "kind": t["kind"],
                        })
                    retry_res = _run_qc(retry_qc_tasks)
                    still_failed = []
                    for k in failed_words:
                        new_r = retry_res.get(k)
                        old_r = qc_res.get(k)
                        if new_r and (new_r["ok"] or new_r["score"] > (old_r["score"] if old_r else 0)):
                            os.replace(cand_paths[k], zh_tasks[k]["out_wav"])
                            qc_res[k] = new_r
                        if not (qc_res.get(k) and qc_res[k]["ok"]):
                            still_failed.append(k)
                    failed_words = still_failed
                    # dọn thư mục tạm
                    for p in cand_paths.values():
                        if os.path.exists(p):
                            os.remove(p)
                    os.rmdir(cand_dir)
                final_ok = sum(1 for k, v in qc_res.items() if zh_tasks[k]["kind"] in ("word", "colloc") and v["ok"])
                print(f"  QC sau sửa — Từ/cụm: {final_ok}/{len(words_qc)} đạt")
                if failed_words:
                    for k in failed_words:
                        r = qc_res[k]
                        print(f"    [Lưu ý] '{r['expected']}' ({r['exp_py']}) -> nghe '{r['heard']}' ({r['heard_py']}, score={r['score']})")

    if tts_zh is not None:
        tts_zh.unload()

    # ---------------- PHA 3: GHÉP MP3 + LRC + WEB DATA ----------------
    print("\n=== PHA 3: GHÉP MP3, LRC & CẬP NHẬT WEB ===")
    for sc, wmap in ep_wav_maps:
        manifest = assemble.assemble_episode(sc, wmap)
        dur_s = manifest["duration_ms"] / 1000.0
        print(f"  ✓ {manifest['mp3']} ({dur_s:.1f}s) + .lrc")

    build_web_data.build_web_data()
    print(f"\nHoàn tất trong {time.time() - t_start:.1f} giây.")


if __name__ == "__main__":
    main()
