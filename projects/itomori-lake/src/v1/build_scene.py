#!/usr/bin/env python3
"""Itomori Lake — Blender 4.2 scene builder. Run: blender -b --factory-startup -noaudio -P build_scene.py -- [preview|final|buildonly] [dusk|day|both]"""
import bpy, numpy as np, os, sys, math, time, json
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.path.join(HERE, "work")
RENDERS = os.path.join(HERE, "renders"); os.makedirs(RENDERS, exist_ok=True)
T0 = time.time()
ARGV = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
MODE_ARG = ARGV[0] if len(ARGV) > 0 else "preview"
WHICH = ARGV[1] if len(ARGV) > 1 else "dusk"

# ------------------------------------------------------------------ data
D = np.load(os.path.join(WORK, "terrain.npz"))
Z = D["z"].astype(np.float32)
FOREST = D["forest"].astype(np.float32)
N = int(D["N"]); L = float(D["L"]); HALF = L / 2.0; dx = L / (N - 1)
META = json.load(open(os.path.join(WORK, "meta.json")))
RW_B = META["rw_base"]; TH_B = META["th_b"]; TH_SUN = META["th_sun"]
xs = np.linspace(-HALF, HALF, N, dtype=np.float32)

def sample_grid(arr, x, y):
    fx = (np.asarray(x, dtype=np.float64) + HALF) / L * (N - 1)
    fy = (np.asarray(y, dtype=np.float64) + HALF) / L * (N - 1)
    fx = np.clip(fx, 0, N - 1.001); fy = np.clip(fy, 0, N - 1.001)
    ix = fx.astype(int); iy = fy.astype(int); tx = fx - ix; ty = fy - iy
    a = arr[iy, ix]; b = arr[iy, ix + 1]; c = arr[iy + 1, ix]; d = arr[iy + 1, ix + 1]
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty

def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)

def angdiff(a, b):
    return (a - b + np.pi) % (2 * np.pi) - np.pi

def rw_of(th):
    return 620.0 * (1 + 0.058 * np.sin(2 * th + 0.7) + 0.036 * np.sin(3 * th - 1.1)
                    + 0.022 * np.sin(5 * th + 2.0) + 0.012 * np.sin(8 * th + 0.4))

def river_theta(R):
    R = np.asarray(R, dtype=np.float64)
    return (TH_B + 0.90 * smoothstep(RW_B + 300.0, RW_B + 1350.0, R)
            + 0.085 * np.sin((R - RW_B) / 150.0 + 0.6) + 0.030 * np.sin((R - RW_B) / 53.0))

# ------------------------------------------------------------------ reset
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
vl = scene.view_layers[0]

def new_coll(name):
    c = bpy.data.collections.new(name); scene.collection.children.link(c); return c

C_TER = new_coll("Terrain"); C_WAT = new_coll("Water"); C_TWN = new_coll("Town")
C_TRE = new_coll("TreeSrc"); C_SKY = new_coll("Sky"); C_CAM = new_coll("Cameras"); C_LGT = new_coll("Lights")

# ------------------------------------------------------------------ images
IMG = {}
for key, fn, cs in [("landuse", "landuse.png", "sRGB"), ("rough", "landuse_rough.png", "Non-Color"),
                    ("dusk", "sky_dusk.png", "sRGB"), ("day", "sky_day.png", "sRGB")]:
    im = bpy.data.images.load(os.path.join(WORK, fn), check_existing=True)
    im.colorspace_settings.name = cs
    IMG[key] = im

# ------------------------------------------------------------------ terrain mesh
def build_terrain():
    me = bpy.data.meshes.new("TerrainMesh")
    n = N * N
    co = np.empty((n, 3), dtype=np.float32)
    co[:, 0] = np.tile(xs, N); co[:, 1] = np.repeat(xs, N); co[:, 2] = Z.ravel()
    me.vertices.add(n); me.vertices.foreach_set("co", co.ravel())
    # scatter attribute (forest thinned by distance; camera-clearing handled in GN via attribute)
    Rv = np.sqrt(co[:, 0] ** 2 + co[:, 1] ** 2)
    scatter = FOREST.ravel() * (0.0030 + 0.0085 * smoothstep(1700.0, 900.0, Rv))
    # clear a small circle at camera spot (az 50deg, r 885)
    cx, cy = 885 * math.cos(math.radians(50)), 885 * math.sin(math.radians(50))
    dcam = np.hypot(co[:, 0] - cx, co[:, 1] - cy)
    scatter *= smoothstep(140.0, 300.0, dcam)
    at = me.attributes.new("forest", 'FLOAT', 'POINT'); at.data.foreach_set("value", scatter.astype(np.float32))
    # faces
    ix = np.arange(N - 1); iy = np.arange(N - 1)
    IX, IY = np.meshgrid(ix, iy)          # shape (N-1, N-1)
    v0 = (IY * N + IX).ravel(); v1 = v0 + 1; v2 = v0 + N + 1; v3 = v0 + N
    loops = np.stack([v0, v1, v2, v3], -1).astype(np.int32)
    nf = loops.shape[0]
    me.loops.add(nf * 4); me.loops.foreach_set("vertex_index", loops.ravel())
    me.polygons.add(nf)
    me.polygons.foreach_set("loop_start", np.arange(0, nf * 4, 4, dtype=np.int32))
    me.polygons.foreach_set("loop_total", np.full(nf, 4, dtype=np.int32))
    try:
        me.polygons.foreach_set("use_smooth", np.ones(nf, dtype=bool))
    except Exception as e:
        print("smooth set failed", e)
    me.update(calc_edges=True)
    uvl = me.uv_layers.new(name="UVMap")
    uvs = np.empty((nf * 4, 2), dtype=np.float32)
    lv = loops.ravel()
    uvs[:, 0] = (co[lv, 0] + HALF) / L; uvs[:, 1] = (co[lv, 1] + HALF) / L
    uvl.data.foreach_set("uv", uvs.ravel())
    ob = bpy.data.objects.new("Terrain", me); C_TER.objects.link(ob)
    return ob

# ------------------------------------------------------------------ materials
def new_mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    return m, m.node_tree, m.node_tree.nodes["Principled BSDF"]

def make_terrain_mat():
    mat, nt, bsdf = new_mat("TerrainMat")
    tex = nt.nodes.new("ShaderNodeTexImage"); tex.image = IMG["landuse"]
    rt = nt.nodes.new("ShaderNodeTexImage"); rt.image = IMG["rough"]
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(geo.outputs["Normal"], sep.inputs[0])
    mr = nt.nodes.new("ShaderNodeMapRange"); mr.clamp = True
    mr.inputs["From Min"].default_value = 0.40; mr.inputs["From Max"].default_value = 0.49
    mr.inputs["To Min"].default_value = 1.0; mr.inputs["To Max"].default_value = 0.0
    nt.links.new(sep.outputs["Z"], mr.inputs["Value"])
    nr = nt.nodes.new("ShaderNodeTexNoise"); nr.inputs["Scale"].default_value = 0.05; nr.inputs["Detail"].default_value = 6; nr.inputs["Roughness"].default_value = 0.6
    rc = nt.nodes.new("ShaderNodeValToRGB")
    rc.color_ramp.elements[0].color = (0.028, 0.025, 0.022, 1); rc.color_ramp.elements[1].color = (0.105, 0.094, 0.080, 1)
    nt.links.new(nr.outputs["Fac"], rc.inputs["Fac"])
    mixr = nt.nodes.new("ShaderNodeMixRGB"); mixr.blend_type = 'MIX'
    nt.links.new(mr.outputs["Result"], mixr.inputs["Fac"]); nt.links.new(tex.outputs["Color"], mixr.inputs["Color1"]); nt.links.new(rc.outputs["Color"], mixr.inputs["Color2"])
    nd = nt.nodes.new("ShaderNodeTexNoise"); nd.inputs["Scale"].default_value = 0.018; nd.inputs["Detail"].default_value = 4
    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].color = (0.84, 0.84, 0.84, 1); cr.color_ramp.elements[1].color = (1.14, 1.11, 1.05, 1)
    nt.links.new(nd.outputs["Fac"], cr.inputs["Fac"])
    mixd = nt.nodes.new("ShaderNodeMixRGB"); mixd.blend_type = 'MULTIPLY'; mixd.inputs["Fac"].default_value = 1.0
    nt.links.new(mixr.outputs["Color"], mixd.inputs["Color1"]); nt.links.new(cr.outputs["Color"], mixd.inputs["Color2"])
    nt.links.new(mixd.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(rt.outputs["Color"], bsdf.inputs["Roughness"])
    nb = nt.nodes.new("ShaderNodeTexNoise"); nb.inputs["Scale"].default_value = 0.30; nb.inputs["Detail"].default_value = 5; nb.inputs["Roughness"].default_value = 0.62
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.22; bump.inputs["Distance"].default_value = 0.5
    nt.links.new(nb.outputs["Fac"], bump.inputs["Height"]); nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    bsdf.inputs["Specular IOR Level"].default_value = 0.25
    return mat

def make_water_mat():
    mat, nt, bsdf = new_mat("WaterMat")
    at = nt.nodes.new("ShaderNodeAttribute"); at.attribute_name = "depth"
    dv = nt.nodes.new("ShaderNodeMath"); dv.operation = 'DIVIDE'; dv.inputs[1].default_value = 60.0; dv.use_clamp = True
    nt.links.new(at.outputs["Fac"], dv.inputs[0])
    cr = nt.nodes.new("ShaderNodeValToRGB"); cr.color_ramp.interpolation = 'EASE'
    stops = [(0.00, (0.32, 0.58, 0.60)), (0.03, (0.21, 0.49, 0.55)), (0.10, (0.095, 0.34, 0.45)),
             (0.30, (0.038, 0.18, 0.31)), (0.80, (0.013, 0.080, 0.165)), (1.0, (0.008, 0.050, 0.110))]
    els = cr.color_ramp.elements
    els[0].position = stops[0][0]; els[0].color = (*stops[0][1], 1)
    els[1].position = stops[-1][0]; els[1].color = (*stops[-1][1], 1)
    for pos, col in stops[1:-1]:
        e = els.new(pos); e.color = (*col, 1)
    nt.links.new(dv.outputs[0], cr.inputs["Fac"])
    nt.links.new(cr.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.042
    bsdf.inputs["IOR"].default_value = 1.333
    bsdf.inputs["Specular IOR Level"].default_value = 0.55
    n1 = nt.nodes.new("ShaderNodeTexNoise"); n1.inputs["Scale"].default_value = 0.90; n1.inputs["Detail"].default_value = 3.0; n1.inputs["Roughness"].default_value = 0.55
    n2 = nt.nodes.new("ShaderNodeTexNoise"); n2.inputs["Scale"].default_value = 0.05; n2.inputs["Detail"].default_value = 2.0
    mixn = nt.nodes.new("ShaderNodeMixRGB"); mixn.blend_type = 'ADD'; mixn.inputs["Fac"].default_value = 0.22
    nt.links.new(n1.outputs["Fac"], mixn.inputs["Color1"]); nt.links.new(n2.outputs["Fac"], mixn.inputs["Color2"])
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.065; bump.inputs["Distance"].default_value = 0.25
    nt.links.new(mixn.outputs["Color"], bump.inputs["Height"]); nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat

def make_simple_mat(name, color, rough=0.8, emission=None, estr=0.0, spec=0.3):
    mat, nt, bsdf = new_mat(name)
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Specular IOR Level"].default_value = spec
    if emission is not None:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1)
        bsdf.inputs["Emission Strength"].default_value = estr
    return mat

def make_foliage_mat():
    mat, nt, bsdf = new_mat("FoliageMat")
    oi = nt.nodes.new("ShaderNodeObjectInfo")
    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].color = (0.075, 0.140, 0.045, 1)
    cr.color_ramp.elements[1].color = (0.200, 0.300, 0.080, 1)
    nt.links.new(oi.outputs["Random"], cr.inputs["Fac"])
    nt.links.new(cr.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.80
    bsdf.inputs["Specular IOR Level"].default_value = 0.18
    return mat

MAT_TER = make_terrain_mat()
MAT_WAT = make_water_mat()
MAT_FOL = make_foliage_mat()
MAT_BARK = make_simple_mat("BarkMat", (0.085, 0.06, 0.04), 0.9)

HAZE_MATS = []
def add_haze(mat):
    """Insert distance-based aerial perspective (Camera Data View Distance) before Base Color."""
    nt = mat.node_tree
    bsdf = None
    for n in nt.nodes:
        if n.type == 'BSDF_PRINCIPLED': bsdf = n; break
    if bsdf is None: return
    inp = bsdf.inputs["Base Color"]
    if inp.is_linked:
        src = inp.links[0].from_socket
    else:
        col = tuple(inp.default_value)
        rgb = nt.nodes.new("ShaderNodeRGB"); rgb.outputs[0].default_value = col
        src = rgb.outputs[0]
    cd = nt.nodes.new("ShaderNodeCameraData")
    mr = nt.nodes.new("ShaderNodeMapRange"); mr.clamp = True; mr.name = "HAZE_RANGE"
    mix = nt.nodes.new("ShaderNodeMixRGB"); mix.blend_type = 'MIX'
    hc = nt.nodes.new("ShaderNodeRGB"); hc.name = "HAZE_COL"
    nt.links.new(cd.outputs["View Distance"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], mix.inputs["Fac"])
    nt.links.new(src, mix.inputs["Color1"])
    nt.links.new(hc.outputs[0], mix.inputs["Color2"])
    nt.links.new(mix.outputs["Color"], inp)
    HAZE_MATS.append(mat)

# ------------------------------------------------------------------ terrain object
terrain = build_terrain()
terrain.data.materials.append(MAT_TER)
print("[%.1fs] terrain built" % (time.time() - T0))

# ------------------------------------------------------------------ water
def build_water():
    n = 300
    xs2 = np.linspace(-940, 940, n, dtype=np.float32)
    X, Y = np.meshgrid(xs2, xs2)
    zt = sample_grid(Z, X, Y).astype(np.float32)
    depth = np.clip(-zt, 0, None)
    keep = np.zeros((n - 1, n - 1), dtype=bool)
    dq = np.maximum(np.maximum(depth[:-1, :-1], depth[:-1, 1:]), np.maximum(depth[1:, :-1], depth[1:, 1:]))
    keep = dq > 0.04
    IX, IY = np.meshgrid(np.arange(n - 1), np.arange(n - 1))
    v0 = (IY * n + IX)[keep]; v1 = v0 + 1; v2 = v0 + n + 1; v3 = v0 + n
    used = np.unique(np.concatenate([v0, v1, v2, v3]))
    remap = -np.ones(n * n, dtype=np.int64); remap[used] = np.arange(len(used))
    co = np.stack([X.ravel()[used], Y.ravel()[used], np.zeros(len(used), dtype=np.float32)], -1).astype(np.float32)
    loops = np.stack([remap[v0], remap[v1], remap[v2], remap[v3]], -1).astype(np.int32)
    nf = loops.shape[0]
    me = bpy.data.meshes.new("LakeMesh")
    me.vertices.add(len(used)); me.vertices.foreach_set("co", co.ravel())
    at = me.attributes.new("depth", 'FLOAT', 'POINT'); at.data.foreach_set("value", depth.ravel()[used].astype(np.float32))
    me.loops.add(nf * 4); me.loops.foreach_set("vertex_index", loops.ravel())
    me.polygons.add(nf)
    me.polygons.foreach_set("loop_start", np.arange(0, nf * 4, 4, dtype=np.int32))
    me.polygons.foreach_set("loop_total", np.full(nf, 4, dtype=np.int32))
    try: me.polygons.foreach_set("use_smooth", np.ones(nf, dtype=bool))
    except Exception: pass
    me.update(calc_edges=True)
    ob = bpy.data.objects.new("ItomoriLake", me); C_WAT.objects.link(ob); ob.data.materials.append(MAT_WAT)
    print("water verts", len(used), "quads", nf)

    # river ribbon
    Rs = np.arange(RW_B + 235.0, 3020.0, 10.0)
    th = river_theta(Rs)
    cxr = Rs * np.cos(th); cyr = Rs * np.sin(th)
    zr = (13.2 - np.clip(Rs - (RW_B + 200.0), 0, None) * 0.0042 - 1.45).astype(np.float32)
    w = np.where(Rs < RW_B + 600, 9.0, 11.0).astype(np.float32)
    # perpendicular
    tx = np.gradient(cxr); ty = np.gradient(cyr); tl = np.hypot(tx, ty) + 1e-6
    px = -ty / tl * w; py = tx / tl * w
    V = np.empty((len(Rs) * 2, 3), dtype=np.float32)
    V[0::2, 0] = cxr + px; V[0::2, 1] = cyr + py; V[0::2, 2] = zr
    V[1::2, 0] = cxr - px; V[1::2, 1] = cyr - py; V[1::2, 2] = zr
    m = len(Rs) - 1
    q = np.stack([np.arange(m) * 2, np.arange(m) * 2 + 2, np.arange(m) * 2 + 3, np.arange(m) * 2 + 1], -1).astype(np.int32)
    mer = bpy.data.meshes.new("RiverMesh")
    mer.vertices.add(len(Rs) * 2); mer.vertices.foreach_set("co", V.ravel())
    atr = mer.attributes.new("depth", 'FLOAT', 'POINT'); atr.data.foreach_set("value", np.full(len(Rs) * 2, 2.0, dtype=np.float32))
    mer.loops.add(m * 4); mer.loops.foreach_set("vertex_index", q.ravel())
    mer.polygons.add(m); mer.polygons.foreach_set("loop_start", np.arange(0, m * 4, 4, dtype=np.int32))
    mer.polygons.foreach_set("loop_total", np.full(m, 4, dtype=np.int32))
    mer.update(calc_edges=True)
    obr = bpy.data.objects.new("River", mer); C_WAT.objects.link(obr); obr.data.materials.append(MAT_WAT)

build_water()
print("[%.1fs] water built" % (time.time() - T0))

# ------------------------------------------------------------------ trees (source meshes)
def add_cyl(gb, x, y, z0, z1, r0, r1, seg, mi):
    base = len(gb["v"])
    for k in range(seg):
        a = 2 * math.pi * k / seg
        gb["v"].append((x + r0 * math.cos(a), y + r0 * math.sin(a), z0))
    for k in range(seg):
        a = 2 * math.pi * k / seg
        gb["v"].append((x + r1 * math.cos(a), y + r1 * math.sin(a), z1))
    for k in range(seg):
        k2 = (k + 1) % seg
        gb["f"].append((base + k, base + k2, base + seg + k2, base + seg + k)); gb["m"].append(mi)

def add_cone(gb, x, y, z0, z1, r, seg, mi, rng=None, jit=0.0):
    base = len(gb["v"])
    for k in range(seg):
        a = 2 * math.pi * k / seg + 0.35
        rr = r * (1 + (rng.uniform(-jit, jit) if rng is not None else 0))
        gb["v"].append((x + rr * math.cos(a), y + rr * math.sin(a), z0 + (rng.uniform(-jit, jit) * 0.6 if rng is not None else 0)))
    gb["v"].append((x, y, z1))
    for k in range(seg):
        k2 = (k + 1) % seg
        gb["f"].append((base + k, base + k2, base + seg)); gb["m"].append(mi)

def add_sphere(gb, cx, cy, cz, r, lon, lat, mi, rng=None, jit=0.0):
    base = len(gb["v"])
    for i in range(lat + 1):
        phi = math.pi * i / lat
        for j in range(lon):
            th = 2 * math.pi * j / lon
            rr = r * (1 + (rng.uniform(-jit, jit) if rng is not None else 0))
            gb["v"].append((cx + rr * math.sin(phi) * math.cos(th), cy + rr * math.sin(phi) * math.sin(th), cz + rr * math.cos(phi)))
    for i in range(lat):
        for j in range(lon):
            j2 = (j + 1) % lon
            a = base + i * lon + j; b = base + i * lon + j2; c = base + (i + 1) * lon + j2; d = base + (i + 1) * lon + j
            gb["f"].append((a, b, c, d)); gb["m"].append(mi)

def make_tree_obj(name, kind, seed, height=14.0, base_r=2.6):
    rng = np.random.default_rng(seed)
    gb = {"v": [], "f": [], "m": []}
    if kind == "conifer":
        tr = 0.42 * height / 14.0
        add_cyl(gb, 0, 0, -0.5, height * 0.24, tr, tr * 0.7, 7, 0)
        tiers = 5
        for i in range(tiers):
            f = i / (tiers - 1)
            z0 = height * (0.16 + 0.62 * f)
            r = base_r * (1.0 - 0.62 * f) * (1 + rng.uniform(-0.08, 0.08))
            add_cone(gb, 0, 0, z0, min(height, z0 + height * 0.30), r, 9, 1, rng, 0.07)
    else:  # broadleaf
        add_cyl(gb, 0, 0, -0.5, height * 0.34, 0.36, 0.24, 7, 0)
        blobs = [(0, 0, height * 0.62, height * 0.27), (height * 0.13, height * 0.04, height * 0.55, height * 0.20),
                 (-height * 0.12, -height * 0.05, height * 0.57, height * 0.21), (0.02 * height, -0.03 * height, height * 0.78, height * 0.18)]
        for (bx, by, bz, br) in blobs:
            add_sphere(gb, bx, by, bz, br, 8, 5, 1, rng, 0.09)
    me = bpy.data.meshes.new(name + "Mesh")
    me.from_pydata(gb["v"], [], gb["f"])
    me.update()
    for p, mi in zip(me.polygons, gb["m"]):
        p.material_index = mi
        p.use_smooth = True
    me.materials.append(MAT_BARK); me.materials.append(MAT_FOL)
    ob = bpy.data.objects.new(name, me)
    ob.location = (0, 0, -800.0)
    C_TRE.objects.link(ob)
    return ob

trees = [make_tree_obj("CedarA", "conifer", 1, 15.5, 2.7), make_tree_obj("CedarB", "conifer", 2, 11.5, 2.3),
         make_tree_obj("BroadA", "broadleaf", 3, 12.5), make_tree_obj("CedarC", "conifer", 4, 8.5, 1.9)]

# ------------------------------------------------------------------ geometry nodes scatter
def build_scatter(ob, coll):
    ng = bpy.data.node_groups.new("TreeScatter", 'GeometryNodeTree')
    ng.interface.new_socket(name="Geometry", in_out='INPUT', socket_type='NodeSocketGeometry')
    ng.interface.new_socket(name="Geometry", in_out='OUTPUT', socket_type='NodeSocketGeometry')
    nd = ng.nodes; lk = ng.links
    gin = nd.new('NodeGroupInput'); gout = nd.new('NodeGroupOutput')
    na = nd.new('GeometryNodeInputNamedAttribute'); na.data_type = 'FLOAT'; na.inputs["Name"].default_value = "forest"
    dist = nd.new('GeometryNodeDistributePointsOnFaces')
    dens = dist.inputs.get("Density") or dist.inputs.get("Density Factor")
    lk.new(na.outputs["Attribute"], dens)
    dist.inputs["Seed"].default_value = 7
    ci = nd.new('GeometryNodeCollectionInfo'); ci.transform_space = 'ORIGINAL'
    ci.inputs["Collection"].default_value = coll
    ci.inputs["Separate Children"].default_value = True
    ci.inputs["Reset Children"].default_value = True
    ri = nd.new('FunctionNodeRandomValue'); ri.data_type = 'INT'
    en = [s for s in ri.inputs if s.enabled]
    en[0].default_value = 0; en[1].default_value = len(coll.objects) - 1
    rf = nd.new('FunctionNodeRandomValue'); rf.data_type = 'FLOAT'
    enf = [s for s in rf.inputs if s.enabled]
    enf[0].default_value = 0.0; enf[1].default_value = 6.28318
    rs = nd.new('FunctionNodeRandomValue'); rs.data_type = 'FLOAT'
    ens = [s for s in rs.inputs if s.enabled]
    ens[0].default_value = 0.78; ens[1].default_value = 1.32
    if len(ens) > 2 and ens[2].type in ('INT', 'VALUE'):
        try: ens[2].default_value = 11
        except Exception: pass
    comb = nd.new('ShaderNodeCombineXYZ')
    lk.new([s for s in rf.outputs if s.enabled][0], comb.inputs["Z"])
    iop = nd.new('GeometryNodeInstanceOnPoints')
    iop.inputs["Pick Instance"].default_value = True
    lk.new(dist.outputs["Points"], iop.inputs["Points"])
    lk.new(ci.outputs[0], iop.inputs["Instance"])
    lk.new([s for s in ri.outputs if s.enabled][0], iop.inputs["Instance Index"])
    lk.new(comb.outputs[0], iop.inputs["Rotation"])
    lk.new([s for s in rs.outputs if s.enabled][0], iop.inputs["Scale"])
    lk.new(gin.outputs[0], dist.inputs["Mesh"])
    join = nd.new('GeometryNodeJoinGeometry')
    lk.new(gin.outputs[0], join.inputs[0])
    lk.new(iop.outputs["Instances"], join.inputs[0])
    lk.new(join.outputs[0], gout.inputs[0])
    mod = ob.modifiers.new("TreeScatter", 'NODES'); mod.node_group = ng
    return mod

build_scatter(terrain, C_TRE)
print("[%.1fs] scatter modifier added" % (time.time() - T0))

# ------------------------------------------------------------------ town / buildings
MAT_TOWN = [
    make_simple_mat("WallCream", (0.62, 0.56, 0.44), 0.85),
    make_simple_mat("WallGrey", (0.44, 0.43, 0.41), 0.85),
    make_simple_mat("WallWood", (0.22, 0.15, 0.10), 0.85),
    make_simple_mat("RoofSlate", (0.075, 0.095, 0.115), 0.55),
    make_simple_mat("RoofBrown", (0.20, 0.11, 0.075), 0.6),
    make_simple_mat("RoofGrey", (0.17, 0.175, 0.19), 0.5),
    make_simple_mat("WinLit", (0.6, 0.35, 0.15), 0.4, emission=(1.0, 0.55, 0.24), estr=9.0),
    make_simple_mat("WinDark", (0.02, 0.025, 0.03), 0.15, spec=0.6),
    make_simple_mat("ToriiRed", (0.52, 0.075, 0.04), 0.55),
    make_simple_mat("ShrineWood", (0.16, 0.10, 0.06), 0.8),
]
for _m in [MAT_TER, MAT_WAT, MAT_FOL, MAT_BARK] + MAT_TOWN[:6] + MAT_TOWN[8:10]:
    add_haze(_m)

class GB:
    def __init__(self):
        self.v = []; self.f = []; self.m = []
    def quad(self, pts, mi):
        b = len(self.v); self.v.extend(pts); self.f.append((b, b + 1, b + 2, b + 3)); self.m.append(mi)
    def tri(self, pts, mi):
        b = len(self.v); self.v.extend(pts); self.f.append((b, b + 1, b + 2)); self.m.append(mi)
    def box(self, cx, cy, yaw, w, d, z0, z1, mi_side, mi_top=None, mi_bot=None):
        c, s = math.cos(yaw), math.sin(yaw)
        hw, hd = w / 2, d / 2
        def P(x, y, z): return (cx + x * c - y * s, cy + x * s + y * c, z)
        a = P(-hw, -hd, z0); b = P(hw, -hd, z0); cc = P(hw, hd, z0); dd = P(-hw, hd, z0)
        e = P(-hw, -hd, z1); f = P(hw, -hd, z1); g = P(hw, hd, z1); h = P(-hw, hd, z1)
        self.quad([e, f, g, h], mi_top if mi_top is not None else mi_side)
        self.quad([dd, cc, g, h], mi_side)   # +y
        self.quad([a, b, f, e], mi_side)     # -y
        self.quad([b, cc, g, f], mi_side)    # +x
        self.quad([a, dd, h, e], mi_side)    # -x
        if mi_bot is not None: self.quad([a, b, cc, dd], mi_bot)
    def house(self, cx, cy, yaw, w, d, wall_h, roof_h, wall_mi, roof_mi, win_seed=None, gz=0.0):
        c, s = math.cos(yaw), math.sin(yaw)
        def P(x, y, z): return (cx + x * c - y * s, cy + x * s + y * c, z)
        z0 = gz - 2.5; z1 = gz + wall_h
        hw, hd = w / 2, d / 2
        a = P(-hw, -hd, z0); b = P(hw, -hd, z0); cc2 = P(hw, hd, z0); dd = P(-hw, hd, z0)
        e = P(-hw, -hd, z1); f = P(hw, -hd, z1); g = P(hw, hd, z1); h = P(-hw, hd, z1)
        self.quad([dd, cc2, g, h], wall_mi); self.quad([a, b, f, e], wall_mi)
        self.quad([b, cc2, g, f], wall_mi); self.quad([a, dd, h, e], wall_mi)
        ov = 0.55; zz = z1 + 0.12
        A = P(-hw - ov, -hd - ov, zz); B = P(hw + ov, -hd - ov, zz); Cc = P(hw + ov, hd + ov, zz); Dd = P(-hw - ov, hd + ov, zz)
        R0 = P(-hw - ov, 0, z1 + roof_h + 0.12); R1 = P(hw + ov, 0, z1 + roof_h + 0.12)
        self.quad([A, B, R1, R0], roof_mi); self.quad([Cc, Dd, R0, R1], roof_mi)
        self.tri([B, Cc, R1], wall_mi); self.tri([Dd, A, R0], wall_mi)
        if win_seed is not None:
            rng = np.random.default_rng(win_seed)
            nwin = max(1, int(w // 3.2))
            for k in range(nwin):
                if rng.uniform() < 0.75:
                    xc = -hw + (k + 0.5) * w / nwin
                    wz = z1 - 1.15; ww = 0.85; wh = 0.55
                    mi = 6 if rng.uniform() < 0.72 else 7
                    self.quad([P(xc - ww, -hd - 0.03, wz - wh), P(xc + ww, -hd - 0.03, wz - wh),
                               P(xc + ww, -hd - 0.03, wz + wh), P(xc - ww, -hd - 0.03, wz + wh)], mi)

def build_town():
    gb = GB(); rng = np.random.default_rng(2025)
    placed = []
    # grid in polar (ds, R-Rw)
    for ds in np.arange(0.055, 0.50, 0.043):
        for dR in np.arange(48.0, 480.0, 31.0):
            dss = ds + rng.uniform(-0.012, 0.012)
            dRR = dR + rng.uniform(-8, 8)
            th = TH_B + dss
            rwv = float(rw_of(th)); R = rwv + dRR
            x = R * math.cos(th); y = R * math.sin(th)
            azd = abs(th - TH_B)
            # river clearance
            dperp = abs(float(angdiff(th, river_theta(R)))) * R
            if dperp < 27.0: continue
            zc = float(sample_grid(Z, x, y))
            if zc < 3.0 or zc > 48.0: continue
            # local slope
            gx = (float(sample_grid(Z, x + 6, y)) - float(sample_grid(Z, x - 6, y))) / 12.0
            gy = (float(sample_grid(Z, x, y + 6)) - float(sample_grid(Z, x, y - 6))) / 12.0
            if math.hypot(gx, gy) > 0.30: continue
            if rng.uniform() > 0.80: continue
            # spacing check
            ok = True
            for (px, py) in placed:
                if (px - x) ** 2 + (py - y) ** 2 < 17.0 ** 2: ok = False; break
            if not ok: continue
            placed.append((x, y))
            w = float(rng.uniform(9.5, 15.0)); d = float(rng.uniform(6.2, 9.2))
            wh = float(rng.uniform(3.0, 5.0)); rh = float(rng.uniform(1.8, 2.8))
            yaw = (th + math.pi / 2) + rng.uniform(-0.30, 0.30)
            wall_mi = int(rng.choice([0, 0, 0, 1, 1, 2])); roof_mi = int(rng.choice([3, 3, 4, 4, 5]))
            gb.house(x, y, yaw, w, d, wh, rh, wall_mi, roof_mi, win_seed=int(rng.integers(1 << 30)), gz=zc)
    # school (big, 2 floors) near the outer arc
    th_s = TH_B + 0.27; R_s = float(rw_of(th_s)) + 425.0
    xs_, ys_ = R_s * math.cos(th_s), R_s * math.sin(th_s)
    zs = float(sample_grid(Z, xs_, ys_))
    gb.house(xs_, ys_, th_s + math.pi / 2, 40.0, 16.0, 8.6, 2.6, 0, 3, win_seed=77, gz=zs)
    # a few warehouses near river
    for k in range(5):
        th = TH_B + 0.10 + k * 0.05
        R = float(rw_of(th)) + 150.0 + (k % 2) * 40
        x, y = R * math.cos(th), R * math.sin(th)
        if abs(float(angdiff(th, river_theta(R)))) * R < 30: continue
        zc = float(sample_grid(Z, x, y))
        gb.house(x, y, th + math.pi / 2, 18, 10, 4.2, 1.6, 1, 5, None, gz=zc)

    me = bpy.data.meshes.new("TownMesh")
    me.from_pydata(gb.v, [], gb.f); me.update()
    for p, mi in zip(me.polygons, gb.m): p.material_index = mi
    for m in MAT_TOWN: me.materials.append(m)
    ob = bpy.data.objects.new("ItomoriTown", me); C_TWN.objects.link(ob)
    print("town houses placed:", len(placed))

def build_shrine():
    gb = GB()
    # torii standing in the shallows in front of the town
    th = TH_B - 0.10; rwv = float(rw_of(th)); R = rwv - 24.0
    tx, ty = R * math.cos(th), R * math.sin(th)
    yaw = th + math.pi / 2
    c, s = math.cos(yaw), math.sin(yaw)
    def P(x, y, z): return (tx + x * c - y * s, ty + x * s + y * c, z)
    # pillars
    for sx in (-2.6, 2.6):
        p = P(sx, 0, 0)
        gb.box(p[0], p[1], yaw, 0.55, 0.55, -1.0, 5.6, 8)
    # kasagi (top beam) + shimaki
    p = P(0, 0, 0)
    gb.box(p[0], p[1], yaw, 8.6, 0.55, 5.55, 6.05, 8)
    gb.box(p[0], p[1], yaw, 7.4, 0.42, 4.75, 5.15, 8)
    gb.box(p[0], p[1], yaw, 0.45, 0.4, 5.15, 5.55, 8)  # centre strut
    # small shrine honden on the shelf edge
    th2 = TH_B + 0.42; R2 = float(rw_of(th2)) + 470.0
    sx2, sy2 = R2 * math.cos(th2), R2 * math.sin(th2)
    z2 = float(sample_grid(Z, sx2, sy2))
    gb.house(sx2, sy2, th2 + math.pi / 2, 7.5, 6.0, 3.6, 2.4, 9, 4, None, gz=z2)
    me = bpy.data.meshes.new("ShrineMesh")
    me.from_pydata(gb.v, [], gb.f); me.update()
    for p_, mi in zip(me.polygons, gb.m): p_.material_index = mi
    for m in MAT_TOWN: me.materials.append(m)
    ob = bpy.data.objects.new("MiyamizuShrine", me); C_TWN.objects.link(ob)

build_town()
build_shrine()
print("[%.1fs] town built" % (time.time() - T0))

# ------------------------------------------------------------------ sky dome
def build_sky_dome():
    n_az, n_el = 180, 56
    az = np.linspace(0, 2 * math.pi, n_az + 1, dtype=np.float32)
    el = np.radians(np.linspace(-30.0, 90.0, n_el + 1, dtype=np.float32))
    AZ, EL = np.meshgrid(az, el)
    r = 18000.0
    co = np.stack([r * np.cos(EL) * np.cos(AZ), r * np.cos(EL) * np.sin(AZ), r * np.sin(EL)], -1).reshape(-1, 3).astype(np.float32)
    nv = (n_el + 1) * (n_az + 1)
    ix = np.arange(n_az); iy = np.arange(n_el); IX, IY = np.meshgrid(ix, iy)
    v0 = (IY * (n_az + 1) + IX).ravel(); v1 = v0 + 1; v2 = v0 + (n_az + 1) + 1; v3 = v0 + (n_az + 1)
    loops = np.stack([v0, v1, v2, v3], -1).astype(np.int32); nf = loops.shape[0]
    me = bpy.data.meshes.new("SkyDomeMesh")
    me.vertices.add(nv); me.vertices.foreach_set("co", co.ravel())
    me.loops.add(nf * 4); me.loops.foreach_set("vertex_index", loops.ravel())
    me.polygons.add(nf); me.polygons.foreach_set("loop_start", np.arange(0, nf * 4, 4, dtype=np.int32))
    me.polygons.foreach_set("loop_total", np.full(nf, 4, dtype=np.int32))
    try: me.polygons.foreach_set("use_smooth", np.ones(nf, dtype=bool))
    except Exception: pass
    me.update(calc_edges=True)
    uvl = me.uv_layers.new(name="UVMap")
    # image u=0 corresponds to az=-180deg  ->  u = (az + pi)/(2*pi), az in [0, 2pi] gives u in [0.5, 1.5] (repeat wraps)
    u_v = ((AZ.ravel() + math.pi) / (2 * math.pi)).astype(np.float32)
    v_v = ((EL.ravel() + math.pi / 2) / math.pi).astype(np.float32)
    li = loops.ravel()
    uvs = np.stack([u_v[li], v_v[li]], -1).astype(np.float32)
    uvl.data.foreach_set("uv", uvs.ravel())
    mat = bpy.data.materials.new("SkyPlateMat"); mat.use_nodes = True
    nt = mat.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial"); em = nt.nodes.new("ShaderNodeEmission")
    tex = nt.nodes.new("ShaderNodeTexImage"); tex.image = IMG["dusk"]; tex.interpolation = 'Linear'
    nt.links.new(tex.outputs["Color"], em.inputs["Color"]); em.inputs["Strength"].default_value = 1.0
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    me.materials.append(mat)
    ob = bpy.data.objects.new("SkyDome", me); C_SKY.objects.link(ob)
    ob.visible_shadow = False   # sun lamp light must pass through the dome
    return ob, tex, em

sky_dome, dome_tex, dome_em = build_sky_dome()

# ------------------------------------------------------------------ distant mountain ring
def build_ring():
    az = np.linspace(0, 2 * math.pi, 241, dtype=np.float32)
    rr = np.array([2650, 3000, 3400, 3900, 4500, 5200, 6000, 6900, 7900, 9000, 10200, 11500, 13000], dtype=np.float32)
    AZ, RR = np.meshgrid(az, rr)
    X = RR * np.cos(AZ); Y = RR * np.sin(AZ)
    # pseudo noise from sin combos (cheap, no scipy in blender np needed)
    def rid(x, y, s, ph):
        a = np.sin(x / s + ph) * np.cos(y / (s * 0.83) + ph * 1.7)
        b = np.sin(x / (s * 0.47) + y / (s * 0.61) + ph * 2.3)
        return np.abs(a * 0.62 + b * 0.38)
    env = smoothstep(2900.0, 6800.0, RR) * (0.8 + 0.2 * smoothstep(9500.0, 13000.0, RR))
    rid1 = rid(X, Y, 2100.0, 1.3); rid2 = rid(X, Y, 880.0, 4.1); rid3 = rid(X + Y * 0.6, Y, 330.0, 0.7)
    h = -70.0 + env * (620.0 * rid1 ** 1.3 + 230.0 * rid2 ** 1.6 + 55.0 * rid3) - 40.0 * (1 - smoothstep(2700, 3400, RR))
    co = np.stack([X, Y, h], -1).reshape(-1, 3).astype(np.float32)
    n_az, n_r = len(az), len(rr)
    IX, IY = np.meshgrid(np.arange(n_az - 1), np.arange(n_r - 1))
    v0 = (IY * n_az + IX).ravel(); v1 = v0 + 1; v2 = v0 + n_az + 1; v3 = v0 + n_az
    loops = np.stack([v0, v1, v2, v3], -1).astype(np.int32); nf = loops.shape[0]
    me = bpy.data.meshes.new("FarRangeMesh")
    me.vertices.add(n_az * n_r); me.vertices.foreach_set("co", co.ravel())
    me.loops.add(nf * 4); me.loops.foreach_set("vertex_index", loops.ravel())
    me.polygons.add(nf); me.polygons.foreach_set("loop_start", np.arange(0, nf * 4, 4, dtype=np.int32))
    me.polygons.foreach_set("loop_total", np.full(nf, 4, dtype=np.int32))
    try: me.polygons.foreach_set("use_smooth", np.ones(nf, dtype=bool))
    except Exception: pass
    me.update(calc_edges=True)
    mat = make_simple_mat("FarRangeMat", (0.045, 0.065, 0.075), 1.0, spec=0.05)
    add_haze(mat)
    me.materials.append(mat)
    ob = bpy.data.objects.new("FarRange", me); C_TER.objects.link(ob)
    return ob

build_ring()
print("[%.1fs] sky + far range built" % (time.time() - T0))

# ------------------------------------------------------------------ camera & lights
def add_camera(name, pos, target, lens=27.0):
    cd = bpy.data.cameras.new(name); cd.lens = lens; cd.sensor_width = 36.0
    cd.clip_start = 1.0; cd.clip_end = 60000.0
    ob = bpy.data.objects.new(name, cd); C_CAM.objects.link(ob)
    ob.location = pos
    d = Vector(target) - Vector(pos)
    ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    return ob

CAM_AZ = 50.0; CAM_R = 885.0
camx, camy = CAM_R * math.cos(math.radians(CAM_AZ)), CAM_R * math.sin(math.radians(CAM_AZ))
camz = float(sample_grid(Z, camx, camy)) + 76.0
TGT_AZ = 229.0
tx_ = camx + 1250.0 * math.cos(math.radians(TGT_AZ))
ty_ = camy + 1250.0 * math.sin(math.radians(TGT_AZ))
tz_ = camz - 155.0
cam_hero = add_camera("CamHero", (camx, camy, camz), (tx_, ty_, tz_), lens=27.0)
cam_top = add_camera("CamTop", (0.0, -40.0, 6500.0), (0.0, -40.0, 0.0), lens=50.0)
cam_top.data.type = 'ORTHO'; cam_top.data.ortho_scale = 4300.0
cam_top.rotation_euler = (0.0, 0.0, 0.0)
scene.camera = cam_hero
print("camera pos", camx, camy, camz)

def add_sun():
    ld = bpy.data.lights.new("Sun", 'SUN'); ld.angle = math.radians(1.2)
    ob = bpy.data.objects.new("Sun", ld); C_LGT.objects.link(ob); return ob

sun = add_sun()

def set_sun(az_deg, el_deg, energy, color):
    a, e = math.radians(az_deg), math.radians(el_deg)
    s = Vector((math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), math.sin(e)))
    sun.rotation_euler = s.to_track_quat('Z', 'Y').to_euler()
    sun.data.energy = energy
    sun.data.color = color

# ------------------------------------------------------------------ world / render / compositor
world = bpy.data.worlds.new("World"); scene.world = world; world.use_nodes = True
bg = world.node_tree.nodes["Background"]; bg.inputs[0].default_value = (0.01, 0.014, 0.03, 1); bg.inputs[1].default_value = 0.25

scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 64
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.045
scene.cycles.adaptive_min_samples = 12
scene.cycles.use_denoising = True
try: scene.cycles.denoiser = 'OPENIMAGEDENOISE'
except Exception as e: print("denoiser", e)
scene.cycles.max_bounces = 4
scene.cycles.diffuse_bounces = 2
scene.cycles.glossy_bounces = 2
scene.cycles.transmission_bounces = 1
scene.cycles.transparent_max_bounces = 4
scene.cycles.volume_bounces = 0
scene.cycles.caustics_reflective = False
scene.cycles.caustics_refractive = False
scene.render.film_transparent = False
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.render.image_settings.color_depth = '8'
vl.use_pass_mist = True

# compositor
scene.use_nodes = True
ct = scene.node_tree; ct.nodes.clear()
n_rl = ct.nodes.new('CompositorNodeRLayers')
n_glare = ct.nodes.new('CompositorNodeGlare'); n_glare.glare_type = 'FOG_GLOW'; n_glare.quality = 'HIGH'
n_comp = ct.nodes.new('CompositorNodeComposite')
ct.links.new(n_rl.outputs['Image'], n_glare.inputs[0])
ct.links.new(n_glare.outputs[0], n_comp.inputs[0])

MODES = {
    "dusk": dict(sun_az=215.0, sun_el=5.0, sun_e=5.6, sun_col=(1.0, 0.56, 0.30), sun_angle=1.4,
                 exposure=0.62, look='AgX - Medium High Contrast', view='AgX', dome=1.40,
                 haze_start=900.0, haze_depth=9000.0, haze_amt=0.80, haze=(0.85, 0.58, 0.42),
                 glare_thr=0.85, glare_size=8, glare_mix=0.0, lens=27.0),
    "day": dict(sun_az=55.0, sun_el=58.0, sun_e=5.2, sun_col=(1.0, 0.96, 0.88), sun_angle=1.0,
                exposure=0.40, look='AgX - Medium High Contrast', view='AgX', dome=1.05,
                haze_start=1000.0, haze_depth=9500.0, haze_amt=0.75, haze=(0.62, 0.72, 0.85),
                glare_thr=1.15, glare_size=7, glare_mix=0.0, lens=27.0),
}

def configure(mode):
    c = MODES[mode]
    dome_tex.image = IMG["dusk"] if mode == "dusk" else IMG["day"]
    dome_em.inputs["Strength"].default_value = c.get("dome", 1.0)
    set_sun(c["sun_az"], c["sun_el"], c["sun_e"], c["sun_col"])
    sun.data.angle = math.radians(c["sun_angle"])
    scene.view_settings.view_transform = c["view"]
    try: scene.view_settings.look = c["look"]
    except Exception as e: print("look", e)
    scene.view_settings.exposure = c["exposure"]
    for mat in HAZE_MATS:
        nt = mat.node_tree
        mr = nt.nodes.get("HAZE_RANGE"); hc = nt.nodes.get("HAZE_COL")
        if mr is not None:
            mr.inputs["From Min"].default_value = c["haze_start"]
            mr.inputs["From Max"].default_value = c["haze_start"] + c["haze_depth"] / max(c["haze_amt"], 1e-3)
        if hc is not None:
            hc.outputs[0].default_value = (*c["haze"], 1.0)
    n_glare.threshold = c["glare_thr"]; n_glare.size = c["glare_size"]; n_glare.mix = c["glare_mix"]
    cam_hero.data.lens = c["lens"]

def do_render(path, res=(1280, 720), samples=64, adaptive=0.045):
    scene.camera = cam_hero
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.render.resolution_percentage = 100
    scene.cycles.samples = samples
    scene.cycles.adaptive_threshold = adaptive
    scene.render.filepath = path
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print("RENDERED", path, "in %.1fs" % (time.time() - t))

# ------------------------------------------------------------------ run
if MODE_ARG == "preview":
    mos = ["dusk", "day"] if WHICH == "both" else [WHICH]
    for mode in mos:
        configure(mode)
        do_render(os.path.join(RENDERS, f"preview_{mode}.png"), res=(640, 360), samples=20, adaptive=0.10)
elif MODE_ARG == "final":
    mos = ["dusk", "day"] if WHICH == "both" else ([] if WHICH == "map" else [WHICH])
    for mode in mos:
        configure(mode)
        do_render(os.path.join(RENDERS, f"itomori_{mode}.png"), res=(1280, 720), samples=72, adaptive=0.04)
    # top-down map (day)
    if WHICH == "both" or WHICH == "map":
        configure("day"); scene.camera = cam_top
        # 俯瞰相机在 6.5 km 正上方：主视角那套空气透视（从 1 km 起雾）到这里会把整张图洗成淡蓝，
        # 所以拍地图时把雾压到 3%，拍完原样还回去，保存的 .blend 仍是主视角的设置。
        saved_haze = []
        for mat in HAZE_MATS:
            hmr = mat.node_tree.nodes.get("HAZE_RANGE")
            if hmr is not None:
                saved_haze.append((hmr, hmr.inputs["From Min"].default_value, hmr.inputs["From Max"].default_value))
                hmr.inputs["From Min"].default_value = 6000.0
                hmr.inputs["From Max"].default_value = 23000.0
        scene.render.resolution_x, scene.render.resolution_y = 1280, 1280
        scene.cycles.samples = 56; scene.cycles.adaptive_threshold = 0.05
        scene.render.filepath = os.path.join(RENDERS, "itomori_map.png")
        t = time.time(); bpy.ops.render.render(write_still=True); print("RENDERED map in %.1fs" % (time.time() - t))
        for hmr, lo, hi in saved_haze:
            hmr.inputs["From Min"].default_value = lo
            hmr.inputs["From Max"].default_value = hi
        scene.camera = cam_hero
elif MODE_ARG == "buildonly":
    pass

# pack & save
if MODE_ARG != "buildonly" or True:
    for im in IMG.values():
        try: im.pack()
        except Exception as e: print("pack", e)
    blend_path = os.path.join(HERE, "itomori_lake.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path, compress=True)
    print("SAVED", blend_path, "%.1f MB" % (os.path.getsize(blend_path) / 1e6), "total %.1fs" % (time.time() - T0))
