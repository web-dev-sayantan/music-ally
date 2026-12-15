import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "riyaz-studio",
    compatibilityDate: "2026-12-12",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint: "virtual:solid-ssr-handler",
    observability: {
      enabled: true,
    },
  },
});
