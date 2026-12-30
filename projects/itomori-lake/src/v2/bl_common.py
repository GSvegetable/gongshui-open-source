"""Blender helpers shared by the Itomori v2 scene modules."""
import bpy, os, math
import numpy as np

ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "ph")
WORK = os.path.join(os.path.dirname(os.path.abspath(__file__)), "work")
IMG = {}


def load_img(path, cs="sRGB"):
    key = (path, cs)
    if key not in IMG:
        im = bpy.data.images.load(path, check_existing=True)
        im.colorspace_settings.name = cs
        IMG[key] = im
    return IMG[key]


def tex_path(tex_id, kind):
    """1k copies of the Poly Haven PBR sets (see tex1k.py); falls back to the original download."""
    p = os.path.join(ASSETS, "tex1k", tex_id, kind + ".jpg")
    if not os.path.exists(p):
        p = os.path.join(ASSETS, "textures", tex_id, kind + ".jpg")
    return p


def new_coll(name, parent=None):
    c = bpy.data.collections.new(name)
    (parent or bpy.context.scene.collection).children.link(c)
    return c


class NT:
    """Small wrapper that makes shader / compositor node trees terse to build in Python."""

    MATH = 'ShaderNodeMath'

    def __init__(self, tree, clear=True):
        self.t = tree
        self.n = tree.nodes
        self.l = tree.links
        if clear:
            self.n.clear()
        self.geo = None      # world position socket
        self.uv = None       # uv socket

    def node(self, typ, **props):
        n = self.n.new(typ)
        for k, v in props.items():
            setattr(n, k, v)
        return n

    def link(self, a, b):
        self.l.new(a, b)

    def _set(self, sock, v):
        if v is None:
            return
        if isinstance(v, (int, float)):
            sock.default_value = (v, v, v, 1.0) if sock.type == 'RGBA' else ((v, v, v) if sock.type == 'VECTOR' else v)
        elif isinstance(v, (tuple, list)):
            sock.default_value = (*v[:3], 1.0) if sock.type == 'RGBA' else tuple(v[:3])
        else:
            self.l.new(v, sock)

    def math(self, op, a, b=None, clamp=False):
        n = self.node(self.MATH, operation=op, use_clamp=clamp)
        self._set(n.inputs[0], a); self._set(n.inputs[1], b)
        return n.outputs[0]

    def mix(self, fac, a, b, blend='MIX'):
        n = self.node('ShaderNodeMixRGB', blend_type=blend)
        self._set(n.inputs['Fac'], fac); self._set(n.inputs['Color1'], a); self._set(n.inputs['Color2'], b)
        return n.outputs['Color']

    def maprange(self, v, a, b, c=0.0, d=1.0, smooth=False):
        n = self.node('ShaderNodeMapRange')
        n.clamp = True
        if smooth:
            n.interpolation_type = 'SMOOTHSTEP'
        self._set(n.inputs['Value'], v)
        n.inputs['From Min'].default_value = a; n.inputs['From Max'].default_value = b
        n.inputs['To Min'].default_value = c; n.inputs['To Max'].default_value = d
        return n.outputs['Result']

    def tex(self, vec, path, cs="sRGB", ext='REPEAT', interp='Linear'):
        n = self.node('ShaderNodeTexImage', extension=ext, interpolation=interp)
        n.image = load_img(path, cs)
        if vec is not None:
            self.link(vec, n.inputs['Vector'])
        return n

    def noise(self, scale, detail=4.0, rough=0.55, vec=None, distortion=0.0):
        n = self.node('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = scale
        n.inputs['Detail'].default_value = detail
        n.inputs['Roughness'].default_value = rough
        n.inputs['Distortion'].default_value = distortion
        self.link(vec if vec is not None else self.geo, n.inputs['Vector'])
        return n.outputs['Fac']

    def sepxyz(self, v):
        n = self.node('ShaderNodeSeparateXYZ'); self.link(v, n.inputs[0])
        return n.outputs

    def sepcol(self, v):
        n = self.node('ShaderNodeSeparateColor'); self.link(v, n.inputs['Color'])
        return n.outputs

    def mapping(self, vec, scale=(1, 1, 1), rot=(0, 0, 0), loc=(0, 0, 0)):
        n = self.node('ShaderNodeMapping')
        n.inputs['Scale'].default_value = scale; n.inputs['Rotation'].default_value = rot; n.inputs['Location'].default_value = loc
        self.link(vec, n.inputs['Vector'])
        return n.outputs['Vector']


def pbr(nt, tex_id, tile, rot=0.0, tint=None, ao_amt=0.55, nstr=1.0, sat=1.0, val=1.0, rough=None, spec=0.5):
    """One PBR ground layer sampled by world position. Returns (colour, roughness, normal, specular level).
    rough=None keeps the roughness map; a float overrides it (grass / soil are rough volumes, not sheets)."""
    vec = nt.mapping(nt.geo, scale=(1.0 / tile, 1.0 / tile, 1.0), rot=(0, 0, rot))
    d = nt.tex(vec, tex_path(tex_id, "diff"), "sRGB")
    nr = nt.tex(vec, tex_path(tex_id, "nor"), "Non-Color")
    ar = nt.tex(vec, tex_path(tex_id, "arm"), "Non-Color")
    sep = nt.sepcol(ar.outputs['Color'])
    col = d.outputs['Color']
    if sat != 1.0 or val != 1.0:
        hs = nt.node('ShaderNodeHueSaturation')
        hs.inputs['Saturation'].default_value = sat; hs.inputs['Value'].default_value = val
        nt.link(col, hs.inputs['Color']); col = hs.outputs['Color']
    if tint is not None:
        col = nt.mix(1.0, col, tint, 'MULTIPLY')
    if ao_amt:
        col = nt.mix(ao_amt, col, sep['Red'], 'MULTIPLY')
    nm = nt.node('ShaderNodeNormalMap')
    nm.inputs['Strength'].default_value = nstr
    nt.link(nr.outputs['Color'], nm.inputs['Color'])
    return col, (sep['Green'] if rough is None else rough), nm.outputs['Normal'], spec


def mesh_from_polys(name, verts, faces, mats=None, smooth=False, uvs=None):
    """verts (n,3), faces = list of index lists (any size), mats = list of material indices."""
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(verts))
    me.vertices.foreach_set("co", np.asarray(verts, dtype=np.float32).ravel())
    tot = np.array([len(f) for f in faces], dtype=np.int32)
    start = np.concatenate([[0], np.cumsum(tot)[:-1]]).astype(np.int32)
    idx = np.concatenate([np.asarray(f, dtype=np.int32) for f in faces])
    me.loops.add(len(idx)); me.loops.foreach_set("vertex_index", idx)
    me.polygons.add(len(faces)); me.polygons.foreach_set("loop_start", start)
    try:
        me.polygons.foreach_set("loop_total", tot)
    except Exception:
        pass
    if mats is not None:
        me.polygons.foreach_set("material_index", np.asarray(mats, dtype=np.int32))
    me.polygons.foreach_set("use_smooth", np.full(len(faces), bool(smooth)))
    if uvs is not None:
        uvl = me.uv_layers.new(name="UVMap")
        uvl.data.foreach_set("uv", np.asarray(uvs, dtype=np.float32).ravel())
    me.update(calc_edges=True)
    me.validate(verbose=False)
    return me


def mesh_from_arrays(name, verts, faces, mats=None, uvs=None, smooth=False):
    """verts (n,3) float array, faces (m,4) int array, mats (m,) int array, uvs (m,4,2)."""
    me = bpy.data.meshes.new(name)
    nv = len(verts); nf = len(faces)
    me.vertices.add(nv)
    me.vertices.foreach_set("co", np.asarray(verts, dtype=np.float32).ravel())
    k = faces.shape[1]
    me.loops.add(nf * k)
    me.loops.foreach_set("vertex_index", np.asarray(faces, dtype=np.int32).ravel())
    me.polygons.add(nf)
    me.polygons.foreach_set("loop_start", np.arange(0, nf * k, k, dtype=np.int32))
    try:
        me.polygons.foreach_set("loop_total", np.full(nf, k, dtype=np.int32))
    except Exception:
        pass
    if mats is not None:
        me.polygons.foreach_set("material_index", np.asarray(mats, dtype=np.int32))
    me.polygons.foreach_set("use_smooth", np.full(nf, bool(smooth)))
    if uvs is not None:
        uvl = me.uv_layers.new(name="UVMap")
        uvl.data.foreach_set("uv", np.asarray(uvs, dtype=np.float32).ravel())
    me.update(calc_edges=True)
    me.validate(verbose=False)
    return me
