// Règles du village, sans accès au moteur : tout est testable directement.
import type { Actif, Compte, Role, Tache, Ticket, Village } from '../types'

export const VIDE: Village = { actifs: {}, tickets: [], avancement: {} }

export const ROLES: Record<Role, { nom: string; lieu: string; emoji: string; couleur: string; sprite: string }> = {
  lead: { nom: 'Chef', lieu: 'Château', emoji: '🏰', couleur: '#60a5fa', sprite: 'chef' },
  frontend: { nom: 'Forgeron', lieu: 'Forge', emoji: '🔥', couleur: '#f59e42', sprite: 'forgeron' },
  backend: { nom: 'Sorcier', lieu: 'Arbre', emoji: '🌳', couleur: '#a78bfa', sprite: 'sorcier' },
  testeur: { nom: 'Aventurier', lieu: 'Arène', emoji: '🏟️', couleur: '#34d399', sprite: 'aventurier' },
  reviewer: { nom: 'Marchand', lieu: 'Marché', emoji: '🏪', couleur: '#fbbf24', sprite: 'marchand' },
}
export const NOMS_ROLES = Object.keys(ROLES) as Role[]

/** Le rôle d'un type d'agent, ou rien s'il n'est pas de l'équipe. */
export function roleDe(type: string | undefined): Role | undefined {
  const nom = type?.startsWith('equipe-dev:') ? type.slice('equipe-dev:'.length) : ''
  return NOMS_ROLES.find(role => role === nom)
}

/** La clé d'un ticket de la file citée dans un texte, d'abord par son worktree. Un worktree hors file n'est pas un ticket. */
export function cleDans(texte: string, tickets: readonly Ticket[]): string | undefined {
  const dossier = /\.claude[\\/]+worktrees[\\/]+([A-Za-z0-9][A-Za-z0-9_-]*)/.exec(texte)?.[1]
  if (dossier && tickets.some(t => t.cle === dossier)) return dossier
  const mots = new Set(texte.split(/[^A-Za-z0-9_-]+/))
  return tickets.find(t => mots.has(t.cle))?.cle
}

const texte = (v: unknown): string => (typeof v === 'string' ? v : '')
const fichier = (chemin: string) => chemin.split(/[\\/]/).pop() ?? ''

const TESTS = /\b(pytest|vitest|jest|phpunit|unittest|playwright|(?:npm|pnpm|yarn)(?: run)? (?:test|lint)|flake8|eslint)\b/

/** Ce que fait l'agent, dans le ton de son personnage. Rien si l'outil n'apprend rien. */
export function actionDe(role: Role, outil: string, e: Record<string, unknown>): string | undefined {
  const cible = fichier(texte(e.file_path) || texte(e.notebook_path))
  if (outil === 'Edit' || outil === 'Write' || outil === 'NotebookEdit') {
    const verbe = { lead: 'annote', frontend: 'forge', backend: 'enchante', testeur: 'prépare', reviewer: 'note' }[role]
    return `${verbe} ${cible}`
  }
  if (outil === 'Bash') {
    const test = TESTS.exec(texte(e.command))?.[1]
    if (test) return `${role === 'testeur' ? 'affronte' : 'teste avec'} ${test}`
    return texte(e.description) || 'lance une commande'
  }
  if (outil === 'Read') return `lit ${cible}`
  if (outil === 'Grep' || outil === 'Glob') return 'cherche dans le code'
  if (outil === 'Skill') return `suit ${texte(e.skill)}`
  if (outil.includes('playwright')) return 'essaie dans le navigateur'
  return undefined
}

const ETATS: Record<string, Tache['etat']> = { pending: 'afaire', in_progress: 'encours', completed: 'faite' }

/** La liste de tâches après un appel réussi à TodoWrite, TaskCreate ou TaskUpdate. */
export function tachesApres(taches: Tache[], outil: string, e: Record<string, unknown>, resultat: unknown): Tache[] {
  if (outil === 'TodoWrite' && Array.isArray(e.todos)) {
    return e.todos.map((t: Record<string, unknown>, i) => ({
      id: String(i),
      libelle: texte(t.content),
      etat: ETATS[texte(t.status)] ?? 'afaire',
    }))
  }
  if (outil === 'TaskCreate') {
    const id = (resultat as { task?: { id?: unknown } } | undefined)?.task?.id
    if (id === undefined) return taches
    return [...taches.filter(t => t.id !== String(id)), { id: String(id), libelle: texte(e.subject), etat: 'afaire' }]
  }
  if (outil === 'TaskUpdate') {
    if ((resultat as { success?: boolean } | undefined)?.success === false) return taches
    const id = String(e.taskId)
    if (e.status === 'deleted') return taches.filter(t => t.id !== id)
    return taches.map(t =>
      t.id === id ? { ...t, libelle: texte(e.subject) || t.libelle, etat: ETATS[texte(e.status)] ?? t.etat } : t,
    )
  }
  return taches
}

export const compter = (taches: readonly Tache[]) => ({
  faites: taches.filter(t => t.etat === 'faite').length,
  total: taches.length,
})

/** L'étape qu'un agent annonce avec `equipe-ticket etape 1/4 "Écrire la route"` ; la dernière si la commande en a plusieurs. */
export function etapeDans(commande: string): Actif['etape'] {
  const vues = [...commande.matchAll(/(?:^|[\s;&|/\\])equipe-ticket["']?\s+etape\s+(\d{1,3})\/(\d{1,3})(?!\d)(?:[ \t]+(?:"([^"]*)"|'([^']*)'))?/g)]
  const vue = vues[vues.length - 1]
  const total = Number(vue?.[2])
  if (!vue || !total) return undefined
  return { faites: Math.min(Number(vue[1]), total), total, libelle: (vue[3] ?? vue[4] ?? '').trim() }
}

const DEPART = 10
/** L'avancement deviné après un outil : lecture, écriture, puis tests. Il avance de moins en moins vite et ne baisse jamais. */
export function estimer(role: Role, avant: number | undefined, outil: string, e: Record<string, unknown>): number {
  const [debut, fin] =
    outil === 'Edit' || outil === 'Write' || outil === 'NotebookEdit' ? [30, 70]
    : outil.includes('playwright') || (outil === 'Bash' && TESTS.test(texte(e.command))) ? [70, 95]
    : [DEPART, role === 'lead' || role === 'reviewer' ? 80 : 30]
  const depuis = Math.max(avant ?? DEPART, debut)
  return depuis >= fin ? depuis : Math.min(fin, Math.ceil(depuis + (fin - depuis) * 0.15))
}

/** Où en est un agent : sa liste de tâches, sinon l'étape qu'il annonce, sinon une estimation. */
export function avancementDe(a: Actif): Compte {
  if (a.taches.length > 0) return compter(a.taches)
  if (a.etape) return { faites: a.etape.faites, total: a.etape.total }
  return { faites: a.estime ?? DEPART, total: 100, estime: true }
}

/** L'avancement de plusieurs agents : la somme de leurs étapes, ou la moyenne si l'un d'eux est estimé. */
export function cumuler(actifs: readonly Actif[]): Compte {
  const comptes = actifs.map(avancementDe)
  if (!comptes.some(c => c.estime)) {
    return { faites: comptes.reduce((s, c) => s + c.faites, 0), total: comptes.reduce((s, c) => s + c.total, 0) }
  }
  const parts = comptes.reduce((s, c) => s + c.faites / c.total, 0)
  return { faites: Math.round((100 * parts) / comptes.length), total: 100, estime: true }
}

/** Change un agent actif ; rend le même village si rien n'a bougé, pour ne pas redessiner. */
export function modifier(v: Village, id: string, changement: Partial<Actif>): Village {
  const actif = v.actifs[id]
  if (!actif) return v
  const suivant = { ...actif, ...changement }
  if (JSON.stringify(suivant) === JSON.stringify(actif)) return v
  const avancement = suivant.cle ? { ...v.avancement, [suivant.cle]: { role: suivant.role, ...avancementDe(suivant) } } : v.avancement
  return { ...v, actifs: { ...v.actifs, [id]: suivant }, avancement }
}

export function retirer(v: Village, ids: readonly string[]): Village {
  if (!ids.some(id => v.actifs[id])) return v
  return { ...v, actifs: Object.fromEntries(Object.entries(v.actifs).filter(([id]) => !ids.includes(id))) }
}

/** Lit tickets.json. Un fichier illisible ou d'une autre forme donne `undefined`. */
export function lireTickets(json: string): Ticket[] | undefined {
  try {
    const tickets = (JSON.parse(json) as { tickets?: Record<string, Record<string, unknown>> }).tickets
    if (!tickets || typeof tickets !== 'object') return undefined
    return Object.entries(tickets)
      .map(([cle, t]) => ({
        cle,
        titre: texte(t.titre),
        etat: texte(t.etat),
        ordre: Number(t.ordre) || 0,
        ...(t.pr ? { pr: Number(t.pr) } : {}),
        ...(texte(t.branche) ? { branche: texte(t.branche) } : {}),
      }))
      .sort((a, b) => a.ordre - b.ordre)
  } catch {
    return undefined
  }
}

export type LigneAgent = {
  role: Role
  actifs: Actif[]
  faites: number
  total: number
  estime?: true
  /** La tâche en cours, sinon l'action, sinon la mission. */
  fait: string
}
export type LigneTicket = {
  /** Clé seule du ticket ; `cle` porte aussi le numéro de PR. */
  id: string
  /** Pour un agent sans ticket dans la file : lui, à la place du ticket. */
  agentId?: string
  role: Role
  cle: string
  titre: string
  ou: string
  couleur: string
  faites: number
  total: number
  estime?: true
  actif: boolean
}

export const etapesDe = (a: Actif) => a.taches.find(t => t.etat === 'encours')?.libelle || a.etape?.libelle || a.action || a.mission

export function lignesAgents(v: Village): LigneAgent[] {
  return NOMS_ROLES.map(role => {
    const actifs = Object.values(v.actifs).filter(a => a.role === role)
    const dernier = actifs[actifs.length - 1]
    return { role, actifs, ...cumuler(actifs), fait: dernier ? etapesDe(dernier) : 'au repos' }
  })
}

const REPOS: Record<string, string> = {
  'a-valider': '✋ à valider',
  attente: '⏳ en attente',
  encours: '🛤️ entre deux étapes',
  suspendu: '⏸️ suspendu',
  livre: '✅ livré',
}
const RANG: Record<string, number> = { encours: 1, 'a-valider': 2, attente: 3, suspendu: 4, livre: 5 }

/** Les tickets à afficher : ceux qui sont chez un agent d'abord, puis la file. `routes` : où vont ceux qui sont en wagonnet. */
export function lignesTickets(v: Village, routes: Record<string, string> = {}): LigneTicket[] {
  const actifs = Object.values(v.actifs)
  const connus = v.tickets.filter(t => t.etat !== 'termine')
  const cles = new Set(connus.map(t => t.cle))
  const file = connus.map(t => {
    const chez = actifs.filter(a => a.cle === t.cle)
    const dernier = chez[chez.length - 1]
    const suivi = v.avancement[t.cle]
    const compte = dernier ? cumuler(chez) : (suivi ?? { faites: 0, total: 0 })
    const role = dernier?.role ?? suivi?.role
    return {
      id: t.cle,
      role: role ?? 'lead',
      cle: t.pr ? `${t.cle} #${t.pr}` : t.cle,
      titre: t.titre,
      ou: routes[t.cle] ? `🛤️ ${routes[t.cle]}` : dernier ? `${ROLES[dernier.role].emoji} ${ROLES[dernier.role].lieu}` : (REPOS[t.etat] ?? t.etat),
      couleur: role ? ROLES[role].couleur : '#9fb3cf',
      faites: compte.faites,
      total: compte.total,
      ...(compte.estime ? { estime: compte.estime } : {}),
      actif: chez.length > 0,
      rang: chez.length > 0 ? 0 : (RANG[t.etat] ?? 9),
    }
  })
  // Un agent lancé hors de la file (relecture d'une PR, petite demande) : sa mission tient lieu de ticket.
  const hors = actifs
    .filter(a => !a.cle || !cles.has(a.cle))
    .map(a => ({
      id: a.cle ?? a.id,
      agentId: a.cle ?? a.id,
      role: a.role,
      cle: a.cle ?? '—',
      titre: a.mission,
      ou: `${ROLES[a.role].emoji} ${ROLES[a.role].lieu}`,
      couleur: ROLES[a.role].couleur,
      ...avancementDe(a),
      actif: true,
      rang: 0,
    }))
  return [...file, ...hors].sort((a, b) => a.rang - b.rang).map(({ rang: _, ...ligne }) => ligne)
}

export const livres = (v: Village) => v.tickets.filter(t => t.etat === 'livre' || t.etat === 'termine').length
export const fraction = (l: Compte) => (l.total === 0 ? '–' : l.estime ? `~${l.faites}%` : `${l.faites}/${l.total}`)
export function couper(s: string, max: number): string {
  const lettres = [...s.replace(/\s+/g, ' ').trim()]
  return lettres.length > max ? `${lettres.slice(0, max - 1).join('')}…` : lettres.join('')
}
