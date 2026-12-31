"""Build the v4 ground stack from cached Bing mosaics + fresh z18 tiles.

  ground_near.webp  2048 px over a 1.2 km window around the viewpoint (z18 native)
  ground_mid.webp   3072 px over the z17 window that holds the whole lake basin
  ground_far.webp   2048 px over the full 22.5 x 20 km ROI (fogged far field)
"""
import json, math, os, urllib.request, concurrent.futures as cf
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None

BING = '/workspace/output/itomori/v3/data/bing'
OUT = '/workspace/output/itomori/v4/web/data'
os.makedirs(OUT, exist_ok=True)

LON_W, LON_E = 137.985, 138.235
LAT_S, LAT_N = 35.985, 36.165

# 中景：Bing z17 镶嵌窗口（整座湖盆地都在里面）
MID = json.load(open(f'{BING}/mosaic_z17_3602_13804.json'))
# 近景：视点周围 1.2 km，用 z18 原生分辨率（约 0.48 m/px）
NEAR_LON_W, NEAR_LON_E = 138.11868, 138.12932
NEAR_LAT_S, NEAR_LAT_N = 36.05060, 36.06139

HOSTS = ["https://ecn.t%d.tiles.virtualearth.net/tiles/a%s.jpeg?g=1" % (i, '%s') for i in range(4)]

def quadkey(x, y, z):
    s = []
    for i in range(z, 0, -1):
        m = 1 << (i - 1)
        s.append(str((1 if x & m else 0) + (2 if y & m else 0)))
    return ''.join(s)

def tile_xy(lat, lon, z):
    n = 2 ** z
    return int((lon + 180) / 360 * n), int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)

def fetch(z, x, y):
    p = os.path.join(BING, f"{z}_{x}_{y}.jpg")
    if os.path.exists(p) and os.path.getsize(p) > 2000:
        return True
    q = quadkey(x, y, z)
    for h in HOSTS:
        try:
            d = urllib.request.urlopen(
                urllib.request.Request(h % q, headers={'User-Agent': 'Mozilla/5.0'}), timeout=25).read()
            if len(d) > 1500:
                open(p, 'wb').write(d)
                return True
        except Exception:
            continue
    return False

def download_near_tiles():
    x0, y0 = tile_xy(NEAR_LAT_N, NEAR_LON_W, 18)
    x1, y1 = tile_xy(NEAR_LAT_S, NEAR_LON_E, 18)
    jobs = [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]
    ok = 0
    with cf.ThreadPoolExecutor(10) as ex:
        for good in ex.map(lambda t: fetch(18, *t), jobs):
            ok += 1 if good else 0
    print(f'z18 tiles: {ok}/{len(jobs)}', flush=True)
    return x0, x1, y0, y1

def build_near(x0, x1, y0, y1):
    """Stitch the z18 tiles, then crop/resample to the near window."""
    TS = 256
    def deg(x, y, z):
        n = 2 ** z
        lon = x / n * 360.0 - 180.0
        lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n))))
        return lon, lat
    canvas = Image.new('RGB', ((x1 - x0 + 1) * TS, (y1 - y0 + 1) * TS), (0, 0, 0))
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            p = os.path.join(BING, f"18_{x}_{y}.jpg")
            if not os.path.exists(p):
                continue
            im = Image.open(p).convert('RGB')
            canvas.paste(im, ((x - x0) * TS, (y - y0) * TS))
    lon_w, lat_n = deg(x0, y0, 18)
    lon_e, lat_s = deg(x1 + 1, y1 + 1, 18)
    TEX = 2048
    lons = np.linspace(NEAR_LON_W, NEAR_LON_E, TEX, dtype=np.float32)
    lats = np.linspace(NEAR_LAT_N, NEAR_LAT_S, TEX, dtype=np.float32)
    LX, LY = np.meshgrid(lons, lats)
    src = np.asarray(canvas)
    H, W = src.shape[:2]
    px = (LX - lon_w) / (lon_e - lon_w) * W
    py = (lat_n - LY) / (lat_n - lat_s) * H
    inside = (px >= 0) & (px < W) & (py >= 0) & (py < H)
    ix = np.clip(px, 0, W - 1).astype(np.int32)
    iy = np.clip(py, 0, H - 1).astype(np.int32)
    out = np.zeros((TEX, TEX, 3), dtype=np.uint8)
    out[inside] = src[iy[inside], ix[inside]]
    holes = int((~inside).sum())
    print(f'near holes {holes}', flush=True)
    Image.fromarray(out).save(f'{OUT}/ground_near.webp', 'WEBP', quality=90, method=6)
    print('ground_near.webp', os.path.getsize(f'{OUT}/ground_near.webp') // 1024, 'KB', flush=True)

def composite_window(lons, lats, tex, sources, fill):
    out = np.zeros((tex, tex, 3), dtype=np.uint8)
    cov = np.zeros((tex, tex), dtype=bool)
    LX, LY = np.meshgrid(lons, lats)
    for name in sources:
        pj = f'{BING}/{name}.jpg'
        if not os.path.exists(pj):
            continue
        meta = json.load(open(f'{BING}/{name}.json'))
        src = np.asarray(Image.open(pj).convert('RGB'))
        H, W = src.shape[:2]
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
    if not cov.all():
        out[~cov] = fill
    return out

SOURCES = ['mosaic_z17_3602_13804', 'mosaic_z16_3600_13799', 'mosaic_z15_3599_13797', 'mosaic_z13']

x0, x1, y0, y1 = download_near_tiles()
build_near(x0, x1, y0, y1)

print('mid layer', flush=True)
MTEX = 3072
mlons = np.linspace(MID['lon_w'], MID['lon_e'], MTEX, dtype=np.float32)
mlats = np.linspace(MID['lat_n'], MID['lat_s'], MTEX, dtype=np.float32)
mid = composite_window(mlons, mlats, MTEX, SOURCES, np.array([70, 86, 62], dtype=np.uint8))
Image.fromarray(mid).save(f'{OUT}/ground_mid.webp', 'WEBP', quality=84, method=6)
print('ground_mid.webp', os.path.getsize(f'{OUT}/ground_mid.webp') // 1024, 'KB', flush=True)

print('far layer', flush=True)
FTEX = 2048
flons = np.linspace(LON_W, LON_E, FTEX, dtype=np.float32)
flats = np.linspace(LAT_N, LAT_S, FTEX, dtype=np.float32)
far = composite_window(flons, flats, FTEX, SOURCES, np.array([64, 80, 58], dtype=np.uint8))
Image.fromarray(far).save(f'{OUT}/ground_far.webp', 'WEBP', quality=84, method=6)
print('ground_far.webp', os.path.getsize(f'{OUT}/ground_far.webp') // 1024, 'KB', flush=True)

meta = json.load(open(f'{OUT}/meta.json'))
meta['tex'] = FTEX
meta['mid'] = {
    'lon_w': MID['lon_w'], 'lon_e': MID['lon_e'],
    'lat_s': MID['lat_s'], 'lat_n': MID['lat_n'],
    'tex': MTEX, 'fade': 900.0,
}
meta['near'] = {
    'lon_w': NEAR_LON_W, 'lon_e': NEAR_LON_E,
    'lat_s': NEAR_LAT_S, 'lat_n': NEAR_LAT_N,
    'tex': 2048, 'fade_inner': 380.0, 'fade_outer': 600.0,
}
json.dump(meta, open(f'{OUT}/meta.json', 'w'), ensure_ascii=False, indent=1)
print('meta.json written', flush=True)
print('DONE', flush=True)
