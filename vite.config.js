import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import routeMetadataPlugin from './scripts/route-metadata-plugin.mjs'
import assetCachePlugin from './scripts/asset-cache-plugin.mjs'

// The scroll-driven 3D prototype on the home page is off unless the build sets
// VITE_SCROLL_3D=true. The alias picks the module at resolve time, so with the
// flag off nothing from src/components/Scroll3D/ (three.js, the model, the
// still image) is resolved or emitted; scripts/scroll3d-flag-check.mjs proves it.
const flag = (mode, name) => loadEnv(mode, fileURLToPath(new URL('.', import.meta.url)), 'VITE_')[name] === 'true'
// The 3D featured-work stage (VITE_FEATURED_3D=true) works the same way. It
// brings the katana with it, so a build with both flags leaves the separate
// scroll-3D section out: one katana moment per page.
const featured3dOn = (mode) => flag(mode, 'VITE_FEATURED_3D')
const featured3dEntry = (on) =>
  fileURLToPath(new URL(`./src/components/Featured3D/${on ? 'entry.jsx' : 'entry-off.js'}`, import.meta.url))
const scroll3dOn = (mode) => flag(mode, 'VITE_SCROLL_3D') && !featured3dOn(mode)
const scroll3dEntry = (on) =>
  fileURLToPath(new URL(`./src/components/Scroll3D/${on ? 'entry.jsx' : 'entry-off.js'}`, import.meta.url))

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), routeMetadataPlugin(), assetCachePlugin()],
  resolve: {
    alias: {
      'scroll3d-entry': scroll3dEntry(scroll3dOn(mode)),
      'featured3d-entry': featured3dEntry(featured3dOn(mode)),
    },
  },
  // A literal flag lets the home page's `=== 'true' &&` guard fold away. With
  // the flag off, the page renders exactly as before; the entry chunk differs
  // by about 10 bytes gzipped, so its file name changes.
  define: {
    'import.meta.env.VITE_SCROLL_3D': JSON.stringify(scroll3dOn(mode) ? 'true' : 'false'),
    'import.meta.env.VITE_FEATURED_3D': JSON.stringify(featured3dOn(mode) ? 'true' : 'false'),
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
