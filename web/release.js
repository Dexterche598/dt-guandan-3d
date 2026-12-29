// Geometry, shadow maps and PBR textures can be shared by multiple chairs,
// cards or racks. Collect everything before releasing any owner.
export function release(...roots) {
  const resources = new Set();
  const images = new Set();
  function collect(value) {
    if (!value || resources.has(value)) return;
    if (Array.isArray(value)) return value.forEach(collect);
    if (value.dispose) resources.add(value);
    if (value.isTexture && value.image?.close) images.add(value.image);
    if (value.isMaterial)
      for (const field of Object.values(value))
        if (field?.isTexture) collect(field);
  }
  for (const root of roots) {
    if (!root?.traverse) {
      collect(root);
      continue;
    }
    root.traverse((node) => {
      collect(node.geometry);
      collect(node.material);
      collect(node.shadow);
      collect(node.environment);
      if (node.isInstancedMesh) collect(node);
    });
  }
  for (const resource of resources) resource.dispose();
  for (const image of images) image.close();
}
