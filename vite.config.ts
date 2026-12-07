import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath, URL } from "node:url";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";
import {
  contentSecurityPolicy,
  productionApiOrigin,
} from "./src/config/production-build";

export default defineConfig(({ command, mode }) => ({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    ...(command === "build"
      ? [
          (() => {
            const env = loadEnv(mode, process.cwd(), "VITE_");
            const origin = productionApiOrigin(
              env["VITE_API_BASE_URL"],
              process.env["EXPECTED_API_ORIGIN"],
            );
            let outputDir = "";
            return {
              name: "workmark-security-headers",
              configResolved(config: { build: { outDir: string } }) {
                outputDir = resolve(config.build.outDir);
              },
              writeBundle() {
                const path = resolve(outputDir, "staticwebapp.config.json");
                const config = JSON.parse(readFileSync(path, "utf8")) as {
                  globalHeaders: Record<string, string>;
                };
                config.globalHeaders["Content-Security-Policy"] =
                  contentSecurityPolicy(origin);
                writeFileSync(path, `${JSON.stringify(config, null, 2)}\n`);
              },
            };
          })(),
        ]
      : []),
  ],
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    css: true,
    restoreMocks: true,
    clearMocks: true,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          "router-vendor": ["react-router-dom"],
          "query-vendor": ["@tanstack/react-query"],
          "ui-vendor": [
            "@radix-ui/react-dropdown-menu",
            "@radix-ui/react-tooltip",
            "lucide-react",
          ],
        },
      },
    },
  },
}));
