#!/usr/bin/env python3
"""tools/ai_img/boss_img.py — đưa ảnh 12 con trùm (raw/ của prompts_boss.json) vào hom_nay/boss/0.webp … 11.webp (240×240)."""
from PIL import Image
import gen_vocab_ai as g

OUT = g.ROOT / "hom_nay" / "boss"
OUT.mkdir(parents=True, exist_ok=True)
for i, (w, f) in enumerate(g.auto_picks(g.HERE / "prompts_boss.json").items()):
    if not f:
        print("  thiếu ảnh:", w)
        continue
    im = Image.open(g.RAW / f).convert("RGB").resize((240, 240), Image.Resampling.LANCZOS)
    im.save(OUT / f"{i}.webp", "WEBP", quality=80, method=6)
print("Xong:", OUT)
