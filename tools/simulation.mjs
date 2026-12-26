import { readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { build } from "vite";

const root = resolve(import.meta.dirname, "..");
await build({
  root,
  configFile: false,
  publicDir: false,
  ssr: { noExternal: true },
  plugins: [
    {
      name: "headless-games",
      enforce: "pre",
      transform(code, id) {
        if (/\/games\/[^/]+\/index\.ts$/.test(id))
          return code.replace(/import\("\.\/view\/index\.ts"\)/g, 'Promise.reject(new Error("No display"))');
      },
    },
  ],
  build: {
    ssr: resolve(root, "apps/server/src/simulation.ts"),
    target: "node22",
    outDir: resolve(root, "apps/server/dist"),
    rollupOptions: { output: { entryFileNames: "simulation.mjs" } },
  },
});

writeFileSync(
  resolve(root, "apps/server/dist/games.json"),
  JSON.stringify(
    readdirSync(resolve(root, "games"), { withFileTypes: true })
      .filter((d) => d.isDirectory() && !d.name.startsWith("_"))
      .map((d) => d.name),
  ),
);
