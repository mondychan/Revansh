import { copyFileSync, cpSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { build } from "vite";

const dir = import.meta.dirname;
const web = resolve(dir, "../web");
const out = resolve(dir, "dist/app");
// Reuse the web build's content pruning and licence notices. A single classic
// script avoids module loading restrictions on file URLs on older televisions.
await build({
  root: web,
  configFile: resolve(web, "vite.config.ts"),
  publicDir: false,
  base: "./",
  plugins: [
    {
      name: "packaged-tv",
      enforce: "pre",
      resolveId(id, importer) {
        if (id === "./platform.ts" && importer?.endsWith("/tv/main.ts")) return resolve(dir, "platform.ts");
      },
      config(config) {
        config.build.target = "chrome68";
        config.build.rollupOptions = {
          input: resolve(web, "src/tv/main.ts"),
          output: {
            format: "iife",
            codeSplitting: false,
            entryFileNames: "game.js",
            assetFileNames: "[name][extname]",
          },
        };
      },
    },
  ],
  build: {
    outDir: out,
    emptyOutDir: true,
    target: "chrome68",
    cssTarget: "chrome68",
    cssCodeSplit: false,
    modulePreload: false,
    assetsInlineLimit: 1000000,
  },
});
mkdirSync(out, { recursive: true });
cpSync(resolve(dir, "app"), out, { recursive: true });
copyFileSync(resolve(web, "src/shared/wordmark.svg"), resolve(out, "wordmark.svg"));
