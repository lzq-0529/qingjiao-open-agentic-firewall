import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// The global edition shares src with china; Chinese UI text becomes English while compiling.
import translateUi from "../i18n/babel-translate.mjs";

export default defineConfig({
  plugins: [react({ babel: { plugins: [translateUi] } })],
  base: "/",
  optimizeDeps: {
    include: ["react", "react-dom", "react-router-dom", "lucide-react", "pdfjs-dist", "react-markdown", "remark-gfm"],
  },
  server: {
    host: process.env.VITE_HOST || "127.0.0.1",
    port: Number(process.env.VITE_PORT) || 5173,
    strictPort: Boolean(process.env.VITE_PORT),
    proxy: {
      "/api": {
        target: process.env.VITE_API_TARGET || "http://127.0.0.1:8765",
        changeOrigin: true,
        timeout: 0,
        proxyTimeout: 0,
      },
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
