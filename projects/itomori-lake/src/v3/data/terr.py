"""Terrarium DEM helpers (AWS elevation-tiles-prod)."""
import math, os, urllib.request, concurrent.futures as cf
import numpy as np
from PIL import Image

BASE = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"

def deg2tile(lat, lon, z):
    n = 2 ** z
    x = int((lon + 180.0) / 360.0 * n)
    y = int((1.0 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2.0 * n)
    return x, y

def tile2deg(x, y, z):
    n = 2 ** z
    lon = x / n * 360.0 - 180.0
    lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n))))
    return lat, lon

def fetch(z, x, y, outdir):
    os.makedirs(outdir, exist_ok=True)
    p = os.path.join(outdir, f"{z}_{x}_{y}.png")
    if os.path.exists(p) and os.path.getsize(p) > 1000:
        return p
    url = BASE.format(z=z, x=x, y=y)
    for _ in range(3):
        try:
            urllib.request.urlretrieve(url, p)
            return p
        except Exception:
            pass
    return None

def decode(arr):
    """arr: HxWx3 uint8 -> elevation meters (terrarium)."""
    r = arr[:, :, 0].astype(np.float64)
    g = arr[:, :, 1].astype(np.float64)
    b = arr[:, :, 2].astype(np.float64)
    return (r * 256 + g + b / 256) - 32768

def mosaic(z, x0, x1, y0, y1, outdir):
    """Return (height HxW, meta). Tiles stitched; nodata -> nan."""
    ts = 256
    W = (x1 - x0 + 1) * ts
    H = (y1 - y0 + 1) * ts
    out = np.full((H, W), np.nan, dtype=np.float32)
    def one(x, y):
        p = fetch(z, x, y, outdir)
        if not p:
            return None
        a = np.array(Image.open(p).convert("RGB"))
        return (x, y, decode(a))
    with cf.ThreadPoolExecutor(10) as ex:
        for res in ex.map(lambda t: one(*t), [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]):
            if res is None:
                continue
            x, y, d = res
            out[(y - y0) * ts:(y - y0 + 1) * ts, (x - x0) * ts:(x - x0 + 1) * ts] = d
    lat_n, lon_w = tile2deg(x0, y0, z)
    lat_s, lon_e = tile2deg(x1 + 1, y1 + 1, z)
    meta = dict(z=z, x0=x0, x1=x1, y0=y0, y1=y1, lat_n=lat_n, lat_s=lat_s, lon_w=lon_w, lon_e=lon_e)
    return out, meta

def meters_per_px(lat, z):
    return 156543.03392 * math.cos(math.radians(lat)) / (2 ** z)

def hillshade(h, z=1.0, az=315.0, alt=45.0):
    gy, gx = np.gradient(h)
    slope = np.arctan(np.hypot(gx, gy))
    aspect = np.arctan2(-gx, gy)
    azr, altr = math.radians(az), math.radians(alt)
    sh = np.sin(altr) * np.cos(slope) + np.cos(altr) * np.sin(slope) * np.cos(azr - aspect)
    return np.clip(sh, 0, 1)
