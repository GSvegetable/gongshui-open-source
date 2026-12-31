"""Extract real building footprints from Bing aerial imagery (memory-safe).

Processes the image in horizontal bands so peak RAM stays ~1 GB.
Output: data/scene/buildings.json
  [x_m, y_m, w_m, d_m, h_m, [r,g,b]]  (x east / y north metres from ROI origin)
"""
import json, os
import numpy as np
from PIL import Image
from scipy import ndimage

D = '/workspace/output/itomori/v3/data'
COS = math.cos(math.radians(36.1)) if False else __import__('math').cos(__import__('math').radians(36.1))
M_LON = 111320.0 * COS
M_LAT = 111320.0
LON_W, LON_E = 137.985, 138.235
LAT_S, LAT_N = 35.985, 36.165
BAND = 900          # rows per band


def lon_to_x(lon):
    return (lon - LON_W) * M_LON


def lat_to_y(lat):
    return (lat - LAT_S) * M_LAT


def detect_band(name, src, y0, y1, mppx, m, W, H, out):
    band = src[y0:y1]
    R = band[:, :, 0].astype(np.int16)
    G = band[:, :, 1].astype(np.int16)
    B = band[:, :, 2].astype(np.int16)
    lum = (R * 30 + G * 59 + B * 11) // 100
    mx = band.max(axis=2).astype(np.int16)
    mn = band.min(axis=2).astype(np.int16)
    sat = ((mx - mn) * 255) // np.maximum(mx, 1)
    veg = (G > R + 4) & (G > B + 4) & (lum > 30)
    water = (B > R + 5) & (B > G + 2) & (lum < 135)
    urban = (~veg) & (~water) & (lum > 50) & (lum < 228) & (sat < 108)
    urban = ndimage.binary_opening(urban, np.ones((2, 2)))
    urban = ndimage.binary_closing(urban, np.ones((3, 3)))
    del R, G, B, lum, mx, mn, sat, veg, water
    lab, n = ndimage.label(urban)
    del urban
    if n == 0:
        return
    sizes = ndimage.sum(np.ones_like(lab, dtype=np.float32), lab, range(1, n + 1))
    objs = ndimage.find_objects(lab)
    for i in range(1, n + 1):
        m2 = sizes[i - 1] * mppx * mppx
        if m2 < 12 or m2 > 6000:
            continue
        sl = objs[i - 1]
        sub = (lab[sl] == i)
        hh, ww = sub.shape
        if hh < 2 or ww < 2:
            continue
        fill = sub.sum() / float(hh * ww)
        if fill < 0.45 or max(ww, hh) / max(1.0, min(ww, hh)) > 8:
            continue
        sublab, sn = ndimage.label(sub)
        for k in range(1, sn + 1):
            bys, bxs = np.nonzero(sublab == k)
            bm2 = len(bys) * mppx * mppx
            if bm2 < 12 or bm2 > 2500:
                continue
            cy = bys.mean() + y0 + sl[0].start
            cx = bxs.mean() + sl[1].start
            bw = bxs.max() - bxs.min() + 1
            bh = bys.max() - bys.min() + 1
            col = np.median(src[bys + y0 + sl[0].start, bxs + sl[1].start], axis=0)
            lon = m['lon_w'] + cx / W * (m['lon_e'] - m['lon_w'])
            lat = m['lat_n'] - cy / H * (m['lat_n'] - m['lat_s'])
            wx, wy = lon_to_x(lon), lat_to_y(lat)
            if not (0 < wx < (LON_E - LON_W) * M_LON and 0 < wy < (LAT_N - LAT_S) * M_LAT):
                continue
            floors = 2 if bm2 < 60 else (3 if bm2 < 140 else (5 if bm2 < 400 else 8))
            out.append([round(wx, 2), round(wy, 2), round(bw * mppx, 2), round(bh * mppx, 2),
                        round(floors * 3.05 + 1.2, 2),
                        [int(col[0]), int(col[1]), int(col[2])]])


def run(name):
    m = json.load(open(f'{D}/bing/{name}.json'))
    im = Image.open(f'{D}/bing/{name}.jpg').convert('RGB')
    W, H = im.size
    mppx = (m['lon_e'] - m['lon_w']) / W * M_LON
    src = np.asarray(im)
    del im
    out = []
    for y0 in range(0, H, BAND):
        y1 = min(H, y0 + BAND + 8)      # overlap so blobs spanning bands survive
        detect_band(name, src, y0, y1, mppx, m, W, H, out)
        print(f'  band {y0}..{y1} boxes={len(out)}', flush=True)
    del src
    return out


if __name__ == '__main__':
    boxes = run('mosaic_z16_3600_13799')
    json.dump(boxes, open(f'{D}/scene/buildings.json', 'w'))
    print('saved', len(boxes))
