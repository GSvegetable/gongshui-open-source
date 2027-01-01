"""Build the ultra-near ground layer from Bing z19 tiles (0.24 m/px)."""
import json, math, os, urllib.request, concurrent.futures as cf
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
BING = '/workspace/output/itomori/v3/data/bing'
OUT = '/workspace/output/itomori/v4/web/data'

# 视点周围 450 m
ULON_W, ULON_E = 138.12047, 138.12753
ULAT_S, ULAT_N = 36.05351, 36.05755
TEX = 1536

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
    if os.path.exists(p) and os.path.getsize(p) > 1200:
        return True
    q = quadkey(x, y, z)
    for h in HOSTS:
        try:
            d = urllib.request.urlopen(
                urllib.request.Request(h % q, headers={'User-Agent': 'Mozilla/5.0'}), timeout=25).read()
            if len(d) > 1200:
                open(p, 'wb').write(d)
                return True
        except Exception:
            continue
    return False

def deg(x, y, z):
    n = 2 ** z
    return x / n * 360.0 - 180.0, math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n))))

x0, y0 = tile_xy(ULAT_N, ULON_W, 19)
x1, y1 = tile_xy(ULAT_S, ULON_E, 19)
jobs = [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]
ok = 0
with cf.ThreadPoolExecutor(10) as ex:
    for good in ex.map(lambda t: fetch(19, *t), jobs):
        ok += 1 if good else 0
print(f'z19 tiles: {ok}/{len(jobs)}', flush=True)

TS = 256
canvas = Image.new('RGB', ((x1 - x0 + 1) * TS, (y1 - y0 + 1) * TS), (0, 0, 0))
for x in range(x0, x1 + 1):
    for y in range(y0, y1 + 1):
        p = os.path.join(BING, f"19_{x}_{y}.jpg")
        if not os.path.exists(p):
            continue
        canvas.paste(Image.open(p).convert('RGB'), ((x - x0) * TS, (y - y0) * TS))
lon_w, lat_n = deg(x0, y0, 19)
lon_e, lat_s = deg(x1 + 1, y1 + 1, 19)
lons = np.linspace(ULON_W, ULON_E, TEX, dtype=np.float32)
lats = np.linspace(ULAT_N, ULAT_S, TEX, dtype=np.float32)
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
print('holes', int((~inside).sum()), flush=True)
Image.fromarray(out).save(f'{OUT}/ground_ultra.webp', 'WEBP', quality=92, method=6)
print('ground_ultra.webp', os.path.getsize(f'{OUT}/ground_ultra.webp') // 1024, 'KB', flush=True)

meta = json.load(open(f'{OUT}/meta.json'))
meta['ultra'] = {
    'lon_w': ULON_W, 'lon_e': ULON_E,
    'lat_s': ULAT_S, 'lat_n': ULAT_N,
    'tex': TEX, 'fade_inner': 120.0, 'fade_outer': 230.0,
}
json.dump(meta, open(f'{OUT}/meta.json', 'w'), ensure_ascii=False, indent=1)
print('meta.json written', flush=True)
print('DONE', flush=True)
