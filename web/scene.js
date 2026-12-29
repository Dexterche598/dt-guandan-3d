// Generated from src/scene.ts by pnpm sync-scene. Edit the TypeScript source.
export function sceneHost(load, changed, failed) {
  let epoch = 0;
  let current;
  let pending = false;
  function unload() {
    epoch++;
    pending = false;
    const previous = current;
    current = undefined;
    previous?.dispose();
    changed(undefined);
  }
  async function mount() {
    if (pending || current) return;
    const id = ++epoch;
    pending = true;
    try {
      const create = await load();
      if (epoch !== id) return;
      current = create();
      changed(current);
    } catch (error) {
      if (epoch !== id) return;
      unload();
      failed(error);
    } finally {
      if (epoch === id) pending = false;
    }
  }
  return { mount, unload };
}
