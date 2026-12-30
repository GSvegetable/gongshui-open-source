"""Terrain mesh, ground material and water for the Itomori v2 scene."""
import bpy, os, math, json
import numpy as np
from bl_common import *


def build_terrain(D, coll):
    Z = D["z"].astype(np.float32); N = int(D["N"]); L = float(D["L"]); dx = L / (N - 1)
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=N - 1, y_subdivisions=N - 1, size=L)
    ob = bpy.context.active_object
    ob.name = "Terrain"
    me = ob.data
    n = len(me.vertices)
    assert n == N * N, (n, N)
    co = np.empty(n * 3, np.float32)
    me.vertices.foreach_get("co", co)
    co = co.reshape(n, 3)
    ix = np.rint((co[:, 0] + L / 2) / dx).astype(int)
    iy = np.rint((co[:, 1] + L / 2) / dx).astype(int)
    assert abs(co[:, 0].min() + L / 2) < 1.0 and abs(co[:, 0].max() - L / 2) < 1.0, (co[:, 0].min(), co[:, 0].max())
    co[:, 2] = Z[iy, ix]
    me.vertices.foreach_set("co", co.ravel())
    me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), dtype=bool))
    me.update()
    for c in list(ob.users_collection):
        c.objects.unlink(ob)
    coll.objects.link(ob)
    return ob


def triplanar_col(nt, tex_id, tile, sat=1.0, val=1.0, tint=None, sharp=4.0):
    """Albedo of a texture projected along the three world axes and blended by the true normal, so that
    steep faces (the caldera wall) are not stretched by a plain top-down projection."""
    p = nt.sepxyz(nt.geo)
    n = nt.sepxyz(nt.node('ShaderNodeNewGeometry').outputs['Normal'])
    w = [nt.math('POWER', nt.math('ABSOLUTE', n[i]), sharp) for i in range(3)]
    tot = nt.math('ADD', nt.math('ADD', w[0], w[1]), w[2])
    cols = []
    for a, b in ((1, 2), (0, 2), (0, 1)):          # x-projection uses (y, z), y-projection (x, z), z-projection (x, y)
        cx = nt.node('ShaderNodeCombineXYZ')
        nt.link(p[a], cx.inputs[0]); nt.link(p[b], cx.inputs[1])
        vec = nt.mapping(cx.outputs[0], scale=(1.0 / tile, 1.0 / tile, 1.0))
        cols.append(nt.tex(vec, tex_path(tex_id, "diff"), "sRGB").outputs['Color'])
    c = nt.mix(nt.math('DIVIDE', w[1], nt.math('ADD', w[0], w[1])), cols[0], cols[1])
    c = nt.mix(nt.math('DIVIDE', w[2], tot), c, cols[2])
    if sat != 1.0 or val != 1.0:
        hs = nt.node('ShaderNodeHueSaturation')
        hs.inputs['Saturation'].default_value = sat; hs.inputs['Value'].default_value = val
        nt.link(c, hs.inputs['Color']); c = hs.outputs['Color']
    if tint is not None:
        c = nt.mix(1.0, c, tint, 'MULTIPLY')
    return c


def aniso_noise(nt, sx, sy, sz, detail=3.0, rough=0.55):
    """Noise whose features are stretched along world axes (e.g. strata: long in x/y, thin in z)."""
    return nt.noise(1.0, detail, rough, vec=nt.mapping(nt.geo, scale=(sx, sy, sz)))


def make_terrain_mat():
    m = bpy.data.materials.new("Terrain"); m.use_nodes = True
    nt = NT(m.node_tree)
    tc = nt.node('ShaderNodeTexCoord'); geo = nt.node('ShaderNodeNewGeometry')
    nt.geo = geo.outputs['Position']; nt.uv = tc.outputs['UV']
    z = nt.sepxyz(nt.geo)[2]
    up = nt.sepxyz(geo.outputs['Normal'])[2]                 # cos(slope) of the real surface
    W = WORK
    ma = nt.tex(nt.uv, os.path.join(W, "mask_a.png"), "Non-Color", ext='EXTEND')
    mb = nt.tex(nt.uv, os.path.join(W, "mask_b.png"), "Non-Color", ext='EXTEND')
    mc = nt.tex(nt.uv, os.path.join(W, "mask_c.png"), "Non-Color", ext='EXTEND')
    vg = nt.tex(nt.uv, os.path.join(W, "verge.png"), "Non-Color", ext='EXTEND')
    fld = nt.tex(nt.uv, os.path.join(W, "fields.png"), "sRGB", ext='EXTEND')
    sa, sb, sc = nt.sepcol(ma.outputs['Color']), nt.sepcol(mb.outputs['Color']), nt.sepcol(mc.outputs['Color'])
    forest, meadow, rock = sa[0], sa[1], sa[2]
    town, paddy, river = sb[0], sb[1], sb[2]
    road, sand, stream = sc[0], sc[1], sc[2]
    verge = nt.sepcol(vg.outputs['Color'])[0]
    n_big = nt.noise(1.0 / 190.0, 3.0)
    n_mid = nt.noise(1.0 / 34.0, 4.0)
    n_fine = nt.noise(1.0 / 7.0, 3.0)

    def edge(f, amt=0.32, lo=0.36, hi=0.64):
        j = nt.math('ADD', f, nt.math('MULTIPLY', nt.math('SUBTRACT', n_mid, 0.5), amt))
        return nt.maprange(j, lo, hi, smooth=True)

    def over(base, lay, fac):
        if lay[2] is None:
            nrm = base[2]
        elif base[2] is None:
            nrm = lay[2]
        else:
            nrm = nt.mix(fac, base[2], lay[2])
        return (nt.mix(fac, base[0], lay[0]), nt.mix(fac, base[1], lay[1]), nrm, nt.mix(fac, base[3], lay[3]))

    def solid(col, rough=0.9, spec=0.2):
        return (col, rough, None, spec)

    # The Poly Haven ground sets are mostly dry / brown; saturation + tint bring them to a wet Japanese summer.
    # Ground cover is a rough volume (blades, crumbs), so its macro roughness is high and its specular low:
    # a sheet-like specular turns the whole valley into a pale mirror at grazing view angles.
    L = {}
    L['forest'] = pbr(nt, 'forrest_ground_01', 7.0, sat=0.7, val=0.45, rough=0.96, spec=0.08)
    L['mud'] = pbr(nt, 'brown_mud_leaves_01', 11.0, val=0.8, rough=0.95, spec=0.10)
    L['grass'] = pbr(nt, 'leafy_grass', 6.0, sat=0.75, val=1.25, tint=(0.30, 0.62, 0.30), rough=0.97, spec=0.06)
    L['grass2'] = pbr(nt, 'aerial_grass_rock', 75.0, sat=0.8, val=1.2, tint=(0.55, 0.85, 0.45), rough=0.97, spec=0.06)
    L['stream'] = pbr(nt, 'rocky_terrain_02', 13.0, sat=0.25, val=1.1, rough=0.88, spec=0.25)
    L['sand'] = pbr(nt, 'coast_sand_rocks_02', 8.0, sat=0.5, val=2.6, rough=0.92, spec=0.15)
    L['asph'] = pbr(nt, 'asphalt_02', 7.0, val=0.80, rough=0.90, spec=0.30)
    L['grav'] = pbr(nt, 'gravel_road', 9.0, sat=0.35, val=0.60, rough=0.94, spec=0.15)
    L['soil'] = pbr(nt, 'dry_mud_field_001', 16.0, sat=0.8, val=1.15, rough=0.96, spec=0.08)
    L['rv'] = pbr(nt, 'river_small_rocks', 5.0, sat=0.6, val=0.8, rough=0.85, spec=0.30)
    L['pf'] = pbr(nt, 'farm_furrows', 5.0, rough=0.95, spec=0.10)
    forest_l = over(L['forest'], L['mud'], nt.maprange(n_big, 0.35, 0.65, smooth=True))
    grass_l = over(L['grass'], L['grass2'], 0.45)

    # ---- rock: triplanar, strata, water streaks, lichen and shrub patches on the ledges
    rock_c = triplanar_col(nt, 'rock_face', 34.0, sat=0.35, val=1.75)
    lichen_c = triplanar_col(nt, 'lichen_rock', 27.0, sat=0.55, val=1.9)
    moss_c = triplanar_col(nt, 'mossy_rock', 43.0, sat=0.8, val=1.05)
    rc = nt.mix(nt.maprange(aniso_noise(nt, 1 / 60.0, 1 / 60.0, 1 / 40.0, 4.0), 0.42, 0.62, smooth=True), rock_c, lichen_c)
    rc = nt.mix(nt.math('MULTIPLY', nt.maprange(n_big, 0.48, 0.66, smooth=True), 0.75), rc, moss_c)
    strata = nt.maprange(aniso_noise(nt, 1 / 320.0, 1 / 320.0, 1 / 11.0, 2.0), 0.34, 0.66, 0.74, 1.12)
    streak = nt.maprange(aniso_noise(nt, 1 / 15.0, 1 / 15.0, 1 / 280.0, 3.0), 0.30, 0.70, 0.66, 1.14)
    macro = nt.maprange(nt.noise(1.0 / 170.0, 3.0), 0.25, 0.75, 0.62, 1.28)
    for f in (strata, streak, macro):
        rc = nt.mix(1.0, rc, f, 'MULTIPLY')
    shrub = nt.maprange(aniso_noise(nt, 1 / 24.0, 1 / 24.0, 1 / 30.0, 4.0), 0.50, 0.66, smooth=True)
    shrub = nt.math('MULTIPLY', shrub, nt.maprange(up, 0.28, 0.72, 0.10, 0.95, smooth=True))
    rc = nt.mix(nt.math('MULTIPLY', shrub, 0.92), rc, (0.020, 0.050, 0.016))
    hb = nt.math('ADD', nt.math('MULTIPLY', strata, 0.6), nt.math('MULTIPLY', streak, 0.4))
    bump = nt.node('ShaderNodeBump'); bump.inputs['Distance'].default_value = 3.0; bump.inputs['Strength'].default_value = 0.55
    nt.link(hb, bump.inputs['Height'])
    rock_l = (rc, nt.mix(shrub, 0.86, 0.97), bump.outputs['Normal'], nt.mix(shrub, 0.28, 0.06))

    # ---- town ground: gardens, bare soil, concrete yards, gravel verges, asphalt roads
    lot_l = over(grass_l, L['soil'], nt.maprange(n_mid, 0.40, 0.60, smooth=True))
    conc = nt.mix(nt.maprange(n_fine, 0.30, 0.70, 0.17, 0.27), (0.20, 0.20, 0.19), (0.30, 0.30, 0.29))
    lot_l = over(lot_l, solid(conc, 0.88, 0.25), nt.math('MULTIPLY', nt.maprange(n_fine, 0.56, 0.70, smooth=True), 0.8))
    lot_l = over(lot_l, L['grav'], nt.math('MULTIPLY', nt.maprange(n_big, 0.55, 0.70, smooth=True), 0.6))
    asph_c = nt.mix(nt.maprange(n_mid, 0.30, 0.70, 0.78, 1.10), L['asph'][0], (1.0, 1.0, 1.0), 'MULTIPLY')
    road_l = (asph_c, L['asph'][1], L['asph'][2], L['asph'][3])

    pf_lum = nt.sepcol(L['pf'][0])[0]
    pf_col = nt.mix(1.0, fld.outputs['Color'], nt.maprange(pf_lum, 0.0, 1.0, 0.55, 1.35), 'MULTIPLY')
    # flooded paddies are dark in the field map -> mirror-like water
    pf_rough = nt.maprange(nt.sepcol(fld.outputs['Color'])[0], 0.010, 0.020, 0.05, 0.95, smooth=True)

    cur = forest_l
    cur = over(cur, grass_l, edge(meadow))
    cur = over(cur, rock_l, edge(rock, 0.22))
    cur = over(cur, L['stream'], nt.math('MULTIPLY', edge(stream, 0.25), 0.85))
    cur = over(cur, L['sand'], edge(sand, 0.30))
    cur = over(cur, lot_l, edge(town, 0.20, 0.30, 0.70))
    cur = over(cur, (pf_col, pf_rough, L['pf'][2], 0.5), edge(paddy, 0.10, 0.40, 0.60))
    cur = over(cur, L['grav'], nt.math('MULTIPLY', nt.maprange(verge, 0.05, 0.60, smooth=True), 0.55))
    cur = over(cur, road_l, nt.maprange(road, 0.30, 0.62, smooth=True))
    cur = over(cur, L['rv'], edge(river, 0.30, 0.30, 0.70))
    col, rough, nrm, spec = cur
    col = nt.mix(1.0, col, nt.maprange(n_big, 0.0, 1.0, 0.80, 1.16), 'MULTIPLY')
    # lake bed: the deeper, the darker (the water surface itself is a glass sheet)
    depth_f = nt.maprange(z, -14.0, 0.0, 1.0, 0.0, smooth=True)
    col = nt.mix(depth_f, col, (0.004, 0.012, 0.018), 'MIX')
    wet = nt.maprange(z, 0.0, 0.6, 1.0, 0.0, smooth=True)
    col = nt.mix(nt.math('MULTIPLY', wet, 0.5), col, (0.015, 0.015, 0.015), 'MIX')
    rough = nt.mix(wet, rough, 0.22)
    spec = nt.mix(wet, spec, 0.5)
    bsdf = nt.node('ShaderNodeBsdfPrincipled')
    nt.link(col, bsdf.inputs['Base Color']); nt.link(rough, bsdf.inputs['Roughness'])
    nt.link(spec, bsdf.inputs['Specular IOR Level'])
    nz = nt.node('ShaderNodeVectorMath', operation='NORMALIZE')
    nt.link(nrm, nz.inputs[0]); nt.link(nz.outputs['Vector'], bsdf.inputs['Normal'])
    out = nt.node('ShaderNodeOutputMaterial')
    nt.link(bsdf.outputs['BSDF'], out.inputs['Surface'])
    dbg = os.environ.get("ITOMORI_TERRAIN_DEBUG", "")
    if dbg == "nospec":
        bsdf.inputs['Specular IOR Level'].default_value = 0.0
        return m
    if dbg == "full":
        return m
    if dbg == "white":                      # lit white lambertian: pixel = irradiance / pi
        wb = nt.node('ShaderNodeBsdfDiffuse'); wb.inputs['Color'].default_value = (1.0, 1.0, 1.0, 1.0)
        nt.link(wb.outputs[0], out.inputs['Surface'])
        return m
    if dbg:                                   # diagnostic emission views (see build_scene2.py MODE == "debug")
        em = nt.node('ShaderNodeEmission')
        src = {'mask': ma.outputs['Color'], 'maskb': mb.outputs['Color'], 'maskc': mc.outputs['Color'],
               'albedo': col, 'rough': rough, 'rockonly': rock_c, 'spec': spec,
               'nrm': nt.mix(1.0, nrm, (0.5, 0.5, 0.5), 'ADD')}.get(dbg, col)
        nt.link(src, em.inputs['Color'])
        nt.link(em.outputs[0], out.inputs['Surface'])
    return m


def make_water_mat(name, tint=(0.60, 0.78, 0.76), bump=0.10, scale1=0.30, scale2=1.3, rough=0.012, stretch=(1.0, 1.0)):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = NT(m.node_tree)
    geo = nt.node('ShaderNodeNewGeometry'); nt.geo = geo.outputs['Position']
    nt.geo = nt.mapping(nt.geo, scale=(stretch[0], stretch[1], 1.0))
    cam = nt.node('ShaderNodeCameraData')
    far = nt.maprange(cam.outputs['View Distance'], 300.0, 2600.0, 1.0, 0.40, smooth=True)
    n1 = nt.noise(scale1, 3.0, 0.5, distortion=0.6)
    n2 = nt.noise(scale2, 2.0, 0.5)
    h = nt.math('ADD', nt.math('MULTIPLY', n1, 0.7), nt.math('MULTIPLY', n2, 0.3))
    patch = nt.noise(1.0 / 260.0, 2.0)
    amp = nt.math('MULTIPLY', nt.maprange(patch, 0.35, 0.75, 0.30, 1.0, smooth=True), far)
    b = nt.node('ShaderNodeBump')
    b.inputs['Distance'].default_value = 1.0
    b.inputs['Strength'].default_value = bump
    nt.link(nt.math('MULTIPLY', h, amp), b.inputs['Height'])
    g = nt.node('ShaderNodeBsdfGlass')
    g.inputs['Color'].default_value = (*tint, 1.0)
    g.inputs['Roughness'].default_value = rough
    g.inputs['IOR'].default_value = 1.333
    nt.link(b.outputs['Normal'], g.inputs['Normal'])
    out = nt.node('ShaderNodeOutputMaterial')
    nt.link(g.outputs['BSDF'], out.inputs['Surface'])
    return m


def build_water(coll, rw_b, river_theta, river_half_width, river_z):
    """Lake: a disc at z = 0 out to the breach lip. River: a ribbon that starts at lake level and follows the bed."""
    r = rw_b + 45.0
    n = 96
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    verts = np.concatenate([[[0.0, 0.0, 0.0]], np.stack([r * np.cos(a), r * np.sin(a), np.zeros(n)], axis=1)], axis=0)
    faces = np.array([[0, 1 + i, 1 + (i + 1) % n] for i in range(n)])
    me = bpy.data.meshes.new("LakeWater")
    me.from_pydata(verts.tolist(), [], faces.tolist()); me.update()
    lake = bpy.data.objects.new("LakeWater", me); coll.objects.link(lake)
    lake.visible_shadow = False
    me.materials.append(make_water_mat("LakeWater"))

    ts = np.arange(0.0, 3260.0, 6.0)
    R = rw_b + ts
    th = river_theta(R)
    hw = river_half_width(R) + 2.5
    z = river_z(R) - 0.6
    cx, cy = R * np.cos(th), R * np.sin(th)
    nx, ny = -np.sin(th), np.cos(th)          # across the channel
    v = np.empty((len(ts) * 2, 3), np.float32)
    v[0::2] = np.stack([cx + nx * hw, cy + ny * hw, z], axis=1)
    v[1::2] = np.stack([cx - nx * hw, cy - ny * hw, z], axis=1)
    f = np.array([[2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2] for i in range(len(ts) - 1)])
    me2 = mesh_from_arrays("RiverWater", v, f, smooth=True)
    riv = bpy.data.objects.new("RiverWater", me2); coll.objects.link(riv)
    riv.visible_shadow = False
    me2.materials.append(make_water_mat("RiverWater", tint=(0.42, 0.58, 0.52), bump=0.22, scale1=0.9, scale2=3.0, rough=0.05))
    return lake, riv
