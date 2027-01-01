import { copyFileSync, cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import tailwind from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { readCountries } from "../src/lib/countries";
import { countryName } from "../src/lib/places";

const here = import.meta.dirname, root = resolve(here, ".."), out = resolve(here, "dist");
/** One name per country, in the middle of its largest piece of land. */
function labels() {
  const all = readCountries(JSON.parse(readFileSync(`${root}/public/data/world-50m.json`, "utf8"))), features = [];
  for (const { geometry: g, properties } of all.features) {
    let best = { size: 0, at: [0, 0] };
    for (const [ring] of g.type === "Polygon" ? [g.coordinates] : g.coordinates) {
      let a = 0, x = 0, y = 0;
      const [ox, oy] = ring[0]; // measured from a corner, which keeps small islands accurate
      for (let i = 1; i < ring.length; i++) { const px = ring[i - 1][0] - ox, py = ring[i - 1][1] - oy, qx = ring[i][0] - ox, qy = ring[i][1] - oy, c = px * qy - qx * py; a += c; x += (px + qx) * c; y += (py + qy) * c; }
      if (!a) continue;
      const lat = y / (3 * a) + oy, size = Math.abs(a / 2) * Math.cos((lat * Math.PI) / 180);
      if (size > best.size) best = { size, at: [x / (3 * a) + ox, lat] };
    }
    if (properties.id && best.size) features.push({ type: "Feature", properties: { name: countryName(properties.id), size: Number(best.size.toFixed(3)) }, geometry: { type: "Point", coordinates: best.at.map((n) => Number(n.toFixed(3))) } });
  }
  return JSON.stringify({ type: "FeatureCollection", features });
}

export default defineConfig({
  root: here, base: "./", publicDir: false,
  resolve: { alias: [
    { find: /^(@\/lib|\.)\/platform$/, replacement: resolve(here, "src/platform.ts") },
    { find: "./AccountPanel", replacement: resolve(here, "src/no-account.ts") },
    { find: "@/lib/pin-store", replacement: resolve(here, "src/pin-store.ts") },
    { find: "@/lib/map-style", replacement: resolve(here, "src/map-style.ts") },
    { find: "next/navigation", replacement: resolve(here, "src/next.tsx") },
    { find: "next/link", replacement: resolve(here, "src/next-link.ts") },
    { find: "next/image", replacement: resolve(here, "src/next-image.ts") },
    { find: /^@\//, replacement: `${root}/src/` },
  ] },
  build: { outDir: out, emptyOutDir: true, assetsDir: "app", chunkSizeWarningLimit: 3000, rollupOptions: { output: { entryFileNames: "app/[name].js", chunkFileNames: "app/[name].js", assetFileNames: "app/[name][extname]" } } },
  plugins: [react(), tailwind(), { name: "plain-tags", enforce: "post", transformIndexHtml: (html: string) => html.replace(/(<(?:script|link)[^>]*) crossorigin( (?:src|href)="\.\/)/g, "$1$2") }, { name: "app-files", closeBundle() {
    for (const d of ["data", "demo", "vendor"]) mkdirSync(`${out}/${d}`, { recursive: true });
    cpSync(`${root}/public/demo`, `${out}/demo`, { recursive: true });
    for (const f of ["cities.csv", "world-50m.json"]) copyFileSync(`${root}/public/data/${f}`, `${out}/data/${f}`);
    copyFileSync(`${root}/node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs`, `${out}/vendor/maplibre-gl-worker.js`);
    writeFileSync(`${out}/data/labels.json`, labels());
  } }],
});
