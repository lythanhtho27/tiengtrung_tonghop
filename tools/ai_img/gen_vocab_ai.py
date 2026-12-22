#!/usr/bin/env python3
"""
tools/ai_img/gen_vocab_ai.py — Vẽ ảnh minh họa từ vựng bằng Qwen-Image (ComfyUI chạy ở máy nhà).

Cần: ComfyUI đang chạy, custom node ComfyUI-GGUF, và các model:
  models/diffusion_models/qwen-image-2512-Q4_K_M.gguf
  models/text_encoders/qwen_2.5_vl_7b_fp8_scaled.safetensors
  models/vae/qwen_image_vae.safetensors
  models/loras/Qwen-Image-2512-Lightning-8steps-V1.0-bf16.safetensors

Cách làm mặc định (người dùng chọn 12/2026: mỗi từ 1 ảnh, không duyệt từng ảnh):
  1. Vẽ:     python tools/ai_img/gen_vocab_ai.py draw PROMPTS.json [--only 猜,戴]
             → tools/ai_img/raw/<từ>_s<seed>k<k>.png (không commit). Ảnh đã có thì bỏ qua, chạy lại để vẽ tiếp.
  2. Nhập:   python tools/ai_img/gen_vocab_ai.py accept --auto PROMPTS.json --src "AI HSK 5"
             → lấy ảnh k0 của seed mới nhất mỗi từ; từ có giá trị null trong PROMPTS bị bỏ.
             WebP 360×270 vào shared/vocab_img/, ghi tools/vocab_img_meta.json, dựng lại shared/vocab_img_map.js.
  Ảnh nào sai nghĩa: sửa prompt rồi vẽ lại bằng --seed 2 (accept --auto tự lấy seed mới hơn), hoặc đặt null.

Máy yếu (GTX 1660 Super 6GB, ~30–40 giây/ảnh 640×480, không cần ComfyUI): stable-diffusion.cpp bản Vulkan + Z-Image Turbo Q4,
đặt trong tools/ai_img/local/ (không commit): bin/ (sd-server.exe), zit-q4.gguf (leejet/Z-Image-Turbo-GGUF Q4_K),
qwen3-4b-q4.gguf (unsloth/Qwen3-4B-GGUF Q4_K_M), ae.safetensors (Comfy-Org/z_image_turbo). Mở máy chủ rồi vẽ:
  cd tools/ai_img/local && bin/sd-server.exe --listen-port 1234 --diffusion-model zit-q4.gguf --vae ae.safetensors --llm qwen3-4b-q4.gguf --offload-to-cpu --attn-type off,diffusion=flash --vae-tiling
  python tools/ai_img/gen_vocab_ai.py draw PROMPTS.json --backend sd
  python tools/ai_img/gen_vocab_ai.py accept --auto PROMPTS.json --src "AI HSK 6" --model "Z-Image Turbo"

Khi muốn tự chọn trong nhiều bản: draw --n 4, rồi `review PROMPTS.json` → mở tools/scratch/review_ai_img.html,
bấm chọn, "Tải ai_picks.json", rồi `accept ai_picks.json`.

File prompt: {"words": {"từ": "mô tả cảnh bằng tiếng Anh", ...}}. Phong cách chung STYLE được ghép vào đầu.
Ảnh bị loại thì vẽ lại với --seed khác (seed cũ vẫn giữ tên file khác nhau nhờ --seed).
"""
import argparse
import base64
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
import zlib
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import fetch_vocab_img as fv  # noqa: E402  (dùng chung make_filename, meta, rebuild_outputs)

RAW = HERE / "raw"
REVIEW = ROOT / "tools" / "scratch" / "review_ai_img.html"

UNET = "qwen-image-2512-Q4_K_M.gguf"
CLIP = "qwen_2.5_vl_7b_fp8_scaled.safetensors"
VAE = "qwen_image_vae.safetensors"
LORA = "Qwen-Image-2512-Lightning-8steps-V1.0-bf16.safetensors"

# Đừng ghi "flashcard"/"card" ở đây: model sẽ vẽ cả tấm thẻ có viền bo góc nằm giữa nền.
STYLE = ("Flat vector illustration, full-bleed scene filling the entire image edge to edge, no border, no frame. "
         "Clean simple shapes, soft warm pastel colors, gentle shading, light cream background, one clear focal scene, "
         "expressive friendly characters, East Asian people. Absolutely no text, no letters, no numbers, "
         "no captions, no watermark. Scene: ")

# Z-Image hay để nền trống nếu ghi "light cream background" nên dùng câu phong cách riêng.
# Đừng ghi "characters / people" ở đây: model sẽ chèn thêm người thừa vào mọi cảnh (đã thử 12/2026).
STYLE_SD = ("Flat vector illustration, close-up composition, one clear focal subject, the scene fills the entire image edge to "
            "edge with a simple colorful background, no border, no frame. Clean simple shapes, soft warm pastel colors, "
            "gentle shading. Asian setting. No text, no letters, no numbers. Show only what the scene describes. Scene: ")


# ------------------------------------------------------------------ stable-diffusion.cpp (máy 6GB VRAM)
def sd_run(server, prompt, seed, w, h, steps, dest):
    body = json.dumps({"prompt": prompt, "seed": seed, "steps": steps, "cfg_scale": 1.0, "width": w, "height": h}).encode()
    req = urllib.request.Request(server + "/sdapi/v1/txt2img", data=body, headers={"Content-Type": "application/json"})
    try:
        imgs = json.load(urllib.request.urlopen(req, timeout=600)).get("images") or []
    except urllib.error.HTTPError as e:
        print("  ✗ lỗi:", e.read().decode("utf-8", "replace")[:300])
        return False
    if not imgs:
        return False
    dest.write_bytes(base64.b64decode(imgs[0]))
    return True


# ------------------------------------------------------------------ ComfyUI
def find_server(given):
    for s in ([given] if given else ["http://127.0.0.1:8188", "http://127.0.0.1:8000"]):
        try:
            urllib.request.urlopen(s.rstrip("/") + "/system_stats", timeout=3)
            return s.rstrip("/")
        except Exception:
            pass
    sys.exit("Không kết nối được ComfyUI (đã thử cổng 8188 và 8000). Mở ComfyUI trước, hoặc truyền --server.")


def workflow(prompt, seed, w, h, steps, lora):
    wf = {
        "1": {"class_type": "UnetLoaderGGUF", "inputs": {"unet_name": UNET}},
        "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": CLIP, "type": "qwen_image", "device": "default"}},
        "3": {"class_type": "VAELoader", "inputs": {"vae_name": VAE}},
        "5": {"class_type": "ModelSamplingAuraFlow", "inputs": {"model": ["4", 0] if lora else ["1", 0], "shift": 3.1}},
        "6": {"class_type": "CLIPTextEncode", "inputs": {"clip": ["2", 0], "text": prompt}},
        "7": {"class_type": "CLIPTextEncode", "inputs": {"clip": ["2", 0], "text": ""}},
        "8": {"class_type": "EmptySD3LatentImage", "inputs": {"width": w, "height": h, "batch_size": 1}},
        "9": {"class_type": "KSampler", "inputs": {
            "model": ["5", 0], "positive": ["6", 0], "negative": ["7", 0], "latent_image": ["8", 0],
            "seed": seed, "steps": steps, "cfg": 1.0 if lora else 2.5,
            "sampler_name": "euler", "scheduler": "simple", "denoise": 1.0}},
        "10": {"class_type": "VAEDecode", "inputs": {"samples": ["9", 0], "vae": ["3", 0]}},
        "11": {"class_type": "SaveImage", "inputs": {"images": ["10", 0], "filename_prefix": "vocab_ai/img"}},
    }
    if lora:
        wf["4"] = {"class_type": "LoraLoaderModelOnly",
                   "inputs": {"model": ["1", 0], "lora_name": LORA, "strength_model": 1.0}}
    return wf


def comfy_run(server, wf, dest):
    req = urllib.request.Request(server + "/prompt",
                                 data=json.dumps({"prompt": wf, "client_id": str(uuid.uuid4())}).encode(),
                                 headers={"Content-Type": "application/json"})
    try:
        pid = json.load(urllib.request.urlopen(req))["prompt_id"]
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", "replace")
        if "UnetLoaderGGUF" in body:
            sys.exit("ComfyUI chưa có node UnetLoaderGGUF: cài custom node ComfyUI-GGUF rồi khởi động lại ComfyUI.")
        sys.exit("ComfyUI từ chối workflow:\n" + body[:1500])
    while True:
        time.sleep(1.5)
        hist = json.load(urllib.request.urlopen(server + "/history/" + pid))
        if pid in hist:
            break
    h = hist[pid]
    if h.get("status", {}).get("status_str") == "error":
        msgs = [m for m in h["status"].get("messages", []) if m[0] == "execution_error"]
        print("  ✗ lỗi:", (msgs[0][1].get("exception_message", "") if msgs else "?")[:300])
        return False
    for out in h.get("outputs", {}).values():
        for img in out.get("images", []):
            q = urllib.parse.urlencode({"filename": img["filename"], "subfolder": img.get("subfolder", ""),
                                        "type": img["type"]})
            dest.write_bytes(urllib.request.urlopen(server + "/view?" + q).read())
            return True
    return False


# ------------------------------------------------------------------ dữ liệu
def load_prompts(path):
    d = json.loads(Path(path).read_text("utf-8"))
    return d.get("words", d)


def stem(word):
    return fv.make_filename(word)[:-5]  # bỏ ".webp"


def raw_files(word):
    return sorted(RAW.glob(stem(word) + "_*.png"))


def word_info():
    return {w["hz"]: w for w in fv.load_hsk_words({1, 2, 3, 4, 5, 6})}


# ------------------------------------------------------------------ lệnh
def cmd_draw(a):
    words = {k: v for k, v in load_prompts(a.prompts).items() if v}
    if a.only:
        keep = set(a.only.split(","))
        words = {k: v for k, v in words.items() if k in keep}
    sd = a.backend == "sd"
    if sd:
        server = (a.server or "http://127.0.0.1:1234").rstrip("/")
        a.width, a.height = a.width or 640, a.height or 480
    else:
        server = find_server(a.server)
        a.width, a.height = a.width or 768, a.height or 576
    RAW.mkdir(parents=True, exist_ok=True)
    jobs = [(w, k) for w in words for k in range(a.n)]
    todo = [(w, k) for w, k in jobs if not (RAW / f"{stem(w)}_s{a.seed}k{k}.png").exists()]
    print(f"{len(words)} từ × {a.n} ảnh = {len(jobs)} ảnh, cần vẽ {len(todo)}. Máy chủ: {server}")
    t0, done = time.time(), 0
    for w, k in todo:
        seed = (a.seed * 1000003 + zlib.crc32(f"{w}#{k}".encode())) % (2 ** 31)
        t = time.time()
        dest = RAW / f"{stem(w)}_s{a.seed}k{k}.png"
        if sd:
            ok = sd_run(server, STYLE_SD + words[w], seed, a.width, a.height, a.steps, dest)
        else:
            ok = comfy_run(server, workflow(STYLE + words[w], seed, a.width, a.height, a.steps, not a.no_lora), dest)
        done += ok
        avg = (time.time() - t0) / max(1, done)
        left = (len(todo) - done) * avg
        print(f"  {'✓' if ok else '✗'} {w} #{k}  {time.time() - t:.0f}s  (TB {avg:.0f}s/ảnh, còn ~{left / 60:.0f} phút)", flush=True)
    print(f"Xong {done}/{len(todo)} ảnh trong {(time.time() - t0) / 60:.1f} phút. Tiếp: lệnh review.")


def cmd_review(a):
    words = load_prompts(a.prompts)
    info = word_info()
    rows = []
    for w, p in words.items():
        files = raw_files(w)
        if not files:
            continue
        i = info.get(w, {})
        imgs = "".join(f'<img src="../ai_img/raw/{f.name}" data-f="{f.name}" loading="lazy">' for f in files)
        rows.append(f'<div class="row" data-w="{w}"><div class="hd"><b>{w}</b> {i.get("py", "")} · {i.get("vi", "")}'
                    f' <label><input type="checkbox" class="skip"> bỏ từ này</label></div>'
                    f'<div class="p">{p}</div><div class="imgs">{imgs}</div></div>')
    html = """<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Duyệt ảnh AI (%d từ)</title>
<style>body{font-family:system-ui,sans-serif;margin:16px;background:#f8fafc;color:#0f172a}
.bar{position:sticky;top:0;background:#fff;padding:10px;border:1px solid #cbd5e1;border-radius:8px;z-index:2;display:flex;gap:12px;align-items:center}
.row{background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:10px;margin:12px 0}
.row.done{border-color:#22c55e}.row.skipped{opacity:.45}.hd{font-size:18px}.hd b{font-size:26px;margin-right:6px}
.p{font-size:12px;color:#64748b;margin:4px 0 8px}.imgs{display:flex;gap:8px;flex-wrap:wrap}
.imgs img{width:300px;border:4px solid transparent;border-radius:6px;cursor:pointer}
.imgs img.on{border-color:#22c55e}button{font-size:15px;padding:6px 12px}</style></head><body>
<div class="bar"><b>Duyệt ảnh AI</b><span id="cnt"></span>
<button id="save">Tải ai_picks.json</button><span style="color:#64748b">Bấm ảnh để chọn; bấm lại để bỏ. Lựa chọn tự nhớ khi tải lại trang.</span></div>
%s
<script>
const K='review_ai_img_v1',S=JSON.parse(localStorage.getItem(K)||'{}');
function paint(){let n=0,s=0;document.querySelectorAll('.row').forEach(r=>{const v=S[r.dataset.w];
r.querySelectorAll('img').forEach(i=>i.classList.toggle('on',v===i.dataset.f));
r.querySelector('.skip').checked=v===null;r.classList.toggle('done',!!v);r.classList.toggle('skipped',v===null);
if(v)n++;if(v===null)s++;});document.getElementById('cnt').textContent=n+' chọn · '+s+' bỏ · '+
(document.querySelectorAll('.row').length-n-s)+' chưa xem';localStorage.setItem(K,JSON.stringify(S));}
document.addEventListener('click',e=>{const r=e.target.closest('.row');if(!r)return;const w=r.dataset.w;
if(e.target.tagName==='IMG'){S[w]=S[w]===e.target.dataset.f?undefined:e.target.dataset.f;paint();}
else if(e.target.classList.contains('skip')){S[w]=e.target.checked?null:undefined;paint();}});
document.getElementById('save').onclick=()=>{const b=new Blob([JSON.stringify(S,null,1)],{type:'application/json'});
const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='ai_picks.json';a.click();};
paint();
</script></body></html>""" % (len(rows), "\n".join(rows))
    REVIEW.parent.mkdir(parents=True, exist_ok=True)
    REVIEW.write_text(html, encoding="utf-8", newline="\n")
    print(f"Đã ghi {REVIEW.relative_to(ROOT)} ({len(rows)} từ). Mở bằng trình duyệt để chọn ảnh.")


def auto_picks(prompts_path):
    """Mỗi từ lấy ảnh k0 của seed lớn nhất (bản vẽ lại mới nhất)."""
    picks = {}
    for w, p in load_prompts(prompts_path).items():
        files = [f for f in raw_files(w) if f.stem.endswith("k0")]
        files.sort(key=lambda f: int(f.stem.rsplit("_s", 1)[1].split("k")[0]))
        picks[w] = files[-1].name if (p and files) else None
    return picks


def cmd_accept(a):
    if a.auto:
        picks = auto_picks(a.auto)
    elif a.picks:
        picks = json.loads(Path(a.picks).read_text("utf-8"))
    else:
        sys.exit("Cần file lựa chọn hoặc --auto PROMPTS.json")
    info = word_info()
    meta = fv.load_meta()
    fv.IMG_DIR.mkdir(parents=True, exist_ok=True)
    added = skipped = 0
    for w, fname in picks.items():
        if not fname:
            continue
        if w in meta and not a.force:
            print(f"  bỏ qua {w}: đã có ảnh ({meta[w].get('src')}); dùng --force để thay")
            skipped += 1
            continue
        im = Image.open(RAW / fname).convert("RGB")
        tw, th = 4, 3  # cắt giữa về 4:3 rồi thu nhỏ như ảnh Wikimedia hiện có
        W, H = im.size
        if W * th > H * tw:
            nw = H * tw // th
            im = im.crop(((W - nw) // 2, 0, (W - nw) // 2 + nw, H))
        else:
            nh = W * th // tw
            im = im.crop((0, (H - nh) // 2, W, (H - nh) // 2 + nh))
        im = im.resize((360, 270), Image.Resampling.LANCZOS)
        fn = fv.make_filename(w)
        im.save(fv.IMG_DIR / fn, "WEBP", quality=78, method=6)
        i = info.get(w, {})
        meta[w] = {"file": fn, "title": f"Ảnh vẽ bằng AI ({a.model})", "page": "",
                   "py": i.get("py", ""), "vi": i.get("vi", ""), "src": a.src or i.get("src", "AI"), "ai": True}
        added += 1
    total = fv.rebuild_outputs(meta)
    print(f"Đã nhập {added} ảnh (bỏ qua {skipped}). vocab_img_map.js hiện có {total} ảnh.")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    d = sub.add_parser("draw")
    d.add_argument("prompts")
    d.add_argument("--n", type=int, default=1, help="số ảnh mỗi từ (mặc định 1)")
    d.add_argument("--only", help="chỉ vẽ các từ này, ngăn bằng dấu phẩy")
    d.add_argument("--seed", type=int, default=1)
    d.add_argument("--width", type=int, help="mặc định 768 (comfy) / 640 (sd)")
    d.add_argument("--height", type=int, help="mặc định 576 (comfy) / 480 (sd)")
    d.add_argument("--steps", type=int, default=8)
    d.add_argument("--no-lora", action="store_true", help="không dùng Lightning (chậm hơn nhiều, nên --steps 25)")
    d.add_argument("--server")
    d.add_argument("--backend", choices=["comfy", "sd"], default="comfy", help="sd = stable-diffusion.cpp (máy 6GB VRAM)")
    r = sub.add_parser("review")
    r.add_argument("prompts")
    c = sub.add_parser("accept")
    c.add_argument("picks", nargs="?")
    c.add_argument("--auto", metavar="PROMPTS.json", help="tự lấy ảnh k0 mới nhất của mỗi từ, không cần duyệt")
    c.add_argument("--src", help='nhãn nguồn trong meta, ví dụ "AI HSK 4"')
    c.add_argument("--model", default="Qwen-Image 2512", help="tên model ghi vào meta")
    c.add_argument("--force", action="store_true")
    a = ap.parse_args()
    {"draw": cmd_draw, "review": cmd_review, "accept": cmd_accept}[a.cmd](a)


if __name__ == "__main__":
    main()
