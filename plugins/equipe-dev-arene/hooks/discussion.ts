// Fils de discussion, sujets et veille, sans accès au moteur : tout est testable directement.
import type { Fils, Message, Passages, Projet, Role, Veille, Village } from '../types'
import { couper } from './etat'

export const GENERAL = 'general'
export const PROJET_VIDE: Projet = { dossier: '', passages: {}, pause: false, journal: [] }

const MAX_MESSAGES = 40
const MAX_FILS = 60
const MAX_TEXTE = 1500

/** Le nom que le skill `parler` attend pour chaque rôle. */
const NOM_PARLER: Record<Role, string> = {
  lead: 'chef', frontend: 'forgeron', backend: 'sorcier', testeur: 'aventurier', reviewer: 'marchand',
}

export const cleFil = (role: Role, sujet: string) => `${role}|${sujet}`

export function ajouterMessage(fils: Fils, fil: string, message: Message): Fils {
  const texte = message.texte.trim()
  if (!texte) return fils
  const court = texte.length > MAX_TEXTE ? `${texte.slice(0, MAX_TEXTE)}…` : texte
  const { [fil]: ancien = [], ...autres } = fils
  // Le fil touché passe en dernier : les plus anciens sont oubliés d'abord.
  const tous = [...Object.entries(autres), [fil, [...ancien, { ...message, texte: court }].slice(-MAX_MESSAGES)] as const]
  return Object.fromEntries(tous.slice(-MAX_FILS))
}

/** Ce qu'on garde d'une session à l'autre : les fils des tickets, pas la conversation générale. */
export const aGarder = (fils: Fils): Fils => Object.fromEntries(Object.entries(fils).filter(([cle]) => !cle.endsWith(`|${GENERAL}`)))

export type Sujet = { id: string; libelle: string; statut: 'general' | 'encours' | 'avenir' | 'termine'; agentId?: string }

/** De quoi on peut parler avec un personnage : ses tickets en cours, à venir, puis terminés. */
export function sujetsDe(role: Role, v: Village, passages: Passages): Sujet[] {
  const actifs = Object.values(v.actifs).filter(a => a.role === role)
  const sujets: Sujet[] = role === 'lead' ? [{ id: GENERAL, libelle: 'Fil général', statut: 'general' }] : []
  const ajouter = (s: Sujet) => {
    if (!sujets.some(x => x.id === s.id)) sujets.push(s)
  }
  for (const a of [...actifs].reverse()) {
    ajouter({ id: a.cle ?? a.id, libelle: a.cle ?? couper(a.mission, 24), statut: 'encours', agentId: a.id })
  }
  const file = v.tickets.filter(t => t.etat !== 'termine' && t.etat !== 'livre')
  for (const t of file) if (!passages[t.cle]?.[role]) ajouter({ id: t.cle, libelle: t.cle, statut: 'avenir' })
  const finis = Object.entries(passages)
    .flatMap(([cle, roles]) => (roles[role] ? [{ cle, date: roles[role].date }] : []))
    .sort((a, b) => b.date.localeCompare(a.date))
  for (const { cle } of finis) ajouter({ id: cle, libelle: cle, statut: 'termine' })
  return sujets.slice(0, 8)
}

export type Envoi =
  | { par: 'agent'; agentId: string; texte: string }
  | { par: 'conversation'; texte: string }
  | { par: 'commande'; commande: string; args: string }

/** Où part un message : à l'agent s'il travaille, sinon dans la conversation. */
export function envoiDe(role: Role, sujet: Sujet, message: string): Envoi {
  const texte = message.trim()
  if (sujet.statut === 'encours' && sujet.agentId) return { par: 'agent', agentId: sujet.agentId, texte }
  const commande = role === 'lead' && sujet.statut === 'general' ? /^\/(\S+)\s*([\s\S]*)$/.exec(texte) : null
  if (commande?.[1]) return { par: 'commande', commande: commande[1], args: commande[2] ?? '' }
  if (role === 'lead') return { par: 'conversation', texte: sujet.statut === 'general' ? texte : `[${sujet.id}] ${texte}` }
  // Le moteur refuse un message de mod qui commence par « / » : la commande est donc citée dans une phrase.
  const cite = texte.replace(/"/g, '’').replace(/\s*\n\s*/g, ' ')
  return { par: 'conversation', texte: `Transmets avec /equipe-dev:parler : ${sujet.id} ${NOM_PARLER[role]} "${cite}"` }
}

export const explication = (role: Role, s: Sujet): string => {
  if (s.statut === 'encours') return 'En direct : il lit ton message entre deux étapes.'
  if (role === 'lead') return 'Ton message part dans la conversation principale.'
  if (s.statut === 'avenir') return 'Pas encore lancé : ton message devient une consigne.'
  return 'Terminé : il reprend le ticket avec sa mémoire, ou sur résumé.'
}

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
