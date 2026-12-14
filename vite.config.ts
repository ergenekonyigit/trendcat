import { defineConfig } from "vite"

export default defineConfig({
  base: "./",
  publicDir: "public",
  server: {
    proxy: {
      "/api/github-trending": {
        target: "https://github.com",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/github-trending/, "/trending")
      }
    }
  },
  build: {
    outDir: "dist",
    emptyOutDir: true
  }
})
