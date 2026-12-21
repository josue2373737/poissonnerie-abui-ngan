import { createClient } from '@supabase/supabase-js'

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
)

export const urlPhoto = (chemin: string) => supabase.storage.from('produits').getPublicUrl(chemin).data.publicUrl
