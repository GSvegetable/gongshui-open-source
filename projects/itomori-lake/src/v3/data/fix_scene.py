"""Rebuild terrain grid + a properly FILLED lake mask from the real DEM."""
import json, os, math
import numpy as np
from PIL import Image
from scipy import ndimage

D = '/workspace/output/itomori/v3/data'
OUT = '/workspace/output/itomori/v3/web/data/scene'
LON_W, LON_E = 137.985, 138.235
LAT_S, LAT_N = 35.985, 36.165
TEX = 4096
GRID_H = 400
MPP = 7.72
WATER_EL = 757.0          # water plane; DEM lake surface is flat 755.0
M_LON = 111320.0 * math.cos(math.radians(36.1))
M_LAT = 111320.0

h = np.load(f'{D}/h14.npy')
dm = json.load(open(f'{D}/h14.json'))
x0 = max(0, int((LON_W - dm['lon_w']) * M_LON / MPP))
x1 = min(h.shape[1], int((LON_E - dm['lon_w']) * M_LON / MPP))
y0 = max(0, int((dm['lat_n'] - LAT_N) * M_LAT / MPP))
y1 = min(h.shape[0], int((dm['lat_n'] - LAT_S) * M_LAT / MPP))
sub = h[y0:y1, x0:x1]
print('sub', sub.shape, 'lon %.4f..%.4f lat %.4f..%.4f' % (
    dm['lon_w'] + x0 * MPP / M_LON, dm['lon_w'] + x1 * MPP / M_LON,
    dm['lat_n'] - y0 * MPP / M_LAT, dm['lat_n'] - y1 * MPP / M_LAT))

# ---- flood fill the lake from a known interior seed ----------------------
low = sub <= 757.0
sy = int((dm['lat_n'] - 36.049) * M_LAT / MPP) - y0
sx = int((138.085 - dm['lon_w']) * M_LON / MPP) - x0
print('seed px', sy, sx, 'val', sub[sy, sx])
lab, n = ndimage.label(low)
cid = lab[sy, sx]
lake = (lab == cid)
lake = ndimage.binary_fill_holes(lake)
ys, xs = np.nonzero(lake)
print('lake DEM px %d  area %.2f km2  lon %.4f..%.4f lat %.4f..%.4f' % (
    len(xs), len(xs) * MPP * MPP / 1e6,
    dm['lon_w'] + (xs.min() + x0) * MPP / M_LON, dm['lon_w'] + (xs.max() + x0) * MPP / M_LON,
    dm['lat_n'] - (ys.max() + y0) * MPP / M_LAT, dm['lat_n'] - (ys.min() + y0) * MPP / M_LAT))

# ---- lake mask texture (max-pool downsample keeps the shoreline crisp) ---
H, W = lake.shape
ty = np.linspace(0, H - 1, TEX).astype(int)
tx = np.linspace(0, W - 1, TEX).astype(int)
small = lake[np.ix_(ty, tx)]
Image.fromarray((small * 255).astype('uint8')).save(f'{OUT}/lake.png')
print('lake tex px', int(small.sum()))

# ---- terrain grid --------------------------------------------------------
# repair nodata (h<0) with nearest valid neighbour
bad = sub < 0
if bad.any():
    idx = ndimage.distance_transform_edt(bad, return_distances=False, return_indices=True)
    sub = sub[tuple(idx)]
    print('repaired', int(bad.sum()), 'nodata cells')
sub = sub.copy()
sub[lake] = WATER_EL - 2.5            # sink the lake bed under the water plane
GH = GRID_H
GW = max(64, int(round(sub.shape[1] / sub.shape[0] * GH)))
iy = np.linspace(0, sub.shape[0] - 1, GH).astype(int)
ix = np.linspace(0, sub.shape[1] - 1, GW).astype(int)
grid = sub[np.ix_(iy, ix)].astype(np.float32)
grid[~np.isfinite(grid)] = WATER_EL
np.save(f'{OUT}/grid.npy', grid)
grid.tofile(f'{OUT}/grid.f32')
print('grid', grid.shape, 'elev %.1f..%.1f' % (grid.min(), grid.max()))

meta = dict(lon_w=LON_W, lon_e=LON_E, lat_s=LAT_S, lat_n=LAT_N, mpp=MPP,
            gw=int(grid.shape[1]), gh=int(grid.shape[0]), tex=TEX,
            water_el=WATER_EL,
            width_m=(LON_E - LON_W) * M_LON, depth_m=(LAT_N - LAT_S) * M_LAT)
json.dump(meta, open(f'{OUT}/meta.json', 'w'))
print('meta', meta)