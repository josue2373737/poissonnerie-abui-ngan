import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { Profil } from './types'

type Etat = { chargement: boolean; session: Session | null; profil: Profil | null; horsLigne: boolean }
const Contexte = createContext<Etat>({ chargement: true, session: null, profil: null, horsLigne: false })

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [profil, setProfil] = useState<{ id: string; valeur: Profil | null; echec: boolean } | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_evenement, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const id = session?.user.id
  useEffect(() => {
    if (!id) return
    supabase.from('profils').select('*').eq('id', id).maybeSingle()
      .then(({ data, error }) => setProfil({ id, valeur: data as Profil | null, echec: !!error }))
  }, [id])

  const chargement = session === undefined || (!!id && profil?.id !== id)
  return (
    <Contexte.Provider value={{ chargement, session: session ?? null, profil: id && profil?.id === id ? profil.valeur : null, horsLigne: !!id && profil?.id === id && profil.echec }}>
      {children}
    </Contexte.Provider>
  )
}

export const useAuth = () => useContext(Contexte)
