"""Build the v4 ground textures from the cached Bing aerial mosaics.

Two layers:
  ground.webp       4096 px over the whole 22.5 x 20 km ROI (far field)
  ground_near.webp  2048 px over a 2.2 km window in front of the camera (near field)

Source priority: z17 (0.97 m/px) > z16 (1.93) > z15 (4.9) > z13 (39).
"""
import json, os
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None

BING = '/workspace/output/itomori/v3/data/bing'
OUT = '/workspace/output/itomori/v4/web/data'
os.makedirs(OUT, exist_ok=True)

LON_W, LON_E = 137.985, 138.235
LAT_S, LAT_N = 35.985, 36.165

# near-field window: 2.2 km in front of the camera, native z17 resolution
NEAR_LON_W, NEAR_LON_E = 138.10850, 138.13230
NEAR_LAT_S, NEAR_LAT_N = 36.04650, 36.06510

SOURCES = ['mosaic_z17_3602_13804', 'mosaic_z16_3600_13799',
           'mosaic_z15_3599_13797', 'mosaic_z13']

_cache = {}

def load(name):
    if name not in _cache:
        meta = json.load(open(f'{BING}/{name}.json'))
        img = Image.open(f'{BING}/{name}.jpg').convert('RGB')
        _cache[name] = (meta, img)
    return _cache[name]

def composite(lons, lats, tex, fill=None):
    """Sample every source onto the given lon/lat grid, best source wins."""
    out = np.zeros((tex, tex, 3), dtype=np.uint8)
    cov = np.zeros((tex, tex), dtype=bool)
    LX, LY = np.meshgrid(lons, lats)
    for name in SOURCES:
        meta, img = load(name)
        W, H = img.size
        src = np.asarray(img)
        px = (LX - meta['lon_w']) / (meta['lon_e'] - meta['lon_w']) * W
        py = (meta['lat_n'] - LY) / (meta['lat_n'] - meta['lat_s']) * H
        inside = (px >= 0) & (px < W) & (py >= 0) & (py < H)
        ix = np.clip(px, 0, W - 1).astype(np.int32)
        iy = np.clip(py, 0, H - 1).astype(np.int32)
        take = inside & (~cov)
        if take.any():
            out[take] = src[iy[take], ix[take]]
            cov[take] = True
        print(f'  {name}: inside {int(inside.sum())} took {int(take.sum())}', flush=True)
        del src
    holes = int((~cov).sum())
    if holes:
        print(f'  {holes} uncovered px -> flat fill', flush=True)
        if fill is None:
            fill = np.array([58, 74, 56], dtype=np.uint8)
        out[~cov] = fill
    return out, cov

# ---------------------------------------------------------------- far layer
TEX = 4096
print('far layer', TEX, flush=True)
lons = np.linspace(LON_W, LON_E, TEX, dtype=np.float32)
lats = np.linspace(LAT_N, LAT_S, TEX, dtype=np.float32)
far, _ = composite(lons, lats, TEX)
far_img = Image.fromarray(far)
far_img.save(f'{OUT}/ground.webp', 'WEBP', quality=84, method=6)
print('ground.webp', os.path.getsize(f'{OUT}/ground.webp') // 1024, 'KB', flush=True)

# --------------------------------------------------------------- near layer
NTEX = 2048
print('near layer', NTEX, flush=True)
nlons = np.linspace(NEAR_LON_W, NEAR_LON_E, NTEX, dtype=np.float32)
nlats = np.linspace(NEAR_LAT_N, NEAR_LAT_S, NTEX, dtype=np.float32)
near, ncov = composite(nlons, nlats, NTEX, fill=np.array([96, 110, 84], dtype=np.uint8))
near_img = Image.fromarray(near)
near_img.save(f'{OUT}/ground_near.webp', 'WEBP', quality=90, method=6)
print('ground_near.webp', os.path.getsize(f'{OUT}/ground_near.webp') // 1024, 'KB', flush=True)

# ------------------------------------------------------------------- meta
meta = json.load(open('/workspace/output/itomori/v3/web/data/scene/meta.json'))
meta['tex'] = TEX
meta['near'] = {
    'lon_w': NEAR_LON_W, 'lon_e': NEAR_LON_E,
    'lat_s': NEAR_LAT_S, 'lat_n': NEAR_LAT_N,
    'tex': NTEX,
    'fade_inner': 560.0,
    'fade_outer': 1080.0,
}
meta['cam'] = {'lon': 138.1240, 'lat': 36.0560, 'up': 16.0,
               'look_lon': 138.0645, 'look_lat': 36.0490, 'fov': 44.0}
json.dump(meta, open(f'{OUT}/meta.json', 'w'), ensure_ascii=False, indent=1)
print('meta.json written', flush=True)
print('DONE', flush=True)
