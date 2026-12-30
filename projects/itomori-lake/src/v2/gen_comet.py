"""Comet texture for the dusk plate: a bright coma, a curved dust tail and a thin ion tail.

The tail points away from the sun (up and to the right in the frame). Written as an additive
radiance map (black = nothing), which the scene adds on top of the sky.
"""
import math, os
import numpy as np
import cv2

HERE = os.path.dirname(os.path.abspath(__file__))
W, H = 1024, 512
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
x = (xx + 0.5) / W
y = 1.0 - (yy + 0.5) / H                      # 0 at the bottom
hx, hy = 0.30, 0.40
dx = (x - hx) * (W / H); dy = y - hy           # aspect-corrected offset from the coma
r = np.hypot(dx, dy)

ang = math.radians(33.0)                       # dust tail direction
u = dx * math.cos(ang) + dy * math.sin(ang)    # along the tail
v = -dx * math.sin(ang) + dy * math.cos(ang)   # across it
# dust tail: broad, widening, gently curved
curve = 0.055 * np.clip(u, 0, None) ** 1.8
sig = 0.012 + 0.085 * np.clip(u, 0, None)
dust = np.exp(-np.clip(u, 0, None) / 0.55) * np.exp(-((v - curve) ** 2) / (2 * sig ** 2)) * (u > -0.01)
# ion tail: narrow, straight, a few degrees off the dust tail
ang2 = math.radians(22.0)
u2 = dx * math.cos(ang2) + dy * math.sin(ang2); v2 = -dx * math.sin(ang2) + dy * math.cos(ang2)
ion = np.exp(-np.clip(u2, 0, None) / 0.75) * np.exp(-(v2 ** 2) / (2 * (0.004 + 0.008 * np.clip(u2, 0, None)) ** 2)) * (u2 > -0.005)
coma = np.exp(-(r / 0.012) ** 2) + 0.09 * np.exp(-(r / 0.040) ** 2) + 0.009 * np.exp(-(r / 0.11) ** 2)

img = np.zeros((H, W, 3), np.float32)
img += (dust * 5.5)[..., None] * np.array([1.00, 0.86, 0.66], np.float32)
img += (ion * 2.4)[..., None] * np.array([0.55, 0.75, 1.00], np.float32)
img += (coma * 90.0)[..., None] * np.array([1.00, 0.97, 0.90], np.float32)
# fade to nothing at the borders so the quad never shows an edge
edge = np.clip(np.minimum(np.minimum(x, 1 - x) * 12, np.minimum(y, 1 - y) * 12), 0, 1)
img *= edge[..., None]
cv2.imwrite(os.path.join(HERE, "work", "comet.hdr"), img)
print("comet.hdr written, max %.1f" % img.max())
