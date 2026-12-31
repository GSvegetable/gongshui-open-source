"""Compute real distant-mountain horizon profiles from the wide z12 DEM."""
import json, math
import numpy as np

D = '/workspace/output/itomori/v3/data'
OUT = '/workspace/output/itomori/v3/web/data/scene'
M_LON = 111320.0 * math.cos(math.radians(36.1)); M_LAT = 111320.0

h = np.load(f'{D}/far12.npy'); dm = json.load(open(f'{D}/far12.json'))
H, W = h.shape
lon_w, lon_e = dm['lon_w'], dm['lon_e']
lat_n, lat_s = dm['lat_n'], dm['lat_s']
mpp_col = (lon_e - lon_w) * M_LON / W
mpp_row = (lat_n - lat_s) * M_LAT / H
print('mosaic', h.shape, 'm/px', round(mpp_col, 2), round(mpp_row, 2))

def elev(lon, lat):
    c = (lon - lon_w) / (lon_e - lon_w) * (W - 1)
    r = (lat_n - lat) / (lat_n - lat_s) * (H - 1)
    if c < 0 or c > W - 1 or r < 0 or r > H - 1: return None
    i, j = int(round(r)), int(round(c))
    v = h[i, j]
    return None if not np.isfinite(v) else float(v)

CAM_LON, CAM_LAT, CAM_H = 138.1240, 36.0560, 1020.0
NA = 720
LAYERS = [(7000, 16000), (16000, 32000), (32000, 56000), (56000, 90000)]
out = []
for (r0, r1) in LAYERS:
    prof = []
    for a in range(NA):
        th = 2 * math.pi * a / NA
        dE, dN = math.sin(th), math.cos(th)
        best_ang, best_r, best_e = -9.9, r0, 0.0
        r = r0
        while r <= r1:
            lon = CAM_LON + dE * r / M_LON
            lat = CAM_LAT + dN * r / M_LAT
            e = elev(lon, lat)
            if e is not None:
                ang = math.atan2(e - CAM_H, r)
                if ang > best_ang:
                    best_ang, best_r, best_e = ang, r, e
            r += max(120.0, r * 0.012)
        prof.append([round(math.degrees(th) % 360, 3), round(best_r, 1), round(best_e, 1)])
    el = [p[2] for p in prof]
    angs = [math.degrees(math.atan2(p[2] - CAM_H, p[1])) for p in prof]
    print('layer %5d-%5d km: elev %4.0f..%4.0f m   max angle %+.2f deg  min %+.2f deg'
          % (r0 / 1000, r1 / 1000, min(el), max(el), max(angs), min(angs)))
    out.append({'r0': r0, 'r1': r1, 'prof': prof})

json.dump({'cam': [CAM_LON, CAM_LAT, CAM_H], 'layers': out}, open(f'{OUT}/far_ridge.json', 'w'))
print('wrote', f'{OUT}/far_ridge.json')