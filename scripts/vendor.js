// The static adapter accepts only /[a-z-]+.js. Keep both modules local for offline rooms.
import { readFileSync, writeFileSync } from "node:fs";
const license = readFileSync("node_modules/three/LICENSE", "utf8");
for (const part of ["core", "module"]) {
  const js = readFileSync(
    "node_modules/three/build/three." + part + ".min.js",
    "utf8",
  );
  writeFileSync(
    "web/three-" + part + ".js",
    "/*" +
      license +
      "*/\n" +
      js.replaceAll("./three.core.min.js", "./three-core.js"),
  );
}
