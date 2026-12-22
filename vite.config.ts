import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // L'utilisateur choisit le moment de la mise à jour : jamais de rechargement au milieu d'une vente.
      registerType: 'prompt',
      manifest: {
        name: 'Poissonnerie Abui ngan',
        short_name: 'Abui ngan',
        description: "La qualité d'abord, le sourire après.",
        lang: 'fr',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        id: '/',
        orientation: 'portrait',
        categories: ['food', 'shopping', 'business'],
        theme_color: '#082d43',
        background_color: '#f8fbfc',
        icons: [
          { src: '/icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icone-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        importScripts: ['/sw-transition.js'],
        globIgnores: ['sw-transition.js'],
        globPatterns: ['**/*.{js,css,html,png,jpg}', '**/*latin-*.woff2'],
        runtimeCaching: [
          {
            // Catalogue public consultable hors connexion. Les coûts et le stock détaillé ne sont jamais mis en cache.
            // Workbox exige que le motif couvre l'adresse dès le début pour un autre domaine.
            urlPattern: /^https:\/\/[^/]+\/rest\/v1\/produits\?.*actif=eq\.true/,
            handler: 'NetworkFirst',
            options: { cacheName: 'catalogue', networkTimeoutSeconds: 5 },
          },
          {
            urlPattern: /^https:\/\/[^/]+\/rest\/v1\/categories\?/,
            handler: 'NetworkFirst',
            options: { cacheName: 'catalogue', networkTimeoutSeconds: 5 },
          },
          {
            urlPattern: /^https:\/\/[^/]+\/storage\/v1\/object\/public\/produits\//,
            handler: 'CacheFirst',
            options: { cacheName: 'photos', cacheableResponse: { statuses: [0, 200] }, expiration: { maxEntries: 80 } },
          },
        ],
      },
    }),
  ],
})
