"""Pre-compute what the Blender scene needs from the HDRIs (sun position, sun energy, haze colour).

Blender's bundled Python has no OpenCV, so this runs under the system interpreter:
    python3 sky_prep.py      ->  work/sky.json
"""
import json, math, os
import numpy as np
import cv2

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.path.join(HERE, "work")
HDR_DIR = os.path.join(os.path.dirname(HERE), "assets", "ph", "hdri")
SKY = {
    "dusk": dict(hdr="qwantani_sunset_puresky", sun_az=244.0, sun_el=6.13),
    "day": dict(hdr="kloofendal_48d_partly_cloudy_puresky", sun_az=150.0, sun_el=47.91),
}
VIEW_AZ = 233.0
CLAMP = 40.0


def stats(path):
    im = cv2.imread(path, cv2.IMREAD_UNCHANGED)
    H, W = im.shape[:2]
    lum = im @ np.array([0.0722, 0.7152, 0.2126], np.float32)
    iy, ix = np.unravel_index(np.argmax(lum), lum.shape)
    rem = np.maximum(im - CLAMP, 0.0)
    th = (np.arange(H) + 0.5) / H * np.pi
    dom = (np.pi / H) * (2 * np.pi / W) * np.sin(th)
    E = (rem * dom[:, None, None]).sum(axis=(0, 1))[::-1]
    return dict(u=float((ix + 0.5) / W), el=float((0.5 - (iy + 0.5) / H) * 180.0), E=[float(x) for x in E]), im


def patch(im, phi, az_deg, el_lo, el_hi, daz=28.0):
    H, W = im.shape[:2]
    u0 = (0.5 - (math.radians(az_deg) + phi) / (2 * math.pi)) % 1.0
    du = daz / 360.0
    cols = (np.arange(int(-du * W), int(du * W)) + int(u0 * W)) % W
    r0 = int((0.5 - el_hi / 180.0) * H); r1 = int((0.5 - el_lo / 180.0) * H)
    im = np.minimum(im, CLAMP)          # the sun itself is a separate lamp in the scene
    return [float(x) for x in im[r0:r1][:, cols].reshape(-1, 3).mean(axis=0)[::-1]]


out = {}
os.makedirs(os.path.join(WORK, "hdri"), exist_ok=True)
for mode, c in SKY.items():
    hdr = os.path.join(HDR_DIR, c["hdr"] + "_4k.hdr")
    st, im = stats(hdr)
    phi = 2 * math.pi * (0.5 - st["u"]) - math.radians(c["sun_az"])
    out[mode] = dict(hdr=c["hdr"], u=st["u"], el=st["el"], E=st["E"], phi=phi,
                     fog=patch(im, phi, VIEW_AZ, 1.0, 7.0),
                     fog_sun=patch(im, phi, c["sun_az"], 1.0, 7.0, daz=14.0),
                     fog_zen=patch(im, phi, VIEW_AZ, 30.0, 50.0, daz=40.0))
    clamped = os.path.join(WORK, "hdri", c["hdr"] + "_clamped.hdr")
    if not os.path.exists(clamped):
        cv2.imwrite(clamped, np.minimum(im, CLAMP))
    print(mode, "u %.4f el %.2f phi %.1f deg E %s fog %s" % (st["u"], st["el"], math.degrees(phi) % 360, np.round(st["E"], 3), np.round(out[mode]["fog"], 3)))
json.dump(out, open(os.path.join(WORK, "sky.json"), "w"), indent=1)
