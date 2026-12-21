import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Poissonnerie Abui ngan',
        short_name: 'Abui ngan',
        description: "La qualité d'abord, le sourire après.",
        lang: 'fr',
        display: 'standalone',
        start_url: '/',
        theme_color: '#082d43',
        background_color: '#f8fbfc',
        icons: [
          { src: '/icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,jpg}', '**/*latin-*.woff2'],
        runtimeCaching: [
          {
            // Catalogue public consultable hors connexion. Les coûts et le stock détaillé ne sont jamais mis en cache.
            urlPattern: /\/rest\/v1\/produits\?.*actif=eq\.true/,
            handler: 'NetworkFirst',
            options: { cacheName: 'catalogue', networkTimeoutSeconds: 5 },
          },
          {
            urlPattern: /\/storage\/v1\/object\/public\/produits\//,
            handler: 'CacheFirst',
            options: { cacheName: 'photos', expiration: { maxEntries: 80 } },
          },
        ],
      },
    }),
  ],
})
