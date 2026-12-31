"""Build the v3 scene bundle from real geodata (memory-safe).

Outputs (data/scene/):
  meta.json      ROI + water level
  grid.npy       terrain heights (GH x GW) float32, metres ASL
  ground.jpg     composited real satellite texture (TEX x TEX), row 0 = north
  lake.png       water mask (TEX x TEX), aligned with ground.jpg
  buildings.json real footprint boxes: x/y in metres from ROI origin, roof colour
"""
import json, math, os
import numpy as np
from PIL import Image
from scipy import ndimage

D = '/workspace/output/itomori/v3/data'
OUT = f'{D}/scene'
os.makedirs(OUT, exist_ok=True)
COS = math.cos(math.radians(36.1))
Image.MAX_IMAGE_PIXELS = None

LON_W, LON_E = 137.985, 138.235
LAT_S, LAT_N = 35.985, 36.165
TEX = 4096
GRID_H = 400
MPP = 7.72
WATER_EL = 756.5
M_PER_DEG_LAT = 111320.0
M_PER_DEG_LON = 111320.0 * COS

# ---- world mapping (metres) --------------------------------------------
# X east, Y north, origin at (LON_W, LAT_S)
def lon_to_x(lon):
    return (lon - LON_W) * M_PER_DEG_LON

def lat_to_y(lat):
    return (lat - LAT_S) * M_PER_DEG_LAT


def composite_texture():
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
        print(f'  {name}: inside {int(inside.sum())}, took {int(take.sum())}')
        del src
        if cov.all():
            break
    Image.fromarray(out).save(f'{OUT}/ground.jpg', quality=90)
    return cov


def terrain_grid():
    h = np.load(f'{D}/h14.npy')
    meta = json.load(open(f'{D}/h14.json'))
    x0 = max(0, int((LON_W - meta['lon_w']) * M_PER_DEG_LON / MPP))
    x1 = min(h.shape[1], int((LON_E - meta['lon_w']) * M_PER_DEG_LON / MPP))
    y0 = max(0, int((meta['lat_n'] - LAT_N) * M_PER_DEG_LAT / MPP))
    y1 = min(h.shape[0], int((meta['lat_n'] - LAT_S) * M_PER_DEG_LAT / MPP))
    sub = h[y0:y1, x0:x1]
    GH = GRID_H
    GW = max(64, int(round(sub.shape[1] / sub.shape[0] * GH)))
    ys = np.linspace(0, sub.shape[0] - 1, GH).astype(int)
    xs = np.linspace(0, sub.shape[1] - 1, GW).astype(int)
    grid = sub[np.ix_(ys, xs)].astype(np.float32)
    grid[~np.isfinite(grid)] = WATER_EL
    # sink the lake bed slightly so the water plane always wins
    grid -= 0.6
    np.save(f'{OUT}/grid.npy', grid)
    print('  grid', grid.shape, 'elev %.1f..%.1f' % (grid.min(), grid.max()))
    return grid


def lake_mask_full():
    h = np.load(f'{D}/h14.npy')
    meta = json.load(open(f'{D}/h14.json'))
    x0 = max(0, int((LON_W - meta['lon_w']) * M_PER_DEG_LON / MPP))
    x1 = min(h.shape[1], int((LON_E - meta['lon_w']) * M_PER_DEG_LON / MPP))
    y0 = max(0, int((meta['lat_n'] - LAT_N) * M_PER_DEG_LAT / MPP))
    y1 = min(h.shape[0], int((meta['lat_n'] - LAT_S) * M_PER_DEG_LAT / MPP))
    sub = h[y0:y1, x0:x1]
    flat = np.abs(sub - WATER_EL) < 1.2
    lab, n = ndimage.label(flat)
    if n == 0:
        Image.fromarray(np.zeros((TEX, TEX), np.uint8)).save(f'{OUT}/lake.png')
        return
    sizes = ndimage.sum(flat, lab, range(1, n + 1))
    comp = (lab == (int(np.argmax(sizes)) + 1))
    comp = ndimage.binary_fill_holes(comp)
    H, W = comp.shape
    ys = np.linspace(0, H - 1, TEX).astype(int)
    xs = np.linspace(0, W - 1, TEX).astype(int)
    small = ndimage.binary_closing(comp[np.ix_(ys, xs)], np.ones((3, 3)))
    Image.fromarray((small * 255).astype('uint8')).save(f'{OUT}/lake.png')
    print('  lake tex px', int(small.sum()))


def building_instances():
    name = 'mosaic_z16_3600_13799'
    src = np.asarray(Image.open(f'{D}/bing/{name}.jpg').convert('RGB')).astype(np.float32)
    H, W = src.shape[:2]
    m = json.load(open(f'{D}/bing/{name}.json'))
    mppx = (m['lon_e'] - m['lon_w']) / W * M_PER_DEG_LON

    R, G, B = src[:, :, 0], src[:, :, 1], src[:, :, 2]
    mx = src.max(axis=2); mn = src.min(axis=2)
    sat = (mx - mn) / np.maximum(mx, 1)
    lum = 0.299 * R + 0.587 * G + 0.114 * B
    veg = (G > R * 1.04) & (G > B * 1.04) & (lum > 30)
    water = (B > R * 1.05) & (B > G * 1.02) & (lum < 130)
    urban = (~veg) & (~water) & (lum > 52) & (lum < 225) & (sat < 0.42)
    urban = ndimage.binary_opening(urban, np.ones((2, 2)))
    urban = ndimage.binary_closing(urban, np.ones((3, 3)))
    lab, n = ndimage.label(urban)
    sizes = ndimage.sum(urban, lab, range(1, n + 1))
    rng = np.random.default_rng(11)
    out = []
    for i in range(1, n + 1):
        m2 = sizes[i - 1] * mppx * mppx
        if m2 < 12 or m2 > 6000:
            continue
        ys, xs = np.nonzero(lab == i)
        hh = ys.max() - ys.min() + 1
        ww = xs.max() - xs.min() + 1
        fill = len(ys) / float(hh * ww)
        if fill < 0.45 or max(ww, hh) / max(1.0, min(ww, hh)) > 8:
            continue
        sub_lab, sub_n = ndimage.label(lab[np.ix_(range(ys.min(), ys.max() + 1),
                                                 range(xs.min(), xs.max() + 1))] == i)
        for k in range(1, sub_n + 1):
            bys, bxs = np.nonzero(sub_lab == k)
            bm2 = len(bys) * mppx * mppx
            if bm2 < 12 or bm2 > 2500:
                continue
            cy = bys.mean() + ys.min()
            cx = bxs.mean() + xs.min()
            bw = bxs.max() - bxs.min() + 1
            bh = bys.max() - bys.min() + 1
            col = np.median(src[bys + ys.min(), bxs + xs.min()], axis=0)
            lon = m['lon_w'] + cx / W * (m['lon_e'] - m['lon_w'])
            lat = m['lat_n'] - cy / H * (m['lat_n'] - m['lat_s'])
            wx, wy = lon_to_x(lon), lat_to_y(lat)
            if not (0 < wx < (LON_E - LON_W) * M_PER_DEG_LON and 0 < wy < (LAT_N - LAT_S) * M_PER_DEG_LAT):
                continue
            floors = 2 if bm2 < 60 else (3 if bm2 < 140 else (5 if bm2 < 400 else 8))
            out.append(dict(x=round(wx, 2), y=round(wy, 2),
                            w=round(bw * mppx, 2), d=round(bh * mppx, 2),
                            h=round(floors * 3.05 + 1.2, 2),
                            roof=[round(float(v)) for v in col],
                            seed=int(rng.integers(0, 99999))))
    print('  buildings', len(out))
    return out


if __name__ == '__main__':
    print('compositing imagery...'); composite_texture()
    print('terrain grid...'); grid = terrain_grid()
    print('lake mask...'); lake_mask_full()
    print('building instances...'); bl = building_instances()
    json.dump(bl, open(f'{OUT}/buildings.json', 'w'))
    meta = dict(lon_w=LON_W, lon_e=LON_E, lat_s=LAT_S, lat_n=LAT_N,
                mpp=MPP, gw=int(grid.shape[1]), gh=int(grid.shape[0]),
                tex=TEX, water_el=WATER_EL,
                width_m=(LON_E - LON_W) * M_PER_DEG_LON,
                depth_m=(LAT_N - LAT_S) * M_PER_DEG_LAT)
    json.dump(meta, open(f'{OUT}/meta.json', 'w'))
    print('done:', meta)
