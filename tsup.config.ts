import { defineConfig } from "tsup";

export default defineConfig([
  {
    entry: { cli: "src/cli.ts", action: "src/action.ts" },
    format: ["esm"],
    target: "node20",
    platform: "node",
    noExternal: [/.*/],
  },
  {
    entry: { index: "src/index.ts" },
    format: ["esm"],
    target: "node20",
    platform: "node",
    dts: true,
  },
]);
