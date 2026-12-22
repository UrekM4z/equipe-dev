// Quand le dragon attaque : un bug critique ouvert, ou une alerte donnée à la main (PLAN-VILLAGE.md §7 bis). Aucun accès au moteur : tout est testable directement.
import type { Alerte, Sources, Ticket } from '../types'

export const ALERTE_VIDE: Alerte = { ignores: [] }
/** Ce que dure l'exemple d'attaque. */
export const EXEMPLE = 45_000

/** Une chose à régler. `cle` vide : l'alerte donnée à la main. */
export type Danger = { cle: string; titre: string }
const DEMO: Danger = { cle: '', titre: 'exemple, la prod est en panne' }

/** alerte.json. Absent : pas d'alerte. Illisible : rien, on garde ce qu'on savait. */
export function lireAlerte(json: string): Alerte | undefined {
  if (!json.trim()) return ALERTE_VIDE
  try {
    const lu = JSON.parse(json) as Partial<Record<keyof Alerte, unknown>> | null
    if (!lu || typeof lu !== 'object') return undefined
    const raison = typeof lu.raison === 'string' ? lu.raison.replace(/\s+/g, ' ').trim() : ''
    return { ...(raison ? { raison } : {}), ignores: Array.isArray(lu.ignores) ? lu.ignores.filter(c => typeof c === 'string') : [] }
  } catch {
    return undefined
  }
}

const PRIORITE = /^(highest|critical|critique|blocker|bloquante?|urgente?|la plus (haute|élevée)|très (haute|élevée)|p0)$/i
const BUG = /bug|incident|anomalie|d[ée]faut|defect|panne|outage/i
/** Jira : un bug à la priorité la plus haute, pas encore terminé. Une évolution urgente ne met pas le feu. */
export const critiqueJira = (type: string, priorite: string, termine: boolean) => !termine && BUG.test(type) && PRIORITE.test(priorite.trim())
/** GitHub n'a pas de priorité : ce sont les labels qui parlent. */
export const critiqueGithub = (labels: readonly string[]) =>
  labels.some(l => /^((priority|priorit[ée]|severity|s[ée]v[ée]rit[ée])\s*[:/-]\s*)?(critical|critique|blocker|bloquant|incident|panne|prod[ -]down|p0|sev[ -]?[01])$/i.test(l.trim()))

/** Ce qui met le feu maintenant. Un ticket livré par l'équipe ou ignoré ne compte plus. */
export function dangers(alerte: Alerte, sources: Sources, tickets: readonly Ticket[]): Danger[] {
  if (alerte.demo !== undefined) return [DEMO]
  const regles = new Set([...alerte.ignores, ...tickets.filter(t => t.etat === 'livre' || t.etat === 'termine').map(t => t.cle)])
  return [
    ...(alerte.raison ? [{ cle: '', titre: alerte.raison }] : []),
    ...sources.tickets.liste.filter(t => t.critique && !regles.has(t.cle)).map(t => ({ cle: t.cle, titre: t.titre })),
  ]
}

/** Le feu s'éteint : l'alerte à la main est levée, les tickets en cause ne le rallument plus. */
export const eteindre = (alerte: Alerte, liste: readonly Danger[]): Alerte =>
  alerte.demo !== undefined
    ? { ...(alerte.raison ? { raison: alerte.raison } : {}), ignores: alerte.ignores }
    : { ignores: [...new Set([...alerte.ignores, ...liste.flatMap(d => (d.cle ? [d.cle] : []))])] }

export const enClair = (liste: readonly Danger[]) =>
  liste.length === 0 ? '' : [liste[0]?.cle, liste[0]?.titre].filter(Boolean).join(' · ') + (liste.length > 1 ? ` (+${liste.length - 1})` : '')
