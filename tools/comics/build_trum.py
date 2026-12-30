#!/usr/bin/env python3
"""Xuất tranh truyện "Những trang nhật ký bị xé" (Đấu trùm): raw/trum/cNN_p1.png → hom_nay/story/N.webp (640px)."""
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
OUT = HERE.parent.parent / "hom_nay" / "story"
OUT.mkdir(parents=True, exist_ok=True)
n = 0
for f in sorted((HERE / "raw" / "trum").glob("c*_p1.png")):
    im = Image.open(f).convert("RGB")
    im = im.resize((640, round(im.height * 640 / im.width)), Image.Resampling.LANCZOS)
    im.save(OUT / f"{int(f.name[1:3])}.webp", "WEBP", quality=82, method=6)
    n += 1
print("Đã xuất", n, "tranh vào", OUT)
