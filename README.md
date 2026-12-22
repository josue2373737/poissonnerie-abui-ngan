# Poissonnerie Abui ngan

![Affiche de la poissonnerie](docs/assets/affiche-abui-ngan.webp)

> La qualité d'abord, le sourire après.

Application web installable (PWA) pour gérer la poissonnerie depuis un smartphone : boutique en ligne, vente en boutique par QR code, stocks au kilogramme, commandes, livraisons et finances. Devise : FCFA.

## Documents

- [Cahier des charges](docs/cahier-des-charges.md)
- [Ce qu'il faut avant de commencer](docs/prerequis.md)
- Conception : [besoins](docs/conception/01-besoins.md), [architecture et arborescence](docs/conception/02-architecture.md), [charte graphique](docs/conception/03-charte-graphique.md)
- [Maquettes mobiles](maquettes/index.html) : ouvrir le fichier dans un navigateur
- [Installation et premier compte](docs/installation.md)
- [Vente au comptoir](docs/vente-au-comptoir.md)
- [Guide d'utilisation](docs/guide-utilisation.md)
- [Audit](docs/audit.md), [décisions à valider](docs/decisions.md), [tests et résultats](docs/tests.md)

## Technologies

React + Vite + TypeScript, Vite PWA, Supabase (PostgreSQL, authentification, stockage). Hébergement : Cloudflare, en ligne sur https://abui-ngan.pehajosuemagloire.workers.dev (mise à jour : `npm run mettre-en-ligne`).

## Avancement

- [ ] Phase 1 : conception et identité graphique (livrée, à valider par la propriétaire)
- [ ] Phase 2 : catalogue et administration (développée, à essayer avec de vraies données)
- [ ] Phase 3 : ventes physiques par QR code (développée, règles testées en base, à essayer)
- [ ] Phase 4 : boutique en ligne (développée, règles testées en base, à essayer)
- [ ] Phase 5 : finances et livraisons (développée, règles testées en base, à essayer)
- [ ] Phase 6 : personnalisation et fidélisation (en partie)
- [ ] Phase 7 : tests et mise en production
