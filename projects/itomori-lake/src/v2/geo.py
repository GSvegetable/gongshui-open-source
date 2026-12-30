"""Shared geometry helpers for the Itomori v2 pipeline (terrain grid, crater outline, river line)."""
import math, os
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.path.join(HERE, "work")
N = 1024
L = 6400.0
HALF = L / 2.0
DX = L / (N - 1)
TH_B = math.radians(55.0)      # breach / town azimuth
RW_B = None                    # lake radius at the breach (set by load_terrain)


def ang_diff(a, b):
    return (a - b + np.pi) % (2 * np.pi) - np.pi


def smoothstep(a, b, x):
    t = np.clip((np.asarray(x, dtype=np.float64) - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def rw_of(th):
    return 620.0 * (1 + 0.058 * np.sin(2 * th + 0.7) + 0.036 * np.sin(3 * th - 1.1)
                    + 0.022 * np.sin(5 * th + 2.0) + 0.012 * np.sin(8 * th + 0.4))


def river_theta(R, rw_b):
    R = np.asarray(R, dtype=np.float64)
    return (TH_B + 0.90 * smoothstep(rw_b + 300.0, rw_b + 1350.0, R)
            + 0.085 * np.sin((R - rw_b) / 150.0 + 0.6) + 0.030 * np.sin((R - rw_b) / 53.0))


def river_half_width(R):
    return 11.0 + 3.0 * np.sin(np.asarray(R, dtype=np.float64) / 90.0)


class Terrain:
    def __init__(self, path=None):
        d = np.load(path or os.path.join(WORK, "terrain.npz"))
        self.z = d["z"].astype(np.float32)
        self.d = {k: d[k] for k in d.files}
        self.rw_b = float(d["rw_base"])
        self.isl = (float(d["isl_xy"][0]), float(d["isl_xy"][1]))

    def sample(self, arr, x, y):
        fx = (np.asarray(x, dtype=np.float64) + HALF) / L * (N - 1)
        fy = (np.asarray(y, dtype=np.float64) + HALF) / L * (N - 1)
        fx = np.clip(fx, 0, N - 1.001); fy = np.clip(fy, 0, N - 1.001)
        ix = fx.astype(int); iy = fy.astype(int); tx = fx - ix; ty = fy - iy
        a = arr[iy, ix]; b = arr[iy, ix + 1]; c = arr[iy + 1, ix]; d = arr[iy + 1, ix + 1]
        return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty

    def height(self, x, y):
        return self.sample(self.z, x, y)

    def slope(self, x, y, e=6.0):
        gx = (self.height(x + e, y) - self.height(x - e, y)) / (2 * e)
        gy = (self.height(x, y + e) - self.height(x, y - e)) / (2 * e)
        return np.hypot(gx, gy)

    # ---- river-relative town frame: s = signed distance from the river centre line
    #      (positive = left bank, i.e. larger azimuth), t = distance along the river from the outlet
    def st_to_xy(self, s, t):
        R = self.rw_b + np.asarray(t, dtype=np.float64)
        th = river_theta(R, self.rw_b) + np.asarray(s, dtype=np.float64) / R
        return R * np.cos(th), R * np.sin(th)

    def xy_to_st(self, x, y):
        R = np.hypot(x, y); th = np.arctan2(y, x)
        return ang_diff(th, river_theta(R, self.rw_b)) * R, R - self.rw_b
