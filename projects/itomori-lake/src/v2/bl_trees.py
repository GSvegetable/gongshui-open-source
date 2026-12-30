"""Forest for the Itomori v2 scene.

Near the camera: scanned Poly Haven trees (fir saplings scaled to tree size, jacaranda) instanced with
geometry nodes. Everywhere else: procedural low-poly conifers / broadleaf trees, same instancing.
"""
import bpy, os, math, json, time
import numpy as np
from mathutils import Vector
from bl_common import *
from geo import ang_diff, smoothstep

HALF = 3200.0


# ------------------------------------------------------------------ scanned trees
def import_gltf(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in before]


def prep_variant(ob, name, target_h, coll):
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True); bpy.context.view_layer.objects.active = ob
    if ob.parent is not None:
        bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    me = ob.data
    n = len(me.vertices)
    co = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(n, 3)
    mn = co.min(axis=0); mx = co.max(axis=0)
    h = float(mx[2] - mn[2]); s = target_h / h
    co[:, 0] = (co[:, 0] - 0.5 * (mn[0] + mx[0])) * s
    co[:, 1] = (co[:, 1] - 0.5 * (mn[1] + mx[1])) * s
    co[:, 2] = (co[:, 2] - mn[2]) * s
    me.vertices.foreach_set("co", co.ravel()); me.update()
    ob.name = name; me.name = name
    for c in list(ob.users_collection):
        c.objects.unlink(ob)
    coll.objects.link(ob)
    return ob


def tint_material(mat, tint):
    """Multiply the base colour of an imported (glTF) material, e.g. to pull a dry scan towards a wet-summer green."""
    nt = mat.node_tree
    b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if b is None or not b.inputs['Base Color'].is_linked:
        return
    src = b.inputs['Base Color'].links[0].from_socket
    m = nt.nodes.new('ShaderNodeMixRGB'); m.blend_type = 'MULTIPLY'; m.inputs['Fac'].default_value = 1.0
    m.inputs['Color2'].default_value = (*tint, 1.0)
    nt.links.new(src, m.inputs['Color1']); nt.links.new(m.outputs['Color'], b.inputs['Base Color'])


# ------------------------------------------------------------------ procedural low-poly trees
def _ring(z, rad, n, rot=0.0):
    a = np.linspace(0, 2 * np.pi, n, endpoint=False) + rot
    return np.stack([rad * np.cos(a), rad * np.sin(a), np.full(n, z)], axis=1)


def _icosphere(sub=1):
    t = (1 + 5 ** 0.5) / 2
    v = [(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t),
         (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)]
    f = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6),
         (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    v = [np.array(p, dtype=np.float64) / np.linalg.norm(p) for p in v]
    for _ in range(sub):
        cache = {}; nf = []

        def mid(a, b):
            k = (min(a, b), max(a, b))
            if k not in cache:
                m = v[a] + v[b]; v.append(m / np.linalg.norm(m)); cache[k] = len(v) - 1
            return cache[k]
        for a, b, c in f:
            ab, bc, ca = mid(a, b), mid(b, c), mid(c, a)
            nf += [(a, ab, ca), (b, bc, ab), (c, ca, bc), (ab, bc, ca)]
        f = nf
    return np.array(v), f


def make_conifer(name, h, r, seed, coll, mats):
    rng = np.random.default_rng(seed)
    V = []; F = []; M = []

    def add(v, faces, mi):
        b = len(V); V.extend(v)
        for f in faces:
            F.append([b + i for i in f]); M.append(mi)
    seg = 6
    add(np.concatenate([_ring(0.0, 0.030 * h, seg), _ring(0.92 * h, 0.005 * h, seg)]),
        [(i, (i + 1) % seg, seg + (i + 1) % seg, seg + i) for i in range(seg)], 1)
    nl = int(rng.integers(8, 11))
    for k in range(nl):
        f = k / (nl - 1.0)
        z0 = h * (0.15 + 0.75 * f)
        rad = r * (1.0 - 0.84 * f) * rng.uniform(0.86, 1.12)
        nb = int(rng.integers(7, 10))
        a = np.linspace(0, 2 * np.pi, nb, endpoint=False) + rng.uniform(0, 6.283)
        rr = rad * np.where(np.arange(nb) % 2 == 0, 1.0, rng.uniform(0.55, 0.80, nb))
        zz = z0 - 0.11 * h * (1.0 - 0.7 * f) * rng.uniform(0.6, 1.2, nb)
        outer = np.stack([rr * np.cos(a), rr * np.sin(a), zz], axis=1)
        inner = np.stack([0.22 * rad * np.cos(a), 0.22 * rad * np.sin(a), np.full(nb, z0 + 0.13 * h * (1.0 - 0.6 * f))], axis=1)
        add(np.concatenate([outer, inner]),
            [(i, (i + 1) % nb, nb + (i + 1) % nb, nb + i) for i in range(nb)], 0)
    add(np.concatenate([_ring(0.18 * h, 0.30 * r, 6), _ring(0.97 * h, 0.02 * r, 6)]),
        [(i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i) for i in range(6)], 2)
    me = mesh_from_polys(name, np.array(V), F, M, smooth=False)
    for m in mats:
        me.materials.append(m)
    ob = bpy.data.objects.new(name, me); coll.objects.link(ob)
    return ob


def make_broadleaf(name, h, r, seed, coll, mats):
    rng = np.random.default_rng(seed)
    V = []; F = []; M = []

    def add(v, faces, mi):
        b = len(V); V.extend(v)
        for f in faces:
            F.append([b + i for i in f]); M.append(mi)
    seg = 6
    add(np.concatenate([_ring(0.0, 0.045 * h, seg), _ring(0.55 * h, 0.022 * h, seg, 0.2)]),
        [(i, (i + 1) % seg, seg + (i + 1) % seg, seg + i) for i in range(seg)], 1)
    iv, ifc = _icosphere(1)
    nb = int(rng.integers(6, 10))
    for k in range(nb):
        c = np.array([rng.normal(0, 0.42) * r, rng.normal(0, 0.42) * r, h * rng.uniform(0.56, 0.86)])
        rad = r * rng.uniform(0.42, 0.66)
        sc = np.array([rad * rng.uniform(0.9, 1.2), rad * rng.uniform(0.9, 1.2), rad * rng.uniform(0.70, 0.95)])
        v = iv * sc * (1.0 + rng.uniform(-0.10, 0.10, (len(iv), 1))) + c
        add(v, ifc, 0)
    me = mesh_from_polys(name, np.array(V), F, M, smooth=True)
    for m in mats:
        me.materials.append(m)
    ob = bpy.data.objects.new(name, me); coll.objects.link(ob)
    return ob


def make_leaf_mat(name, c1, c2, rough=0.62, transl=0.22):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = NT(m.node_tree)
    oi = nt.node('ShaderNodeObjectInfo')
    geo = nt.node('ShaderNodeNewGeometry')
    col = nt.mix(oi.outputs['Random'], c1, c2)
    up = nt.sepxyz(geo.outputs['Normal'])[2]
    col = nt.mix(nt.maprange(up, -0.6, 0.6, 0.55, 1.0), col, (0.0, 0.0, 0.0), 'MIX')
    b = nt.node('ShaderNodeBsdfPrincipled'); nt.link(col, b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    tr = nt.node('ShaderNodeBsdfTranslucent')
    nt.link(nt.mix(1.0, col, (1.6, 1.7, 1.0), 'MULTIPLY'), tr.inputs['Color'])
    ms = nt.node('ShaderNodeMixShader'); ms.inputs[0].default_value = transl
    nt.link(b.outputs[0], ms.inputs[1]); nt.link(tr.outputs[0], ms.inputs[2])
    out = nt.node('ShaderNodeOutputMaterial'); nt.link(ms.outputs[0], out.inputs['Surface'])
    return m


def make_flat_mat(name, col, rough=0.85):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs['Base Color'].default_value = (*col, 1.0); b.inputs['Roughness'].default_value = rough
    return m


# ------------------------------------------------------------------ instancing
def build_scatter(name, pts, scl, rot, var, coll, src_coll):
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(pts))
    me.vertices.foreach_set("co", np.asarray(pts, dtype=np.float32).ravel())
    for nm, typ, arr in (("scl", 'FLOAT', scl), ("rot", 'FLOAT', rot), ("var", 'INT', var)):
        a = me.attributes.new(nm, typ, 'POINT')
        a.data.foreach_set("value", np.asarray(arr, dtype=np.float32 if typ == 'FLOAT' else np.int32))
    me.update()
    ob = bpy.data.objects.new(name, me); coll.objects.link(ob)
    ng = bpy.data.node_groups.new(name + "_gn", 'GeometryNodeTree')
    ng.interface.new_socket(name="Geometry", in_out='INPUT', socket_type='NodeSocketGeometry')
    ng.interface.new_socket(name="Geometry", in_out='OUTPUT', socket_type='NodeSocketGeometry')
    nd = ng.nodes; lk = ng.links
    gin = nd.new('NodeGroupInput'); gout = nd.new('NodeGroupOutput')
    ci = nd.new('GeometryNodeCollectionInfo'); ci.transform_space = 'ORIGINAL'
    ci.inputs["Collection"].default_value = src_coll
    ci.inputs["Separate Children"].default_value = True
    ci.inputs["Reset Children"].default_value = True
    na_s = nd.new('GeometryNodeInputNamedAttribute'); na_s.data_type = 'FLOAT'; na_s.inputs["Name"].default_value = "scl"
    na_r = nd.new('GeometryNodeInputNamedAttribute'); na_r.data_type = 'FLOAT'; na_r.inputs["Name"].default_value = "rot"
    na_v = nd.new('GeometryNodeInputNamedAttribute'); na_v.data_type = 'INT'; na_v.inputs["Name"].default_value = "var"
    comb = nd.new('ShaderNodeCombineXYZ')
    lk.new(na_r.outputs["Attribute"], comb.inputs["Z"])
    iop = nd.new('GeometryNodeInstanceOnPoints')
    iop.inputs["Pick Instance"].default_value = True
    lk.new(gin.outputs[0], iop.inputs["Points"])
    lk.new(ci.outputs[0], iop.inputs["Instance"])
    lk.new(na_v.outputs["Attribute"], iop.inputs["Instance Index"])
    lk.new(comb.outputs[0], iop.inputs["Rotation"])
    lk.new(na_s.outputs["Attribute"], iop.inputs["Scale"])
    lk.new(iop.outputs["Instances"], gout.inputs[0])
    mod = ob.modifiers.new("scatter", 'NODES'); mod.node_group = ng
    return ob


def _kind_field(x, y, z, rng):
    """0 = broadleaf, 1 = conifer: conifers dominate the higher, steeper ground in stands."""
    n = 0.5 + 0.5 * np.sin(x / 173.0 + 1.3 * np.sin(y / 211.0)) * np.cos(y / 157.0 + 0.7 * np.sin(x / 191.0))
    return (n * 0.62 + rng.uniform(0, 1, x.size) * 0.38 + 0.16 * smoothstep(90.0, 240.0, z)) > 0.47


def _grid_points(spacing, rng, jitter=0.46):
    n = int(2 * HALF / spacing)
    g = (np.arange(n) + 0.5) * spacing - HALF
    X, Y = np.meshgrid(g, g)
    X = X.ravel() + rng.uniform(-jitter, jitter, X.size) * spacing
    Y = Y.ravel() + rng.uniform(-jitter, jitter, Y.size) * spacing
    return X, Y


def build(D, T, C_TRE, C_SRC, cam, TOWN, which="dusk", mode="preview"):
    t0 = time.time()
    rng = np.random.default_rng(424242)
    forest = D["forest"]; N = int(D["N"]); L = float(D["L"]); DX = L / (N - 1)
    src_near = new_coll("TreeSrcNear", C_SRC); src_far = new_coll("TreeSrcFar", C_SRC)

    firs = sorted([o for o in import_gltf(os.path.join(ASSETS, "models", "fir_sapling", "fir_sapling_1k.gltf")) if o.type == 'MESH'],
                  key=lambda o: o.name)
    heights = [17.0, 20.0, 14.0]
    for i, o in enumerate(firs[:3]):
        prep_variant(o, "tree_near_%02d" % i, heights[i % 3], src_near)
        for mat in o.data.materials:
            tint_material(mat, (0.50, 1.00, 0.45))
    n_fir = min(3, len(firs))

    leaf_c = [make_leaf_mat("LeafConifer", (0.030, 0.075, 0.026), (0.048, 0.110, 0.036), rough=0.55, transl=0.12),
              make_leaf_mat("LeafBroad", (0.060, 0.140, 0.030), (0.120, 0.220, 0.050), rough=0.60, transl=0.28)]
    bark = make_flat_mat("Bark", (0.060, 0.045, 0.035))
    core = make_flat_mat("CrownCore", (0.010, 0.022, 0.012))
    make_conifer("tree_far_00", 17.0, 3.6, 11, src_far, [leaf_c[0], bark, core])
    make_conifer("tree_far_01", 20.0, 3.3, 12, src_far, [leaf_c[0], bark, core])
    # broadleaf crowns have no affordable scanned source (the Poly Haven ones are 1-4 M triangles), so the
    # procedural ones are shared by the near and the far set
    b0 = make_broadleaf("tree_near_03", 14.0, 5.2, 13, src_far, [leaf_c[1], bark])
    b1 = make_broadleaf("tree_near_04", 12.0, 4.6, 14, src_far, [leaf_c[1], bark])
    src_near.objects.link(b0); src_near.objects.link(b1)
    near = sorted(src_near.objects, key=lambda o: o.name)
    print("near tree variants:", [(o.name, len(o.data.polygons)) for o in near])

    cam_p = np.array(cam.location)
    fwd = np.array(cam.rotation_euler.to_matrix() @ Vector((0.0, 0.0, -1.0)))
    view_az = math.atan2(fwd[1], fwd[0])
    is_map = (which == "map")

    slope = D["slope"]

    def _ix(x, y):
        return (np.clip(((x + HALF) / DX).astype(int), 0, N - 1), np.clip(((y + HALF) / DX).astype(int), 0, N - 1))

    def dens(x, y):
        ix, iy = _ix(x, y)
        f = forest[iy, ix]
        if is_map:
            return f
        # trees cling to the ledges of the cliff band: sparser and smaller than on the slopes
        return np.maximum(f, 0.40 * smoothstep(1.15, 1.70, slope[iy, ix]) * (T.height(x, y) > 2.0))

    def steep_scale(x, y):
        ix, iy = _ix(x, y)
        return 1.0 - 0.42 * smoothstep(1.05, 1.85, slope[iy, ix])

    if not is_map:
        X, Y = _grid_points(5.4, rng)
        d = dens(X, Y)
        az = np.arctan2(Y - cam_p[1], X - cam_p[0]); dist = np.hypot(X - cam_p[0], Y - cam_p[1])
        in_view = (np.abs(ang_diff(az, view_az)) < math.radians(35.0)) & (dist < 2250.0)
        near_keep = in_view & (rng.uniform(0, 1, X.size) < d * 0.96)
        gx = np.array([t["x"] for t in TOWN["trees"]]); gy = np.array([t["y"] for t in TOWN["trees"]])
        gk = np.array([t["kind"] == "conifer" for t in TOWN["trees"]])
        gs = np.array([t["s"] for t in TOWN["trees"]]) * np.where(np.array([t["kind"] == "shrub" for t in TOWN["trees"]]), 0.55, 1.0)
        Xn = np.concatenate([X[near_keep], gx]); Yn = np.concatenate([Y[near_keep], gy])
        Zn = T.height(Xn, Yn) - 0.25
        con = _kind_field(Xn, Yn, Zn, rng)
        con[len(Xn) - len(gx):] = gk
        var = np.where(con, rng.integers(0, n_fir, Xn.size), n_fir + rng.integers(0, 2, Xn.size))
        var[len(Xn) - len(gx):] = np.where(gk, rng.integers(0, n_fir, len(gx)), n_fir + rng.integers(0, 2, len(gx)))
        scl = np.where(con, rng.uniform(0.78, 1.22, Xn.size), rng.uniform(0.72, 1.18, Xn.size)) * steep_scale(Xn, Yn)
        scl[len(Xn) - len(gx):] = gs
        rot = rng.uniform(0, 2 * math.pi, Xn.size)
        rot[len(Xn) - len(gx):] = np.array([t["rot"] for t in TOWN["trees"]])
        build_scatter("ForestNear", np.stack([Xn, Yn, Zn], axis=1), scl, rot, var, C_TRE, src_near)
        n_near = len(Xn)
        Xf, Yf = _grid_points(7.5, rng)
        azf = np.arctan2(Yf - cam_p[1], Xf - cam_p[0]); distf = np.hypot(Xf - cam_p[0], Yf - cam_p[1])
        in_near = (np.abs(ang_diff(azf, view_az)) < math.radians(35.0)) & (distf < 2250.0)
        far_keep = (rng.uniform(0, 1, Xf.size) < dens(Xf, Yf) * 0.92) & (np.abs(ang_diff(azf, view_az)) < math.radians(62.0))                    & (distf < 4600.0) & ~in_near
        Xf = Xf[far_keep]; Yf = Yf[far_keep]; Zf = T.height(Xf, Yf) - 0.25
        conf = _kind_field(Xf, Yf, Zf, rng)
        varf = np.where(conf, rng.integers(0, 2, Xf.size), rng.integers(2, 4, Xf.size))
        sclf = np.where(conf, rng.uniform(0.78, 1.22, Xf.size), rng.uniform(0.75, 1.2, Xf.size)) * steep_scale(Xf, Yf)
        build_scatter("ForestFar", np.stack([Xf, Yf, Zf], axis=1), sclf, rng.uniform(0, 2 * math.pi, Xf.size), varf, C_TRE, src_far)
        n_far = len(Xf)
    else:
        Xf, Yf = _grid_points(8.0, rng)
        keep = rng.uniform(0, 1, Xf.size) < dens(Xf, Yf) * 0.95
        Xf = Xf[keep]; Yf = Yf[keep]; Zf = T.height(Xf, Yf) - 0.25
        conf = _kind_field(Xf, Yf, Zf, rng)
        varf = np.where(conf, rng.integers(0, 2, Xf.size), rng.integers(2, 4, Xf.size))
        sclf = np.where(conf, rng.uniform(0.85, 1.3, Xf.size), rng.uniform(0.8, 1.3, Xf.size)) * 1.15
        build_scatter("ForestFar", np.stack([Xf, Yf, Zf], axis=1), sclf, rng.uniform(0, 2 * math.pi, Xf.size), varf, C_TRE, src_far)
        n_near = 0; n_far = len(Xf)
    for lc in bpy.context.view_layer.layer_collection.children:
        if lc.collection == C_SRC:
            lc.exclude = True
    print("forest: %d scanned instances, %d procedural instances (%.1fs)" % (n_near, n_far, time.time() - t0))
