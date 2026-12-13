import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  build: {
    outDir: 'site',
    target: 'es2022',
    // Clear stale chunks before publishing the single playable entry.
    emptyOutDir: true,
  },
})
