import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  // `assets/` holds the Blender models, so the compiled code goes to `app/`.
  build: { assetsDir: 'app', target: 'es2021', chunkSizeWarningLimit: 2600 },
  server: { port: 5173, host: true },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate', injectRegister: false, includeManifestIcons: false,
      workbox: { navigateFallbackDenylist: [/^\/(v1|docs|health|ready)/], clientsClaim: true, skipWaiting: true, globPatterns: ['**/*.{js,css,html,woff2,webp,png,glb,bin}'], maximumFileSizeToCacheInBytes: 6 * 1024 * 1024 },
      manifest: {
        name: 'Mitti', short_name: 'Mitti', description: 'One golden day of childhood in an Indian village.', id: './', start_url: './', scope: './',
        display: 'fullscreen', display_override: ['fullscreen', 'standalone'], orientation: 'any', background_color: '#2a120a', theme_color: '#8b2f17', categories: ['games', 'kids'],
        icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
      },
    }),
  ],
});
