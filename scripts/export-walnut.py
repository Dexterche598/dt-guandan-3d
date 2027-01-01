"""Re-export the saved Blender file, including any manual work, and reimport for QA."""
from pathlib import Path

import sys
import bpy

assert bpy.app.background, "Run in a disposable background process"
ROOT = Path(__file__).resolve().parents[1]
name = "square" if "--square" in sys.argv else "walnut"
BLEND = ROOT / "assets" / (name + ".blend")
GLB = ROOT / "web" / "art" / (name + ".glb")
assert bpy.ops.wm.open_mainfile(filepath=str(BLEND)) == {"FINISHED"}
assert all(im.packed_file for im in bpy.data.images if im.type == "IMAGE")
assert bpy.ops.export_scene.gltf(filepath=str(GLB), export_format="GLB", export_yup=True,
                                 export_apply=True, export_extras=True,
                                 export_texcoords=True, export_normals=True) == {"FINISHED"}
bpy.ops.wm.read_factory_settings(use_empty=True)
assert bpy.ops.import_scene.gltf(filepath=str(GLB)) == {"FINISHED"}
meshes = list(bpy.data.meshes)
assert len(bpy.data.images) >= 9
assert all(len(m.uv_layers) >= 2 for m in meshes)
assert abs(bpy.data.objects["TableCenter"].location.z-.76) < 1e-5
assert abs(bpy.data.objects["Playing surface"].dimensions.x-1.292) < 1e-5
assert bpy.data.objects["Playing surface"].data.polygons[0].normal.z > .99
if name == "square":
    top = bpy.data.objects["Playing surface"]
    assert abs(top.dimensions.y-1.292) < 1e-5
    assert max(v.co.x+v.co.y for v in top.data.vertices) > 1.22
print("Round trip:", len(meshes), "meshes,", sum(len(m.loop_triangles) for m in meshes),
      "triangles,", GLB.stat().st_size, "bytes")
