import ts from "typescript";
import { readFileSync, writeFileSync } from "node:fs";
import { format } from "prettier";
const scene = process.argv.includes("--scene");
const input = scene ? "scene" : "cards";
const command = scene ? "sync-scene" : "sync-rules";
const output = scene ? "scene" : "rules";
const file = new URL(`../web/${output}.js`, import.meta.url);
const { outputText } = ts.transpileModule(
  readFileSync(new URL(`../src/${input}.ts`, import.meta.url), "utf8"),
  {
    compilerOptions: {
      target: ts.ScriptTarget.ES2023,
      module: ts.ModuleKind.ESNext,
      newLine: ts.NewLineKind.LineFeed,
    },
  },
);
const txt = await format(
  `// Generated from src/${input}.ts by pnpm ${command}. Edit the TypeScript source.\n` +
    outputText,
  { parser: "babel" },
);
if (process.argv.includes("--check")) {
  if (txt !== readFileSync(file, "utf8").replaceAll("\r\n", "\n"))
    throw Error(`Run pnpm ${command} to update web/${output}.js`);
} else writeFileSync(file, txt);
