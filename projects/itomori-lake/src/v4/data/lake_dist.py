"""Bake the distance-to-shore field for the lake so the water can fade into the bank."""
import json, os
import numpy as np
from PIL import Image

SRC = '/workspace/output/itomori/v3/web/data/scene/lake_poly.json'
OUT = '/workspace/output/itomori/v4/web/data'
N = 256
MAXM = 96.0

poly = json.load(open(SRC))['poly']
pts = np.array(poly, dtype=np.float64)
x0, y0 = pts[:, 0].min(), pts[:, 1].min()
x1, y1 = pts[:, 0].max(), pts[:, 1].max()
gx = np.linspace(x0, x1, N, dtype=np.float32)
gy = np.linspace(y1, y0, N, dtype=np.float32)
GX, GY = np.meshgrid(gx, gy)
d = np.full((N, N), 1e9, dtype=np.float32)
for i in range(len(pts)):
    ax, ay = pts[i]
    bx, by = pts[(i + 1) % len(pts)]
    dx, dy = bx - ax, by - ay
    L2 = dx * dx + dy * dy or 1.0
    t = np.clip(((GX - ax) * dx + (GY - ay) * dy) / L2, 0, 1)
    d = np.minimum(d, np.hypot(GX - (ax + t * dx), GY - (ay + t * dy)))
img = (np.clip(d / MAXM, 0, 1) * 255).astype(np.uint8)
Image.fromarray(img).save(f'{OUT}/lake_dist.png')

meta = json.load(open(f'{OUT}/meta.json'))
meta['lake_dist'] = {
    'x_min': float(x0), 'y_max': float(y1),
    'size_x': float(x1 - x0), 'size_y': float(y1 - y0),
    'tex': N, 'max_m': MAXM,
}
json.dump(meta, open(f'{OUT}/meta.json', 'w'), ensure_ascii=False, indent=1)
print('lake_dist.png written', os.path.getsize(f'{OUT}/lake_dist.png') // 1024, 'KB')
print('bbox', x0, y0, x1, y1)
