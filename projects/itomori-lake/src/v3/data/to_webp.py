import os
from PIL import Image

SRC = '/workspace/output/itomori/v3/renders'
DST = '/workspace/output/itomori/v3/plates'
os.makedirs(DST, exist_ok=True)
JOBS = [('final_dusk.png', 'dusk.webp', 1600, 900),
        ('final_day.png', 'day.webp', 1600, 900),
        ('final_map_sq.png', 'map.webp', 1024, 1024)]
for src, dst, w, h in JOBS:
    im = Image.open(f'{SRC}/{src}').convert('RGB')
    assert im.size == (w, h), (im.size, (w, h))
    q = 84
    while True:
        im.save(f'{DST}/{dst}', 'WEBP', quality=q, method=6)
        kb = os.path.getsize(f'{DST}/{dst}') / 1024
        if kb <= 860 or q <= 40:
            break
        q -= 4
    print(f'{dst}  {w}x{h}  q={q}  {kb:.0f} KB  ok={20 < kb < 900}', flush=True)