import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { versionPlugin } from "./server/versionPlugin.ts";

export default defineConfig({
  plugins: [svelte(), versionPlugin()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    proxy: {
      "/api/ollama": {
        target: "http://127.0.0.1:11434",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/ollama/, ""),
      },
      "/api/lmstudio": {
        target: "http://127.0.0.1:1234",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/lmstudio/, ""),
      },
    },
  },
});


