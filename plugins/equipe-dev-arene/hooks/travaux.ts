// Le déroulé du travail de chaque agent : ce qu'il a fait, dans l'ordre, puis son compte rendu. Aucun accès au moteur : tout est testable directement.
import type { Actif, Role, Travail, Travaux, Village } from '../types'
import { NOMS_ROLES } from './etat'

export const TRAVAUX_VIDES: Travaux = {}
const MAX_ETAPES = 40
const MAX_FINIS = 6
const MAX_RAPPORT = 1500

/** Ajoute une action au déroulé. La même deux fois de suite ne compte qu'une fois. */
export function ajouterEtape(a: Actif, texte: string, heure: number): Actif['etapes'] {
  const etapes = a.etapes ?? []
  return etapes[etapes.length - 1]?.texte === texte ? etapes : [...etapes, { heure, texte }].slice(-MAX_ETAPES)
}

const deActif = (a: Actif): Travail => ({ id: a.id, role: a.role, mission: a.mission, debut: a.debut ?? 0, etapes: a.etapes ?? [], ...(a.cle ? { cle: a.cle } : {}) })

type Issue = { rapport?: string; rate?: boolean }
export function completer({ rate: _, ...t }: Travail, { rapport = '', rate }: Issue): Travail {
  const texte = rapport.trim()
  return {
    ...t,
    ...(texte ? { rapport: texte.length > MAX_RAPPORT ? `${texte.slice(0, MAX_RAPPORT)}…` : texte } : {}),
    ...(rate ? { rate: true } : {}),
  }
}
export const finir = (a: Actif, fin: number, issue: Issue = {}): Travail => completer({ ...deActif(a), fin }, issue)

/** Range des travaux finis, les plus récents d'abord. */
export function ranger(t: Travaux, finis: readonly Travail[]): Travaux {
  return finis.reduce<Travaux>((suite, f) => {
    const avant = suite[f.role] ?? []
    // Un agent rappelé remonte ; un travail complété garde sa place.
    const liste = avant.some(x => x.id === f.id && x.fin === f.fin) ? avant.map(x => (x.id === f.id ? f : x)) : [f, ...avant.filter(x => x.id !== f.id)]
    return { ...suite, [f.role]: liste.slice(0, MAX_FINIS) }
  }, t)
}

/** Les travaux d'un personnage : en cours, puis finis. */
export function travauxDe(role: Role, v: Village, t: Travaux): Travail[] {
  const actifs = Object.values(v.actifs).filter(a => a.role === role).reverse().map(deActif)
  return [...actifs, ...(t[role] ?? []).filter(f => !actifs.some(a => a.id === f.id))]
}

type Objet = Record<string, unknown>
const objet = (v: unknown): Objet => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Objet) : {})
const texte = (v: unknown) => (typeof v === 'string' ? v : '')
const nombre = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)

/** Relit ce qui est gardé sur la machine ; ce qui ne va pas est laissé de côté. */
export function lireTravaux(brut: unknown): Travaux {
  const lu = objet(brut)
  return Object.fromEntries(
    NOMS_ROLES.flatMap(role => {
      const liste = (Array.isArray(lu[role]) ? (lu[role] as unknown[]) : []).map(objet).filter(t => texte(t.id)).map((t): Travail => ({
        id: texte(t.id), role, mission: texte(t.mission), debut: nombre(t.debut), fin: nombre(t.fin),
        etapes: (Array.isArray(t.etapes) ? t.etapes.map(objet) : []).filter(e => texte(e.texte)).map(e => ({ heure: nombre(e.heure), texte: texte(e.texte) })),
        ...(texte(t.cle) ? { cle: texte(t.cle) } : {}), ...(texte(t.rapport) ? { rapport: texte(t.rapport) } : {}), ...(t.rate === true ? { rate: true } : {}),
      }))
      return liste.length ? [[role, liste]] : []
    }),
  )
}

export function duree(ms: number): string {
  const minutes = Math.floor(Math.max(0, ms) / 60000)
  if (minutes < 1) return 'moins d’une minute'
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`
}
