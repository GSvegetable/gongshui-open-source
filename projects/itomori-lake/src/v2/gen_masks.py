"""Bake the terrain / town layers into 4096² textures for the Cycles scene.

mask_a.png  R forest  G meadow  B rock
mask_b.png  R town ground  G paddy  B river bed
mask_c.png  R road  G shore  B stream
fields.png  sRGB field colours (paddies)
depth.png   lake depth 0..1 (0..100 m)
"""
import json, math, os
import numpy as np
import cv2
from PIL import Image
from geo import *

T = Terrain(); D = T.d
M = 4096
S = M / float(N)                      # 1024 -> 4096


def up(a, blur=0.0):
    # terrain arrays are indexed [iy, ix] with row 0 = south; textures are written north-up
    a = cv2.resize(np.ascontiguousarray(a[::-1]).astype(np.float32), (M, M), interpolation=cv2.INTER_CUBIC)
    if blur > 0: a = cv2.GaussianBlur(a, (0, 0), blur)
    return np.clip(a, 0.0, 1.0)


def to8(a):
    return (np.clip(a, 0, 1) * 255.0 + 0.5).astype(np.uint8)


def xy_to_px(x, y):
    return ((np.asarray(x) + HALF) / L * M, (HALF - np.asarray(y)) / L * M)   # image row 0 = north


town = json.load(open(os.path.join(WORK, "town.json")))
road = np.zeros((M, M), np.float32)
for r in town["roads"]:
    px = np.stack(xy_to_px(np.asarray(r["pts"])[:, 0], np.asarray(r["pts"])[:, 1]), axis=1)
    w = max(2, int(round(r["width"] / (L / M))))
    cv2.polylines(road, [np.round(px * 8).astype(np.int32)], False, 1.0, thickness=w, lineType=cv2.LINE_AA, shift=3)
# soft shoulder (verge) so the asphalt edge is not razor sharp
verge = cv2.GaussianBlur(cv2.dilate(road, np.ones((5, 5), np.uint8)), (0, 0), 2.0)
paddy = np.zeros((M, M), np.float32)
fields = np.zeros((M, M, 3), np.float32)
PAL = [(0.25, 0.42, 0.12), (0.40, 0.46, 0.15), (0.60, 0.50, 0.22), (0.38, 0.31, 0.20), (0.17, 0.31, 0.11), (0.20, 0.33, 0.16)]
for f in town["fields"]:
    poly = np.asarray(f["poly"])
    px = np.stack(xy_to_px(poly[:, 0], poly[:, 1]), axis=1)
    cv2.fillPoly(paddy, [np.round(px * 8).astype(np.int32)], 1.0, lineType=cv2.LINE_AA, shift=3)
    c = (0.07, 0.09, 0.10) if f["wet"] else PAL[f["tone"]]
    cv2.fillPoly(fields, [np.round(px * 8).astype(np.int32)], c, lineType=cv2.LINE_AA, shift=3)
# bunds between the fields: thin darker lines
edges = cv2.morphologyEx(paddy, cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8))
fields = fields * (1.0 - 0.45 * cv2.GaussianBlur(edges, (0, 0), 0.8)[..., None])

forest = up(D["forest"], 0.6); rock0 = up(D["rock"], 0.6)
# bare rock only on the steepest faces (the terrain's own mask was far too generous: a 45-degree wall in a
# humid climate is forested, not a quarry)
z = cv2.resize(np.ascontiguousarray(D["z"][::-1]).astype(np.float32), (M, M), interpolation=cv2.INTER_CUBIC)
zb = cv2.GaussianBlur(z, (0, 0), 2.5)
gy_, gx_ = np.gradient(zb, L / M)
slope = np.hypot(gx_, gy_)
rock = smoothstep(1.18, 1.60, slope + 0.30 * (rock0 - 0.5)) * (z > 0.5)
forest = np.clip(forest * (1.0 - rock), 0, 1)
meadow = np.clip((1 - forest) * (1 - rock) * (z > 0.5), 0, 1)
shelf = up(D["shelf"], 1.0); river = up(D["river"], 0.5); sand = up(D["sand"], 0.8); stream = up(D["stream"], 0.6)
# the town ground is whatever of the shelf is not paddy / road / river
town_g = np.clip(shelf * (1 - paddy) * (1 - river), 0, 1)
Image.fromarray(to8(np.stack([forest, meadow, rock], axis=-1))).save(os.path.join(WORK, "mask_a.png"))
Image.fromarray(to8(np.stack([town_g, paddy, river], axis=-1))).save(os.path.join(WORK, "mask_b.png"))
Image.fromarray(to8(np.stack([road, sand, stream], axis=-1))).save(os.path.join(WORK, "mask_c.png"))
Image.fromarray(to8(fields)).save(os.path.join(WORK, "fields.png"))
depth = np.clip(-up(D["z"], 0.4) / 100.0, 0, 1)
Image.fromarray(to8(depth)).save(os.path.join(WORK, "depth.png"))
Image.fromarray(to8(verge)).save(os.path.join(WORK, "verge.png"))

# quick-look composite (central 4.4 km)
c0 = int(M * (0.5 - 2200.0 / L)); c1 = int(M * (0.5 + 2200.0 / L))
water = z < 0
comp = np.stack([forest * 0.25 + road * 0.8 + town_g * 0.35 + fields[..., 0] * paddy + verge * 0.2,
                 meadow * 0.45 + forest * 0.4 + town_g * 0.3 + fields[..., 1] * paddy + road * 0.8,
                 rock * 0.5 + stream * 0.4 + river * 0.6 + fields[..., 2] * paddy + road * 0.8], axis=-1)
comp[water] = (0.15, 0.35, 0.6)
gy, gx = np.gradient(z, L / M); hs = np.clip(0.5 + 0.5 * (-gx - gy) / 0.6, 0.3, 1.2)
comp = np.clip(comp * hs[..., None], 0, 1)
Image.fromarray(to8(comp[c0:c1, c0:c1])).resize((1200, 1200), Image.LANCZOS).save(os.path.join(WORK, "masks_preview.png"))
print("masks written", M)
