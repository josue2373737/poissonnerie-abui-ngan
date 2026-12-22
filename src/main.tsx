import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import '@fontsource/dm-sans/400.css'
import '@fontsource/dm-sans/600.css'
import '@fontsource/dm-sans/700.css'
import '@fontsource/manrope/500.css'
import '@fontsource/manrope/700.css'
import '@fontsource/playfair-display/600-italic.css'
import '@fontsource/playfair-display/700.css'
import '@fontsource/manrope/800.css'
import './styles.css'
import './lib/installation'
import Messages from './components/Messages'
import ErreurEcran from './components/ErreurEcran'
import { AuthProvider } from './lib/auth'
import Catalogue from './pages/Catalogue'
import Connexion from './pages/Connexion'
import Comptoir from './pages/Comptoir'
import Facture from './pages/Facture'
import Panier from './pages/Panier'
import Commande from './pages/Commande'
import Suivi from './pages/Suivi'
import MesCommandes from './pages/MesCommandes'
import Admin from './pages/admin/Admin'
import Vendeur from './pages/vendeur/Vendeur'

// L'administration n'est téléchargée que par le personnel (économie de données).
const page = (charger: () => Promise<{ default: React.ComponentType }>) => async () => ({ Component: (await charger()).default })

const routeur = createBrowserRouter([{ errorElement: <ErreurEcran />, children: [
  { path: '/', element: <Catalogue /> },
  { path: '/connexion', element: <Connexion /> },
  { path: '/panier', element: <Panier /> },
  { path: '/commande', element: <Commande /> },
  { path: '/suivi/:jeton', element: <Suivi /> },
  { path: '/mes-commandes', element: <MesCommandes /> },
  { path: '/livraisons', lazy: page(() => import('./pages/Livraisons')) },
  { path: '/comptoir', element: <Comptoir /> },
  { path: '/facture/:jeton', element: <Facture /> },
  {
    path: '/vendeur',
    element: <Vendeur />,
    children: [
      { index: true, lazy: page(() => import('./pages/vendeur/File')) },
      { path: 'preparer', lazy: page(() => import('./pages/vendeur/Preparer')) },
      { path: 'vente/:id', lazy: page(() => import('./pages/vendeur/Vente')) },
    ],
  },
  {
    path: '/admin',
    element: <Admin />,
    children: [
      { index: true, lazy: page(() => import('./pages/admin/Accueil')) },
      { path: 'produits', lazy: page(() => import('./pages/admin/Produits')) },
      { path: 'produits/:id', lazy: page(() => import('./pages/admin/FicheProduit')) },
      { path: 'stocks', lazy: page(() => import('./pages/admin/Stocks')) },
      { path: 'stocks/:id', lazy: page(() => import('./pages/admin/StockProduit')) },
      { path: 'plus', lazy: page(() => import('./pages/admin/Plus')) },
      { path: 'ventes', lazy: page(() => import('./pages/admin/Ventes')) },
      { path: 'commandes', lazy: page(() => import('./pages/admin/Commandes')) },
      { path: 'depenses', lazy: page(() => import('./pages/admin/Depenses')) },
      { path: 'rapports', lazy: page(() => import('./pages/admin/Rapports')) },
      { path: 'reductions', lazy: page(() => import('./pages/admin/Promotions')) },
      { path: 'qr', lazy: page(() => import('./pages/admin/QrCode')) },
      { path: 'equipe', lazy: page(() => import('./pages/admin/Equipe')) },
    ],
  },
  { path: '*', element: <Catalogue /> },
] }])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <RouterProvider router={routeur} />
      <Messages />
    </AuthProvider>
  </StrictMode>,
)
