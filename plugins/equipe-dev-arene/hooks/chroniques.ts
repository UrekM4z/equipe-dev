// Les Chroniques : les quêtes terminées et l'XP que chacune a rapportée (PLAN-VILLAGE.md §12 bis). Aucun accès au moteur : tout est testable directement.
import type { Chroniques, Passages, Quete, Role, Ticket } from '../types'
import { NOMS_ROLES } from './etat'

export const CHRONIQUES_VIDES: Chroniques = { finies: [], ouvertes: {} }
export const MAX_QUETES = 200
const MAX_OUVERTES = 60
export const PAR_PAGE = 5

type Objet = Record<string, unknown>
const objet = (v: unknown): Objet => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Objet) : {})
const nombre = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0

const lireXp = (v: unknown): Quete['xp'] =>
  Object.fromEntries(NOMS_ROLES.flatMap(role => (nombre(objet(v)[role]) ? [[role, objet(v)[role]]] : [])))

/** Relit ce qui est gardé sur la machine ; ce qui ne va pas est laissé de côté. */
export function lireChroniques(brut: unknown): Chroniques {
  const { finies, ouvertes } = objet(brut)
  return {
    finies: (Array.isArray(finies) ? finies.map(objet) : []).flatMap(q =>
      typeof q.cle === 'string' && q.cle
        ? [{
            cle: q.cle, titre: typeof q.titre === 'string' ? q.titre : '',
            ...(nombre(q.pr) ? { pr: q.pr } : {}), ...(nombre(q.fin) ? { fin: q.fin } : {}), xp: lireXp(q.xp),
          }]
        : [],
    ),
    ouvertes: Object.fromEntries(Object.entries(objet(ouvertes)).map(([cle, xp]) => [cle, lireXp(xp)])),
  }
}

const plus = (xp: Quete['xp'], role: Role, gain: number): Quete['xp'] => ({ ...xp, [role]: (xp[role] ?? 0) + gain })

/** Une mission vient de finir sur ce ticket. Un ticket déjà livré garde aussi ce que ses derniers agents lui rapportent. */
export function crediter(c: Chroniques, cle: string, role: Role, gain: number): Chroniques {
  if (c.finies.some(q => q.cle === cle)) return { ...c, finies: c.finies.map(q => (q.cle === cle ? { ...q, xp: plus(q.xp, role, gain) } : q)) }
  const { [cle]: deja = {}, ...autres } = c.ouvertes
  // Le ticket touché passe en dernier : les plus anciens sont oubliés d'abord.
  return { ...c, ouvertes: Object.fromEntries([...Object.entries(autres), [cle, plus(deja, role, gain)] as const].slice(-MAX_OUVERTES)) }
}

const fini = (t: Ticket) => t.etat === 'livre' || t.etat === 'termine'

/**
 * Les Chroniques d'après la file. `avant` : la file au relevé précédent, absente au premier.
 * Un ticket fermé sans avoir été livré ni avoir de PR est un abandon, pas une quête terminée. Un ticket repris quitte la liste.
 * Rend le même objet si rien ne change.
 */
export function tenir(c: Chroniques, avant: readonly Ticket[] | undefined, tickets: readonly Ticket[], passages: Passages, maintenant: number): Chroniques {
  const connues = new Map(c.finies.map(q => [q.cle, q]))
  const ouvertes = { ...c.ouvertes }
  for (const t of tickets) {
    const connue = connues.get(t.cle)
    if (!fini(t)) {
      if (connue) {
        ouvertes[t.cle] = connue.xp
        connues.delete(t.cle)
      }
      continue
    }
    if (!connue && t.etat === 'termine' && !t.pr) continue
    const passes = passages[t.cle] ?? {}
    const venus = Object.fromEntries(NOMS_ROLES.filter(r => passes[r]).map(r => [r, 0]))
    const vuOuvert = avant?.some(x => x.cle === t.cle && !fini(x))
    // Livré pendant que le village était fermé : la date du dernier agent passé dessus, sinon aucune.
    const passage = Math.max(0, ...Object.values(passes).map(p => Date.parse(p.date) || 0))
    const fin = connue ? connue.fin : vuOuvert ? maintenant : passage || undefined
    const pr = t.pr ?? connue?.pr
    connues.set(t.cle, {
      cle: t.cle, titre: t.titre || connue?.titre || '', ...(pr ? { pr } : {}), ...(fin ? { fin } : {}),
      xp: { ...venus, ...(connue?.xp ?? ouvertes[t.cle]) },
    })
    delete ouvertes[t.cle]
  }
  const finies = [...connues.values()].sort((a, b) => (b.fin ?? 0) - (a.fin ?? 0)).slice(0, MAX_QUETES)
  const suivant: Chroniques = { finies, ouvertes }
  // Relu dans le même ordre de clés, pour ne comparer que le contenu.
  return JSON.stringify(lireChroniques(suivant)) === JSON.stringify(lireChroniques(c)) ? c : suivant
}

export const xpDe = (q: Quete) => Object.values(q.xp).reduce((somme, x) => somme + x, 0)
export const rolesDe = (q: Quete) => NOMS_ROLES.filter(r => q.xp[r] !== undefined)

const MOIS = ['janv.', 'févr.', 'mars', 'avril', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
/** « 24 déc. », avec l'année si ce n'est pas celle en cours. */
export function dateCourte(ms: number, maintenant: number): string {
  const d = new Date(ms)
  const annee = d.getFullYear()
  return `${d.getDate() === 1 ? '1er' : d.getDate()} ${MOIS[d.getMonth()]}${annee === new Date(maintenant).getFullYear() ? '' : ` ${annee}`}`
}
