import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import routeMetadataPlugin from './scripts/route-metadata-plugin.mjs'
import assetCachePlugin from './scripts/asset-cache-plugin.mjs'

// The home page's scroll-driven 3D is on unless the build sets
// VITE_SCROLL_3D=false. The alias picks the module at resolve time, so with the
// flag off none of it (three.js, the scenes, the models) is resolved or emitted; scripts/scroll3d-flag-check.mjs proves it.
const scroll3dOn = (mode) => loadEnv(mode, fileURLToPath(new URL('.', import.meta.url)), 'VITE_').VITE_SCROLL_3D !== 'false'
const scroll3dEntry = (on) =>
  fileURLToPath(new URL(`./src/components/Scroll3D/${on ? 'entry.jsx' : 'entry-off.js'}`, import.meta.url))

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), assetCachePlugin(), routeMetadataPlugin()],
  resolve: {
    alias: { 'scroll3d-entry': scroll3dEntry(scroll3dOn(mode)) },
  },
  build: {
    // Terser packs the entry chunk ~3 kB gz tighter than esbuild, which keeps
    // it under the 100 kB gz budget (npm run check:bundle). Output is identical
    // in behaviour; only minification differs.
    minify: 'terser',
  },
  preview: {
    host: true,
    port: 4173,
    allowedHosts: ['one2-react-portfolio.onrender.com']
  }
}))
