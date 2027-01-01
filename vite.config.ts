import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
import { mkdirSync, copyFileSync } from "node:fs";

const local = (file: string) => fileURLToPath(new URL(file, import.meta.url));
// Keep original art and historical portraits out of the new client bundle.
const publicDir = local("./dist/vite-public");
mkdirSync(publicDir + "/art", { recursive: true });
// The vendored Three modules are local files, outside Vite's license inventory.
copyFileSync(
  local("./node_modules/three/LICENSE"),
  publicDir + "/three-license.txt",
);
for (const file of [
  "baize.webp",
  "hide.webp",
  "walnut.webp",
  "back.svg",
  "crest.svg",
  "walnut.glb",
  "square.glb",
  "salon.glb",
  "case.glb",
  "credits.html",
]) {
  copyFileSync(local("./web/art/" + file), publicDir + "/art/" + file);
}
const port = Number(process.env.DT_BACKEND_PORT ?? 8788);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw Error("Invalid DT_BACKEND_PORT");
const target = "http://127.0.0.1:" + port;
// Preserve Host and Origin for the Node adapter's same-origin check.
const proxy = { "/api/": { target }, "/ws/": { target, ws: true } };
export default defineConfig({
  root: local("./client"),
  publicDir,
  resolve: {
    alias: [
      { find: /^\.\/display\.js$/, replacement: local("./client/display.tsx") },
      { find: /^\.\/lobby\.js$/, replacement: local("./client/lobby.tsx") },
      { find: /^\.\/scene\.js$/, replacement: local("./src/scene.ts") },
    ],
  },
  server: {
    host: "127.0.0.1",
    strictPort: true,
    proxy,
    fs: {
      allow: [
        local("./client"),
        local("./web"),
        local("./node_modules"),
        local("./src/scene.ts"),
      ],
    },
  },
  preview: { host: "127.0.0.1", strictPort: true, proxy },
  build: {
    outDir: local("./dist/client"),
    license: { fileName: "licenses.md" },
    emptyOutDir: true,
    target: "es2023",
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.endsWith("/web/three-core.js")) return "three-core";
          if (id.endsWith("/web/three-module.js")) return "three-renderer";
        },
      },
    },
  },
});
