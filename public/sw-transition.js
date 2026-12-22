// Chargé par le service worker. Les versions publiées avant le 22 décembre 2026 ne savent pas
// proposer « Actualiser » et resteraient bloquées : on les remplace une seule fois, d'office.
// Ensuite la marque existe, et chaque mise à jour attend l'accord de l'utilisateur.
const MARQUE = 'mise-a-jour-proposee'
let remplacer = false
self.addEventListener('install', e => e.waitUntil((async () => {
  remplacer = !!self.registration.active && !(await caches.has(MARQUE))
  if (remplacer) await self.skipWaiting()
})()))
self.addEventListener('activate', e => e.waitUntil((async () => {
  await caches.open(MARQUE)
  if (!remplacer) return
  await self.clients.claim()
  const pages = await self.clients.matchAll({ type: 'window' })
  // Sans attendre la fin : une page ne se recharge qu'une fois cette activation terminée.
  pages.forEach(p => p.navigate(p.url).catch(() => {}))
})()))
