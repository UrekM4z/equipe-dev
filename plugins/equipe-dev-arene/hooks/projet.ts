// Ce que la veille, la ronde et les agents laissent dans le dossier d'état, sans accès au moteur : tout est testable directement.
import type { Passages, Projet, Role, Veille, Village } from '../types'

export const PROJET_VIDE: Projet = { dossier: '', depot: '', site: '', autres: true, passages: {}, pause: false, journal: [] }

/** Passages mis à jour avec les agents au travail et ceux qui viennent de finir. Rend le même objet si rien ne change. */
export function noterPassages(passages: Passages, v: Village, finis: readonly { cle?: string; role: Role; id: string }[], session: string, date: string): Passages {
  let suivant = passages
  const poser = (cle: string, role: Role, agentId: string, statut: 'encours' | 'termine') => {
    const connu = suivant[cle]?.[role]
    if (connu?.agentId === agentId && connu.statut === statut) return
    suivant = { ...suivant, [cle]: { ...suivant[cle], [role]: { agentId, statut, session, date } } }
  }
  for (const a of Object.values(v.actifs)) if (a.cle) poser(a.cle, a.role, a.id, 'encours')
  for (const f of finis) if (f.cle) poser(f.cle, f.role, f.id, 'termine')
  return suivant
}

// --- Fichiers du dossier d'état : un contenu illisible donne `undefined` ---

type Objet = Record<string, unknown>
const objet = (v: unknown): Objet => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Objet) : {})
const texte = (v: unknown) => (typeof v === 'string' ? v : '')
function analyser(json: string): unknown {
  try {
    return JSON.parse(json)
  } catch {
    return undefined
  }
}

export function lirePassages(json: string): Passages | undefined {
  const lu = analyser(json)
  if (!lu || typeof lu !== 'object' || Array.isArray(lu)) return undefined
  return lu as Passages
}

export function ilYA(ms: number): string {
  const minutes = Math.floor(ms / 60000)
  if (minutes < 1) return 'à l’instant'
  if (minutes < 60) return `il y a ${minutes} min`
  const heures = Math.floor(minutes / 60)
  return heures < 24 ? `il y a ${heures} h` : `il y a ${Math.floor(heures / 24)} j`
}

export function lireVeille(json: string, maintenant: number): Veille | undefined {
  const lu = analyser(json)
  if (!lu) return undefined
  const v = objet(lu)
  const age = maintenant - Date.parse(texte(v.derniere))
  if (Number.isNaN(age)) return undefined
  // Le script réécrit ce fichier à chaque passage : trois passages manqués, et il ne tourne plus.
  const vivante = age < 3 * (Number(v.intervalle) || 120) * 1000
  const jira = objet(v.jira)
  const github = objet(v.github)
  const etat = !vivante ? 'arrêtée' : texte(v.etat) || 'active'
  return {
    active: vivante && etat === 'active',
    resume: `Veille ${etat} · dernier passage ${ilYA(age)}`,
    sources: [
      { nom: 'Jira', etat: texte(jira.etat), suivis: Number(jira.suivis) || 0 },
      { nom: 'GitHub', etat: texte(github.etat), suivis: (Number(github.prs_ouvertes) || 0) + (Number(github.issues_suivies) || 0) },
    ].filter(s => s.etat),
    ligne: texte(objet(v.derniere_ligne).texte),
    calmes: Number(v.passages_sans_nouveaute) || 0,
  }
}

export function lireJournal(json: string): Projet['journal'] {
  const lu = analyser(json)
  if (!Array.isArray(lu)) return []
  return lu.slice(-6).reverse().map(l => ({ heure: texte(objet(l).heure).slice(11, 16), texte: texte(objet(l).texte) }))
}

export function lireContexte(json: string): Projet['contexte'] {
  const c = objet(analyser(json))
  if (!texte(c.date)) return undefined
  return {
    date: texte(c.date),
    commit: texte(c.commit).slice(0, 9),
    fichiers: Array.isArray(c.fichiers) ? c.fichiers.map(texte).filter(Boolean) : [],
  }
}
