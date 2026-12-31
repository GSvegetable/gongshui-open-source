"""Extract the real lake shoreline as a polygon (world metres) for watertight water geometry."""
import json, math
import numpy as np
from scipy import ndimage

D = '/workspace/output/itomori/v3/data'
OUT = '/workspace/output/itomori/v3/web/data/scene'
LON_W, LAT_S = 137.985, 35.985
M_LON = 111320.0 * math.cos(math.radians(36.1)); M_LAT = 111320.0
MPP = 7.72
WATER_EL = 757.0

raw = np.load(f'{D}/h14.npy'); dm = json.load(open(f'{D}/h14.json'))
x0 = int((LON_W - dm['lon_w']) * M_LON / MPP); x1 = int((138.235 - dm['lon_w']) * M_LON / MPP)
y0 = int((dm['lat_n'] - 36.165) * M_LAT / MPP); y1 = int((dm['lat_n'] - LAT_S) * M_LAT / MPP)
sub = raw[y0:y1, x0:x1]
print('sub', sub.shape)

# helper: sub row/col -> lon/lat
def row_lon(r):  return dm['lon_w'] + (x0 + r) * MPP / M_LON
def col_lat(c):  return dm['lat_n'] - (y0 + c) * MPP / M_LAT

low = sub <= 757.0
lab, n = ndimage.label(low)
sy = int((dm['lat_n'] - 36.049) * M_LAT / MPP) - y0
sx = int((138.085 - dm['lon_w']) * M_LON / MPP) - x0
print('seed', sy, sx, 'lat', round(col_lat(sy), 4), 'lon', round(row_lon(sx), 4))
lake = ndimage.binary_fill_holes(lab == lab[sy, sx])
H, W = lake.shape
print('lake DEM px', int(lake.sum()), 'area %.2f km2' % (lake.sum() * MPP * MPP / 1e6))

ys, xs = np.nonzero(lake)
cy, cx = float(ys.mean()), float(xs.mean())
print('centroid sub px', round(cy, 1), round(cx, 1),
      '-> lon %.4f lat %.4f' % (row_lon(cx), col_lat(cy)))

NA = 1440
pts = []
for a in range(NA):
    th = 2 * math.pi * a / NA
    dy, dx = math.sin(th), math.cos(th)
    last = 0.0
    for r in np.arange(0.0, 1400.0, 0.5):
        y = int(round(cy + dy * r)); x = int(round(cx + dx * r))
        if 0 <= y < H and 0 <= x < W and lake[y, x]:
            last = r
        else:
            break
    pts.append((cx + math.cos(th) * last, cy + math.sin(th) * last))
pts = np.array(pts)

def dp(p, eps):
    if len(p) < 3: return p
    a, b = p[0], p[-1]
    ab = b - a; L = math.hypot(*ab)
    d = np.hypot(*(p - a).T) if L < 1e-9 else np.abs(np.cross(ab, p - a)) / L
    i = int(np.argmax(d))
    if d[i] > eps:
        return np.vstack([dp(p[:i + 1], eps)[:-1], dp(p[i:], eps)])
    return np.array([a, b])

simp = dp(pts, 1.2)
print('simplified points', len(simp))

# sub (row, col) -> world metres:  x east from LON_W, y north from LAT_S
# pts[:,0] = column index (east), pts[:,1] = row index (south-positive)
wx = (dm['lon_w'] + (x0 + simp[:, 0]) * MPP / M_LON - LON_W) * M_LON
wy = (dm['lat_n'] - (y0 + simp[:, 1]) * MPP / M_LAT - LAT_S) * M_LAT
print('world bbox x %.0f..%.0f  y %.0f..%.0f' % (wx.min(), wx.max(), wy.min(), wy.max()))
print('check: lon %.4f..%.4f  lat %.4f..%.4f' % (LON_W + wx.min()/M_LON, LON_W + wx.max()/M_LON,
                                                 LAT_S + wy.min()/M_LAT, LAT_S + wy.max()/M_LAT))
assert 138.05 < LON_W + wx.min()/M_LON < 138.06, 'x range wrong'
assert 138.10 < LON_W + wx.max()/M_LON < 138.12, 'x max wrong'
assert 36.02 < LAT_S + wy.min()/M_LAT < 36.04, 'y min wrong'
assert 36.05 < LAT_S + wy.max()/M_LAT < 36.08, 'y max wrong'
print('ASSERTIONS OK')
poly = [[round(float(a), 2), round(float(b), 2)] for a, b in zip(wx, wy)]
json.dump({'poly': poly, 'water_el': WATER_EL}, open(f'{OUT}/lake_poly.json', 'w'))
print('wrote', f'{OUT}/lake_poly.json')