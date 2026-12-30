#!/usr/bin/env python3
"""Itomori Lake v2 — Blender 4.2 scene builder (photoreal pass).

Run:  blender -b --factory-startup -noaudio -P build_scene2.py -- [preview|final] [dusk|day|map|both]
Env:  ITOMORI_STAGE=base   build terrain + water + sky only (fast iteration)
"""
import bpy, os, sys, math, json, time
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from bl_common import *
import bl_terrain
from geo import Terrain, ang_diff, smoothstep, rw_of, river_theta

RENDERS = os.path.join(HERE, "renders"); os.makedirs(RENDERS, exist_ok=True)
T0 = time.time()
ARGV = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
MODE = ARGV[0] if ARGV else "preview"
WHICH = ARGV[1] if len(ARGV) > 1 else "dusk"
STAGE = os.environ.get("ITOMORI_STAGE", "all")

T = Terrain()
D = T.d
N = int(D["N"]); L = float(D["L"]); HALF = L / 2; DX = L / (N - 1)
RW_B = T.rw_b; TH_B = float(D["th_b"])
TOWN = json.load(open(os.path.join(WORK, "town.json")))

river_half_width = lambda R: 11.0 + 3.0 * np.sin(np.asarray(R, dtype=np.float64) / 90.0)
river_z = lambda R: 0.6 - np.clip(np.asarray(R, dtype=np.float64) - (RW_B + 20.0), 0, None) * 0.0045

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
vl = scene.view_layers[0]
C_TER = new_coll("Terrain"); C_WAT = new_coll("Water"); C_TWN = new_coll("Town")
C_TRE = new_coll("Trees"); C_SRC = new_coll("TreeSrc"); C_SKY = new_coll("Sky"); C_CAM = new_coll("Cameras"); C_LGT = new_coll("Lights")

# ------------------------------------------------------------------ terrain + water
terrain = bl_terrain.build_terrain(D, C_TER)
terrain.data.materials.append(bl_terrain.make_terrain_mat())
lake, riv = bl_terrain.build_water(C_WAT, RW_B, lambda R: river_theta(R, RW_B), river_half_width, river_z)
print("[%.1fs] terrain + water" % (time.time() - T0))

# benchmarking switches (not used for real renders)
HIDE = set(x for x in os.environ.get("ITOMORI_HIDE", "").split(",") if x)
if "water" in HIDE:
    lake.hide_render = True; riv.hide_render = True
if os.environ.get("ITOMORI_TERRAIN_MAT") == "simple":
    sm = bpy.data.materials.new("Simple"); sm.use_nodes = True
    terrain.data.materials.clear(); terrain.data.materials.append(sm)

# ------------------------------------------------------------------ sky
SKY = {
    "dusk": dict(hdr="qwantani_sunset_puresky", sun_az=244.0, sun_el=6.13, sun_scale=1.0, beta=9.0e-5, fog_h=110.0, clouds=False,
                 exposure=-1.9, look="AgX - Medium High Contrast", glare=10.0, glare_mix=-0.7, comet=True,
                 fog_mix=0.55),      # share of the horizon colour (rest: zenith) used for the haze
    "day": dict(hdr="kloofendal_48d_partly_cloudy_puresky", sun_az=150.0, sun_el=47.91, sun_scale=1.0, beta=3.2e-5, fog_h=260.0, clouds=True,
                exposure=-0.1, look="AgX - Base Contrast", glare=6.0, glare_mix=-0.7, comet=False, fog_mix=0.7),
}
HDR_DIR = os.path.join(ASSETS, "hdri")
SKYINFO = json.load(open(os.path.join(WORK, "sky.json")))     # from sky_prep.py (system Python)


world = bpy.data.worlds.new("World"); scene.world = world; world.use_nodes = True
wnt = NT(world.node_tree)
w_tc = wnt.node('ShaderNodeTexCoord'); w_map = wnt.node('ShaderNodeMapping')
w_env = wnt.node('ShaderNodeTexEnvironment'); w_bg = wnt.node('ShaderNodeBackground'); w_out = wnt.node('ShaderNodeOutputWorld')
wnt.link(w_tc.outputs['Generated'], w_map.inputs['Vector']); wnt.link(w_map.outputs['Vector'], w_env.inputs['Vector'])
wnt.link(w_env.outputs['Color'], w_bg.inputs['Color']); wnt.link(w_bg.outputs[0], w_out.inputs['Surface'])

sun_d = bpy.data.lights.new("Sun", 'SUN')
sun = bpy.data.objects.new("Sun", sun_d); C_LGT.objects.link(sun)


def set_sun(az_deg, el_deg, color, strength, angle_deg=1.4):
    a, e = math.radians(az_deg), math.radians(el_deg)
    s = Vector((math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), math.sin(e)))
    sun.rotation_euler = s.to_track_quat('Z', 'Y').to_euler()
    sun_d.energy = strength; sun_d.color = color; sun_d.angle = math.radians(angle_deg)


# ------------------------------------------------------------------ cameras
def add_camera(name, pos, target, lens=32.0):
    cd = bpy.data.cameras.new(name); cd.lens = lens; cd.sensor_width = 36.0
    cd.clip_start = 2.0; cd.clip_end = 60000.0
    ob = bpy.data.objects.new(name, cd); C_CAM.objects.link(ob)
    ob.location = pos
    ob.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    return ob


CAM_AZ, CAM_R, CAM_H = 58.0, 1150.0, 85.0
VIEW_AZ, PITCH = 233.0, -3.0
camx = CAM_R * math.cos(math.radians(CAM_AZ)); camy = CAM_R * math.sin(math.radians(CAM_AZ))
camz = float(T.height(camx, camy)) + CAM_H
pa, pv = math.radians(VIEW_AZ), math.radians(PITCH)
cam_hero = add_camera("CamHero", (camx, camy, camz),
                      (camx + 2000 * math.cos(pa) * math.cos(pv), camy + 2000 * math.sin(pa) * math.cos(pv), camz + 2000 * math.sin(pv)), lens=32.0)
cam_top = add_camera("CamTop", (120.0, 160.0, 6500.0), (120.0, 160.0, 0.0), lens=50.0)
cam_top.data.type = 'ORTHO'; cam_top.data.ortho_scale = 4200.0
cam_top.rotation_euler = (0.0, 0.0, 0.0)
scene.camera = cam_hero
print("camera", round(camx, 1), round(camy, 1), round(camz, 1))

# ------------------------------------------------------------------ render settings + compositor
scene.render.engine = 'CYCLES'
cy = scene.cycles
cy.device = 'CPU'
cy.use_adaptive_sampling = True
cy.use_denoising = True
try:
    cy.denoiser = 'OPENIMAGEDENOISE'
except Exception as e:
    print("denoiser", e)
cy.max_bounces = 6; cy.diffuse_bounces = 3; cy.glossy_bounces = 3
cy.transmission_bounces = 4; cy.transparent_max_bounces = 12; cy.volume_bounces = 0
cy.caustics_reflective = False; cy.caustics_refractive = False
cy.sample_clamp_indirect = 8.0
scene.render.threads_mode = 'FIXED'; scene.render.threads = 2
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.render.image_settings.color_depth = '8'
vl.use_pass_z = True
vl.use_pass_position = True

scene.use_nodes = True
cnt = NT(scene.node_tree)
cnt.MATH = 'CompositorNodeMath'
rl = cnt.node('CompositorNodeRLayers')
c_glare = cnt.node('CompositorNodeGlare'); c_glare.glare_type = 'FOG_GLOW'; c_glare.quality = 'HIGH'
c_comp = cnt.node('CompositorNodeComposite')


def cval(v=0.0):
    n = cnt.node('CompositorNodeValue'); n.outputs[0].default_value = v
    return n


# Height fog: density beta0 * exp(-z / H), integrated analytically along the view ray
#   tau = beta0 * d * exp(-z0/H) * (1 - exp(-dz/H)) / (dz/H)
# and a forward-scattering phase function that brightens the haze towards the sun.
FOG = dict(beta=cval(5e-5), H=cval(200.0), sx=cval(1.0), sy=cval(0.0), sz=cval(0.0))
sepP = cnt.node('CompositorNodeSeparateXYZ'); cnt.link(rl.outputs['Position'], sepP.inputs[0])
d_ray = cnt.math('MINIMUM', rl.outputs['Depth'], 20000.0)
dz = cnt.math('SUBTRACT', sepP.outputs[2], camz)
xh = cnt.math('DIVIDE', dz, FOG['H'].outputs[0])
xs = cnt.math('ADD', xh, cnt.math('MULTIPLY', cnt.math('SIGN', xh), 0.002))
fx = cnt.math('DIVIDE', cnt.math('SUBTRACT', 1.0, cnt.math('EXPONENT', cnt.math('MULTIPLY', xs, -1.0))), xs)
cam_f = cnt.math('EXPONENT', cnt.math('DIVIDE', -camz, FOG['H'].outputs[0]))
tau = cnt.math('MULTIPLY', cnt.math('MULTIPLY', d_ray, FOG['beta'].outputs[0]), cnt.math('MULTIPLY', cam_f, fx))
c_f = cnt.math('SUBTRACT', 1.0, cnt.math('EXPONENT', cnt.math('MULTIPLY', tau, -1.0)))
c_f = cnt.math('MULTIPLY', c_f, cnt.math('LESS_THAN', rl.outputs['Depth'], 1.0e6))
cosv = None
for i, k in enumerate(('sx', 'sy', 'sz')):
    t = cnt.math('MULTIPLY', cnt.math('DIVIDE', cnt.math('SUBTRACT', sepP.outputs[i], (camx, camy, camz)[i]), d_ray), FOG[k].outputs[0])
    cosv = t if cosv is None else cnt.math('ADD', cosv, t)
w_ph = cnt.math('POWER', cnt.math('MULTIPLY', cnt.math('SUBTRACT', cosv, 0.55), 1.0 / 0.45, clamp=True), 2.0)
c_fogcol = cnt.node('CompositorNodeMixRGB'); cnt.link(w_ph, c_fogcol.inputs[0])
c_fog = cnt.node('CompositorNodeMixRGB')
cnt.link(c_f, c_fog.inputs[0]); cnt.link(rl.outputs['Image'], c_fog.inputs[1]); cnt.link(c_fogcol.outputs[0], c_fog.inputs[2])
cnt.link(c_fog.outputs[0], c_glare.inputs[0]); cnt.link(c_glare.outputs[0], c_comp.inputs[0])

# cloud shadows: a huge, camera-invisible sheet high above the terrain whose transparency is driven by noise
if os.environ.get("ITOMORI_CLOUDS", "1") != "0":
    bpy.ops.mesh.primitive_plane_add(size=16000.0, location=(0.0, 0.0, 2600.0))
    gobo = bpy.context.active_object; gobo.name = "CloudGobo"
    for c_ in list(gobo.users_collection):
        c_.objects.unlink(gobo)
    C_SKY.objects.link(gobo)
    gm = bpy.data.materials.new("CloudGobo"); gm.use_nodes = True
    gnt = NT(gm.node_tree)
    ggeo = gnt.node('ShaderNodeNewGeometry'); gnt.geo = ggeo.outputs['Position']
    n1 = gnt.noise(1.0 / 2100.0, 3.0, 0.5)
    n2 = gnt.noise(1.0 / 620.0, 2.0, 0.5)
    cov = gnt.math('ADD', n1, gnt.math('MULTIPLY', gnt.math('SUBTRACT', n2, 0.5), 0.25))
    opac = gnt.maprange(cov, 0.52, 0.66, 0.0, 0.62, smooth=True)
    tr = gnt.node('ShaderNodeBsdfTransparent'); df = gnt.node('ShaderNodeBsdfDiffuse'); df.inputs['Color'].default_value = (0, 0, 0, 1)
    ms = gnt.node('ShaderNodeMixShader'); gnt.link(opac, ms.inputs[0]); gnt.link(tr.outputs[0], ms.inputs[1]); gnt.link(df.outputs[0], ms.inputs[2])
    gout = gnt.node('ShaderNodeOutputMaterial'); gnt.link(ms.outputs[0], gout.inputs['Surface'])
    gobo.data.materials.append(gm)
    gobo.visible_camera = False; gobo.visible_glossy = False; gobo.visible_diffuse = False
    gobo.visible_transmission = False; gobo.visible_volume_scatter = False

STATE = {}


def configure(mode):
    c = SKY[mode]
    info = SKYINFO[mode]
    clamped = os.path.join(WORK, "hdri", c["hdr"] + "_clamped.hdr")
    phi = info["phi"]
    w_map.inputs['Rotation'].default_value = (0.0, 0.0, phi)
    w_env.image = load_img(clamped, os.environ.get("ITOMORI_HDR_CS", "Linear Rec.709"))
    E = np.array(info["E"], dtype=np.float64)
    col = E / max(E.max(), 1e-9)
    set_sun(float(os.environ.get("ITOMORI_SUN_AZ", c["sun_az"])), float(os.environ.get("ITOMORI_SUN_EL", c["sun_el"])), tuple(col), float(os.environ.get("ITOMORI_SUN_E", float(E.max()) * c["sun_scale"])))
    fm = c.get("fog_mix", 0.6)
    fog = [fm * a + (1.0 - fm) * b for a, b in zip(info["fog"], info["fog_zen"])]
    fog_sun = [fm * a + (1.0 - fm) * b for a, b in zip(info["fog_sun"], info["fog_zen"])]
    c_fogcol.inputs[1].default_value = (float(fog[0]), float(fog[1]), float(fog[2]), 1.0)
    c_fogcol.inputs[2].default_value = (float(fog_sun[0]), float(fog_sun[1]), float(fog_sun[2]), 1.0)
    FOG['beta'].outputs[0].default_value = c["beta"]; FOG['H'].outputs[0].default_value = c["fog_h"]
    sa_, se_ = math.radians(c["sun_az"]), math.radians(c["sun_el"])
    for k, v in zip(('sx', 'sy', 'sz'), (math.cos(se_) * math.cos(sa_), math.cos(se_) * math.sin(sa_), math.sin(se_))):
        FOG[k].outputs[0].default_value = v
    if "gobo" in globals() and gobo is not None:
        gobo.hide_render = not c.get("clouds", True)
    STATE["beta"] = c["beta"]; STATE["fog"] = fog
    c_glare.threshold = c["glare"]; c_glare.size = 7; c_glare.mix = c["glare_mix"]
    scene.view_settings.view_transform = 'AgX'
    try:
        scene.view_settings.look = c["look"]
    except Exception as e:
        print("look", e)
    scene.view_settings.exposure = c["exposure"]
    set_night(mode == "dusk")
    zdir = sun.rotation_euler.to_matrix() @ Vector((0.0, 0.0, 1.0))
    print("OBJS", [(o.name, o.type, o.hide_render, tuple(round(v, 2) for v in o.location)) for o in bpy.data.objects])
    print("CYC", sc_cycles := [(k, getattr(cy, k)) for k in ("samples", "adaptive_threshold", "use_adaptive_sampling", "use_denoising", "sample_clamp_direct", "sample_clamp_indirect", "light_sampling_threshold", "use_light_tree", "film_exposure", "max_bounces", "diffuse_bounces")])
    print("SUNCHECK", mode, "energy", round(sun_d.energy, 3), "color", tuple(round(c, 3) for c in sun_d.color), "dir-to-sun", tuple(round(c, 3) for c in zdir), "el", round(math.degrees(math.asin(max(-1, min(1, zdir.z)))), 2))
    print("[%.1fs] configured %s: phi %.1f deg, sun E %s, fog %s" % (time.time() - T0, mode, math.degrees(phi) % 360, np.round(E, 3), np.round(fog, 3)))


def render(path, res, samples, adaptive):
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.render.resolution_percentage = 100
    cy.samples = samples; cy.adaptive_threshold = adaptive; cy.adaptive_min_samples = max(8, samples // 6)
    scene.render.filepath = path
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print("RENDERED", path, "in %.1fs" % (time.time() - t))


if STAGE != "base":
    import bl_trees
    bl_trees.build(D, T, C_TRE, C_SRC, cam_hero, TOWN, which=WHICH, mode=MODE)
    try:
        import bl_town
        bl_town.build(TOWN, T, C_TWN, C_LGT)
        print("[%.1fs] town" % (time.time() - T0))
    except ImportError as e:
        print("town module missing:", e)
    if "trees" in HIDE:
        C_TRE.hide_render = True
    if "town" in HIDE:
        C_TWN.hide_render = True

# ------------------------------------------------------------------ comet (dusk plate only)
comet = None
comet_path = os.path.join(WORK, "comet.hdr")
if os.path.exists(comet_path):
    az, el, dist = math.radians(218.0), math.radians(9.5), 3000.0
    d = Vector((math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el)))
    head = Vector((camx, camy, camz)) + d * dist
    right = Vector((math.sin(az), -math.cos(az), 0.0))
    up = right.cross(d).normalized() * -1.0
    if up.z < 0:
        up = -up
    wdt, hgt = 2 * dist * math.tan(math.radians(10.5)), 2 * dist * math.tan(math.radians(5.25))
    hx, hy = 0.30, 0.40                       # where the coma sits in the texture
    cen = head - right * (hx - 0.5) * wdt - up * (hy - 0.5) * hgt
    vs = [cen + right * (sx * wdt / 2) + up * (sy * hgt / 2) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    me = bpy.data.meshes.new("Comet"); me.from_pydata([tuple(v) for v in vs], [], [(0, 1, 2, 3)]); me.update()
    uvl = me.uv_layers.new(name="UVMap")
    for i, uv in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uvl.data[i].uv = uv
    cm = bpy.data.materials.new("Comet"); cm.use_nodes = True
    cnt2 = NT(cm.node_tree)
    tex = cnt2.tex(None, comet_path, "Linear Rec.709", ext='CLIP')
    em = cnt2.node('ShaderNodeEmission'); em.inputs['Strength'].default_value = 1.7
    cnt2.link(tex.outputs['Color'], em.inputs['Color'])
    trn = cnt2.node('ShaderNodeBsdfTransparent')
    add = cnt2.node('ShaderNodeAddShader'); cnt2.link(em.outputs[0], add.inputs[0]); cnt2.link(trn.outputs[0], add.inputs[1])
    out = cnt2.node('ShaderNodeOutputMaterial'); cnt2.link(add.outputs[0], out.inputs['Surface'])
    me.materials.append(cm)
    comet = bpy.data.objects.new("Comet", me); C_SKY.objects.link(comet)
    comet.visible_shadow = False
    try:
        comet.visible_diffuse = False; comet.visible_volume_scatter = False
    except Exception:
        pass


def set_night(on):
    try:
        import bl_town
        bl_town.set_night(on)
    except ImportError:
        pass
    if comet is not None:
        comet.hide_render = not on


if MODE == "preview":
    pr = os.environ.get("ITOMORI_PREVIEW_RES", "640x360")
    pres = (int(pr.split("x")[0]), int(pr.split("x")[1]))
    pspp = int(os.environ.get("ITOMORI_PREVIEW_SPP", "24"))
    for mode in (["dusk", "day"] if WHICH == "both" else [WHICH]):
        configure(mode)
        render(os.path.join(RENDERS, "preview_%s.png" % mode), pres, pspp, 0.10)
elif MODE == "zoom":
    # full-resolution crop of a region of the frame:  zoom <dusk|day> x0 y0 x1 y1 [spp]   (fractions, y from the bottom)
    b = [float(v) for v in ARGV[2:6]]
    spp = int(ARGV[6]) if len(ARGV) > 6 else 48
    scene.render.use_border = True; scene.render.use_crop_to_border = True
    scene.render.border_min_x, scene.render.border_max_x = b[0], b[2]
    scene.render.border_min_y, scene.render.border_max_y = b[1], b[3]
    configure(WHICH)
    render(os.path.join(RENDERS, "zoom_%s.png" % WHICH), (1920, 1080), spp, 0.05)
    print("total %.1fs" % (time.time() - T0))
elif MODE == "debug":
    # raw diagnostic views of the far wall (border render, no compositor, Standard view transform)
    scene.use_nodes = False
    scene.view_settings.view_transform = 'Standard'; scene.view_settings.look = 'None'; scene.view_settings.exposure = 0.0
    scene.render.use_border = True; scene.render.use_crop_to_border = True
    bb = [float(v) for v in os.environ.get("ITOMORI_DEBUG_BORDER", "0.05,0.55,0.75,0.80").split(",")]
    scene.render.border_min_x, scene.render.border_min_y, scene.render.border_max_x, scene.render.border_max_y = bb
    configure(WHICH if WHICH in SKY else "day")
    if os.environ.get("ITOMORI_DEBUG_NOSKY"):
        w_bg.inputs['Strength'].default_value = 0.0
    for kind in [x for x in os.environ.get("ITOMORI_DEBUG_KINDS", "mask,albedo,rough,nrm").split(",") if x]:
        print("DEBUG", kind)
        os.environ["ITOMORI_TERRAIN_DEBUG"] = kind
        terrain.data.materials.clear(); terrain.data.materials.append(bl_terrain.make_terrain_mat())
        if os.environ.get("ITOMORI_DEBUG_NODENOISE"):
            cy.use_denoising = False; cy.use_adaptive_sampling = False
        render(os.path.join(RENDERS, "debug_%s_%s.png" % (WHICH if WHICH in SKY else "day", kind)), (640, 360),
               int(os.environ.get("ITOMORI_DEBUG_SPP", "4")), 0.5)
    print("total %.1fs" % (time.time() - T0))
elif MODE == "final":
    res = tuple(int(v) for v in os.environ.get("ITOMORI_FINAL_RES", "1280x720").split("x"))
    spp = int(os.environ.get("ITOMORI_FINAL_SPP", "40"))
    thr = float(os.environ.get("ITOMORI_FINAL_ADAPTIVE", "0.05"))
    if WHICH in ("dusk", "day", "both"):
        for mode in (["dusk", "day"] if WHICH == "both" else [WHICH]):
            configure(mode)
            render(os.path.join(RENDERS, "itomori_%s.png" % mode), res, spp, thr)
    if WHICH in ("map", "both"):
        configure("day"); scene.camera = cam_top
        mr = int(os.environ.get("ITOMORI_MAP_RES", "1024"))
        render(os.path.join(RENDERS, "itomori_map.png"), (mr, mr), int(os.environ.get("ITOMORI_MAP_SPP", "28")), 0.06)
print("total %.1fs" % (time.time() - T0))
