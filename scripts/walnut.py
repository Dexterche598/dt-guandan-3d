"""Run in a disposable Blender background process. Metric, Z up, player at -Y."""
import sys
import bpy
import numpy as np
from math import sin, cos, pi, hypot, tau, radians
from pathlib import Path
from tempfile import TemporaryDirectory
import struct
import runpy
import zlib

ROOT = Path(__file__).resolve().parents[1]
square = "--square" in sys.argv
BLEND = ROOT / "assets" / ("square.blend" if square else "walnut.blend")


def outline(r, a):
    # Sweep parallel profiles around four fixed corner centres. The deck
    # contracts toward its centre, keeping the underside free of crossings.
    if not square:
        return r*cos(a), r*sin(a)
    straight = .535 * min(1, r/.64)
    quadrant, t = divmod(a*4/tau, 1)
    if t < .75:
        x, y = r, straight*(2*t/.75-1)
    else:
        theta = (t-.75)*tau
        x = straight+(r-straight)*cos(theta)
        y = straight+(r-straight)*sin(theta)
    return [(x,y), (-y,x), (-x,-y), (y,-x)][int(quadrant)%4]
assert bpy.app.background, "Use a separate --background --factory-startup process"
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.unit_settings.scale_length = 1
bpy.context.preferences.filepaths.save_version = 0
rng = np.random.default_rng(1127)


def group(name):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c


body, detail, locators, props = map(group, ["Joinery", "Trim", "Layout", "Furniture"])


def image(name, rgb, data=False):
    # Lossless byte maps, including the glTF +Y tangent normals.
    pixels = np.clip(rgb, 0, 255).astype("uint8")
    h, w, _ = pixels.shape

    def chunk(kind, value):
        return (struct.pack(">I", len(value)) + kind + value +
                struct.pack(">I", zlib.crc32(kind + value)))

    with TemporaryDirectory() as tmp:
        f = Path(tmp) / (name + ".png")
        f.write_bytes(b"\x89PNG\r\n\x1a\n" +
                      chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) +
                      chunk(b"IDAT", zlib.compress(b"".join(b"\0" + row.tobytes()
                                                            for row in pixels))) +
                      chunk(b"IEND", b""))
        tex = bpy.data.images.load(str(f))
        if data:
            tex.colorspace_settings.name = "Non-Color"
        tex.pack()
        tex.filepath_raw = "//textures/" + f.name
        return tex


def surfaces(kind):
    # Periodic value noise with independent grain directions. No external maps.
    n = 2048 if kind == "Baize" else 1024
    y, x = np.mgrid[:n, :n].astype("f") / n

    def noise(w, h):
        a = rng.normal(size=(h, w)).astype("f")
        u, v = x*w, y*h
        i, j = u.astype(int), v.astype(int)
        u, v = u-i, v-j
        u, v = u*u*(3-2*u), v*v*(3-2*v)
        k, l = (i+1) % w, (j+1) % h
        return (a[j, i]*(1-u) + a[j, k]*u)*(1-v) + (a[l, i]*(1-u) + a[l, k]*u)*v

    dust = rng.normal(size=x.shape).astype("f")
    if kind == "Walnut":
        phase = y*32 + 1.25*noise(3, 5) + .28*noise(7, 11) + .042*noise(22, 60)
        veins = np.exp(-14*(np.sin(pi*phase)**2))
        pores = noise(120, 672)
        tone = 1 + .12*noise(5, 25) + .06*noise(9, 171) - .17*veins + .048*pores + .025*dust
        relief = -.19*veins + .08*pores + .026*dust
        base, rough = [126, 68, 36], 94 - 26*(tone-1) + 6*noise(9, 14)
    elif kind == "Hide":
        # Depressed creases between irregular cells in the leather grain.
        first, second = 10, 10
        k = 99
        points = rng.uniform(.1, .9, size=(k, k, 2))
        u, v = k*x + .1*noise(195, 195), k*y + .1*noise(222, 222)
        i, j = np.floor(u).astype(int), np.floor(v).astype(int)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                px, py = points[(j+dy) % k, (i+dx) % k].transpose(2, 0, 1)
                d = np.hypot(i+dx+px-u, j+dy+py-v)
                second = np.minimum(second, np.maximum(d, first))
                first = np.minimum(first, d)
        grain = np.tanh(6*(second-first))
        tone = .91 + .12*grain + .069*noise(11, 15) + .036*dust
        relief = grain*.76 + .09*dust + .17*noise(66, 66)
        base, rough = [81, 39, 26], 120 - grain*24 + 8*noise(9, 14)
    else:
        lint = noise(590, 1480)
        tone = .89 + .064*dust + .046*lint + .012*noise(16, 8) + .018*noise(75, 47)
        if square:
            # Rounded-box distance for the contact shadow under the binding.
            qx, qy = abs(x-.5)*1.292-.535, abs(y-.5)*1.292-.535
            d = np.hypot(qx.clip(0), qy.clip(0)) + np.maximum(qx,qy).clip(max=0)
            edge = np.maximum(.111-d, 0)
            tone *= 1-.36*np.exp(-edge/.012)-.13*np.exp(-edge/.09)
        relief = .16*dust + .1*lint
        base, rough = [248, 251, 248], 238 + lint*5
    bc = image(kind + "_Color", tone[..., None]*base)
    # Secondary maps stay at 1K or less.
    step = n // 1024
    relief = relief[::step, ::step]
    nx, ny = (np.roll(relief, 1, a)-np.roll(relief, -1, a) for a in (1, 0))
    normal = np.stack((nx, -ny, np.ones_like(nx)), axis=-1)
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
    mr = rough[::step*2, ::step*2]
    return bc, image(kind + "_Normal", 128 + normal*127, True), image(
        kind + "_MR", np.stack([mr*0+255, mr, mr*0], axis=-1), True)


def finish(name, color, roughness, metal=0, texture=False):
    m = bpy.data.materials.new(name)
    m.use_backface_culling = True
    nodes, link = m.node_tree.nodes, m.node_tree.links.new
    shader = nodes.get("Principled BSDF")
    inputs = shader.inputs
    inputs["Base Color"].default_value = (*color, 1)
    inputs["Roughness"].default_value = roughness
    inputs["Metallic"].default_value = metal
    if texture:
        bc, normal, mr = surfaces(name)

        def sampler(tex, y):
            node = nodes.new("ShaderNodeTexImage")
            node.location = (-880, y)
            node.image = tex
            return node.outputs[0]

        split = nodes.new("ShaderNodeSeparateColor")
        split.location = (-430, 0)
        nm = nodes.new("ShaderNodeNormalMap")
        nm.location = (-430, -290)
        link(sampler(bc, 310), inputs["Base Color"])
        link(sampler(mr, 0), split.inputs[0])
        link(split.outputs[1], inputs["Roughness"])
        link(split.outputs[2], inputs["Metallic"])
        link(sampler(normal, -310), nm.inputs["Color"])
        link(nm.outputs[0], inputs["Normal"])
    return m


wood, leather, cloth = [finish(n, (1, 1, 1), .5, texture=True)
                        for n in ("Walnut", "Hide", "Baize")]
brass = finish("Satin brass", (.78, .44, .135), .29, .84)
thread = finish("Waxed flax", (.63, .36, .143), .79)
ebony = finish("Ebony", (.023, .009, .005), .35)
ivory = finish("Boxwood", (.86, .63, .32), .42)


def make(name, verts, faces, mat, uv, uv2, collection=body):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(mat)
    assert not mesh.validate(), name
    for layer, coords in [("Grain", uv), ("Lightmap", uv2)]:
        channel = mesh.uv_layers.new(name=layer)
        channel.data.foreach_set("uv", np.asarray(coords, dtype="f").ravel())
    mesh.uv_layers.active_index = 0
    for p in mesh.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new(name, mesh)
    collection.objects.link(ob)
    return ob


def turn(name, section, mat, repeats=8, sides=192, ripple=0, collection=body):
    # Clockwise closed cross sections in (radius, height). One seam under the rail.
    verts, faces, uv, uv2 = [], [], [], []
    size = len(section)
    shaped = square and max(r for r, z in section) > .6
    circumference = tau*max(p[0] for p in section)
    length = [0]
    for (r, z), (s, h) in zip(section, section[1:] + section[:1]):
        length.append(length[-1] + hypot(r-s, z-h))
    for i in range(sides):
        a = i*tau/sides
        for r, z in section:
            rr = r + ripple*cos(32*a)
            xy = outline(rr, a) if shaped else (rr*cos(a), rr*sin(a))
            verts.append((*xy, z))
        for j in range(size):
            def index(u, v):
                return (u % sides)*size + (v % size)
            corners = [(i, j), (i, j+1), (i+1, j+1), (i+1, j)]
            faces.append([index(u, v) for u, v in corners])
            for u, v in corners:
                uv.append((u/sides*repeats, length[v]*repeats/circumference))
                uv2.append((.02+.96*u/sides, .02+.96*length[v]/length[-1]))
    return make(name, verts, faces, mat, uv, uv2, collection)


def bead(name, radius, z, tube, mat):
    turn(name, [(radius+tube*sin(i*tau/10), z+tube*cos(i*tau/10))
                for i in range(10)], mat, collection=detail)


def disc():
    # Planar UVs from centre to edge, separate side and underside charts.
    n, r = 192, .646
    verts = [(*outline(r, i*tau/n), z)
             for z in (.76, .746) for i in range(n)]
    faces = [list(range(n)), list(reversed(range(n, n*2)))]
    uv, uv2 = [], []
    for j, face in enumerate(faces):
        for k in face:
            x, y, _ = verts[k]
            uv.append((.5+x/(r*2), .5+y/(r*2)))
            uv2.append((.25+.5*j+.36*x, .5+.36*y))
    for i in range(n):
        j = (i+1) % n
        faces.append([i, n+i, n+j, j])
        for u, v in [(i, 0), (i, 1), (i+1, 1), (i+1, 0)]:
            uv.append((u/n*3, v*.011))
            uv2.append((.02+.96*u/n, .1+.01*v))
    obj = make("Playing surface", verts, faces, cloth, uv, uv2)
    for p in obj.data.polygons:
        p.use_smooth = False


disc()
turn("Bullnose apron", [(.644,.745),(.648,.757),(.65,.76),(.66,.761),
     (.71,.761),(.72,.756),(.798,.751),(.806,.748),(.811,.743),(.812,.737),
     (.811,.732),(.807,.728),(.802,.726),(.799,.72),(.799,.682),
     (.795,.678),(.79,.677),(.79,.671),(.796,.667),(.796,.661),
     (.79,.655),(.76,.654),(.64,.66),(.64,.73)], wood)
turn("Deck", [(.005,.745),(.646,.745),(.646,.735),(.64,.708),(.005,.708)], wood, 1, 96)
turn("Padded rail", [(.713,.766),(.715,.779),(.72,.789),(.726,.795),
     (.732,.798),(.735,.7983),(.737,.7977),(.739,.799),(.746,.8),
     (.763,.801),(.779,.8),(.783,.7985),(.785,.799),(.791,.797),(.798,.792),
     (.803,.785),(.806,.774),(.806,.764),(.803,.756),(.796,.751),(.729,.751),
     (.718,.754),(.714,.758)], leather, 22, 256)
for r, h, size, finish_mat in [
    (.646,.758,.0027,ebony),(.649,.76,.0018,brass),(.655,.761,.0011,brass),
    (.702,.761,.001,brass),(.709,.761,.003,ebony),(.714,.764,.0022,brass),
    (.806,.751,.0028,brass),(.8,.718,.0019,brass),(.8,.688,.0013,brass),
    (.791,.674,.003,ebony),(.786,.655,.002,brass)]:
    bead("Binding %d" % round(1000*h), r, h, size, finish_mat)

turn("Fluted column", [(.042,.71),(.245,.71),(.249,.689),(.24,.677),
     (.216,.667),(.21,.637),(.176,.609),(.142,.576),(.134,.532),
     (.127,.515),(.117,.34),(.123,.268),(.138,.236),(.155,.22),
     (.171,.182),(.183,.13),(.05,.13)], wood, 4, 256, .0028)
turn("Stepped plinth", [(.045,.16),(.206,.16),(.21,.151),(.21,.134),
     (.235,.108),(.344,.076),(.371,.074),(.379,.065),(.379,.056),
     (.373,.051),(.372,.03),(.382,.025),(.386,.015),(.382,.003),(.04,.003)], wood, 5)
for r, z, t in [(.25,.694,.005),(.135,.532,.005),(.14,.24,.005),
                (.21,.15,.004),(.374,.044,.004),(.379,.005,.005)]:
    bead("Ferrule %d" % round(z*1000), r, z, t, brass)


def stitching():
    verts, faces, uv = [], [], []
    # Two continuous saddle seams. Each stitch arches into the pressed groove.
    for row, (radius, height, count) in enumerate([(.737,.7983,530),(.783,.7991,565)]):
        if square:
            count = 672
        for i in range(count):
            start = len(verts)
            for t in (-.38, -.21, .21, .38):
                a = tau*(i+t)/count
                for side in range(5):
                    b = tau*side/5
                    r = radius+.00088*cos(b)+.0009*t
                    z = height+.00083*sin(b)+.0007-.013*t*t
                    verts.append((*outline(r,a),z))
            for j in range(3):
                for k in range(5):
                    corners = [(j,k),(j+1,k),(j+1,k+1),(j,k+1)]
                    faces.append([start+u*5+v%5 for u,v in corners])
                    uv.extend([((i+.1+u*.25)/count, .5*row+.05+.08*v) for u,v in corners])
    make("Double saddle stitch", verts, faces, thread, uv, uv, detail)


def marquetry():
    verts, faces, uv = [], [], []
    for i in range(32):
        a = (i+.5)*tau/32
        r = .678
        height = .013 if i%2 == 0 else .006
        for dx, dy in [(height,0),(0,height*.58),(-height,0),(0,-height*.58)]:
            if square:
                x, y = outline(r+dx, a+dy*tau/5.72)
            else:
                x, y = (r+dx)*cos(a)-dy*sin(a), (r+dx)*sin(a)+dy*cos(a)
            verts.append((x,y,.76128))
            uv.append((.5+dx*24,(i+.5+dy*46)/32))
        faces.append(list(range(i*4,i*4+4)))
    make("Inlaid lozenges",verts,faces,ivory,uv,uv,detail)


def rack():
    # Extruded ogee with a raked card slot. Its origin is the bottom of the holder.
    profile = [(-.028,0),(.026,0),(.028,.004),(.027,.026),(.023,.03),
               (.012,.03),(.004,.008),(-.004,.008),(.001,.022),
               (-.009,.022),(-.012,.019),(-.014,.013),(-.025,.012),(-.028,.008)]
    verts = [(x,y,z) for x in (-.092,.092) for y,z in profile]
    n = len(profile)
    faces = [list(reversed(range(n))),list(range(n,2*n))]
    uv, uv2 = [], []
    for i, face in enumerate(faces):
        for k in face:
            x,y,z = verts[k]
            uv.append((y*3,z*3))
            uv2.append((.26+.48*i+y*6,.68+z*7))
    for j in range(n):
        k = (j+1) % n
        faces.append([j,k,n+k,n+j])
        for x, v in [(0,j),(0,j+1),(1,j+1),(1,j)]:
            uv.append((x*.69,v*.042))
            uv2.append((.02+x*.96,.02+v*.55/n))
    ob = make("CardRack",verts,faces,wood,uv,uv2,props)
    for p in ob.data.polygons:
        p.use_smooth = False
    bevel = ob.modifiers.new("Hand eased edges","BEVEL")
    bevel.width, bevel.segments, bevel.harden_normals = .0016, 3, True
    ob.modifiers.new("Polished faces","WEIGHTED_NORMAL")
    ob.location = (0,.475,.7605)


stitching()
marquetry()
rack()
# In Blender use a color multiply so glTF retains both albedo and a tint factor.
nodes = cloth.node_tree.nodes
socket = nodes.get("Principled BSDF").inputs["Base Color"]
tex = socket.links[0].from_socket
mul = nodes.new("ShaderNodeMix")
mul.data_type = "RGBA"
mul.location = (-430, 330)
mul.blend_type = "MULTIPLY"
mul.inputs[0].default_value = 1
mul.inputs[7].default_value = (.009,.116,.073,1)
cloth.node_tree.links.new(tex, mul.inputs[6])
cloth.node_tree.links.new(mul.outputs[2], socket)


def marker(name, xyz, angle=0, tilt=0):
    ob = bpy.data.objects.new(name, None)
    locators.objects.link(ob)
    ob.empty_display_type = "ARROWS"
    ob.empty_display_size = .055
    ob.location = xyz
    ob.rotation_euler = (tilt, 0, angle)
    return ob


marker("TableCenter", (0,0,.76))["radius"] = .646
pitch, distance = radians(38), 1.29
marker("Camera_Default", (0,-distance*cos(pitch),.76+distance*sin(pitch)),
       tilt=pi/2-pitch)["fov"] = 45
marker("Light_Main", (-.23,.14,1.94))
for i in range(4):
    a = (i-2)*pi/2
    def polar(radius, height, offset=0):
        return (-radius*sin(a),radius*cos(a)+offset,height)
    marker("Seat_"+str(i), polar(1.15,.55), a)
    marker("HandAnchor_"+str(i), polar(.475 if i%2 == 0 else .54,.76,
                                      .108 if i%2 else 0), a*.65 if i%2 else a)
    marker("PlayArea_"+str(i), polar(.028,.76), a)

BLEND.parent.mkdir(exist_ok=True)
assert bpy.ops.wm.save_as_mainfile(filepath=str(BLEND), compress=True) == {"FINISHED"}
runpy.run_path(str(ROOT / "scripts" / "export-walnut.py"))
