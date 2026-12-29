"""Export the saved salon assemblies and validate their installed dimensions."""
from pathlib import Path
from math import hypot
import bpy

assert bpy.app.background
root = Path(__file__).resolve().parents[1]
glb = root/"web/art/salon.glb"
assert bpy.ops.wm.open_mainfile(filepath=str(root/"assets/salon.blend")) == {"FINISHED"}
assert bpy.ops.export_scene.gltf(filepath=str(glb), export_format="GLB", export_yup=True,
        export_vertex_color="ACTIVE", export_apply=True, export_texcoords=True,
        export_normals=True) == {"FINISHED"}
bpy.ops.wm.read_factory_settings(use_empty=True)
assert bpy.ops.import_scene.gltf(filepath=str(glb)) == {"FINISHED"}
chair = bpy.data.objects["ClubChair"]
lamp = bpy.data.objects["LibraryPendant"]
assert len(lamp.children) and len(chair.children)
points = []
for ob in chair.children:
    assert len(ob.data.uv_layers) == 2
    assert ob.data.color_attributes
    points.extend(ob.matrix_world @ v.co for v in ob.data.vertices)
feet = [o for o in chair.children if o.name.startswith("Shoe")]
assert len(feet)==4
assert all(abs(min((o.matrix_world @ v.co).z for v in o.data.vertices)) < .00001 for o in feet)
top = max(v.z for v in points)
pad = bpy.data.objects["Seat pad"]
seat = max((pad.matrix_world @ v.co).z for v in pad.data.vertices)
assert .44 < seat < .49 and 1.08 < top < 1.18
# Clearance to the lower apron (1.15 m Seat_2 radius, 0.812 m outside rim).
inside = [v for v in points if hypot(v.x, v.y+1.15) <= .812]
clearance = .655-max(v.z for v in inside)
assert clearance > .02, clearance
cup = bpy.data.objects["CoffeeSet"]
assert len(cup.children) == 8
assert abs(min((o.matrix_local @ v.co).z for o in cup.children for v in o.data.vertices))<.00001
for part in (chair,lamp,cup):
    print(part.name,len(part.children),"parts",sum(len(o.data.loop_triangles) for o in part.children),"triangles")
print("Seat, crest, conservative apron gap (m)",seat,top,clearance,"GLB",glb.stat().st_size)
