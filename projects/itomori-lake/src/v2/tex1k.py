"""Downscale the Poly Haven PBR sets to 1k (the camera is never closer than ~250 m to the ground)."""
import os, glob
import cv2

ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "ph")

src = os.path.join(ASSETS, "textures"); dst = os.path.join(ASSETS, "tex1k")
n = 0
for d in sorted(glob.glob(os.path.join(src, "*"))):
    name = os.path.basename(d)
    for kind in ("diff", "nor", "arm"):
        p = os.path.join(d, kind + ".jpg")
        if not os.path.exists(p):
            continue
        out = os.path.join(dst, name, kind + ".jpg")
        if os.path.exists(out):
            continue
        os.makedirs(os.path.dirname(out), exist_ok=True)
        im = cv2.imread(p, cv2.IMREAD_UNCHANGED)
        if im.shape[0] > 1024:
            im = cv2.resize(im, (1024, 1024), interpolation=cv2.INTER_AREA)
        cv2.imwrite(out, im, [cv2.IMWRITE_JPEG_QUALITY, 93])
        n += 1
print("tex1k written:", n)
