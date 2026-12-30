#!/usr/bin/env python3
"""糸守湖 sky painter v3: SDF-lobe cumulus banks + gradient + sun glow + cirrus + comet.
Equirect 4096x2048, az [-180,180) from +X CCW, el +90 top -> -90 bottom. PNG row 0 = zenith."""
import numpy as np, os, sys, math
from PIL import Image

OUT = os.path.dirname(os.path.abspath(__file__))
WORK = os.path.join(OUT, "work"); os.makedirs(WORK, exist_ok=True)
W, H = 4096, 2048
az1 = ((np.arange(W, dtype=np.float32) + 0.5) / W * 360.0 - 180.0)
el1 = (90.0 - (np.arange(H, dtype=np.float32) + 0.5) / H * 180.0)
AZ = np.broadcast_to(az1[None, :], (H, W))
EL = np.broadcast_to(el1[:, None], (H, W))
COSEL = np.cos(np.radians(EL)).astype(np.float32)
SINEL = np.sin(np.radians(EL)).astype(np.float32)

def _hash2(ix, iy, seed):
    h = (ix.astype(np.int64) * 374761393 + iy.astype(np.int64) * 668265263 + np.int64(seed) * 1442695041) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    h = h ^ (h >> 16)
    return (h & 0xFFFFFF).astype(np.float32) / 16777215.0

def vnoise(x, y, seed=0):
    x = np.asarray(x, dtype=np.float32); y = np.asarray(y, dtype=np.float32)
    xi = np.floor(x); yi = np.floor(y)
    xf = x - xi; yf = y - yi
    u = xf * xf * xf * (xf * (xf * 6 - 15) + 10); v = yf * yf * yf * (yf * (yf * 6 - 15) + 10)
    a = _hash2(xi, yi, seed); b = _hash2(xi + 1, yi, seed); c = _hash2(xi, yi + 1, seed); d = _hash2(xi + 1, yi + 1, seed)
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v

def fbm(x, y, oct=5, lac=2.0, gain=0.5, seed=0):
    s = 0.0; amp = 1.0; norm = 0.0
    fx = np.asarray(x, dtype=np.float32).copy(); fy = np.asarray(y, dtype=np.float32).copy()
    for o in range(oct):
        s = s + amp * vnoise(fx, fy, seed + o * 17); norm += amp; amp *= gain
        fx = fx * lac + 13.7; fy = fy * lac + 7.3
    return (s / norm).astype(np.float32)

def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)

def wrap180(a):
    return (a + 180.0) % 360.0 - 180.0

def ang_dist(az, el, az_s, el_s):
    elr = np.radians(el); es = math.radians(el_s)
    c = np.sin(elr) * math.sin(es) + np.cos(elr) * math.cos(es) * np.cos(np.radians(az - az_s))
    return np.degrees(np.arccos(np.clip(c, -1.0, 1.0))).astype(np.float32)

def ramp3(el, stops, colors):
    return np.stack([np.interp(el, stops, [p[c] for p in colors]).astype(np.float32) for c in range(3)], -1)

def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0.0, 1.0)
    return b * (1 - h) + a * h - k * h * (1 - h)

# ---------------- SDF cumulus bank ----------------
def paint_bank(img, az_c, base_el, width, height, seed, pal, az_sun, el_sun, warmth_sigma=30.0, soft=0.09, detail_amt=1.0):
    """Paint one cumulus bank (fluffy top, flat base) into img (H,W,3) float32."""
    rng = np.random.default_rng(seed)
    lobes = []
    n = int(max(6, min(12, round(width / (height * 0.62)))))
    for i in range(n):
        fx_ = (i + 0.5) / n
        x = -width * 0.42 + fx_ * width * 0.84 + rng.normal(0, width * 0.015)
        env = math.sin(math.pi * fx_) ** 0.6
        r = height * (0.16 + 0.15 * env) * rng.uniform(0.88, 1.14)
        y = base_el + r * 0.55 + height * 0.05 * env * rng.uniform(0.6, 1.3)
        lobes.append((x, y, r))
    # tower lobes (merged into body)
    for _ in range(rng.integers(1, 3)):
        x = float(np.clip(rng.normal(0, width * 0.10), -width * 0.12, width * 0.12))
        r = height * rng.uniform(0.15, 0.21)
        y = base_el + height * rng.uniform(0.42, 0.54) + r * 0.2
        lobes.append((x, y, r))
    # crown puffs sitting on the towers
    for _ in range(rng.integers(1, 3)):
        x = float(np.clip(rng.normal(0, width * 0.09), -width * 0.10, width * 0.10))
        r = height * rng.uniform(0.075, 0.105)
        y = base_el + height * rng.uniform(0.60, 0.70)
        lobes.append((x, y, r))

    pad = 1.0
    cols = np.arange(int(math.floor(((az_c - width / 2 - pad) + 180.0) / 360.0 * W)),
                     int(math.ceil(((az_c + width / 2 + pad) + 180.0) / 360.0 * W)) + 1) % W
    rows = np.arange(int(np.floor((90.0 - (base_el + height + pad)) / 180.0 * H)),
                     int(np.ceil((90.0 - (base_el - 0.8)) / 180.0 * H)) + 1)
    rows = rows[(rows >= 0) & (rows < H)]
    sub_az = az1[cols][None, :]
    sub_el = el1[rows][:, None]
    X = wrap180(sub_az - az_c)
    Y = sub_el - base_el
    k = 0.05 * height
    sdf = np.full((len(rows), len(cols)), 1e3, dtype=np.float32)
    for (x, y, r) in lobes:
        d = np.sqrt((X - x) ** 2 + (sub_el - y) ** 2) - r
        sdf = smin(sdf, d.astype(np.float32), k)
    y0 = base_el + 0.10 * (vnoise(sub_az / 3.0, 0.0, seed + 5) - 0.5)
    sdf = np.maximum(sdf, (y0 - sub_el).astype(np.float32))
    sdf = sdf + 0.045 * height * (vnoise(sub_az * 1.6, sub_el * 1.6, seed + 9) - 0.5) * detail_amt
    alpha = smoothstep(soft, -soft, sdf)

    from scipy.ndimage import gaussian_filter as _gf
    sig_px = max(1.6, 0.26 * height / (180.0 / H))
    sdf_s = _gf(sdf, sigma=sig_px, mode="nearest")
    gy, gx = np.gradient(sdf_s)
    gx = gx / (360.0 / W); gy = -gy / (180.0 / H)   # row index runs downward while el runs up
    gx = gx / np.cos(np.radians(np.clip(sub_el, 0, 80)))
    nrm = np.sqrt(gx * gx + gy * gy) + 1e-5
    nx = gx / nrm; ny = gy / nrm
    dxs = wrap180(az_sun - sub_az) * np.cos(np.radians(sub_el))
    dys = el_sun - sub_el
    L = np.sqrt(dxs * dxs + dys * dys) + 1e-4
    ndl = nx * dxs / L + ny * dys / L
    ang = ang_dist(sub_az, sub_el, az_sun, el_sun)
    warm = np.exp(-(ang / warmth_sigma) ** 2).astype(np.float32)[..., None] if warmth_sigma > 0 else 0.0
    t = smoothstep(-0.58, 0.78, 0.58 * ndl + 0.36 * ny + 0.14)
    depth = np.clip(-sdf_s / (0.60 * height), 0.0, 1.0)
    low = 1.0 - smoothstep(0.0, 0.50 * height, sub_el - base_el)
    t = np.clip(t - 0.24 * depth * low, 0.0, 1.0)
    lit = np.array(pal['lit'], dtype=np.float32); lit_w = np.array(pal['lit_w'], dtype=np.float32)
    sh = np.array(pal['shadow'], dtype=np.float32); sh_w = np.array(pal['shadow_w'], dtype=np.float32)
    c_lit = lit + (lit_w - lit) * warm * 0.9
    c_sh = sh + (sh_w - sh) * warm * 0.75
    col = (c_sh + (c_lit - c_sh) * t[..., None]).astype(np.float32)
    edge = 1.0 - smoothstep(0.0, 0.20 * height, -sdf)
    rim = smoothstep(0.45, 0.92, ndl) * edge * 0.34
    col = col + rim[..., None] * np.array([1.0, 0.92, 0.80], dtype=np.float32)
    # inner lump texture (soft, per-lobe)
    ntex = vnoise(sub_az * 1.1 + seed, sub_el * 1.1 + 3.0, seed + 77)
    col = col * (0.955 + 0.09 * ntex)[..., None]

    cur = img[np.ix_(rows, cols)]
    img[np.ix_(rows, cols)] = cur * (1 - alpha[..., None]) + col * alpha[..., None]
    return img

def cirrus_layer(seed, col=(1.0, 0.80, 0.76), alpha_max=0.30, el_lo=9.0, el_hi=(30.0, 45.0)):
    a = AZ * math.cos(math.radians(20.0)) - EL * math.sin(math.radians(20.0))
    b = AZ * math.sin(math.radians(20.0)) + EL * math.cos(math.radians(20.0))
    c = fbm(a * 0.085 + 3.0, b * 0.55 + 1.0, oct=4, seed=seed)
    al = smoothstep(0.56, 0.80, c) * alpha_max * smoothstep(el_lo, el_lo + 5.0, EL) * (1 - smoothstep(el_hi[0], el_hi[1], EL))
    return al.astype(np.float32), np.array(col, dtype=np.float32)

def add_comet(img, head=(240.5, 10.6)):
    azh, elh = head
    x = wrap180(AZ - azh) * math.cos(math.radians(elh))
    y = EL - elh
    d0 = np.hypot(x, y)
    tails = [
        (14.0, 62.0, 0.42, (0.80, 0.93, 1.00), (1.00, 0.72, 0.62), 0.62),
        (8.0, 82.0, 0.34, (1.00, 0.82, 0.72), (1.00, 0.55, 0.50), 0.48),
    ]
    out = img.copy()
    for (L, phi, sig0, c0, c1, gain) in tails:
        dx, dy = math.cos(math.radians(phi)), math.sin(math.radians(phi))
        proj = x * dx + y * dy
        perp = -x * dy + y * dx
        s = np.clip(proj / L, 0.0, 1.0)
        dist = np.hypot(proj - s * L, perp)
        sigma = sig0 * (1.0 + 2.4 * s)
        a = np.exp(-(dist / sigma) ** 2) * (0.22 + 0.78 * np.exp(-2.3 * s)) * smoothstep(-0.02, 0.03, proj / L) * (1 - smoothstep(0.85, 1.0, proj / L) * 0.6)
        col = np.array(c0, dtype=np.float32) * (1 - s[..., None]) + np.array(c1, dtype=np.float32) * s[..., None]
        out += (a * gain)[..., None] * col
    core = np.exp(-(d0 / 0.26) ** 2) * 1.25 + np.exp(-(d0 / 1.2) ** 2) * 0.32
    out += core[..., None] * np.array([1.0, 0.97, 0.90], dtype=np.float32)
    return out

# ---------------- DUSK ----------------
def paint_dusk():
    AZ_S, EL_S = 215.0, 5.0
    stops = [0.0, 2.5, 5.0, 8.0, 12.0, 18.0, 28.0, 45.0, 70.0, 90.0]
    ramp_sun = [(1.00, 0.70, 0.38), (1.00, 0.75, 0.46), (0.99, 0.77, 0.58), (0.88, 0.72, 0.70),
                (0.62, 0.62, 0.83), (0.40, 0.50, 0.82), (0.22, 0.36, 0.74), (0.12, 0.22, 0.56),
                (0.05, 0.10, 0.30), (0.03, 0.07, 0.20)]
    ramp_off = [(0.74, 0.55, 0.62), (0.78, 0.59, 0.68), (0.78, 0.63, 0.74), (0.70, 0.63, 0.80),
                (0.56, 0.58, 0.82), (0.38, 0.48, 0.80), (0.21, 0.35, 0.73), (0.11, 0.21, 0.55),
                (0.05, 0.10, 0.30), (0.03, 0.07, 0.20)]
    c_sun = ramp3(EL, stops, ramp_sun); c_off = ramp3(EL, stops, ramp_off)
    s = 0.5 + 0.5 * np.cos(np.radians(AZ - AZ_S))
    ws = (s ** 1.7).astype(np.float32)
    img = (c_off * (1 - ws[..., None]) + c_sun * ws[..., None]).astype(np.float32)

    rng = np.random.default_rng(4242)
    for _ in range(700):
        a = rng.uniform(-180, 180); e = np.degrees(np.arcsin(rng.uniform(0.22, 1.0)))
        c_ = int((a + 180.0) / 360.0 * W); r_ = int((90.0 - e) / 180.0 * H)
        if 2 <= r_ < H - 2 and 2 <= c_ < W - 2:
            b = (rng.uniform(0.2, 0.9) ** 2.4) * 0.75 * float(smoothstep(14.0, 34.0, e))
            img[r_ - 1:r_ + 2, c_ - 1:c_ + 2, :] += b * np.array([0.85, 0.92, 1.0], dtype=np.float32) * np.array([[[0.25], [0.6], [0.25]]], dtype=np.float32)

    ang = ang_dist(AZ, EL, AZ_S, EL_S)
    img += (np.exp(-(ang / 20.0) ** 1.3) * 0.22)[..., None] * np.array([1.0, 0.50, 0.26], dtype=np.float32)
    img += (np.exp(-(ang / 6.5) ** 1.5) * 0.26)[..., None] * np.array([1.0, 0.70, 0.40], dtype=np.float32)
    img += (np.exp(-(ang / 1.8) ** 1.2) * 0.42)[..., None] * np.array([1.0, 0.88, 0.66], dtype=np.float32)
    daz = wrap180(AZ - AZ_S)
    img += (np.exp(-np.abs(EL - EL_S) / 1.4) * np.exp(-(daz / 15.0) ** 2) * 0.20)[..., None] * np.array([1.0, 0.72, 0.42], dtype=np.float32)

    cal, ccol = cirrus_layer(seed=77, col=(1.0, 0.80, 0.76), alpha_max=0.26)
    img = img * (1 - cal[..., None]) + ccol * cal[..., None]

    pal = dict(lit=(1.00, 0.94, 0.85), lit_w=(1.00, 0.70, 0.48),
               shadow=(0.27, 0.27, 0.51), shadow_w=(0.61, 0.38, 0.52))
    banks = [
        (199.5, 1.3, 15.5, 6.8, 101), (204.0, 3.6, 8.5, 9.0, 102), (208.0, 4.6, 6.5, 8.0, 103),
        (256.0, 1.4, 16.0, 7.6, 104), (251.5, 3.8, 8.5, 9.2, 105), (246.5, 4.6, 7.0, 8.6, 106),
        (238.5, 1.1, 5.5, 3.0, 107), (222.0, 11.4, 6.5, 2.6, 108), (231.0, 9.6, 5.0, 2.2, 109),
        (183.0, 2.0, 9.0, 5.4, 110), (279.0, 2.2, 10.0, 5.8, 111),
        (167.0, 2.4, 9.0, 4.6, 112), (147.0, 2.8, 11.0, 5.4, 113),
        (120.0, 2.4, 10.0, 5.2, 114), (90.0, 2.6, 11.0, 5.4, 115),
        (58.0, 2.2, 9.0, 4.8, 116), (28.0, 2.6, 10.5, 5.2, 117),
        (0.0, 2.4, 9.0, 5.0, 118), (330.0, 2.8, 11.0, 5.6, 119),
        (302.0, 2.4, 10.0, 5.2, 120), (292.0, 1.8, 7.0, 4.4, 121),
    ]
    # far small ones first, then main banks (bigger in front)
    for (ac, be, wd, ht, sd) in sorted(banks, key=lambda b: b[3]):
        paint_bank(img, ac, be, wd, ht, sd, pal, AZ_S, EL_S, warmth_sigma=38.0)

    disc = np.exp(-(ang / 0.42) ** 2.4)
    img = img + (disc * 1.5)[..., None] * np.array([1.0, 0.97, 0.88], dtype=np.float32)
    img = add_comet(img, head=(240.5, 10.6))

    below = EL < 0.0
    haze = np.array([0.52, 0.42, 0.42], dtype=np.float32); deep = np.array([0.20, 0.17, 0.22], dtype=np.float32)
    tt = np.clip(-EL / 40.0, 0, 1)[..., None]
    img = np.where(below[..., None], haze * (1 - tt) + deep * tt, img)
    img = np.clip(img, 0, 1)
    save(img, "sky_dusk.png"); crop_preview(img, 197, 263, 15, -12, "prev_sky_dusk.png")

# ---------------- DAY ----------------
def paint_day():
    AZ_S, EL_S = 218.0, 52.0
    stops = [0.0, 3.0, 9.0, 18.0, 32.0, 55.0, 90.0]
    ramp_d = [(0.82, 0.89, 0.96), (0.74, 0.85, 0.96), (0.54, 0.73, 0.94), (0.34, 0.58, 0.89),
              (0.20, 0.44, 0.82), (0.09, 0.28, 0.68), (0.04, 0.17, 0.53)]
    img = ramp3(EL, stops, ramp_d).copy()
    s = 0.5 + 0.5 * np.cos(np.radians(AZ - AZ_S))
    img *= (0.94 + 0.11 * s)[..., None]
    cal, ccol = cirrus_layer(seed=133, col=(1.0, 1.0, 1.0), alpha_max=0.20, el_lo=10.0)
    img = img * (1 - cal[..., None]) + ccol * cal[..., None]
    pal = dict(lit=(1.00, 0.99, 0.96), lit_w=(1.00, 0.99, 0.96),
               shadow=(0.56, 0.64, 0.80), shadow_w=(0.56, 0.64, 0.80))
    banks = [
        (199.0, 1.6, 17.0, 8.4, 201), (204.0, 4.2, 9.5, 10.4, 202), (209.0, 5.4, 7.5, 9.6, 203),
        (257.0, 1.8, 18.0, 9.0, 204), (251.5, 4.4, 9.5, 10.8, 205), (246.0, 5.4, 8.0, 10.0, 206),
        (236.0, 1.3, 6.5, 3.8, 207), (222.0, 10.6, 7.0, 4.2, 208), (232.0, 12.0, 5.5, 3.4, 209),
        (181.0, 2.4, 11.0, 6.6, 210), (280.0, 2.6, 12.0, 7.0, 211),
        (166.0, 2.8, 11.0, 6.2, 212), (146.0, 3.2, 13.0, 7.0, 213),
        (120.0, 2.8, 12.0, 6.8, 214), (92.0, 3.0, 13.0, 7.0, 215),
        (62.0, 2.6, 11.0, 6.2, 216), (32.0, 3.0, 12.0, 6.6, 217),
        (2.0, 2.8, 11.0, 6.4, 218), (332.0, 3.2, 13.0, 7.0, 219),
        (303.0, 2.8, 12.0, 6.6, 220), (288.0, 2.4, 9.0, 5.4, 221),
        (214.0, 19.0, 6.5, 3.6, 222), (243.0, 23.0, 7.0, 3.8, 223),
        (192.0, 26.0, 5.5, 3.0, 224), (262.0, 30.0, 6.0, 3.2, 225),
    ]
    for (ac, be, wd, ht, sd) in sorted(banks, key=lambda b: b[3]):
        paint_bank(img, ac, be, wd, ht, sd, pal, AZ_S, EL_S, warmth_sigma=0.0)
    hz = np.exp(-np.clip(EL, 0, None) / 3.2).astype(np.float32)
    img = img * (1 - 0.30 * hz[..., None]) + np.array([0.86, 0.90, 0.95], dtype=np.float32) * 0.30 * hz[..., None]
    below = EL < 0.0
    haze = np.array([0.72, 0.78, 0.82], dtype=np.float32); deep = np.array([0.30, 0.36, 0.42], dtype=np.float32)
    tt = np.clip(-EL / 40.0, 0, 1)[..., None]
    img = np.where(below[..., None], haze * (1 - tt) + deep * tt, img)
    img = np.clip(img, 0, 1)
    save(img, "sky_day.png"); crop_preview(img, 197, 263, 15, -12, "prev_sky_day.png")

def save(img, name):
    arr = (np.clip(img, 0, 1) * 255.0 + 0.5).astype(np.uint8)
    Image.fromarray(arr).save(os.path.join(WORK, name))
    print("saved", name, arr.shape)

def crop_preview(img, az0, az1_, el_top, el_bot, name):
    c0 = int(((az0 + 180.0) / 360.0) * W); c1 = int(((az1_ + 180.0) / 360.0) * W)
    r0 = int(((90.0 - el_top) / 180.0) * H); r1 = int(((90.0 - el_bot) / 180.0) * H)
    if c1 <= W:
        crop = img[r0:r1, c0:c1]
    else:
        crop = np.concatenate([img[r0:r1, c0:], img[r0:r1, :c1 - W]], axis=1)
    Image.fromarray((np.clip(crop, 0, 1) * 255).astype(np.uint8)).resize((1280, 720), Image.LANCZOS).save(os.path.join(WORK, name))
    print("saved", name)

if __name__ == "__main__":
    which = sys.argv[1] if len(sys.argv) > 1 else "both"
    if which in ("dusk", "both"): paint_dusk()
    if which in ("day", "both"): paint_day()
