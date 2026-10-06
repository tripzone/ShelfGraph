import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      // Precache only the built app shell (JS/CSS/HTML/icons) — Firestore, Auth and Storage
      // traffic goes straight to the network, never through the service worker's cache.
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
      },
      manifest: {
        name: 'ShelfGraph',
        short_name: 'ShelfGraph',
        description: 'Track what you read, queue what’s next, and discover your next favorite book.',
        start_url: '/read',
        scope: '/',
        display: 'standalone',
        background_color: '#fafafa',
        theme_color: '#4f8396',
        icons: [
          { src: '/pwa/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/pwa/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: '/pwa/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
})
