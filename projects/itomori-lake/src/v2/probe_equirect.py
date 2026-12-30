import bpy, numpy as np, math, sys
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
img = bpy.data.images.load("/workspace/output/itomori/v2/work/probe_u.hdr")
w = bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True
nt = w.node_tree; nt.nodes.clear()
tc = nt.nodes.new("ShaderNodeTexCoord"); mp = nt.nodes.new("ShaderNodeMapping"); env = nt.nodes.new("ShaderNodeTexEnvironment")
bg = nt.nodes.new("ShaderNodeBackground"); out = nt.nodes.new("ShaderNodeOutputWorld")
env.image = img
nt.links.new(tc.outputs["Generated"], mp.inputs["Vector"]); nt.links.new(mp.outputs["Vector"], env.inputs["Vector"])
nt.links.new(env.outputs["Color"], bg.inputs["Color"]); nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
cam = bpy.data.cameras.new("C"); cam.lens_unit = "FOV"; cam.angle = math.radians(40)
co = bpy.data.objects.new("C", cam); sc.collection.objects.link(co); sc.camera = co
sc.render.engine = "CYCLES"; sc.cycles.samples = 4; sc.cycles.use_denoising = False
sc.render.resolution_x = 32; sc.render.resolution_y = 32; sc.render.resolution_percentage = 100
sc.view_settings.view_transform = "Raw"
sc.render.image_settings.file_format = "PNG"
res = {}
for name, az in [("+X", 0), ("+Y", 90), ("-X", 180), ("-Y", 270)]:
    a = math.radians(az)
    co.location = (0, 0, 0)
    co.rotation_euler = (math.radians(90), 0, a - math.radians(90))
    sc.render.filepath = "/workspace/output/itomori/v2/work/probe_%s.png" % name.replace("+", "p").replace("-", "m")
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(sc.render.filepath)
    a2 = np.array(im.pixels[:]).reshape(32, 32, 4)
    res[name] = [round(float(x), 3) for x in a2[14:18, 14:18, :3].mean(axis=(0, 1))]
    bpy.data.images.remove(im)
print("PROBE", res)
