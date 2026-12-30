"""Town for the Itomori v2 scene: houses, school, shrine, torii, bridges, utility poles, street lamps, cars."""
import bpy, os, math, json
import numpy as np
from bl_common import *

EMISSIVE = []      # (principled node, night strength)
LAMPS = []         # (light object, night power)
WALL_IDS = ["white_plaster_rough_01", "beige_wall_001", "grey_plaster_02", "japanese_wooden_wall"]
ROOF_IDS = ["grey_roof_01", "roof_09", "ceramic_roof_01", "corrugated_iron_02"]
T_WALL, T_ROOF = 2.6, 2.2


def set_night(on):
    for b, s in EMISSIVE:
        b.inputs['Emission Strength'].default_value = s if on else 0.0
    for ob, p in LAMPS:
        ob.data.energy = p if on else 0.0
        ob.hide_render = not on


def tex_mat(name, tex_id, tint=None, nstr=1.0, rough_mul=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = NT(m.node_tree)
    uv = nt.node('ShaderNodeTexCoord').outputs['UV']
    d = nt.tex(uv, tex_path(tex_id, "diff"), "sRGB")
    nr = nt.tex(uv, tex_path(tex_id, "nor"), "Non-Color")
    ar = nt.tex(uv, tex_path(tex_id, "arm"), "Non-Color")
    sep = nt.sepcol(ar.outputs['Color'])
    col = d.outputs['Color']
    if tint is not None:
        col = nt.mix(1.0, col, tint, 'MULTIPLY')
    col = nt.mix(0.5, col, sep['Red'], 'MULTIPLY')
    b = nt.node('ShaderNodeBsdfPrincipled')
    nt.link(col, b.inputs['Base Color'])
    nt.link(nt.math('MULTIPLY', sep['Green'], rough_mul, clamp=True), b.inputs['Roughness'])
    nm = nt.node('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = nstr
    nt.link(nr.outputs['Color'], nm.inputs['Color']); nt.link(nm.outputs['Normal'], b.inputs['Normal'])
    out = nt.node('ShaderNodeOutputMaterial'); nt.link(b.outputs[0], out.inputs['Surface'])
    return m


def flat_mat(name, col, rough=0.8, emit=None, estr=0.0, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs['Base Color'].default_value = (*col, 1.0); b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit is not None:
        b.inputs['Emission Color'].default_value = (*emit, 1.0)
        b.inputs['Emission Strength'].default_value = estr
        EMISSIVE.append((b, estr))
    return m


class GB:
    def __init__(self):
        self.v = []; self.f = []; self.m = []; self.uv = []

    def poly(self, pts, mi, uvs):
        b = len(self.v)
        self.v.extend(pts); self.f.append(list(range(b, b + len(pts)))); self.m.append(mi); self.uv.append(uvs)

    def quad(self, a, b, c, d, mi, uvs=None):
        self.poly([a, b, c, d], mi, uvs or [(0, 0), (1, 0), (1, 1), (0, 1)])

    def wall(self, a, b, z0, z1, mi, tile=T_WALL):
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        self.quad((a[0], a[1], z0), (b[0], b[1], z0), (b[0], b[1], z1), (a[0], a[1], z1), mi,
                  [(0, z0 / tile), (L / tile, z0 / tile), (L / tile, z1 / tile), (0, z1 / tile)])

    def box(self, cx, cy, yaw, w, d, z0, z1, mi, top_mi=None, tile=T_WALL):
        c, s = math.cos(yaw), math.sin(yaw)
        hw, hd = w / 2, d / 2
        P = lambda x, y, z: (cx + x * c - y * s, cy + x * s + y * c, z)
        cs = [P(-hw, -hd, 0), P(hw, -hd, 0), P(hw, hd, 0), P(-hw, hd, 0)]
        for i in range(4):
            self.wall(cs[i], cs[(i + 1) % 4], z0, z1, mi, tile)
        self.quad(P(-hw, -hd, z1), P(hw, -hd, z1), P(hw, hd, z1), P(-hw, hd, z1), top_mi if top_mi is not None else mi,
                  [(0, 0), (w / tile, 0), (w / tile, d / tile), (0, d / tile)])

    def cyl(self, cx, cy, z0, z1, r0, r1, mi, n=6, yaw=0.0):
        a = np.linspace(0, 2 * math.pi, n, endpoint=False) + yaw
        lo = [(cx + r0 * math.cos(t), cy + r0 * math.sin(t), z0) for t in a]
        hi = [(cx + r1 * math.cos(t), cy + r1 * math.sin(t), z1) for t in a]
        for i in range(n):
            j = (i + 1) % n
            self.quad(lo[i], lo[j], hi[j], hi[i], mi)
        self.poly(hi, mi, [(0, 0)] * n)

    def to_mesh(self, name):
        me = mesh_from_polys(name, np.array(self.v), self.f, self.m, uvs=np.concatenate([np.asarray(u, dtype=np.float32) for u in self.uv]))
        return me


def gable_block(gb, P, w, d, zb, z1, p, ov, wall_mi, roof_mi, base_mi, ridge='x', T=T_ROOF):
    """Walls + gable roof in the local frame of P (origin = centre of the footprint at ground level)."""
    hw, hd = w / 2, d / 2
    if ridge == 'y':
        hw, hd = hd, hw
        P0 = P
        P = lambda x, y, z: P0(y, x, z)
    ze = z1 - ov * p; zr = z1 + hd * p
    cs = [(-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd)]
    for i in range(4):
        a = cs[i]; b = cs[(i + 1) % 4]
        gb.wall(P(a[0], a[1], 0), P(b[0], b[1], 0), zb, z1, wall_mi)
    sl = (hd + ov) * math.sqrt(1 + p * p)
    L = w + 2 * ov
    gb.quad(P(-hw - ov, -hd - ov, ze), P(hw + ov, -hd - ov, ze), P(hw + ov, 0, zr), P(-hw - ov, 0, zr), roof_mi,
            [(0, 0), (L / T, 0), (L / T, sl / T), (0, sl / T)])
    gb.quad(P(hw + ov, hd + ov, ze), P(-hw - ov, hd + ov, ze), P(-hw - ov, 0, zr), P(hw + ov, 0, zr), roof_mi,
            [(0, 0), (L / T, 0), (L / T, sl / T), (0, sl / T)])
    gb.poly([P(-hw, hd, z1), P(-hw, -hd, z1), P(-hw, 0, zr)], wall_mi, [(0, z1 / T_WALL), (d / T_WALL, z1 / T_WALL), (d / 2 / T_WALL, zr / T_WALL)])
    gb.poly([P(hw, -hd, z1), P(hw, hd, z1), P(hw, 0, zr)], wall_mi, [(0, z1 / T_WALL), (d / T_WALL, z1 / T_WALL), (d / 2 / T_WALL, zr / T_WALL)])
    # eave board (the roof reads as a slab, not a sheet)
    for sy in (-1, 1):
        gb.quad(P(-hw - ov, sy * (hd + ov), ze - 0.16), P(hw + ov, sy * (hd + ov), ze - 0.16),
                P(hw + ov, sy * (hd + ov), ze), P(-hw - ov, sy * (hd + ov), ze), base_mi)
    # ridge cap
    gb.quad(P(-hw - ov, -0.22, zr - 0.05), P(hw + ov, -0.22, zr - 0.05), P(hw + ov, 0, zr + 0.14), P(-hw - ov, 0, zr + 0.14), base_mi)
    gb.quad(P(hw + ov, 0.22, zr - 0.05), P(-hw - ov, 0.22, zr - 0.05), P(-hw - ov, 0, zr + 0.14), P(hw + ov, 0, zr + 0.14), base_mi)
    return ze, zr


def hip_block(gb, P, w, d, zb, z1, p, ov, wall_mi, roof_mi, base_mi, style='hip', T=T_ROOF):
    hw, hd = w / 2, d / 2
    ze = z1 - ov * p
    cs = [(-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd)]
    for i in range(4):
        a = cs[i]; b = cs[(i + 1) % 4]
        gb.wall(P(a[0], a[1], 0), P(b[0], b[1], 0), zb, z1, wall_mi)
    ex, ey = hw + ov, hd + ov
    sl = (hd + ov) * math.sqrt(1 + p * p)
    if style == 'hip':
        rx = max(hw - hd, 0.3)
        zr = z1 + hd * p
        gb.quad(P(-ex, -ey, ze), P(ex, -ey, ze), P(rx, 0, zr), P(-rx, 0, zr), roof_mi, [(0, 0), (2 * ex / T, 0), ((ex + rx) / T, sl / T), ((ex - rx) / T, sl / T)])
        gb.quad(P(ex, ey, ze), P(-ex, ey, ze), P(-rx, 0, zr), P(rx, 0, zr), roof_mi, [(0, 0), (2 * ex / T, 0), ((ex + rx) / T, sl / T), ((ex - rx) / T, sl / T)])
        gb.poly([P(ex, -ey, ze), P(ex, ey, ze), P(rx, 0, zr)], roof_mi, [(0, 0), (2 * ey / T, 0), (ey / T, sl / T)])
        gb.poly([P(-ex, ey, ze), P(-ex, -ey, ze), P(-rx, 0, zr)], roof_mi, [(0, 0), (2 * ey / T, 0), (ey / T, sl / T)])
        gb.quad(P(-rx, -0.22, zr - 0.05), P(rx, -0.22, zr - 0.05), P(rx, 0, zr + 0.14), P(-rx, 0, zr + 0.14), base_mi)
        gb.quad(P(rx, 0.22, zr - 0.05), P(-rx, 0.22, zr - 0.05), P(-rx, 0, zr + 0.14), P(rx, 0, zr + 0.14), base_mi)
    else:   # irimoya: hipped skirt, gabled top
        f = 0.46
        mx, my = hw - f * hd, hd * (1 - f)
        zm = z1 + f * hd * p
        zr = z1 + hd * p
        sl1 = (ey - my) * math.sqrt(1 + p * p); sl2 = my * math.sqrt(1 + p * p)
        gb.quad(P(-ex, -ey, ze), P(ex, -ey, ze), P(mx, -my, zm), P(-mx, -my, zm), roof_mi, [(0, 0), (2 * ex / T, 0), ((ex + mx) / T, sl1 / T), ((ex - mx) / T, sl1 / T)])
        gb.quad(P(ex, ey, ze), P(-ex, ey, ze), P(-mx, my, zm), P(mx, my, zm), roof_mi, [(0, 0), (2 * ex / T, 0), ((ex + mx) / T, sl1 / T), ((ex - mx) / T, sl1 / T)])
        gb.quad(P(ex, -ey, ze), P(ex, ey, ze), P(mx, my, zm), P(mx, -my, zm), roof_mi, [(0, 0), (2 * ey / T, 0), ((ey + my) / T, sl1 / T), ((ey - my) / T, sl1 / T)])
        gb.quad(P(-ex, ey, ze), P(-ex, -ey, ze), P(-mx, -my, zm), P(-mx, my, zm), roof_mi, [(0, 0), (2 * ey / T, 0), ((ey + my) / T, sl1 / T), ((ey - my) / T, sl1 / T)])
        gb.quad(P(-mx - 0.25, -my, zm), P(mx + 0.25, -my, zm), P(mx + 0.25, 0, zr), P(-mx - 0.25, 0, zr), roof_mi, [(0, 0), (2 * mx / T, 0), (2 * mx / T, sl2 / T), (0, sl2 / T)])
        gb.quad(P(mx + 0.25, my, zm), P(-mx - 0.25, my, zm), P(-mx - 0.25, 0, zr), P(mx + 0.25, 0, zr), roof_mi, [(0, 0), (2 * mx / T, 0), (2 * mx / T, sl2 / T), (0, sl2 / T)])
        gb.poly([P(-mx, my, zm), P(-mx, -my, zm), P(-mx, 0, zr)], wall_mi, [(0, 0), (2 * my / T_WALL, 0), (my / T_WALL, (zr - zm) / T_WALL)])
        gb.poly([P(mx, -my, zm), P(mx, my, zm), P(mx, 0, zr)], wall_mi, [(0, 0), (2 * my / T_WALL, 0), (my / T_WALL, (zr - zm) / T_WALL)])
        gb.quad(P(-mx - 0.25, -0.22, zr - 0.05), P(mx + 0.25, -0.22, zr - 0.05), P(mx + 0.25, 0, zr + 0.14), P(-mx - 0.25, 0, zr + 0.14), base_mi)
        gb.quad(P(mx + 0.25, 0.22, zr - 0.05), P(-mx - 0.25, 0.22, zr - 0.05), P(-mx - 0.25, 0, zr + 0.14), P(mx + 0.25, 0, zr + 0.14), base_mi)
    for sy in (-1, 1):
        gb.quad(P(-ex, sy * ey, ze - 0.16), P(ex, sy * ey, ze - 0.16), P(ex, sy * ey, ze), P(-ex, sy * ey, ze), base_mi)
    return ze, zr


def build(TOWN, T, C_TWN, C_LGT):
    rng = np.random.default_rng(777)
    M = []
    for i, t in enumerate(WALL_IDS):
        M.append(tex_mat("Wall%d" % i, t, tint=(0.92, 0.90, 0.86) if i < 3 else None))
    for i, t in enumerate(ROOF_IDS):
        M.append(tex_mat("Roof%d" % i, t, tint=(0.55, 0.58, 0.62) if i == 0 else (0.62, 0.60, 0.58), rough_mul=0.9))
    I = dict(WALL=0, ROOF=4, WIN_LIT0=8, WIN_LIT1=9, WIN_DARK=10, CONC=11, WOOD=12, VERM=13, DARK=14, POLE=15,
             SOLAR=16, LAMP=17, CAR0=18, CAR1=19, CAR2=20, CARGLASS=21, TYRE=22, COPPER=23, STONE=24)
    M.append(flat_mat("WinLit0", (0.02, 0.02, 0.02), 0.2, emit=(1.0, 0.56, 0.22), estr=14.0))
    M.append(flat_mat("WinLit1", (0.02, 0.02, 0.02), 0.2, emit=(1.0, 0.78, 0.50), estr=10.0))
    M.append(flat_mat("WinDark", (0.015, 0.020, 0.026), 0.08))
    M.append(flat_mat("Concrete", (0.30, 0.29, 0.27), 0.9))
    M.append(flat_mat("WoodDark", (0.075, 0.050, 0.035), 0.75))
    M.append(flat_mat("Vermilion", (0.42, 0.055, 0.030), 0.55))
    M.append(flat_mat("DarkTrim", (0.030, 0.030, 0.032), 0.6))
    M.append(flat_mat("Pole", (0.085, 0.070, 0.058), 0.8))
    M.append(flat_mat("Solar", (0.010, 0.014, 0.035), 0.12, metal=0.3))
    M.append(flat_mat("LampHead", (0.05, 0.05, 0.05), 0.4, emit=(1.0, 0.72, 0.40), estr=40.0))
    M.append(flat_mat("Car0", (0.62, 0.63, 0.64), 0.25, metal=0.6))
    M.append(flat_mat("Car1", (0.03, 0.035, 0.05), 0.25, metal=0.6))
    M.append(flat_mat("Car2", (0.28, 0.03, 0.03), 0.25, metal=0.5))
    M.append(flat_mat("CarGlass", (0.02, 0.025, 0.03), 0.05))
    M.append(flat_mat("Tyre", (0.01, 0.01, 0.01), 0.9))
    M.append(flat_mat("CopperRoof", (0.10, 0.19, 0.15), 0.6))
    M.append(flat_mat("Stone", (0.36, 0.35, 0.33), 0.9))

    gb = GB()
    # ---------------- houses
    for L in TOWN["lots"]:
        cx, cy, z0, yaw = L["x"], L["y"], L["z"], L["yaw"]
        w, d, st = L["w"], L["d"], L["storeys"]
        c, s = math.cos(yaw), math.sin(yaw)
        P = lambda x, y, z, cx=cx, cy=cy, c=c, s=s: (cx + x * c - y * s, cy + x * s + y * c, z)
        hw, hd = w / 2, d / 2
        zb = z0 - 1.5; zf = z0 + 0.32; z1 = zf + 2.85 * st
        wm = I["WALL"] + L["wall"]; rm = I["ROOF"] + L["rmat"]
        p = float(rng.uniform(0.42, 0.56)); ov = 0.62
        r = np.random.default_rng(L["seed"])
        if L["roof"] == "gable":
            ze, zr = gable_block(gb, P, w, d, zb, z1, p, ov, wm, rm, I["DARK"])
        else:
            ze, zr = hip_block(gb, P, w, d, zb, z1, p, ov, wm, rm, I["DARK"], style=L["roof"])
        # foundation band
        for i in range(4):
            a = [(-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd)][i]; b = [(-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd)][(i + 1) % 4]
            gb.wall(P(a[0], a[1], 0), P(b[0], b[1], 0), zb, zf, I["CONC"])
        # windows on the long sides, door on the front
        for side in (-1, 1):
            n = max(1, int(w // 3.3))
            for k in range(st):
                for i in range(n):
                    xc = -hw + (i + 0.5) * w / n + r.uniform(-0.25, 0.25)
                    ww = r.uniform(0.62, 0.95); wh = r.uniform(0.50, 0.62)
                    zc = zf + 2.85 * k + 1.50
                    if abs(xc) + ww > hw - 0.35: continue
                    if side == -1 and k == 0 and i == n // 2: continue
                    mi = I["WIN_LIT0"] if r.uniform() < 0.34 else (I["WIN_LIT1"] if r.uniform() < 0.45 else I["WIN_DARK"])
                    y = side * (hd + 0.05)
                    gb.quad(P(xc - ww, y, zc - wh), P(xc + ww, y, zc - wh), P(xc + ww, y, zc + wh), P(xc - ww, y, zc + wh), mi)
        xd = -hw + (int(w // 3.3) // 2 + 0.5) * w / max(1, int(w // 3.3))
        gb.quad(P(xd - 0.55, -hd - 0.05, zf), P(xd + 0.55, -hd - 0.05, zf), P(xd + 0.55, -hd - 0.05, zf + 2.05), P(xd - 0.55, -hd - 0.05, zf + 2.05), I["WOOD"])
        for sx in (-1, 1):
            if r.uniform() < 0.6:
                zc = zf + 1.5 + 2.85 * (st - 1)
                gb.quad(P(sx * (hw + 0.05), -0.6, zc - 0.5), P(sx * (hw + 0.05), 0.6, zc - 0.5), P(sx * (hw + 0.05), 0.6, zc + 0.5),
                        P(sx * (hw + 0.05), -0.6, zc + 0.5), I["WIN_LIT1"] if r.uniform() < 0.5 else I["WIN_DARK"])
        if L["solar"] and L["roof"] == "gable":
            f0, f1 = 0.18, 0.86
            sx0 = 0.36 * w
            def RP(x, f):
                return P(x, -(hd + ov) * (1 - f), ze + (zr - ze) * f + 0.07)
            gb.quad(RP(-sx0, f0), RP(sx0, f0), RP(sx0, f1), RP(-sx0, f1), I["SOLAR"], [(0, 0), (4, 0), (4, 2), (0, 2)])
        if L["annex"]:
            aw = float(r.uniform(4.6, 6.4)); ad = float(r.uniform(5.2, 7.4))
            sgn = 1.0 if r.uniform() < 0.5 else -1.0
            ax = sgn * (hw + aw / 2 - 0.25); ay = -hd + ad / 2 + 0.6
            P2 = lambda x, y, z, ax=ax, ay=ay: P(x + ax, y + ay, z)
            gable_block(gb, P2, aw, ad, zb, zf + 2.6, p * 0.9, 0.5, wm, rm, I["DARK"], ridge='y')
            for i in range(2):
                if r.uniform() < 0.7:
                    xc = -aw / 2 + (i + 0.5) * aw / 2
                    gb.quad(P2(xc - 0.6, -ad / 2 - 0.05, zf + 1.4), P2(xc + 0.6, -ad / 2 - 0.05, zf + 1.4),
                            P2(xc + 0.6, -ad / 2 - 0.05, zf + 2.4), P2(xc - 0.6, -ad / 2 - 0.05, zf + 2.4),
                            I["WIN_LIT0"] if r.uniform() < 0.5 else I["WIN_DARK"])

    # ---------------- special buildings
    for S in TOWN["special"]:
        cx, cy, z0, yaw = S["x"], S["y"], S["z"], S["yaw"]
        c, s = math.cos(yaw), math.sin(yaw)
        P = lambda x, y, z, cx=cx, cy=cy, c=c, s=s: (cx + x * c - y * s, cy + x * s + y * c, z)
        if S["kind"] == "school":
            w, d, h = S["w"], S["d"], S["h"]
            gb.box(cx, cy, yaw, w, d, z0 - 2.0, z0 + h, I["WALL"] + 2, top_mi=I["CONC"])
            gb.box(cx, cy, yaw, w + 0.3, d + 0.3, z0 + h, z0 + h + 0.55, I["CONC"], top_mi=I["CONC"])
            gb.box(P(0.3 * w, 0, 0)[0], P(0.3 * w, 0, 0)[1], yaw, 5.0, 4.0, z0 + h, z0 + h + 2.6, I["WALL"] + 2, top_mi=I["CONC"])
            r = np.random.default_rng(5)
            for k in range(2):
                for i in range(14):
                    xc = -w / 2 + (i + 0.5) * w / 14
                    for side in (-1, 1):
                        zc = z0 + 1.55 + 3.6 * k
                        gb.quad(P(xc - 1.15, side * (d / 2 + 0.05), zc - 0.7), P(xc + 1.15, side * (d / 2 + 0.05), zc - 0.7),
                                P(xc + 1.15, side * (d / 2 + 0.05), zc + 0.7), P(xc - 1.15, side * (d / 2 + 0.05), zc + 0.7),
                                I["WIN_LIT1"] if r.uniform() < 0.30 else I["WIN_DARK"])
        elif S["kind"] == "shrine":
            w, d = S["w"], S["d"]
            gb.box(cx, cy, yaw, w + 2.4, d + 2.4, z0 - 2.0, z0 + 0.7, I["STONE"], top_mi=I["STONE"])
            hip_block(gb, P, w, d, z0 + 0.7, z0 + 0.7 + S["h"], 0.55, 1.25, I["WOOD"], I["COPPER"], I["DARK"], style='irimoya')
            tx, ty = P(0, -d / 2 - 9.0, 0)[0], P(0, -d / 2 - 9.0, 0)[1]
            torii(gb, tx, ty, yaw, T.height(tx, ty), 1.0, I)
        elif S["kind"] == "torii":
            torii(gb, cx, cy, yaw, -3.4, 1.25, I)
        elif S["kind"] == "bridge":
            ln, wd = S["length"], S["width"]
            gb.box(cx, cy, yaw, ln, wd, z0 - 0.55, z0 + 0.12, I["CONC"], top_mi=I["CONC"])
            for sy in (-1, 1):
                p_ = P(0, sy * (wd / 2 - 0.12), 0)
                gb.box(p_[0], p_[1], yaw, ln, 0.18, z0 + 0.12, z0 + 1.05, I["CONC"])
            for sx in (-0.3, 0.3):
                p_ = P(sx * ln, 0, 0)
                gb.box(p_[0], p_[1], yaw, 1.3, wd - 0.8, z0 - 5.0, z0 - 0.55, I["CONC"])

    # ---------------- poles, lamps, cars
    for p_ in TOWN["poles"]:
        x, y, z, yaw = p_["x"], p_["y"], p_["z"], p_["yaw"]
        gb.cyl(x, y, z - 0.5, z + 9.4, 0.16, 0.11, I["POLE"])
        gb.box(x, y, yaw, 0.12, 1.9, z + 8.3, z + 8.42, I["POLE"])
        gb.box(x, y, yaw, 0.10, 1.3, z + 7.6, z + 7.70, I["POLE"])
        c, s = math.cos(yaw), math.sin(yaw)
        for o in (-0.8, 0.0, 0.8):
            gb.box(x - o * s, y + o * c, yaw, 0.09, 0.09, z + 8.42, z + 8.62, I["DARK"])
    for p_ in TOWN["lamps"]:
        x, y, z, yaw = p_["x"], p_["y"], p_["z"], p_["yaw"]
        gb.cyl(x, y, z - 0.3, z + 5.8, 0.075, 0.055, I["DARK"])
        c, s = math.cos(yaw), math.sin(yaw)
        hx, hy = x + 0.85 * c, y + 0.85 * s
        gb.box(x + 0.42 * c, y + 0.42 * s, yaw, 0.9, 0.07, z + 5.7, z + 5.78, I["DARK"])
        gb.box(hx, hy, yaw, 0.55, 0.24, z + 5.56, z + 5.72, I["LAMP"], top_mi=I["DARK"])
        ld = bpy.data.lights.new("StreetLamp", 'POINT')
        ld.energy = 3500.0; ld.color = (1.0, 0.70, 0.38); ld.shadow_soft_size = 0.25
        lo = bpy.data.objects.new("StreetLamp", ld); C_LGT.objects.link(lo)
        lo.location = (hx, hy, z + 5.35)
        LAMPS.append((lo, 3500.0))

    cars = 0
    for rd in TOWN["roads"]:
        if rd["kind"] != "main": continue
        pts = np.asarray(rd["pts"])
        for k in range(6, len(pts) - 6, 23):
            if rng.uniform() > 0.55: continue
            a = pts[k]; b = pts[k + 1]
            t = (b - a) / max(np.linalg.norm(b - a), 1e-6)
            side = 1.0 if rng.uniform() < 0.5 else -1.0
            x = a[0] - t[1] * 1.9 * side; y = a[1] + t[0] * 1.9 * side
            s_, t_ = T.xy_to_st(x, y)
            if abs(s_) < 16.0 or T.height(x, y) < 1.2: continue
            car(gb, x, y, math.atan2(t[1], t[0]) + (0 if side > 0 else math.pi), float(T.height(x, y)), I, int(rng.integers(0, 3)))
            cars += 1

    me = gb.to_mesh("Town")
    for m in M:
        me.materials.append(m)
    ob = bpy.data.objects.new("Town", me); C_TWN.objects.link(ob)
    print("town: %d lots, %d polys, %d cars" % (len(TOWN["lots"]), len(me.polygons), cars))
    return ob


def torii(gb, cx, cy, yaw, z0, sc, I):
    c, s = math.cos(yaw), math.sin(yaw)
    P = lambda x, y, z: (cx + x * c - y * s, cy + x * s + y * c, z)
    h = 5.6 * sc
    for sx in (-1, 1):
        px, py = P(sx * 2.6 * sc, 0, 0)[0], P(sx * 2.6 * sc, 0, 0)[1]
        gb.cyl(px, py, z0 - 1.5, z0 + h, 0.30 * sc, 0.26 * sc, I["VERM"], n=10)
    gb.box(cx, cy, yaw, 7.4 * sc, 0.36 * sc, z0 + h * 0.78, z0 + h * 0.85, I["VERM"])
    gb.box(cx, cy, yaw, 0.42 * sc, 0.34 * sc, z0 + h * 0.85, z0 + h * 0.93, I["VERM"])
    # kasagi: three pieces, the ends swept up a little
    gb.box(cx, cy, yaw, 5.4 * sc, 0.46 * sc, z0 + h * 0.93, z0 + h * 1.00, I["VERM"], top_mi=I["DARK"])
    for sx in (-1, 1):
        p_ = P(sx * 3.6 * sc, 0, 0)
        gb.box(p_[0], p_[1], yaw, 2.2 * sc, 0.46 * sc, z0 + h * 0.945, z0 + h * 1.015, I["VERM"], top_mi=I["DARK"])


def car(gb, cx, cy, yaw, z0, I, paint):
    c, s = math.cos(yaw), math.sin(yaw)
    P = lambda x, y, z: (cx + x * c - y * s, cy + x * s + y * c, z)
    prof = [(-2.1, 0.32), (-2.1, 0.80), (-1.25, 0.92), (-0.55, 1.42), (0.85, 1.42), (1.65, 0.98), (2.1, 0.88), (2.1, 0.32)]
    hw = 0.85
    for sy in (-1, 1):
        pts = [P(x, sy * hw, z0 + z) for x, z in prof]
        gb.poly(pts, I["CAR%d" % paint], [(0, 0)] * len(pts))
        gl = [P(-1.15, sy * (hw + 0.01), z0 + 0.95), P(-0.5, sy * (hw + 0.01), z0 + 1.36), P(0.8, sy * (hw + 0.01), z0 + 1.36), P(1.5, sy * (hw + 0.01), z0 + 1.0)]
        gb.quad(gl[0], gl[1], gl[2], gl[3], I["CARGLASS"])
    for i in range(len(prof)):
        a = prof[i]; b = prof[(i + 1) % len(prof)]
        gb.quad(P(a[0], -hw, z0 + a[1]), P(a[0], hw, z0 + a[1]), P(b[0], hw, z0 + b[1]), P(b[0], -hw, z0 + b[1]),
                I["CARGLASS"] if i in (2, 4) else I["CAR%d" % paint])
    for sx in (-1.35, 1.35):
        for sy in (-1, 1):
            p_ = P(sx, sy * (hw - 0.05), 0)
            gb.box(p_[0], p_[1], yaw, 0.62, 0.22, z0, z0 + 0.62, I["TYRE"])
