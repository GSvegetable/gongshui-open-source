"""Re-composite the real satellite imagery at 8192 px for a sharper ground texture."""
import json, math, os
import numpy as np
from PIL import Image

D = '/workspace/output/itomori/v3/data'
OUT = '/workspace/output/itomori/v3/web/data/scene'
LON_W, LON_E = 137.985, 138.235
LAT_S, LAT_N = 35.985, 36.165
TEX = 8192

out = np.zeros((TEX, TEX, 3), dtype=np.uint8)
cov = np.zeros((TEX, TEX), dtype=bool)
lons = np.linspace(LON_W, LON_E, TEX, dtype=np.float32)
lats = np.linspace(LAT_N, LAT_S, TEX, dtype=np.float32)
LX, LY = np.meshgrid(lons, lats)
for name in ['mosaic_z16_3600_13799', 'mosaic_z15_3599_13797', 'mosaic_z13']:
    pj = f'{D}/bing/{name}.jpg'
    if not os.path.exists(pj):
        continue
    m = json.load(open(f'{D}/bing/{name}.json'))
    src = np.asarray(Image.open(pj).convert('RGB'))
    H, W = src.shape[:2]
    px = (LX - m['lon_w']) / (m['lon_e'] - m['lon_w']) * W
    py = (m['lat_n'] - LY) / (m['lat_n'] - m['lat_s']) * H
    inside = (px >= 0) & (px < W) & (py >= 0) & (py < H)
    ix = np.clip(px, 0, W - 1).astype(np.int32)
    iy = np.clip(py, 0, H - 1).astype(np.int32)
    take = inside & (~cov)
    if take.any():
        out[take] = src[iy[take], ix[take]]
        cov[take] = True
    print(f'  {name}: inside {int(inside.sum())}, took {int(take.sum())}', flush=True)
    del src
    if cov.all():
        break
Image.fromarray(out).save(f'{OUT}/ground.jpg', quality=88, optimize=True)
print('wrote', f'{OUT}/ground.jpg', os.path.getsize(f'{OUT}/ground.jpg') // 1024, 'KB', flush=True)