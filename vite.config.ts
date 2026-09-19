import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [svelte()],
  root: path.resolve(__dirname, "studio"),
  base: "/studio/",
  build: {
    outDir: path.resolve(__dirname, "public/studio"),
    emptyOutDir: true,
  },
  server: {
    port: 5173,
  },
});

