// Tickets et PR à choisir dans le village, sans accès au moteur : tout est testable directement.
import type { Role, Sources, Ticket, TicketSource, Verification, PullRequest } from '../types'
import type { Envoi } from './discussion'
import { critiqueGithub, critiqueJira } from './incident'

export const SOURCES_VIDES: Sources = { date: 0, enCours: false, tickets: { etat: '', liste: [] }, prs: { etat: '', liste: [] }, moi: '' }
/** Au-delà, une page qui s'ouvre relit Jira et GitHub. */
export const FRAICHEUR = 2 * 60 * 1000

type Objet = Record<string, unknown>
const objet = (v: unknown): Objet => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Objet) : {})
const texte = (v: unknown) => (typeof v === 'string' ? v : '')
const liste = (v: unknown): Objet[] => (Array.isArray(v) ? v.map(objet) : [])
function analyser(json: string): unknown {
  try {
    return JSON.parse(json)
  } catch {
    return undefined
  }
}

export type Reglages = {
  depot: string
  source: 'jira' | 'github' | 'aucune'
  site: string
  jql: string
  label: string
  /** Faux : les PR des autres sont masquées. */
  autres: boolean
}

/** Lit .claude/arene.json comme commun.sh : une valeur encore au modèle (« <…> ») compte comme absente. */
export function lireReglages(json: string): Reglages {
  const c = objet(analyser(json))
  const val = (bloc: string, nom: string) => {
    const v = texte(objet(c[bloc])[nom])
    return /<.*>/.test(v) ? '' : v
  }
  const site = val('jira', 'site').replace(/\/+$/, '')
  const source = val('tickets', 'source') || (site ? 'jira' : 'aucune')
  return {
    depot: depotValide(val('github', 'depot')),
    source: source === 'jira' || source === 'github' ? source : 'aucune',
    // Ce fichier vient du dépôt : le jeton de la machine ne doit partir que chez Atlassian.
    site: /^https:\/\/[a-z0-9-]+\.atlassian\.net$/i.test(site) ? site : '',
    jql: val('jira', 'jql') || val('ronde', 'jql'),
    label: val('tickets', 'label') || 'equipe-dev',
    autres: objet(c.github).relire_autres !== false,
  }
}

export const depotValide = (depot: string) => (/^[A-Za-z0-9][\w.-]*\/[\w.-]+$/.test(depot) ? depot : '')

export const urlJira = (site: string, jql: string) =>
  `${site}/rest/api/3/search/jql?jql=${encodeURIComponent(jql)}&fields=summary,issuetype,status,priority&maxResults=50`

/** Une clé qui peut être mise dans une commande sans risque. */
const CLE = /^[A-Za-z][A-Za-z0-9_]*-\d+$/

export function lireJira(json: string): TicketSource[] | undefined {
  const lu = objet(analyser(json))
  if (!Array.isArray(lu.issues)) return undefined
  return liste(lu.issues)
    .map(i => {
      const champs = objet(i.fields)
      const statut = objet(champs.status)
      const type = texte(objet(champs.issuetype).name)
      const critique = critiqueJira(type, texte(objet(champs.priority).name), texte(objet(statut.statusCategory).key) === 'done')
      return { cle: texte(i.key), titre: texte(champs.summary), type, statut: texte(statut.name), ...(critique ? { critique } : {}) }
    })
    .filter(t => CLE.test(t.cle))
}

export function lireIssues(json: string): TicketSource[] | undefined {
  const lu = analyser(json)
  if (!Array.isArray(lu)) return undefined
  return liste(lu)
    .filter(i => !i.pull_request && Number.isInteger(i.number))
    .map(i => ({
      cle: `GH-${String(i.number)}`, titre: texte(i.title), type: 'Issue', statut: '',
      ...(critiqueGithub(liste(i.labels).map(l => texte(l.name))) ? { critique: true } : {}),
    }))
}

function verification(controles: Objet[]): Verification {
  if (controles.length === 0) return ''
  const etats = controles.map(c => texte(c.conclusion) || texte(c.state) || texte(c.status))
  if (etats.some(e => /^(FAILURE|ERROR|TIMED_OUT|CANCELLED|ACTION_REQUIRED|STARTUP_FAILURE)$/.test(e))) return 'echec'
  return etats.every(e => /^(SUCCESS|NEUTRAL|SKIPPED)$/.test(e)) ? 'ok' : 'encours'
}

export function lirePrs(json: string): PullRequest[] | undefined {
  const lu = analyser(json)
  if (!Array.isArray(lu)) return undefined
  return liste(lu)
    .filter(p => Number.isInteger(p.number))
    .map(p => ({
      n: Number(p.number),
      titre: texte(p.title),
      auteur: texte(objet(p.author).login),
      branche: texte(p.headRefName),
      brouillon: p.isDraft === true,
      ci: verification(liste(p.statusCheckRollup)),
      avis: texte(p.reviewDecision),
    }))
}

/** Marque les PR où la relecture de l'utilisateur est demandée, et ajoute celles qui manquent à la liste, limitée aux plus récentes. */
export function marquerDemandees(prs: readonly PullRequest[], demandees: readonly PullRequest[]): PullRequest[] {
  const numeros = new Set(demandees.map(p => p.n))
  return [...demandees.map(p => ({ ...p, demandee: true })), ...prs.filter(p => !numeros.has(p.n))]
}

/** Un cache d'une autre forme est ignoré. */
export function lireCache(json: string): Sources | undefined {
  const c = objet(analyser(json))
  if (typeof c.date !== 'number' || !Array.isArray(objet(c.tickets).liste) || !Array.isArray(objet(c.prs).liste)) return undefined
  return { ...SOURCES_VIDES, ...(c as Partial<Sources>), enCours: false }
}

/** Les PR à montrer : celles où sa relecture est demandée, puis les siennes et celles de l'équipe ; celles des autres selon le réglage. */
export function prsVisibles(s: Sources, tickets: readonly Ticket[], autres: boolean): { visibles: PullRequest[]; masquees: number } {
  const deLEquipe = (p: PullRequest) => p.auteur === s.moi || tickets.some(t => t.pr === p.n || (!!t.branche && t.branche === p.branche))
  const demandees = s.prs.liste.filter(p => p.demandee)
  const nous = [...demandees, ...s.prs.liste.filter(p => !p.demandee && deLEquipe(p))]
  const eux = s.prs.liste.filter(p => !p.demandee && !deLEquipe(p))
  return autres ? { visibles: [...nous, ...eux], masquees: 0 } : { visibles: nous, masquees: eux.length }
}

/** Pourquoi ce ticket ne peut pas être lancé, ou rien s'il peut l'être. */
export function occupe(cle: string, tickets: readonly Ticket[], actifs: readonly { cle?: string }[]): string {
  if (actifs.some(a => a.cle === cle)) return 'un agent travaille dessus'
  const etat = tickets.find(t => t.cle === cle)?.etat
  const raisons: Record<string, string> = {
    encours: 'déjà en cours', attente: 'déjà dans la file', 'a-valider': 'plan à valider', suspendu: 'suspendu', livre: 'livré',
  }
  return etat ? (raisons[etat] ?? '') : ''
}

const SEUL: Partial<Record<Role, string>> = { frontend: 'frontend seul', backend: 'backend seul' }
const propre = (s: string) => s.replace(/\s+/g, ' ').trim()

export function quete(role: Role, cles: readonly string[], consigne: string): Envoi {
  const precision = [SEUL[role], propre(consigne)].filter(Boolean).join(', ')
  return { par: 'commande', commande: 'equipe-dev:feature', args: cles.join(' ') + (precision ? ` (consigne : ${precision})` : '') }
}
export const relecture = (prs: readonly string[], securite: boolean): Envoi => ({
  par: 'commande', commande: 'equipe-dev:review', args: prs.join(' ') + (securite ? ' --securite' : ''),
})
export const essai = (cible: string): Envoi => ({ par: 'commande', commande: 'equipe-dev:tester', args: cible })
export const validation = (cle: string): Envoi => ({ par: 'conversation', texte: `[${cle}] Je valide le plan de ${cle}, tu peux le lancer.` })

/** Ce que l'envoi écrira, tel que la confirmation le montre. */
export const apercu = (e: Envoi) => (e.par === 'commande' ? `/${e.commande} ${e.args}` : e.texte)

export const basculer = (choix: readonly string[] = [], id: string) =>
  choix.includes(id) ? choix.filter(c => c !== id) : [...choix, id]
