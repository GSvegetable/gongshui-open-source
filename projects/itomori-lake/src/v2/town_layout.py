"""Itomori town layout (v2): roads, house lots, paddies, poles, lamps, bridges, shrine, school.

Everything is laid out in the river-relative frame (s, t) — s = signed distance from the river
centre line (positive = left bank), t = distance along the river from the lake outlet — and written
to work/town.json, which gen_masks.py and build_scene2.py both read.
"""
import json, math, os
import numpy as np
from geo import *

T = Terrain()
rng = np.random.default_rng(20260101)
T_SHORE, T_MID, T_OUT = 54.0, 240.0, 462.0
S_RIV = 58.0
S_LEFT = [150.0, 245.0, 340.0]
S_RIGHT = [-150.0, -245.0, -340.0]


def s_lim(t):
    return 0.40 * (T.rw_b + t)


def P(s, t):
    x, y = T.st_to_xy(s, t)
    return float(x), float(y)


# ------------------------------------------------------------------ roads
roads = []


def add_road(kind, st_pts, width):
    st = np.asarray(st_pts, dtype=float)
    pts = []
    for i in range(len(st) - 1):
        n = max(2, int(math.hypot(*(st[i + 1] - st[i])) / 6.0))
        for k in range(n):
            a = st[i] + (st[i + 1] - st[i]) * k / n
            pts.append(P(a[0], a[1]))
    pts.append(P(*st[-1]))
    roads.append(dict(kind=kind, width=width, pts=pts))


for t, w, kind in ((T_SHORE, 6.0, "main"), (T_MID, 5.0, "street"), (T_OUT, 5.5, "main")):
    smax = s_lim(t)
    add_road(kind, [(-smax + k * (2 * smax) / 60.0, t) for k in range(61)], w)
for s in (S_RIV, -S_RIV):
    add_road("main", [(s, t) for t in np.arange(T_SHORE, T_OUT + 1, 8.0)], 5.5)
for s in S_LEFT + S_RIGHT:
    t0 = T_SHORE if abs(s) <= s_lim(T_SHORE) - 10 else T_MID
    add_road("street", [(s, t) for t in np.arange(t0, T_OUT + 1, 8.0)], 4.2)

ROAD_PTS = np.concatenate([np.asarray(r["pts"]) for r in roads], axis=0)
ROAD_TAN = []
for r in roads:
    p = np.asarray(r["pts"]); d = np.gradient(p, axis=0); d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
    ROAD_TAN.append(d)
ROAD_TAN = np.concatenate(ROAD_TAN, axis=0)
ROAD_W = np.concatenate([np.full(len(r["pts"]), r["width"]) for r in roads])


def nearest_road(x, y):
    d = np.hypot(ROAD_PTS[:, 0] - x, ROAD_PTS[:, 1] - y)
    i = int(np.argmin(d))
    return float(d[i]), i


# ------------------------------------------------------------------ paddies (right bank blocks)
fields = []


def add_field(s0, s1, t0, t1, n_s, n_t):
    es = np.linspace(s0, s1, n_s + 1); et = np.linspace(t0, t1, n_t + 1)
    for i in range(n_s):
        for j in range(n_t):
            jx = rng.uniform(-2.0, 2.0, 4); jy = rng.uniform(-2.0, 2.0, 4)
            cs = [es[i] + jx[0], es[i + 1] + jx[1], es[i + 1] + jx[2], es[i] + jx[3]]
            ct = [et[j] + jy[0], et[j] + jy[1], et[j + 1] + jy[2], et[j + 1] + jy[3]]
            poly = [P(cs[k], ct[k]) for k in range(4)]
            fields.append(dict(poly=poly, tone=int(rng.integers(0, 6)), wet=bool(rng.uniform() < 0.18)))


for (s0, s1) in ((-245 + 7, -150 - 7), (-340 + 7, -245 - 7)):
    add_field(s0, s1, T_SHORE + 12, T_MID - 9, 2, 5)
    add_field(s0, s1, T_MID + 9, T_OUT - 9, 2, 6)
# outer strip of farmland beyond the last street on the right bank
add_field(-s_lim(150) + 6, -340 - 7, T_SHORE + 12, T_OUT - 9, 2, 9)
# a couple of fields on the left bank, outer edge (terraced plots behind the houses)
add_field(340 + 7, s_lim(380) - 8, T_MID + 9, T_OUT - 9, 1, 5)


def in_field(x, y):
    s, t = T.xy_to_st(x, y)
    return (s < -150) and (T_SHORE < t < T_OUT)


# ------------------------------------------------------------------ house lots
lots = []
placed = []
for s in np.arange(-430.0, 455.0, 20.0):
    for t in np.arange(64.0, 452.0, 20.0):
        ss = s + rng.uniform(-4.5, 4.5); tt = t + rng.uniform(-4.5, 4.5)
        if abs(ss) > s_lim(tt) - 14 or abs(ss) < S_RIV + 10: continue
        if (ss < -150 and T_SHORE < tt < T_OUT) or (ss > 340 and tt > T_MID): continue   # paddies
        x, y = P(ss, tt)
        z = float(T.height(x, y))
        if z < 2.2 or z > 34.0: continue
        if float(T.slope(x, y)) > 0.20: continue
        d, i = nearest_road(x, y)
        if d < ROAD_W[i] / 2 + 5.5: continue
        central = abs(ss) < 260 and tt < 330
        p = 0.92 if central else 0.62
        if d > 46: p *= 0.45
        if rng.uniform() > p: continue
        if any((px - x) ** 2 + (py - y) ** 2 < 15.5 ** 2 for px, py in placed): continue
        placed.append((x, y))
        tan = ROAD_TAN[i]
        yaw = math.atan2(tan[1], tan[0]) + rng.uniform(-0.06, 0.06)
        if rng.uniform() < 0.5: yaw += math.pi
        two = rng.uniform() < (0.55 if central else 0.35)
        w = float(rng.uniform(8.5, 14.5)); dp = float(rng.uniform(6.2, 9.4))
        lots.append(dict(x=x, y=y, z=z, yaw=yaw, w=w, d=dp, storeys=2 if two else 1,
                         roof=["gable", "gable", "hip", "irimoya"][int(rng.integers(0, 4))],
                         wall=int(rng.choice([0, 0, 1, 1, 2, 3])), rmat=int(rng.choice([0, 0, 1, 1, 2, 3])),
                         annex=bool(rng.uniform() < 0.35), solar=bool(rng.uniform() < 0.14),
                         seed=int(rng.integers(1 << 30))))

# ------------------------------------------------------------------ special buildings
special = []
# school: long two-storey block with a flat roof, facing the lake
sx, sy = P(295.0, 395.0)
special.append(dict(kind="school", x=sx, y=sy, z=float(T.height(sx, sy)),
                    yaw=math.atan2(*(np.subtract(P(295.0, 380.0), P(295.0, 410.0))[::-1])) + math.pi / 2, w=46.0, d=13.0, h=7.6))
# shrine on the left bank, outer edge, with a torii towards the lake
hx, hy = P(395.0, 300.0)
special.append(dict(kind="shrine", x=hx, y=hy, z=float(T.height(hx, hy)),
                    yaw=math.atan2(hy, hx) + math.pi / 2, w=8.0, d=6.5, h=3.4))
# torii standing in the shallows in front of the town
tx, ty = P(96.0, -22.0)
special.append(dict(kind="torii", x=tx, y=ty, z=0.0, yaw=math.atan2(ty, tx) + math.pi / 2))
# bridges where the three arc roads cross the river
for t in (T_SHORE, T_MID, T_OUT):
    bx, by = P(0.0, t)
    ax, ay = P(-20.0, t); cx, cy = P(20.0, t)
    special.append(dict(kind="bridge", x=bx, y=by, z=float(max(T.height(ax, ay), T.height(cx, cy))),
                        yaw=math.atan2(cy - ay, cx - ax), length=34.0, width=6.5))

# ------------------------------------------------------------------ poles and lamps
poles, lamps = [], []
for r in roads:
    if r["kind"] != "main": continue
    p = np.asarray(r["pts"]); acc = 0.0; last = 0.0
    for i in range(1, len(p)):
        acc += float(np.hypot(*(p[i] - p[i - 1])))
        if acc - last >= 33.0:
            last = acc
            d = p[i] - p[i - 1]; d /= max(np.linalg.norm(d), 1e-9)
            side = 1.0 if (r["pts"][0][0] > 0 or True) else -1.0
            ox, oy = p[i][0] - d[1] * 3.4, p[i][1] + d[0] * 3.4
            if abs(oy) > 0 and float(T.height(ox, oy)) > 1.2:
                poles.append(dict(x=float(ox), y=float(oy), z=float(T.height(ox, oy)), yaw=math.atan2(d[1], d[0])))
    for k in range(0, len(p), 7):
        if (k // 7) % 3 == 0:
            d = p[min(k + 1, len(p) - 1)] - p[max(k - 1, 0)]; d /= max(np.linalg.norm(d), 1e-9)
            ox, oy = p[k][0] - d[1] * 3.0, p[k][1] + d[0] * 3.0
            if float(T.height(ox, oy)) > 1.2:
                lamps.append(dict(x=float(ox), y=float(oy), z=float(T.height(ox, oy)), yaw=math.atan2(d[1], d[0])))

# garden trees in the town (scanned trees): one or two per third of the lots, never on a road
trees = []
for L in lots:
    for k in range(int(rng.integers(0, 3))):
        a = rng.uniform(0, 2 * math.pi); r = rng.uniform(7.5, 12.5)
        x = L["x"] + r * math.cos(a); y = L["y"] + r * math.sin(a)
        d, i = nearest_road(x, y)
        if d < ROAD_W[i] / 2 + 2.0: continue
        if in_field(x, y): continue
        if any((px - x) ** 2 + (py - y) ** 2 < 8.0 ** 2 for px, py in [(t["x"], t["y"]) for t in trees]): continue
        trees.append(dict(x=x, y=y, z=float(T.height(x, y)), kind=["broad", "broad", "conifer", "shrub"][int(rng.integers(0, 4))],
                          s=float(rng.uniform(0.75, 1.15)), rot=float(rng.uniform(0, 6.283))))

out = dict(roads=roads, lots=lots, fields=fields, special=special, poles=poles, lamps=lamps, trees=trees,
           t_shore=T_SHORE, t_mid=T_MID, t_out=T_OUT, s_riv=S_RIV)
json.dump(out, open(os.path.join(WORK, "town.json"), "w"))
print("roads", len(roads), "lots", len(lots), "fields", len(fields), "poles", len(poles), "lamps", len(lamps), "trees", len(trees))
zs = [L["z"] for L in lots]; print("lot z range %.1f..%.1f" % (min(zs), max(zs)))
