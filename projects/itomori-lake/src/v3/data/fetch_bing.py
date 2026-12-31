"""Download Bing aerial tiles for the Lake Suwa window."""
import math, os, sys, urllib.request, concurrent.futures as cf
from PIL import Image

OUT = '/workspace/output/itomori/v3/data/bing'
HOSTS = ["https://ecn.t0.tiles.virtualearth.net/tiles/a%s.jpeg?g=1",
         "https://ecn.t1.tiles.virtualearth.net/tiles/a%s.jpeg?g=1",
         "https://ecn.t2.tiles.virtualearth.net/tiles/a%s.jpeg?g=1",
         "https://ecn.t3.tiles.virtualearth.net/tiles/a%s.jpeg?g=1"]

def quadkey(lat, lon, z):
    n = 2**z
    x = int((lon+180)/360*n); y = int((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n)
    out = []
    for i in range(z, 0, -1):
        m = 1 << (i-1)
        out.append(str((1 if x & m else 0) + (2 if y & m else 0)))
    return "".join(out)

def tile_xy(lat, lon, z):
    n = 2**z
    return int((lon+180)/360*n), int((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n)

def fetch(z, x, y):
    p = os.path.join(OUT, f"{z}_{x}_{y}.jpg")
    if os.path.exists(p) and os.path.getsize(p) > 2000:
        return True
    q = quadkey_from_xy(x, y, z)
    for h in HOSTS:
        try:
            req = urllib.request.Request(h % q, headers={"User-Agent": "Mozilla/5.0"})
            d = urllib.request.urlopen(req, timeout=25).read()
            if len(d) > 1500:
                open(p, "wb").write(d); return True
        except Exception:
            continue
    return False

def quadkey_from_xy(x, y, z):
    out = []
    for i in range(z, 0, -1):
        m = 1 << (i-1)
        out.append(str((1 if x & m else 0) + (2 if y & m else 0)))
    return "".join(out)

def tile2deg(x, y, z):
    n = 2**z
    return math.degrees(math.atan(math.sinh(math.pi*(1-2*y/n)))), x/n*360.0-180.0

def mosaic(z, x0, x1, y0, y1, out):
    ts = 256
    canvas = Image.new("RGB", ((x1-x0+1)*ts, (y1-y0+1)*ts))
    jobs = [(x, y) for x in range(x0, x1+1) for y in range(y0, y1+1)]
    ok = 0
    with cf.ThreadPoolExecutor(12) as ex:
        for (x, y), good in zip(jobs, ex.map(lambda t: fetch(z, *t), jobs)):
            if not good:
                continue
            ok += 1
            im = Image.open(os.path.join(OUT, f"{z}_{x}_{y}.jpg")).convert("RGB")
            canvas.paste(im, ((x-x0)*ts, (y-y0)*ts))
    lat_n, lon_w = tile2deg(x0, y0, z)
    lat_s, lon_e = tile2deg(x1+1, y1+1, z)
    canvas.save(out)
    print(f"z{z} mosaic {canvas.size} tiles_ok={ok}/{len(jobs)} -> {out}")
    print(f"   lon {lon_w:.5f}..{lon_e:.5f}  lat {lat_s:.5f}..{lat_n:.5f}")
    return dict(z=z, lon_w=lon_w, lon_e=lon_e, lat_n=lat_n, lat_s=lat_s,
                x0=x0, x1=x1, y0=y0, y1=y1, size=list(canvas.size))

if __name__ == "__main__":
    import json
    z = int(sys.argv[1]) if len(sys.argv) > 1 else 13
    lat_s, lat_n, lon_w, lon_e = 35.97, 36.32, 138.04, 138.46
    x0, _ = tile_xy(lat_n, lon_w, z); x1, _ = tile_xy(lat_n, lon_e, z)
    _, y0 = tile_xy(lat_s, lon_w, z); _, y1 = tile_xy(lat_n, lon_w, z)
    print(f"z{z} x {x0}..{x1} y {y0}..{y1} = {(x1-x0+1)*(y1-y0+1)} tiles")
    meta = mosaic(z, x0, x1, y0, y1, f"{OUT}/mosaic_z{z}.jpg")
    json.dump(meta, open(f"{OUT}/mosaic_z{z}.json", "w"))
