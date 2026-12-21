const icone = (chemin: string) => () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={chemin} /></svg>

export const Menu = icone('M4 6h16M4 12h16M4 18h16')
export const Fermer = icone('M6 6l12 12M18 6L6 18')
export const Sac = icone('M5 8h14l-1 12H6zM9 8V6a3 3 0 016 0v2')
export const Coeur = icone('M12 20s-8-4.7-8-10.5A4.5 4.5 0 0112 7a4.5 4.5 0 018 2.500C20 15.3 12 20 12 20z')
export const Fleche = icone('M4 12h16M14 6l6 6-6 6')
export const Echoppe = icone('M4 10h16l-1.500-5h-13zM6 10v10h12V10M10 20v-5h4v5')
export const Poisson = icone('M3 12c3-5 7-6 10-6s6 3 7 6c-1 3-4 6-7 6s-7-1-10-6zM3 12l-1-4M3 12l-1 4M15.500 10.500h.01')
