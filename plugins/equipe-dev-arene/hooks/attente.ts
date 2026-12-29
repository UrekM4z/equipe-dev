// Ce qui attend l'utilisateur : questions du Chef, plans à valider, relectures demandées. Aucun accès au moteur : tout est testable directement.
import type { PullRequest, Ticket } from '../types'

export type Attente = { genre: 'question' | 'plan' | 'relecture'; id: string; cle: string; titre: string; texte: string }

/** La même règle que `equipe-ticket questions` ; les PR en brouillon n'attendent personne, comme dans la ronde. */
export function attentesDe(tickets: readonly Ticket[], prs: readonly PullRequest[]): Attente[] {
  const ouverts = tickets.filter(t => t.etat === 'a-valider' || t.etat === 'suspendu')
  return [
    ...ouverts.flatMap(t => (t.questions ?? []).map(q => ({ genre: 'question' as const, id: `question|${t.cle}|${q}`, cle: t.cle, titre: t.titre, texte: q.replace(/\s*\|\s*conseil\s*:\s*/i, ' Conseil : ') }))),
    ...ouverts.filter(t => t.etat === 'a-valider').map(t => ({ genre: 'plan' as const, id: `plan|${t.cle}`, cle: t.cle, titre: t.titre, texte: '' })),
    ...prs.filter(p => p.demandee && !p.brouillon).map(p => ({ genre: 'relecture' as const, id: `relecture|${p.n}`, cle: `PR #${p.n}`, titre: p.titre, texte: '' })),
  ]
}

/** « 2 questions », « 1 plan à valider »… une ligne par genre présent. */
export function compter(liste: readonly Attente[]): { emoji: string; texte: string }[] {
  const n = (genre: Attente['genre']) => liste.filter(a => a.genre === genre).length
  const s = (x: number) => (x > 1 ? 's' : '')
  const [q, p, r] = [n('question'), n('plan'), n('relecture')]
  return [
    ...(q ? [{ emoji: '❓', texte: `${q} question${s(q)}` }] : []),
    ...(p ? [{ emoji: '✋', texte: `${p} plan${s(p)} à valider` }] : []),
    ...(r ? [{ emoji: '🔎', texte: `${r} relecture${s(r)}` }] : []),
  ]
}
export const enBref = (liste: readonly Attente[]) => compter(liste).map(l => l.texte).join(', ')

/** Une seule notification pour ce qui arrive ensemble. */
export function annonce(nouvelles: readonly Attente[]): string {
  const cles = [...new Set(nouvelles.map(a => a.cle))]
  return `👑 Le Chef t’attend : ${enBref(nouvelles)} (${cles.slice(0, 3).join(', ')}${cles.length > 3 ? '…' : ''})`
}

/** Le temps sans changement avant de prévenir : le Chef range souvent plusieurs tickets à la suite. */
export const CALME = 10_000
/** `dites` : déjà annoncées. `nouvelles` : ce qui attend de l'être, sans changement depuis `depuis`. */
export type Annonces = { dites: string[]; nouvelles: string[]; depuis: number }
export const ANNONCES_VIDES: Annonces = { dites: [], nouvelles: [], depuis: 0 }

/** Ce qu'il faut annoncer maintenant, une seule fois. Un plan ou une question réglés puis revenus sont annoncés de nouveau. */
export function guetter(avant: Annonces, liste: readonly Attente[], maintenant: number): { suivant: Annonces; dire: Attente[] } {
  const presents = new Set(liste.map(a => a.id))
  // Une panne de GitHub vide la liste des relectures : elles restent notées, pour ne pas être annoncées deux fois.
  const dites = avant.dites.filter(id => presents.has(id) || id.startsWith('relecture|'))
  const nouvelles = liste.filter(a => !dites.includes(a.id))
  const ids = nouvelles.map(a => a.id)
  const depuis = ids.join('\n') === avant.nouvelles.join('\n') ? avant.depuis : maintenant
  if (ids.length === 0 || maintenant - depuis < CALME) return { suivant: { dites, nouvelles: ids, depuis }, dire: [] }
  return { suivant: { dites: [...dites, ...ids], nouvelles: [], depuis }, dire: nouvelles }
}
