"""Make a new two-deck lacquer case, or export the saved editable source."""
from pathlib import Path
import math
import sys
import bpy

assert bpy.app.background
root = Path(__file__).resolve().parents[1]
source = root / "assets/case.blend"
out = root / "web/art/case.glb"


def material(name, color, metal, rough):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Roughness"].default_value = rough
    return mat


def rect(name, x, y, z, w, d, h, mat, bevel=0, angle=0):
    # Shop dimensions in mm, saved vertices in metres.
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x/1000, y/1000, z/1000))
    ob = bpy.context.object
    ob.name = name
    ob.dimensions = (w/1000, d/1000, h/1000)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    ob.rotation_euler.z = angle
    ob.parent = base
    ob.data.materials.append(mat)
    if bevel:
        mod = ob.modifiers.new("Rolled edge", "BEVEL")
        mod.width = bevel/1000
        mod.segments = 3
        mod.harden_normals = True
        ob.modifiers.new("Broad reflections", "WEIGHTED_NORMAL")


def line(x, y, a, b, width=0.8):
    rect("Gilt rule", (x+a)/2, (y+b)/2, 31.17, math.hypot(a-x, b-y),
         width, .22, brass, angle=math.atan2(b-y, a-x))


if "--new" in sys.argv:
    if source.exists():
        raise FileExistsError("Keep the edited case. Run without --new to re-export.")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = "METRIC"
    bpy.context.scene.unit_settings.scale_length = 1
    base = bpy.data.objects.new("CaseFoot", None)
    bpy.context.collection.objects.link(base)
    base.empty_display_size = .012
    base["capacity"] = 2
    enamel = material("Pine lacquer", (.009, .078, .059), .14, .28)
    brass = material("Satin gilt", (.86, .49, .16), .77, .25)
    dark = material("Ebony", (.012, .006, .004), .01, .43)
    rect("Plinth", 0, 0, 1.5, 146, 103, 3, dark, 1)
    rect("Body", 0, 0, 11.5, 148, 105, 19, enamel, 2)
    rect("Waist", 0, 0, 21, 148, 105, 1.6, brass, .48)
    rect("Lid", 0, 0, 26, 148, 105, 10, enamel, 2)
    rect("Latch", 0, -53, 21, 19, 3, 10, brass, 1.2)
    rect("Catch", 0, -54.6, 21, 10, 1.3, 4, dark, .45)
    for sx in (-1, 1):
        for sy in (-1, 1):
            rect("Corner shoe", sx*65, sy*52.42, 11, 14, 1, 16, brass, .42)
            for inset in (0, 3):
                x, y = sx*(67-inset), sy*(45-inset)
                line(x, 0, x, y-sy*9)
                line(0, y, x-sx*9, y)
                line(x-sx*9, y, x, y-sy*9)
            line(0, 34*sy, 29*sx, 0, 1.4)
            line(0, 30*sy, 25*sx, 0)
            for i in range(4):
                line((35-i*2)*sx, i*4*sy+sy*2, (57-i*4)*sx, i*4*sy+sy*2, 1.25)
    # Raised spade escutcheon. Keep the outline editable as a closed spline.
    curve = bpy.data.curves.new("Spade outline", "CURVE")
    curve.dimensions = "2D"
    curve.fill_mode = "BOTH"
    curve.extrude = .00025
    curve.bevel_depth = .00024
    curve.resolution_u = 6
    spline = curve.splines.new("BEZIER")
    pts = [(0,18),(-13,1),(-11,-7),(-3,-6),(-6,-15),(6,-15),(3,-6),(11,-7),(13,1)]
    spline.bezier_points.add(len(pts)-1)
    for i, (x,y) in enumerate(pts):
        pt = spline.bezier_points[i]
        pt.co = (x/1000, y/1000, 0)
        pt.handle_left_type = pt.handle_right_type = "AUTO" if i in (1,2,7,8) else "VECTOR"
    spline.use_cyclic_u = True
    seal = bpy.data.objects.new("Spade", curve)
    bpy.context.collection.objects.link(seal)
    seal.parent = base
    seal.location.z = .0313
    curve.materials.append(brass)
    assert bpy.ops.wm.save_as_mainfile(filepath=str(source)) == {"FINISHED"}

assert bpy.ops.wm.open_mainfile(filepath=str(source)) == {"FINISHED"}
# Collapse only this in-memory export copy.
bpy.ops.object.select_all(action="DESELECT")
parts = list(bpy.data.objects["CaseFoot"].children)
for ob in parts:
    ob.select_set(True)
bpy.context.view_layer.objects.active = bpy.data.objects["Body"]
bpy.ops.object.convert(target="MESH")
bpy.ops.object.join()
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(island_margin=.003)
bpy.ops.object.mode_set(mode="OBJECT")
bpy.context.object.data.uv_layers.new(name="Lightmap")
assert bpy.ops.export_scene.gltf(filepath=str(out), export_format="GLB", export_yup=True,
                                export_extras=True) == {"FINISHED"}
bpy.ops.wm.read_factory_settings(use_empty=True)
assert bpy.ops.import_scene.gltf(filepath=str(out)) == {"FINISHED"}
part = bpy.data.objects["CaseFoot"].children[0]
assert len(part.data.uv_layers) == 2
assert abs(part.dimensions.x-.148)<.0001 and .031 < part.dimensions.z < .033
assert abs(min((part.matrix_world @ v.co).z for v in part.data.vertices))<.00001
print("CaseFoot OK", tuple(part.dimensions), len(part.data.loop_triangles), out.stat().st_size)
