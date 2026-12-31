"""Download a wide z12 DEM for the distant-mountain horizon (real data)."""
import math, os, sys, json
import numpy as np
sys.path.insert(0, '/workspace/output/itomori/v3/data')
from terr import deg2tile, mosaic

Z = 12
LON_W, LON_E = 137.10, 139.20
LAT_S, LAT_N = 35.55, 36.55
OUT = '/workspace/output/itomori/v3/data'

x0, y0 = deg2tile(LAT_N, LON_W, Z)
x1, y1 = deg2tile(LAT_S, LON_E, Z)
print('tiles x %d..%d  y %d..%d  = %d tiles' % (x0, x1, y0, y1, (x1 - x0 + 1) * (y1 - y0 + 1)), flush=True)
h, meta = mosaic(Z, x0, x1, y0, y1, f'{OUT}/t12')
print('mosaic', h.shape, 'valid %.1f%%' % (100 * np.isfinite(h).mean()), flush=True)
np.save(f'{OUT}/far12.npy', h)
json.dump(meta, open(f'{OUT}/far12.json', 'w'))
print('done', meta, flush=True)