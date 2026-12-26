import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.ts", "src/testing.ts"],
  format: ["esm"],
  target: "es2022",
  platform: "neutral",
  dts: true,
  unbundle: true,
  clean: true,
  sourcemap: true,
});
