import type { ExpoConfig } from "expo/config";

const config: ExpoConfig = {
  name: "Tact",
  slug: "tact-example",
  version: "0.1.0",
  platforms: ["ios", "android"],
  ios: { bundleIdentifier: "dev.tact.example" },
  android: { package: "dev.tact.example" },
};

export default config;
