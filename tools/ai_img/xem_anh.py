#!/usr/bin/env python3
"""Tạo trang xem mọi ảnh AI đã vẽ trong raw/ (kèm từ, pinyin, nghĩa) rồi mở bằng trình duyệt.

    python tools/ai_img/xem_anh.py        → tools/ai_img/raw/xem_anh.html (không commit)
Chạy lại để cập nhật ảnh mới vẽ.
"""
import html
import re
import sys
import webbrowser
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import fetch_vocab_img as fv  # noqa: E402

RAW = HERE / "raw"
words = {w["hz"]: w for w in fv.load_hsk_words({1, 2, 3, 4, 5, 6})}
items = []
for p in RAW.glob("v_*.png"):
    m = re.match(r"v_((?:[0-9a-f]+_)+)[0-9a-f]{8}_s(\d+)k(\d+)$", p.stem)
    if m:
        items.append((p.stat().st_mtime, p.name, "".join(chr(int(c, 16)) for c in m[1].strip("_").split("_")), m[2]))
items.sort(reverse=True)
cards = ""
for _, name, hz, seed in items:
    w = words.get(hz, {})
    note = " · ".join(str(w[k]) for k in ("py", "vi") if w.get(k))
    cards += (f'<figure><a href="{name}" target="_blank"><img loading="lazy" src="{name}"></a>'
              f'<figcaption><b>{html.escape(hz)}</b> <small>bản {seed}</small><br>{html.escape(note)}</figcaption></figure>\n')
boss = "".join(f'<figure><img loading="lazy" src="../../../hom_nay/boss/{i}.webp"><figcaption>Trùm {i + 1}</figcaption></figure>'
               for i in range(12) if (HERE.parent.parent / f"hom_nay/boss/{i}.webp").exists())
out = RAW / "xem_anh.html"
out.write_text(f"""<!DOCTYPE html><html lang="vi"><meta charset="utf-8"><title>Ảnh AI đã vẽ</title>
<style>body{{font-family:sans-serif;margin:20px;background:#f6f3ee;color:#222}}.g{{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px}}
figure{{margin:0;background:#fff;border-radius:10px;overflow:hidden;box-shadow:0 1px 4px #0002}}img{{width:100%;display:block}}figcaption{{padding:8px 10px;font-size:14px}}b{{font-size:22px}}small{{color:#888}}</style>
<h1>Ảnh AI đã vẽ: {len(items)}</h1><p>Mới nhất ở trên. Bấm ảnh để xem cỡ gốc.</p><div class="g">{cards}</div><h2>12 trùm</h2><div class="g">{boss}</div></html>""", encoding="utf-8")
print(len(items), "ảnh →", out)
if "--no-open" not in sys.argv:
    webbrowser.open(out.as_uri())
