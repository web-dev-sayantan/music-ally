import { cloudflare } from "@cloudflare/vite-plugin";
import { fileRoutes } from "filesystem-routing/vite";
import { defineConfig, lazyPlugins } from "vite-plus";
import solid from "@solidjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import solidV2 from "eslint-plugin-solid/configs/v2";

export default defineConfig({
  optimizeDeps: {
    exclude: ["@ui-sdk/core"],
  },
  staged: {
    "*": "vp check --fix",
  },
  fmt: {},
  lint: {
    jsPlugins: [
      { name: "vite-plus", specifier: "vite-plus/oxlint-plugin" },
      "eslint-plugin-solid",
    ],
    ignorePatterns: ["**/*.gen.*", "dist", ".cloudflare"],
    settings: solidV2.settings,
    rules: {
      ...solidV2.rules,
      "vite-plus/prefer-vite-plus-imports": "error",
    },
    options: { typeAware: true, typeCheck: true },
  },
  plugins: lazyPlugins(() => [
    !process.env.VITEST && cloudflare({ viteEnvironment: { name: "ssr" } }),
    tailwindcss(),
    solid({
      start: {
        middleware: "./src/middleware.ts",
      },
      ssr: true,
      diagnostics: true,
      serverFunctions: { serverSetup: "./src/server-config.ts" },
      extensions: [".jsx", ".tsx"],
    }),
    fileRoutes({ httpMethods: true, types: true }),
  ]),
  server: {
    port: 3000,
  },
  test: {
    globals: false,
    environment: "jsdom",
    setupFiles: ["./vitest-setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    passWithNoTests: true,
  },
  build: {
    target: "esnext",
    assetsInlineLimit: 0,
  },
});
