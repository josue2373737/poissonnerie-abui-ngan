import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import '@fontsource/oswald/600.css'
import '@fontsource/source-sans-3/400.css'
import '@fontsource/source-sans-3/600.css'
import '@fontsource/source-sans-3/700.css'
import './styles.css'
import { AuthProvider } from './lib/auth'
import Catalogue from './pages/Catalogue'
import Connexion from './pages/Connexion'
import Admin from './pages/admin/Admin'

// L'administration n'est téléchargée que par le personnel (économie de données).
const page = (charger: () => Promise<{ default: React.ComponentType }>) => async () => ({ Component: (await charger()).default })

const routeur = createBrowserRouter([
  { path: '/', element: <Catalogue /> },
  { path: '/connexion', element: <Connexion /> },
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
      { path: 'equipe', lazy: page(() => import('./pages/admin/Equipe')) },
    ],
  },
  { path: '*', element: <Catalogue /> },
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <RouterProvider router={routeur} />
    </AuthProvider>
  </StrictMode>,
)
