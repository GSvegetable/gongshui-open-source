#!/usr/bin/env python3
"""糸守湖 (Itomori Lake) — terrain generator (numpy).
Outputs work/terrain.npz + work/preview_terrain.png + work/landuse.png + work/landuse_rough.png
Units: metres. +x = east, +y = north, z = up, lake water level z = 0.
"""
import numpy as np, json, os, math
from scipy.ndimage import gaussian_filter, zoom
from PIL import Image

OUT = os.path.dirname(os.path.abspath(__file__))
WORK = os.path.join(OUT, "work"); os.makedirs(WORK, exist_ok=True)
rng = np.random.default_rng(20241230)

N = 960
L = 6400.0
HALF = L / 2.0
dx = L / (N - 1)
xs = np.linspace(-HALF, HALF, N, dtype=np.float32)
X, Y = np.meshgrid(xs, xs)
R = np.sqrt(X * X + Y * Y)
TH = np.arctan2(Y, X)

# ---------------- noise ----------------
def _hash2(ix, iy, seed):
    h = (ix.astype(np.int64) * 374761393 + iy.astype(np.int64) * 668265263 + np.int64(seed) * 1442695041) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    h = h ^ (h >> 16)
    return (h & 0xFFFFFF).astype(np.float32) / 16777215.0

def vnoise(x, y, seed=0):
    xi = np.floor(x); yi = np.floor(y)
    xf = (x - xi).astype(np.float32); yf = (y - yi).astype(np.float32)
    u = xf * xf * xf * (xf * (xf * 6 - 15) + 10)
    v = yf * yf * yf * (yf * (yf * 6 - 15) + 10)
    a = _hash2(xi, yi, seed); b = _hash2(xi + 1, yi, seed)
    c = _hash2(xi, yi + 1, seed); d = _hash2(xi + 1, yi + 1, seed)
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v

def fbm(x, y, oct=5, lac=2.0, gain=0.5, seed=0):
    s = 0.0; amp = 1.0; norm = 0.0
    fx = x.astype(np.float32); fy = y.astype(np.float32)
    for o in range(oct):
        s = s + amp * vnoise(fx, fy, seed + o * 17)
        norm += amp; amp *= gain
        fx = fx * lac + 13.7; fy = fy * lac + 7.3
    return s / norm

def ridged(x, y, oct=4, lac=2.05, gain=0.5, seed=0):
    s = 0.0; amp = 1.0; norm = 0.0
    fx = x.astype(np.float32); fy = y.astype(np.float32)
    for o in range(oct):
        n = vnoise(fx, fy, seed + o * 31)
        n = 1.0 - np.abs(2.0 * n - 1.0)
        s = s + amp * n * n
        norm += amp; amp *= gain
        fx = fx * lac + 5.1; fy = fy * lac + 9.4
    return s / norm

def ang_diff(a, b):
    return (a - b + np.pi) % (2 * np.pi) - np.pi

def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)

def smootherstep(x):
    x = np.clip(x, 0.0, 1.0)
    return x * x * x * (x * (x * 6 - 15) + 10)

# ---------------- lake outline & crater params ----------------
TH_B = np.deg2rad(170.0)      # town / breach azimuth
TH_SUN = np.deg2rad(215.0)    # dusk sun azimuth

def rw_of(th):
    return 620.0 * (1 + 0.058 * np.sin(2 * th + 0.7) + 0.036 * np.sin(3 * th - 1.1)
                    + 0.022 * np.sin(5 * th + 2.0) + 0.012 * np.sin(8 * th + 0.4))

def wall_w_of(th):
    return 235.0 * (1 + 0.16 * np.sin(2 * th + 1.9) + 0.08 * np.sin(4 * th + 0.3))

Rw = rw_of(TH).astype(np.float32)
Ww = wall_w_of(TH).astype(np.float32)
Rc = Rw + Ww
FLANK_W = 520.0

breach = np.exp(-(ang_diff(TH, TH_B) / 0.50) ** 2).astype(np.float32)
H_rim = (235.0 * (1 + 0.12 * np.sin(3 * TH + 0.4) + 0.06 * np.sin(5 * TH + 1.3)) * (1 - 0.70 * breach)).astype(np.float32)

# ---------------- outer base terrain ----------------
warp_x = (fbm(X / 900.0 + 5.3, Y / 900.0, 3, seed=7) - 0.5) * 420.0
warp_y = (fbm(X / 900.0, Y / 900.0 + 2.1, 3, seed=8) - 0.5) * 420.0
Xw = X + warp_x; Yw = Y + warp_y
big = fbm(Xw / 1300.0, Yw / 1300.0, oct=5, seed=11)
rbig = ridged(Xw / 760.0, Yw / 760.0, 4, seed=23)
rmid = ridged(Xw / 300.0 + 3.0, Yw / 300.0, 3, seed=29)
base_out = 42.0 + 170.0 * big + 235.0 * rbig * (0.35 + 0.65 * big) + 55.0 * rmid * (0.3 + 0.7 * big) + 0.014 * R
# south-west valley so the river can run out
south = np.exp(-(ang_diff(TH, TH_B + 0.9) / 0.55) ** 2) * smoothstep(1250, 2400, R)
base_out = base_out - 75.0 * south

# ---------------- crater: lake bowl ----------------
t = R / Rw
one_minus = np.clip(1.0 - t * t, 0.0, 1.0)
bowl = 150.0 * one_minus ** 0.8
shallow = 0.14 * np.clip(Rw - R, 0.0, None) + 0.15
mid = 0.34 * np.clip(Rw - R, 0.0, None) + 0.4
depth = np.minimum(bowl, np.minimum(shallow, mid))
z_lake = -depth + (fbm(X / 70.0, Y / 70.0, 3, seed=5) - 0.5) * 1.4

# ---------------- inner wall ----------------
u = np.clip((R - Rw) / Ww, 0.0, 1.0)
wall_prof = 0.55 * smootherstep(u) + 0.45 * u
flute = (7.0 * np.sin(6 * TH + 1.7 * 6) + 5.0 * np.sin(9 * TH + 1.7 * 9)
         + 3.2 * np.sin(13 * TH + 1.7 * 13) + 2.0 * np.sin(19 * TH + 1.7 * 19))
flute = flute * np.clip(np.sin(np.pi * u), 0.0, 1.0) ** 0.8 * (0.55 + 0.45 * fbm(X / 260.0, Y / 260.0, 3, seed=61))
wall_micro = (fbm(X / 55.0, Y / 55.0, 4, seed=63) - 0.5) * 6.0 * np.clip(np.sin(np.pi * u), 0.0, 1.0)
z_wall = H_rim * wall_prof + flute + wall_micro

# ---------------- outer flank -> base ----------------
v = np.clip((R - Rc) / FLANK_W, 0.0, 1.0)
z_flank = H_rim + (base_out - H_rim) * smootherstep(v) + (fbm(X / 60.0, Y / 60.0, 3, seed=71) - 0.5) * 4.0 * np.sin(np.pi * v)
z_far = base_out + (fbm(X / 45.0, Y / 45.0, 4, seed=77) - 0.5) * 1.8
z_far = (0.45 * z_far + 0.55 * gaussian_filter(z_far, sigma=1.6)).astype(np.float32)

z = np.where(R < Rw, z_lake, np.where(R < Rc, z_wall, np.where(v < 1.0, z_flank, z_far))).astype(np.float32)

# ---------------- island ----------------
isl_az = np.deg2rad(305.0); isl_r = 170.0
ix, iy = isl_r * math.cos(isl_az), isl_r * math.sin(isl_az)
d_isl = np.hypot(X - ix, Y - iy)
h_isl = 26.0 * np.exp(-(d_isl / 40.0) ** 2.2) - 2.0 + (fbm(X / 22.0, Y / 22.0, 3, seed=81) - 0.5) * 5.0 * np.exp(-(d_isl / 55.0) ** 2)
z = np.where((R < Rw) & (d_isl < 112.0), np.maximum(z, h_isl), z)

# ---------------- town shelf (breach sector) ----------------
ds = ang_diff(TH, TH_B)
ang_mask = 1.0 - smoothstep(0.50, 0.74, np.abs(ds))
rad_mask = smoothstep(Rw - 4.0, Rw + 32.0, R) * (1.0 - smoothstep(Rw + 520.0, Rw + 650.0, R))
shelf_mask = (ang_mask * rad_mask).astype(np.float32)
shelf_h = 11.0 + np.clip(R - Rw, 0, None) * 0.018 + (fbm(X / 180.0, Y / 180.0, 3, seed=41) - 0.5) * 1.4
z = (z * (1 - shelf_mask) + shelf_h * shelf_mask).astype(np.float32)

# paddy zone (for texture + flattening): ds in [-0.315, 0.035], R in [Rw+95, Rw+345]
pad_ang = smoothstep(-0.37, -0.35, ds) * (1 - smoothstep(0.01, 0.03, ds))
pad_rad = smoothstep(Rw + 90.0, Rw + 102.0, R) * (1 - smoothstep(Rw + 355.0, Rw + 368.0, R))
paddy_mask = (pad_ang * pad_rad).astype(np.float32)

# river: centre angle meanders with R, out of town to the south edge
Rw_b = float(rw_of(TH_B))
th_riv = (TH_B + 0.90 * smoothstep(Rw_b + 300.0, Rw_b + 1350.0, R)
          + 0.085 * np.sin((R - Rw_b) / 150.0 + 0.6) + 0.030 * np.sin((R - Rw_b) / 53.0))
d_perp = np.abs(ang_diff(TH, th_riv)) * R
ch_w = 12.0 + 3.5 * np.sin(R / 90.0)
river_mask = (1.0 - smoothstep(ch_w * 0.6, ch_w * 1.25, d_perp)) * smoothstep(Rw_b + 190.0, Rw_b + 270.0, R) * (1 - smoothstep(2950.0, 3150.0, R)) * (1 - smoothstep(1.05, 1.35, np.abs(ds)))
river_z = 13.2 - np.clip(R - (Rw_b + 200.0), 0, None) * 0.0042
zr = river_z - 4.4 * river_mask
z = np.where(river_mask > 0.001, np.minimum(z, zr), z).astype(np.float32)

# ---------------- gentle smoothing ----------------
z = (0.90 * z + 0.10 * gaussian_filter(z, sigma=1.1)).astype(np.float32)

# ---------------- masks / diagnostics ----------------
gx, gy = np.gradient(z, dx)
slope = np.hypot(gx, gy)
land = z > 1.0
rock_n = fbm(X / 90.0, Y / 90.0, 3, seed=131)
rock_mask = ((slope > 1.80) & land).astype(np.float32)
sand_mask = ((z > 0.0) & (z < 1.6) & (R < Rw + 30)).astype(np.float32)

# forest density (instances per m^2 = forest * FOREST_DENS)
town_excl = np.clip(shelf_mask * 1.15, 0, 1)
town_excl = np.maximum(town_excl, (paddy_mask > 0.05).astype(np.float32))
town_excl = np.maximum(town_excl, smoothstep(0.0, 0.2, river_mask))
forest = (smoothstep(2.0, 6.0, z)
          * (1.0 - smoothstep(1.75, 2.15, slope))
          * (1.0 - town_excl)
          * (1.0 - 0.55 * smoothstep(1.75, 1.95, slope) * rock_mask)
          * (0.72 + 0.28 * fbm(X / 230.0, Y / 230.0, 3, seed=91)))
# keep a few trees in town edges
forest = np.maximum(forest, (smoothstep(2.0, 6.0, z) * (1 - smoothstep(1.75, 2.15, slope)) * shelf_mask * (1 - paddy_mask) * (1 - river_mask) * 0.10 * (fbm(X / 60.0 + 31, Y / 60.0, 2, seed=17) > 0.56)).astype(np.float32))
forest = np.clip(forest, 0, 1).astype(np.float32)

np.savez(os.path.join(WORK, "terrain.npz"),
         z=z.astype(np.float32), forest=forest, slope=slope.astype(np.float32),
         shelf=shelf_mask, paddy=paddy_mask, river=river_mask.astype(np.float32),
         rock=rock_mask, sand=sand_mask, N=N, L=L, rw_base=Rw_b, th_b=TH_B, th_sun=TH_SUN)

print("z range", float(z.min()), float(z.max()))
print("lake area km2", float(np.sum(z < 0) * dx * dx / 1e6), "lake max depth", float(-z.min()))
print("rim crest mean/max", float(H_rim[R.astype(np.float32) > 0].mean()), float(H_rim.max()))
print("slope max deg", float(np.degrees(np.arctan(slope.max()))))
print("forest sum (area eq km2 @0.02)", float(forest.sum() * dx * dx))

# ---------------- preview (hillshade) ----------------
def hillshade(z, dx, az_deg=315, alt_deg=45):
    gy_, gx_ = np.gradient(z, dx)
    slope_ = np.pi / 2 - np.arctan(np.hypot(gx_, gy_))
    aspect = np.arctan2(-gx_, gy_)
    az = np.deg2rad(az_deg); alt = np.deg2rad(alt_deg)
    return np.clip(np.sin(alt) * np.sin(slope_) + np.cos(alt) * np.cos(slope_) * np.cos(az - aspect), 0, 1)

hs = hillshade(z, dx)
water = z < 0
dep = np.clip(-z / 150.0, 0, 1)
img = np.zeros((N, N, 3), dtype=np.float32)
shade = 0.35 + 0.65 * hs
img[..., 0] = shade * 0.55; img[..., 1] = shade * 0.65; img[..., 2] = shade * 0.50
img[water] = np.stack([0.10 + 0.25 * (1 - dep), 0.35 + 0.25 * (1 - dep), 0.55 + 0.2 * (1 - dep)], -1)[water]
img[paddy_mask > 0.5] = [0.62, 0.74, 0.32]
img[rock_mask > 0.5] = np.stack([shade, shade, shade], -1)[rock_mask > 0.5] * 0.8 + 0.15
img = np.clip(img, 0, 1)
im8 = (np.flipud(img) * 255).astype(np.uint8)
Image.fromarray(im8).resize((1200, 1200), Image.LANCZOS).save(os.path.join(WORK, "preview_terrain.png"))
# zoomed preview (central 3.6 km)
c0 = int(N * (0.5 - 1800.0 / L)); c1 = int(N * (0.5 + 1800.0 / L))
Image.fromarray(im8[c0:c1, c0:c1]).resize((1100, 1100), Image.LANCZOS).save(os.path.join(WORK, "preview_zoom.png"))

# ---------------- landuse albedo + roughness textures (2048) ----------------
T = 2048
xs2 = np.linspace(-HALF, HALF, T, dtype=np.float32)
X2, Y2 = np.meshgrid(xs2, xs2)
R2 = np.sqrt(X2 * X2 + Y2 * Y2)
TH2 = np.arctan2(Y2, X2)
Rw2 = rw_of(TH2).astype(np.float32)
ds2 = ang_diff(TH2, TH_B)
z2 = zoom(z, T / N, order=1)
slope2 = zoom(slope, T / N, order=1)
pad2 = zoom(paddy_mask, T / N, order=1)
sh2 = zoom(shelf_mask, T / N, order=1)
riv2 = zoom(river_mask.astype(np.float32), T / N, order=1)
sand2 = zoom(sand_mask, T / N, order=1)

n1 = fbm(X2 / 28.0, Y2 / 28.0, 3, seed=201)
n2 = fbm(X2 / 110.0, Y2 / 110.0, 3, seed=202)
n3 = fbm(X2 / 8.0, Y2 / 8.0, 2, seed=203)

alb = np.zeros((T, T, 3), dtype=np.float32)
rough = np.full((T, T), 0.90, dtype=np.float32)

# forest floor
f_floor = np.stack([0.150 + 0.05 * n1, 0.255 + 0.075 * n1, 0.110 + 0.04 * n1], -1)
alb[:] = f_floor

# meadow / grass where no forest & land (far slopes get patchy grass)
# (approximate forest presence from z & slope)
grass_mask = (z2 > 2.0).astype(np.float32) * smoothstep(0.85, 1.15, slope2) * 0.0 + 0.0  # placeholder
# rock
rk = smoothstep(1.80, 2.10, slope2) * (z2 > 1.5)
rock_col = np.stack([0.215 + 0.07 * n1 + 0.03 * n3, 0.20 + 0.065 * n1, 0.175 + 0.06 * n1], -1)
alb = alb * (1 - rk[..., None]) + rock_col * rk[..., None]

# sand / gravel shore band
sd = smoothstep(0.35, 0.65, sand2) * (z2 > -0.5)
sand_col = np.stack([0.50 + 0.08 * n1, 0.47 + 0.07 * n1, 0.39 + 0.06 * n1], -1)
alb = alb * (1 - sd[..., None]) + sand_col * sd[..., None]

# town ground (shelf, non-paddy): pale earth + grass mix
town_m = smoothstep(0.25, 0.55, sh2) * (1 - smoothstep(0.3, 0.6, pad2)) * (1 - smoothstep(0.3, 0.7, riv2)) * (z2 > 1.0)
town_col = np.stack([0.47 + 0.06 * n2 + 0.03 * n3, 0.45 + 0.06 * n2, 0.36 + 0.05 * n2], -1)
# green tint patches
green_patch = smoothstep(0.55, 0.68, fbm(X2 / 70.0, Y2 / 70.0, 3, seed=301)) * 0.55
town_col = town_col * (1 - green_patch[..., None]) + np.array([0.36, 0.44, 0.24]) * green_patch[..., None]
alb = alb * (1 - town_m[..., None]) + town_col * town_m[..., None]

# river bed
rv = smoothstep(0.35, 0.7, riv2)
alb = alb * (1 - rv[..., None]) + np.array([0.36, 0.34, 0.28]) * rv[..., None]
rough = rough * (1 - rv) + 0.5 * rv

# ---- paddies patchwork ----
pz = smoothstep(0.2, 0.6, pad2)
v_p = R2 - (Rw2 + 95.0)          # 0..250 m outward
u_p = ds2 * R2                    # lateral metres
row_h = 41.0; col_w = 27.0
row = np.floor(v_p / row_h)
shift = (np.sin(row * 12.9898) * 43758.5453) % 1.0
colf = np.floor(u_p / col_w + shift * 3.0)
cell_hash = np.abs(np.sin(row * 127.1 + colf * 311.7) * 43758.5453) % 1.0
palette = np.array([
    [0.46, 0.62, 0.26], [0.55, 0.68, 0.30], [0.64, 0.70, 0.33],
    [0.38, 0.55, 0.24], [0.58, 0.67, 0.72], [0.62, 0.64, 0.50],
], dtype=np.float32)
pidx = np.minimum((cell_hash * 6).astype(int), 5)
pcol = palette[pidx]
bund = ((v_p / row_h - row) < 0.07) | ((u_p / col_w + shift * 3.0 - colf) < 0.07)
pcol = np.where(bund[..., None], np.array([0.33, 0.42, 0.23], dtype=np.float32), pcol)
flooded = (pidx == 4)
alb = alb * (1 - pz[..., None]) + pcol * pz[..., None]
rough = rough * (1 - pz) + np.where(flooded, 0.10, 0.88) * pz

# ---- roads ----
def arc_mask(R_off, half_w=3.4):
    m = np.abs(R2 - (Rw2 + R_off)) < half_w
    return m & (np.abs(ds2) < 0.47)

def radial_mask(ds_k, half_w=3.2):
    return (np.abs(ang_diff(TH2, TH_B + ds_k) * R2) < half_w) & (R2 > Rw2 + 125.0) & (R2 < Rw2 + 405.0)

road = arc_mask(135.0) | arc_mask(395.0)
for ds_k in (-0.40, -0.21, 0.0, 0.20, 0.40):
    road |= radial_mask(ds_k)
# road out of town following river east bank
road |= (np.abs(ang_diff(TH2, TH_B + 0.07 * np.sin((R2 - Rw_b) / 115.0) + 0.035)) * R2 < 3.2) & (R2 > Rw2 + 395.0) & (R2 < 3050.0)
road_f = road.astype(np.float32) * smoothstep(0.15, 0.45, sh2) if False else road.astype(np.float32)
road_f = np.clip(gaussian_filter(road_f, 1.2), 0, 1)
asphalt = np.array([0.21, 0.21, 0.23], dtype=np.float32) + 0.03 * n3[..., None]
alb = alb * (1 - road_f[..., None] * 0.92) + asphalt * road_f[..., None] * 0.92
rough = rough * (1 - road_f) + 0.55 * road_f

alb = np.clip(alb, 0, 1)
Image.fromarray((np.flipud(alb) * 255).astype(np.uint8)).save(os.path.join(WORK, "landuse.png"))
rimg = (np.clip(np.flipud(rough), 0, 1) * 255).astype(np.uint8)
Image.fromarray(rimg).save(os.path.join(WORK, "landuse_rough.png"))

meta = dict(N=N, L=L, dx=dx, rw_base=Rw_b, th_b=float(TH_B), th_sun=float(TH_SUN),
            isl_xy=[float(ix), float(iy)], zmin=float(z.min()), zmax=float(z.max()))
json.dump(meta, open(os.path.join(WORK, "meta.json"), "w"), indent=1)
print("saved. meta:", meta)
