import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";
export default defineConfig({
  base: "/web/dashboard/",
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: {
    port: 5173,
    fs: { allow: [fileURLToPath(new URL("..", import.meta.url))] },
    proxy: {
      "/api": {
        target: process.env.META_BI_BACKEND || "http://127.0.0.1:5500",
      },
      "/data": {
        target: process.env.META_BI_BACKEND || "http://127.0.0.1:5500",
      },
      "/web/executive-report.js": {
        target: process.env.META_BI_BACKEND || "http://127.0.0.1:5500",
      },
    },
  },
  build: {
    outDir: "../web/dashboard",
    emptyOutDir: true,
    assetsInlineLimit: 1000000,
  },
});
