import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Compile the shared workspace package straight from source so edits hot-reload.
const sharedSrc = path.resolve(import.meta.dirname, "../shared/src/index.ts");

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@notn/shared": sharedSrc,
      "@": path.resolve(import.meta.dirname, "src"),
    },
  },
  optimizeDeps: {
    exclude: ["@notn/shared"],
  },
  server: {
    port: 5173,
    fs: { allow: [path.resolve(import.meta.dirname, "..")] },
  },
});
