import { defineConfig } from "tsdown";

const shared = defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  target: "es2022",
  platform: "neutral",
  unbundle: true,
  clean: true,
  sourcemap: true,
});

export default defineConfig([
  { ...shared, dts: true },
  // The same sources, but `isInBackground.native.ts` wins over `isInBackground.ts`. The types are the same.
  {
    ...shared,
    outDir: "dist/native",
    dts: false,
    inputOptions: {
      resolve: { extensions: [".native.ts", ".tsx", ".ts"] },
    },
  },
]);
