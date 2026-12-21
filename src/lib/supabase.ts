import { createClient } from '@supabase/supabase-js'

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
)

// Un chemin commençant par « / » désigne une photo d'illustration livrée avec l'application.
export const estIllustration = (chemin: string) => chemin.startsWith('/')
export const urlPhoto = (chemin: string) => (estIllustration(chemin) ? chemin : supabase.storage.from('produits').getPublicUrl(chemin).data.publicUrl)
