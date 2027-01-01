"""Bake a contact-shadow / ambient-occlusion map of the building footprints.

The footprints darken the ground right under and around each house, so the
instanced boxes sit on the terrain instead of floating on top of a photo.
"""
import json, os, struct
import numpy as np
from PIL import Image

OUT = '/workspace/output/itomori/v4/web/data'
N = 1024

meta = json.load(open(f'{OUT}/meta.json'))
near = {'lon_w': 138.106, 'lon_e': 138.142, 'lat_s': 36.038, 'lat_n': 36.074}
mLon = 111320 * np.cos(36.15 * np.pi / 180)
x0 = (near['lon_w'] - meta['lon_w']) * mLon
x1 = (near['lon_e'] - meta['lon_w']) * mLon
y0 = (near['lat_s'] - meta['lat_s']) * 111320
y1 = (near['lat_n'] - meta['lat_s']) * 111320

raw = open(f'{OUT}/buildings.bin', 'rb').read()
count, stride = struct.unpack('<II', raw[4:12])
arr = np.frombuffer(raw, dtype=np.float32, count=count * stride, offset=16).reshape(count, stride)

gx = np.linspace(x0, x1, N, dtype=np.float32)
gy = np.linspace(y1, y0, N, dtype=np.float32)
GX, GY = np.meshgrid(gx, gy)

dark = np.zeros((N, N), dtype=np.float32)
sel = (arr[:, 0] > x0 - 40) & (arr[:, 0] < x1 + 40) & (arr[:, 1] > y0 - 40) & (arr[:, 1] < y1 + 40)
print('buildings in window:', int(sel.sum()), 'of', count, flush=True)

px_per_m = N / (x1 - x0)
R = max(3, int(14 * px_per_m))
for bx, by, bw, bd, bh in arr[sel][:, :5]:
    cx = (bx - x0) / (x1 - x0) * N
    cy = (y1 - by) / (y1 - y0) * N
    r = int(max(2.0, max(bw, bd) * 0.75 * px_per_m)) + 2
    r = min(r, 40)
    ix0, ix1 = int(max(0, cx - r)), int(min(N, cx + r + 1))
    iy0, iy1 = int(max(0, cy - r)), int(min(N, cy + r + 1))
    if ix1 <= ix0 or iy1 <= iy0:
        continue
    d2 = (GX[iy0:iy1, ix0:ix1] - cx) ** 2 + (GY[iy0:iy1, ix0:ix1] - cy) ** 2
    blob = np.exp(-d2 / (2.0 * (r * 0.55) ** 2))
    dark[iy0:iy1, ix0:ix1] = np.maximum(dark[iy0:iy1, ix0:ix1], blob)

ao = 1.0 - 0.42 * np.clip(dark, 0, 1)
img = (np.clip(ao, 0, 1) * 255).astype(np.uint8)
Image.fromarray(img).save(f'{OUT}/ao_near.png')
meta['ao'] = {
    'lon_w': near['lon_w'], 'lon_e': near['lon_e'],
    'lat_s': near['lat_s'], 'lat_n': near['lat_n'],
    'tex': N, 'strength': 1.0,
}
json.dump(meta, open(f'{OUT}/meta.json', 'w'), ensure_ascii=False, indent=1)
print('ao_near.png', os.path.getsize(f'{OUT}/ao_near.png') // 1024, 'KB', flush=True)
print('DONE', flush=True)
