import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// The page is index.html at the root; the towns' data files live in public/towns and are fetched at play time.
export default defineConfig({
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    // Three.js is about 650 kB of script (170 kB gzipped); warn only above that.
    chunkSizeWarningLimit: 900,
  },
  // host: true puts the server on the LAN too, so a phone on the same Wi-Fi can open the address Vite prints.
  // 5174, not Vite's usual 5173: another game on Robin's PC holds 5173 (2026-11-04).
  server: { port: 5174, strictPort: true, host: true },
  preview: { port: 4174, strictPort: true, host: true },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'MrDriver: På gatan',
        short_name: 'På gatan',
        description: 'På gatan i riktiga städer: gå, kör, ta bilar, skaka av polisen, sälj till skroten.',
        lang: 'sv',
        start_url: '/',
        scope: '/',
        display: 'fullscreen',
        orientation: 'portrait',
        background_color: '#1b1f2a',
        theme_color: '#1b1f2a',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // The town files are JSON: cached too, so an installed game plays with no network.
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest,json}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
      // Off in dev: the browser pane and hot reload stay simple. `npm run build && npm run preview` has the real thing.
      devOptions: { enabled: false },
    }),
  ],
});
