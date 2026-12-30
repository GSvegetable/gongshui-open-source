#!/usr/bin/env python3
"""糸守湖 v2 — terrain generator: analytic crater base + landscape evolution (stream power +
hillslope diffusion + thermal collapse) so the walls are dissected by real gullies.

Outputs (in ./work): terrain.npz, mask_a.png, mask_b.png, preview_hillshade.png, preview_zoom.png, meta.json
Units: metres. +x = east, +y = north, z = up, lake water level z = 0.
"""
import json, math, os, sys, time
import numpy as np
from numba import njit
from scipy.ndimage import gaussian_filter, zoom
from PIL import Image

OUT = os.path.dirname(os.path.abspath(__file__))
WORK = os.path.join(OUT, "work"); os.makedirs(WORK, exist_ok=True)
rng = np.random.default_rng(20241230)
T0 = time.time()

N = 1024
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

def fbm(x, y, octv=5, lac=2.0, gain=0.5, seed=0):
    s = 0.0; amp = 1.0; norm = 0.0
    fx = x.astype(np.float32); fy = y.astype(np.float32)
    for o in range(octv):
        s = s + amp * vnoise(fx, fy, seed + o * 17)
        norm += amp; amp *= gain
        fx = fx * lac + 13.7; fy = fy * lac + 7.3
    return s / norm

def ridged(x, y, octv=4, lac=2.05, gain=0.5, seed=0):
    s = 0.0; amp = 1.0; norm = 0.0
    fx = x.astype(np.float32); fy = y.astype(np.float32)
    for o in range(octv):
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
TH_B = np.deg2rad(55.0)       # town / breach azimuth (the hero camera sits out here, looking across the lake)
TH_SUN = np.deg2rad(244.0)    # dusk sun azimuth

def rw_of(th):
    return 620.0 * (1 + 0.058 * np.sin(2 * th + 0.7) + 0.036 * np.sin(3 * th - 1.1)
                    + 0.022 * np.sin(5 * th + 2.0) + 0.012 * np.sin(8 * th + 0.4))

WALL_W = float(os.environ.get("ITOMORI_WALL_W", "360"))


def wall_w_of(th):
    return WALL_W * (1 + 0.16 * np.sin(2 * th + 1.9) + 0.08 * np.sin(4 * th + 0.3))

Rw = rw_of(TH).astype(np.float32)
Ww = wall_w_of(TH).astype(np.float32)
Rc = Rw + Ww
FLANK_W = 560.0

breach = np.exp(-(ang_diff(TH, TH_B) / 0.46) ** 2).astype(np.float32)
H_rim = (228.0 * (1 + 0.13 * np.sin(3 * TH + 0.4) + 0.07 * np.sin(5 * TH + 1.3)) * (1 - 0.74 * breach)).astype(np.float32)

# ---------------- outer base terrain ----------------
warp_x = (fbm(X / 900.0 + 5.3, Y / 900.0, 3, seed=7) - 0.5) * 420.0
warp_y = (fbm(X / 900.0, Y / 900.0 + 2.1, 3, seed=8) - 0.5) * 420.0
Xw = X + warp_x; Yw = Y + warp_y
big = fbm(Xw / 1300.0, Yw / 1300.0, octv=5, seed=11)
rbig = ridged(Xw / 760.0, Yw / 760.0, 4, seed=23)
rmid = ridged(Xw / 300.0 + 3.0, Yw / 300.0, 3, seed=29)
base_out = 46.0 + 175.0 * big + 245.0 * rbig * (0.35 + 0.65 * big) + 58.0 * rmid * (0.3 + 0.7 * big) + 0.016 * R
# valley the river follows out of the crater
valley = np.exp(-(ang_diff(TH, TH_B + 0.9) / 0.55) ** 2) * smoothstep(1250, 2400, R)
base_out = base_out - 80.0 * valley

# ---------------- crater: lake bowl ----------------
one_minus = np.clip(1.0 - (R / Rw) ** 2, 0.0, 1.0)
bowl = 150.0 * one_minus ** 0.8
shallow = 0.14 * np.clip(Rw - R, 0.0, None) + 0.15
mid = 0.34 * np.clip(Rw - R, 0.0, None) + 0.4
depth = np.minimum(bowl, np.minimum(shallow, mid))
z_lake = -depth + (fbm(X / 70.0, Y / 70.0, 3, seed=5) - 0.5) * 1.4

# ---------------- inner wall ----------------
u = np.clip((R - Rw) / Ww, 0.0, 1.0)
# a cliff band (one lava-flow ledge) that fades in and out around the rim: where it is absent the same
# height is spread over a gentle ramp, so the wall is a forested slope with rock ledges, not a quarry face
band = smoothstep(0.25, 0.75, 0.5 + 0.5 * np.sin(4 * TH + 0.8)).astype(np.float32)
wall_prof = (0.45 * smootherstep(u) + 0.40 * u
             + 0.13 * (band * smoothstep(0.40, 0.52, u) + (1 - band) * smoothstep(0.55, 0.95, u)))
flute = (7.0 * np.sin(6 * TH + 1.7 * 6) + 5.0 * np.sin(9 * TH + 1.7 * 9)
         + 3.2 * np.sin(13 * TH + 1.7 * 13) + 2.0 * np.sin(19 * TH + 1.7 * 19))
flute = flute * np.clip(np.sin(np.pi * u), 0.0, 1.0) ** 0.8 * (0.55 + 0.45 * fbm(X / 260.0, Y / 260.0, 3, seed=61))
z_wall = H_rim * wall_prof + flute

# ---------------- outer flank -> base ----------------
v = np.clip((R - Rc) / FLANK_W, 0.0, 1.0)
z_flank = H_rim + (base_out - H_rim) * smootherstep(v)
z_far = base_out

z = np.where(R < Rw, z_lake, np.where(R < Rc, z_wall, np.where(v < 1.0, z_flank, z_far))).astype(np.float32)

# ---------------- island ----------------
isl_az = np.deg2rad(305.0); isl_r = 170.0
ix, iy = isl_r * math.cos(isl_az), isl_r * math.sin(isl_az)
d_isl = np.hypot(X - ix, Y - iy)
h_isl = 26.0 * np.exp(-(d_isl / 40.0) ** 2.2) - 2.0 + (fbm(X / 22.0, Y / 22.0, 3, seed=81) - 0.5) * 5.0 * np.exp(-(d_isl / 55.0) ** 2)
z = np.where((R < Rw) & (d_isl < 112.0), np.maximum(z, h_isl), z)

# ---------------- town shelf (breach sector) ----------------
ds = ang_diff(TH, TH_B)
edge_n = (fbm(X / 170.0, Y / 170.0, 3, seed=43) - 0.5)
ang_mask = 1.0 - smoothstep(0.46, 0.80, np.abs(ds) + 0.16 * edge_n)
rad_mask = smoothstep(Rw - 4.0, Rw + 32.0, R) * (1.0 - smoothstep(Rw + 520.0, Rw + 760.0, R + 170.0 * edge_n))
shelf_mask = (ang_mask * rad_mask).astype(np.float32)
shelf_h = 5.0 + np.clip(R - Rw, 0, None) * 0.012 + (fbm(X / 180.0, Y / 180.0, 3, seed=41) - 0.5) * 1.0
z = (z * (1 - shelf_mask) + shelf_h * shelf_mask).astype(np.float32)

pad_ang = smoothstep(-0.37, -0.35, ds) * (1 - smoothstep(0.01, 0.03, ds))
pad_rad = smoothstep(Rw + 90.0, Rw + 102.0, R) * (1 - smoothstep(Rw + 355.0, Rw + 368.0, R))
paddy_mask = (pad_ang * pad_rad).astype(np.float32)

# ---------------- outlet river and its valley ----------------
# The lake drains through the breach at z = 0, so the river bed is *below* the lake surface
# from there on (about −11 m at the map edge). The valley is cut along the river line with
# a floor that follows the river, and the town sits on the terraces either side of it.
Rw_b = float(rw_of(TH_B))
th_riv = (TH_B + 0.90 * smoothstep(Rw_b + 300.0, Rw_b + 1350.0, R)
          + 0.085 * np.sin((R - Rw_b) / 150.0 + 0.6) + 0.030 * np.sin((R - Rw_b) / 53.0))
d_perp = np.abs(ang_diff(TH, th_riv)) * R
river_z = 0.6 - np.clip(R - (Rw_b + 20.0), 0, None) * 0.0045
hw = 95.0 + 0.075 * np.clip(R - Rw_b, 0, None)
valley_m = (1.0 - smoothstep(0.30, 1.0, d_perp / hw)) * smoothstep(Rw_b + 6.0, Rw_b + 60.0, R)
z_valley = river_z + 7.5 * (d_perp / hw) ** 1.7
z = (z * (1 - valley_m) + np.minimum(z, z_valley) * valley_m).astype(np.float32)
ch_w = 11.0 + 3.0 * np.sin(R / 90.0)
river_mask = ((1.0 - smoothstep(ch_w * 0.55, ch_w * 1.2, d_perp)) * smoothstep(Rw_b + 4.0, Rw_b + 30.0, R)
              * (1 - smoothstep(3100.0, 3190.0, R))).astype(np.float32)
z = np.where(river_mask > 0.001, np.minimum(z, river_z - 3.2 * river_mask), z).astype(np.float32)

z = (0.90 * z + 0.10 * gaussian_filter(z, sigma=1.1)).astype(np.float32)
print("[%.1fs] analytic base terrain built" % (time.time() - T0))

# =====================================================================================
#  landscape evolution: implicit stream-power incision + hillslope diffusion + thermal
# =====================================================================================
@njit(cache=True)
def route_d8(zz, dx, fixed):
    n0, n1 = zz.shape
    n = n0 * n1
    rec = np.full(n, -1, np.int64)
    dist = np.ones(n, np.float64)
    f = zz.ravel()
    for j in range(n0):
        for i in range(n1):
            k = j * n1 + i
            if fixed[k] != 0:
                continue
            zk = f[k]
            best = -1; bs = 0.0; bd = 1.0
            for dj in range(-1, 2):
                jj = j + dj
                if jj < 0 or jj >= n0:
                    continue
                for di in range(-1, 2):
                    if di == 0 and dj == 0:
                        continue
                    ii = i + di
                    if ii < 0 or ii >= n1:
                        continue
                    d = dx if (di == 0 or dj == 0) else dx * 1.4142135623730951
                    s = (zk - f[jj * n1 + ii]) / d
                    if s > bs:
                        bs = s; best = jj * n1 + ii; bd = d
            rec[k] = best; dist[k] = bd
    return rec, dist

@njit(cache=True)
def build_stack(rec):
    n = rec.size
    ndon = np.zeros(n, np.int64)
    for i in range(n):
        r = rec[i]
        if r >= 0:
            ndon[r] += 1
    start = np.zeros(n + 1, np.int64)
    for i in range(n):
        start[i + 1] = start[i] + ndon[i]
    donors = np.zeros(start[n], np.int64)
    cur = start[:-1].copy()
    for i in range(n):
        r = rec[i]
        if r >= 0:
            donors[cur[r]] = i; cur[r] += 1
    stack = np.zeros(n, np.int64)
    top = 0
    for i in range(n):
        if rec[i] < 0:
            stack[top] = i; top += 1
    k = 0
    while k < top:
        i = stack[k]; k += 1
        for d in range(start[i], start[i + 1]):
            stack[top] = donors[d]; top += 1
    return stack[:top]

@njit(cache=True)
def accumulate(stack, rec, cell_area):
    n = rec.size
    A = np.full(n, cell_area, np.float64)
    for k in range(stack.size - 1, -1, -1):
        i = stack[k]; r = rec[i]
        if r >= 0:
            A[r] += A[i]
    return A

@njit(cache=True)
def spl_implicit(zz, rec, dist, stack, A, K, m, dt, fixed):
    f = zz.ravel()
    for k in range(stack.size):
        i = stack[k]; r = rec[i]
        if r < 0 or fixed[i] != 0:
            continue
        fac = K[i] * (A[i] ** m) * dt / dist[i]
        if fac > 1e-9:
            f[i] = (f[i] + fac * f[r]) / (1.0 + fac)

@njit(cache=True)
def thermal(zz, dx, thr, rate):
    n0, n1 = zz.shape
    moved = 0.0
    for j in range(1, n0 - 1):
        for i in range(1, n1 - 1):
            zk = zz[j, i]
            for dj in range(-1, 2):
                for di in range(-1, 2):
                    if di == 0 and dj == 0:
                        continue
                    d = dx if (di == 0 or dj == 0) else dx * 1.4142135623730951
                    zn = zz[j + dj, i + di]
                    ex = zk - zn - thr * d
                    if ex > 0.0:
                        mv = 0.25 * rate * ex
                        zz[j, i] -= mv
                        zz[j + dj, i + di] += mv
                        zk -= mv
                        moved += mv
    return moved

def fill_depressions(z, fixed, eps=1e-3):
    """Priority-flood (Barnes et al. 2014): every land cell drains to the lake or the map edge."""
    import heapq
    n0, n1 = z.shape
    out = z.copy()
    closed = np.zeros(z.shape, bool)
    heap = []
    for j in range(n0):
        for i in (0, n1 - 1):
            if not closed[j, i]:
                closed[j, i] = True; heapq.heappush(heap, (float(out[j, i]), j, i))
    for i in range(n1):
        for j in (0, n0 - 1):
            if not closed[j, i]:
                closed[j, i] = True; heapq.heappush(heap, (float(out[j, i]), j, i))
    fx = np.flatnonzero(fixed.reshape(z.shape))
    for k in fx:
        j, i = divmod(int(k), n1)
        if not closed[j, i]:
            closed[j, i] = True; heapq.heappush(heap, (float(out[j, i]), j, i))
    nb = [(-1, 0, 1.0), (1, 0, 1.0), (0, -1, 1.0), (0, 1, 1.0),
          (-1, -1, 1.41421356), (-1, 1, 1.41421356), (1, -1, 1.41421356), (1, 1, 1.41421356)]
    while heap:
        zc, j, i = heapq.heappop(heap)
        for dj, di, _ in nb:
            jj = j + dj; ii = i + di
            if jj < 0 or jj >= n0 or ii < 0 or ii >= n1 or closed[jj, ii]:
                continue
            closed[jj, ii] = True
            if out[jj, ii] <= zc + eps:
                out[jj, ii] = zc + eps
            heapq.heappush(heap, (float(out[jj, ii]), jj, ii))
    return out

def evolve(z, steps=60, dt=2500.0, K0=3.0e-5, m=0.5, D=0.035, thr=0.95, kvar=0.9, seed=501, fill_every=10, verbose=True):
    cell = dx * dx
    lith = fbm(X / 420.0, Y / 420.0, 4, seed=seed) - 0.5
    K = (K0 * np.exp(kvar * 2.2 * lith)).astype(np.float64).ravel()
    K *= (0.55 + 0.9 * fbm(X / 90.0, Y / 90.0, 3, seed=seed + 9).ravel())
    zz = z.astype(np.float64)
    for step in range(steps):
        fixed = ((zz <= 0.45) | (shelf_mask > 0.35) | (paddy_mask > 0.05) | (river_mask > 0.05)
                 | np.isin(np.arange(zz.size).reshape(zz.shape), [])).astype(np.int8)
        fx = np.zeros(zz.shape, bool); fx[0, :] = fx[-1, :] = fx[:, 0] = fx[:, -1] = True
        fixed = (fixed.astype(bool) | fx).astype(np.int8).ravel()
        if step % fill_every == 0:
            zz = fill_depressions(zz, fixed)
        rec, dist = route_d8(zz, dx, fixed)
        stack = build_stack(rec)
        A = accumulate(stack, rec, cell)
        spl_implicit(zz, rec, dist, stack, A, K, m, dt, fixed)
        # hillslope diffusion (explicit; sub-steps keep D*dt/dx^2 below the 0.25 stability limit)
        nsub = max(4, int(math.ceil(D * dt / (dx * dx) / 0.18)))
        for _ in range(nsub):
            lap = (np.roll(zz, 1, 0) + np.roll(zz, -1, 0) + np.roll(zz, 1, 1) + np.roll(zz, -1, 1) - 4 * zz)
            zz = zz + (D * dt / nsub) / (dx * dx) * lap
        zz[fixed.reshape(zz.shape).astype(bool)] = z[fixed.reshape(zz.shape).astype(bool)].astype(np.float64)
        thermal(zz, dx, thr, 0.35)
        if verbose and (step % 10 == 0 or step == steps - 1):
            print("   step %3d  zmax %.1f  mean incision %.2f m  (%.1fs)" % (step, zz.max(), float((z - zz)[z > 1].mean()), time.time() - T0))
    return zz.astype(np.float32), A.reshape(z.shape).astype(np.float32)

# closed basins of the analytic base are filled once (they would be lakes / sediment plains anyway),
# then a little multi-scale roughness gives the channels something to lock onto
z = fill_depressions(z.astype(np.float64), (z <= 0.45).astype(np.int8)).astype(np.float32)
seed_noise = ((fbm(X / 240.0, Y / 240.0, 4, seed=401) - 0.5) * 5.0
              + (fbm(X / 60.0, Y / 60.0, 3, seed=402) - 0.5) * 2.5)
z0 = z.copy()
land0 = z > 1.0
z = np.where(land0, z + seed_noise * (1 - shelf_mask) * (1 - paddy_mask) * (1 - river_mask), z).astype(np.float32)
print("[%.1fs] base terrain filled + seeded" % (time.time() - T0))

EROSION_STEPS = int(os.environ.get("ITOMORI_EROSION_STEPS", "16"))
E_DT = float(os.environ.get("ITOMORI_DT", "1500"))
E_K0 = float(os.environ.get("ITOMORI_K0", "3.0e-5"))
E_D = float(os.environ.get("ITOMORI_D", "0.005"))
E_THR = float(os.environ.get("ITOMORI_THR", "0.9"))
E_KVAR = float(os.environ.get("ITOMORI_KVAR", "1.2"))
z_er, flow = evolve(z, steps=EROSION_STEPS, dt=E_DT, K0=E_K0, D=E_D, thr=E_THR, kvar=E_KVAR)
# keep the designed large-scale relief (rim height, outer ridges), take the dissected detail from the model
low = gaussian_filter(z_er, sigma=38.0)
detail = z_er - low
z_final = np.where(z > 0.45, np.maximum(z_er, 0.5), z_er).astype(np.float32)
z_final = np.where(z > 0.45, z_final, z).astype(np.float32)
# micro relief (sub-grid roughness, a bit stronger on steep ground)
gx, gy = np.gradient(z_final, dx)
sl0 = np.hypot(gx, gy)
micro = ((fbm(X / 14.0, Y / 14.0, 3, seed=601) - 0.5) * 1.5 + (fbm(X / 40.0, Y / 40.0, 3, seed=602) - 0.5) * 2.2)
z_final = np.where(z_final > 0.45, z_final + micro * (0.35 + 0.65 * smoothstep(0.4, 1.2, sl0)) * (1 - shelf_mask), z_final).astype(np.float32)
z_final = np.where(z_final > 0.45, np.maximum(z_final, 0.5), z_final).astype(np.float32)
print("[%.1fs] erosion done; max incision %.1f m" % (time.time() - T0, float((z - z_er)[z > 1].max())))

# ---------------- derived maps ----------------
gx, gy = np.gradient(z_final, dx)
slope = np.hypot(gx, gy).astype(np.float32)
lap = (np.roll(z_final, 1, 0) + np.roll(z_final, -1, 0) + np.roll(z_final, 1, 1) + np.roll(z_final, -1, 1) - 4 * z_final) / (dx * dx)
curv = gaussian_filter(lap, 1.0).astype(np.float32)           # >0 hollow, <0 ridge
land = z_final > 0.5
stream = np.log10(np.maximum(flow, 1.0)).astype(np.float32)   # log drainage area (m2)
stream_n = np.clip((stream - 4.2) / 1.6, 0, 1) * land * (1 - shelf_mask) * (1 - paddy_mask)

rock_n = fbm(X / 90.0, Y / 90.0, 3, seed=131)
rock_mask = (smoothstep(1.02, 1.32, slope + 0.25 * (rock_n - 0.5)) * land).astype(np.float32)
rock_mask = np.maximum(rock_mask, (smoothstep(0.012, 0.03, -curv) * smoothstep(0.75, 1.0, slope) * land * 0.0)).astype(np.float32)
sand_mask = ((z_final > 0.0) & (z_final < 1.5) & (R < Rw + 40)).astype(np.float32)

town_excl = np.clip(shelf_mask * 1.15, 0, 1)
town_excl = np.maximum(town_excl, (paddy_mask > 0.05).astype(np.float32))
town_excl = np.maximum(town_excl, smoothstep(0.0, 0.2, river_mask))
forest = (smoothstep(1.2, 4.0, z_final)
          * (1.0 - smoothstep(1.25, 1.65, slope))
          * (1.0 - town_excl)
          * (0.70 + 0.30 * fbm(X / 230.0, Y / 230.0, 3, seed=91)))
# riparian trees along streams, lone trees in town
forest = np.maximum(forest, smoothstep(0.35, 0.8, stream_n) * 0.8 * (z_final > 1.5))
forest = np.maximum(forest, (smoothstep(1.2, 4.0, z_final) * (1 - smoothstep(1.25, 1.65, slope)) * shelf_mask * (1 - paddy_mask) * (1 - river_mask)
                              * 0.12 * (fbm(X / 60.0 + 31, Y / 60.0, 2, seed=17) > 0.56)).astype(np.float32))
forest = np.clip(forest, 0, 1).astype(np.float32)

# meadow / open ground (not forest, not rock, not town): grass + shrubs
meadow = np.clip((1 - forest) * (1 - rock_mask) * land, 0, 1).astype(np.float32)

np.savez(os.path.join(WORK, "terrain.npz"),
         z=z_final.astype(np.float32), z0=z0.astype(np.float32), z_er=z_er.astype(np.float32),
         forest=forest, meadow=meadow, slope=slope, curv=curv, stream=stream_n.astype(np.float32),
         shelf=shelf_mask, paddy=paddy_mask, river=river_mask.astype(np.float32),
         rock=rock_mask, sand=sand_mask, N=N, L=L, rw_base=Rw_b, th_b=TH_B, th_sun=TH_SUN,
         isl_xy=np.array([ix, iy], dtype=np.float32))
print("z range", float(z_final.min()), float(z_final.max()))
print("lake area km2", float(np.sum(z_final < 0) * dx * dx / 1e6), "lake max depth", float(-z_final.min()))
print("slope p50/p90/max deg", [round(float(np.degrees(np.arctan(np.percentile(slope[land], p)))), 1) for p in (50, 90, 100)])
print("forest area km2", float(forest.sum() * dx * dx / 1e6), "rock km2", float(rock_mask.sum() * dx * dx / 1e6))

# ---------------- previews ----------------
def hillshade(zz, az_deg=315, alt_deg=42):
    gy_, gx_ = np.gradient(zz, dx)
    sl = np.pi / 2 - np.arctan(np.hypot(gx_, gy_))
    aspect = np.arctan2(-gx_, gy_)
    az = np.deg2rad(az_deg); alt = np.deg2rad(alt_deg)
    return np.clip(np.sin(alt) * np.sin(sl) + np.cos(alt) * np.cos(sl) * np.cos(az - aspect), 0, 1)

def render_preview(zz, title):
    hs = hillshade(zz)
    water = zz < 0
    dep = np.clip(-zz / 110.0, 0, 1)
    img = np.zeros((N, N, 3), dtype=np.float32)
    shade = 0.30 + 0.70 * hs
    img[..., 0] = shade * 0.48; img[..., 1] = shade * 0.60; img[..., 2] = shade * 0.42
    img[water] = np.stack([0.08 + 0.25 * (1 - dep), 0.30 + 0.28 * (1 - dep), 0.52 + 0.22 * (1 - dep)], -1)[water]
    img[rock_mask > 0.5] = np.stack([shade, shade, shade], -1)[rock_mask > 0.5] * 0.75 + 0.12
    img[paddy_mask > 0.5] = [0.60, 0.72, 0.32]
    img[shelf_mask > 0.5] = img[shelf_mask > 0.5] * 0.5 + np.array([0.42, 0.40, 0.33]) * 0.5
    img = np.clip(img, 0, 1)
    return (np.flipud(img) * 255).astype(np.uint8)

c0 = int(N * (0.5 - 1900.0 / L)); c1 = int(N * (0.5 + 1900.0 / L))
a0 = render_preview(z0, "base"); a1 = render_preview(z_final, "eroded")
side = np.concatenate([a0[c0:c1, c0:c1], a1[c0:c1, c0:c1]], axis=1)
Image.fromarray(side).resize((2000, 1000), Image.LANCZOS).save(os.path.join(WORK, "preview_hillshade.png"))
Image.fromarray(a1[c0:c1, c0:c1]).resize((1200, 1200), Image.LANCZOS).save(os.path.join(WORK, "preview_zoom.png"))
np.save(os.path.join(WORK, "z_final.npy"), z_final.astype(np.float32))

meta = dict(N=N, L=L, dx=dx, rw_base=Rw_b, th_b=float(TH_B), th_sun=float(TH_SUN), isl_xy=[float(ix), float(iy)],
            zmin=float(z_final.min()), zmax=float(z_final.max()), erosion_steps=EROSION_STEPS)
json.dump(meta, open(os.path.join(WORK, "meta.json"), "w"), indent=1)
print("saved. meta:", meta, " total %.1fs" % (time.time() - T0))
