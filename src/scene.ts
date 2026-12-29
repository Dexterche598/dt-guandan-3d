// A scene owns the renderer and its listeners, never the room connection.
interface Scene {
  dispose(): void;
}
export function sceneHost<T extends Scene>(
  load: () => Promise<() => T>,
  changed: (scene: T | undefined) => void,
  failed: (error: unknown) => void,
) {
  let epoch = 0;
  let current: T | undefined;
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
