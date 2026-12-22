// Expérience, niveaux, titres, badges et saisons (PLAN-VILLAGE.md §6 et §11). Aucun accès au moteur : tout est testable directement.
import type { FichePerso, Profil, Role, Saison } from '../types'
import { NOMS_ROLES, ROLES } from './etat'

const FICHE: FichePerso = { xp: 0, duJour: 0, jour: '', missions: 0, echecs: 0, serie: 0, bloquants: 0, tests: 0, badges: [] }
export const PLAFOND_JOUR = 400
const PLAFOND_EDITS = 20
const PLAFOND_TESTS = 25
export const NIVEAU_MAX = 30

const pourTous = <T>(faire: (role: Role) => T) => Object.fromEntries(NOMS_ROLES.map(r => [r, faire(r)])) as Record<Role, T>
export const PROFIL_VIDE: Profil = { nom: 'Travail', saison: 'auto', agents: pourTous(() => FICHE) }

const nombre = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.floor(x) : 0)
/** Relit le profil gardé sur la machine ; ce qui manque ou ne va pas repart de zéro. */
export function lireProfil(brut: unknown): Profil {
  const p = (brut && typeof brut === 'object' ? brut : {}) as Partial<Record<keyof Profil, unknown>>
  const agents = (p.agents && typeof p.agents === 'object' ? p.agents : {}) as Record<string, Record<string, unknown> | undefined>
  return {
    nom: typeof p.nom === 'string' && p.nom ? p.nom : PROFIL_VIDE.nom,
    saison: SAISONS.find(s => s === p.saison) ?? 'auto',
    agents: pourTous(role => {
      const a = agents[role] ?? {}
      return {
        xp: nombre(a.xp), duJour: nombre(a.duJour), jour: typeof a.jour === 'string' ? a.jour : '',
        missions: nombre(a.missions), echecs: nombre(a.echecs), serie: nombre(a.serie), bloquants: nombre(a.bloquants), tests: nombre(a.tests),
        badges: Array.isArray(a.badges) ? a.badges.filter(b => typeof b === 'string') : [],
      }
    }),
  }
}

// --- Niveaux et titres : le niveau n demande 80 × n² XP ---

export const niveauDe = (xp: number) => Math.min(NIVEAU_MAX, Math.floor(Math.sqrt(xp / 80)))
export const xpPour = (niveau: number) => 80 * niveau * niveau

const TITRES: { des: number; titre: string; couleur: string; objets: Record<Role, string> }[] = [
  { des: 30, titre: 'Légende', couleur: '#ffe08a', objets: { lead: '🐉', frontend: '🌋', backend: '🌠', testeur: '🐲', reviewer: '🏦' } },
  { des: 20, titre: 'Grand maître', couleur: '#a78bfa', objets: { lead: '🏰', frontend: '🔥', backend: '🌌', testeur: '🦅', reviewer: '⛵' } },
  { des: 15, titre: 'Maître', couleur: '#f5c542', objets: { lead: '🎖️', frontend: '⚔️', backend: '⚡', testeur: '🐺', reviewer: '🐫' } },
  { des: 10, titre: 'Expert', couleur: '#b8c2cc', objets: { lead: '🗺️', frontend: '🛡️', backend: '🔮', testeur: '🧭', reviewer: '💎' } },
  { des: 5, titre: 'Compagnon', couleur: '#b87333', objets: { lead: '📜', frontend: '⛏️', backend: '📖', testeur: '🏹', reviewer: '⚖️' } },
  { des: 0, titre: 'Apprenti', couleur: '', objets: { lead: '🪵', frontend: '🔨', backend: '🪄', testeur: '🎒', reviewer: '🧺' } },
]
export function titreDe(role: Role, niveau: number): { titre: string; couleur: string; objet: string; complet: string } {
  const rang = TITRES.find(t => niveau >= t.des) ?? TITRES[TITRES.length - 1]!
  const nom = ROLES[role].nom
  return {
    titre: rang.titre, couleur: rang.couleur, objet: rang.objets[role],
    complet: rang.des === 30 ? `${nom} légendaire` : `${rang.titre} ${nom.toLowerCase()}`,
  }
}

// --- Badges ---

export const BADGES: { id: string; emoji: string; nom: string; condition: string; role?: Role; gagne: (f: FichePerso) => boolean }[] = [
  { id: 'premiere', emoji: '🥇', nom: 'Première mission', condition: '1 mission terminée', gagne: f => f.missions >= 1 },
  { id: 'dix', emoji: '🎗️', nom: 'Vétéran', condition: '10 missions', gagne: f => f.missions >= 10 },
  { id: 'cinquante', emoji: '🏛️', nom: 'Pilier', condition: '50 missions', gagne: f => f.missions >= 50 },
  { id: 'sans-faute', emoji: '✨', nom: 'Sans faute', condition: '5 missions d’affilée sans échec', gagne: f => f.serie >= 5 },
  { id: 'chasseur', emoji: '🐛', nom: 'Chasseur de bugs', condition: '5 points BLOQUANT trouvés', role: 'reviewer', gagne: f => f.bloquants >= 5 },
  { id: 'testeur-fou', emoji: '🧪', nom: 'Testeur fou', condition: '25 lancements de tests', role: 'testeur', gagne: f => f.tests >= 25 },
]
export const badgesDe = (role: Role) => BADGES.filter(b => !b.role || b.role === role)

// --- Gains ---

export type Fait =
  | { type: 'outil'; xp: number; test: boolean }
  | { type: 'mission'; statut: 'completed' | 'failed' | 'stopped'; bloquants: number }

const TEST = /\b(pytest|unittest|vitest|jest|phpunit|flake8|eslint|lint|(?:npm|pnpm|yarn)(?: run)? test)\b/
/** Chercher ou lire le mot « lint » n'est pas lancer des tests. */
const LECTURE = /^\s*(git|gh|grep|rg|cat|ls|find|sed|head|tail|echo)\b/

/** Ce que rapporte un appel d'outil, avec les plafonds de la mission. Rien à gagner ni à compter : rien. */
export function gainOutil(deja: { edits?: number; tests?: number }, outil: string, commande: string) {
  if (outil === 'Edit' || outil === 'Write') {
    const edits = Math.min(PLAFOND_EDITS, (deja.edits ?? 0) + 2)
    const xp = edits - (deja.edits ?? 0)
    return xp ? { gains: { ...deja, edits }, fait: { type: 'outil', xp, test: false } as Fait } : undefined
  }
  if (outil === 'Bash' && TEST.test(commande) && !LECTURE.test(commande)) {
    const tests = Math.min(PLAFOND_TESTS, (deja.tests ?? 0) + 5)
    return { gains: { ...deja, tests }, fait: { type: 'outil', xp: tests - (deja.tests ?? 0), test: true } as Fait }
  }
  return undefined
}

/** Les lignes d'un rapport qui commencent par BLOQUANT, sauf « BLOQUANT : aucun ». */
export const compterBloquants = (rapport: string) =>
  rapport.split('\n').filter(l => /^\s*(?:[-*]\s+|\d+[.)]\s+)?(?:\*\*)?BLOQUANT\b/.test(l) && !/aucun|pas de|rien de/i.test(l)).length

export function jourDe(ms: number): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export const xpDuJour = (f: FichePerso, jour: string) => (f.jour === jour ? f.duJour : 0)

/** Le profil après un fait, et ce qu'il faut annoncer. `niveau` : le niveau tout juste atteint. */
export function gagner(p: Profil, role: Role, jour: string, fait: Fait): { profil: Profil; annonces: string[]; niveau?: number } {
  const avant = p.agents[role]
  const brut = fait.type === 'outil' ? fait.xp : (fait.statut === 'completed' ? 50 : 5) + fait.bloquants * 10
  const deja = xpDuJour(avant, jour)
  const xp = Math.max(0, Math.min(brut, PLAFOND_JOUR - deja))
  const f: FichePerso = { ...avant, xp: avant.xp + xp, duJour: deja + xp, jour }
  if (fait.type === 'outil') f.tests += fait.test ? 1 : 0
  else {
    f.bloquants += fait.bloquants
    if (fait.statut === 'completed') {
      f.missions += 1
      f.serie += 1
    }
    if (fait.statut === 'failed') {
      f.echecs += 1
      f.serie = 0
    }
  }
  const nouveaux = badgesDe(role).filter(b => !f.badges.includes(b.id) && b.gagne(f))
  f.badges = [...f.badges, ...nouveaux.map(b => b.id)]
  const { nom } = ROLES[role]
  const annonces = nouveaux.map(b => `${b.emoji} Le ${nom} gagne le badge « ${b.nom} »`.replace('Le Av', 'L’Av'))
  const niveau = niveauDe(f.xp)
  const profil = { ...p, agents: { ...p.agents, [role]: f } }
  if (niveau === niveauDe(avant.xp)) return { profil, annonces }
  const titre = titreDe(role, niveau)
  const monte = titre.titre !== titreDe(role, niveauDe(avant.xp)).titre
  const texte = monte ? `✨ Le ${nom} devient ${titre.complet} et reçoit ${titre.objet}` : `⬆️ Le ${nom} passe niveau ${niveau}`
  return { profil, niveau, annonces: [texte.replace('Le Av', 'L’Av'), ...annonces] }
}

export const xpTotal = (p: Profil) => NOMS_ROLES.reduce((somme, r) => somme + p.agents[r].xp, 0)
/** 12480 → « 12 480 ». */
export const milliers = (x: number) => String(x).replace(/\B(?=(\d{3})+$)/g, ' ')

/** Pendant l'exemple : des niveaux variés, pour voir les titres et les auras. Rien n'est enregistré. */
export function profilDemo(p: Profil): Profil {
  const niveaux: Record<Role, number> = { lead: 27, frontend: 16, backend: 21, testeur: 10, reviewer: 7 }
  return { ...p, agents: pourTous(r => ({ ...FICHE, xp: xpPour(niveaux[r]) + 40, missions: niveaux[r] * 3, serie: 4, badges: ['premiere', 'dix'] })) }
}

// --- Saisons (hémisphère nord) ---

export const SAISONS: readonly Saison[] = ['printemps', 'ete', 'automne', 'hiver']
export const SAISON: Record<Saison, { nom: string; emoji: string; accent: string }> = {
  printemps: { nom: 'Printemps', emoji: '🌸', accent: '#a7e08a' },
  ete: { nom: 'Été', emoji: '☀️', accent: '#ffd45e' },
  automne: { nom: 'Automne', emoji: '🍂', accent: '#f0955a' },
  hiver: { nom: 'Hiver', emoji: '❄️', accent: '#a9d8ff' },
}
export function saisonDe(ms: number, forcee: Profil['saison'] = 'auto'): Saison {
  if (forcee !== 'auto') return forcee
  const d = new Date(ms)
  const j = (d.getMonth() + 1) * 100 + d.getDate()
  return j >= 1221 || j < 320 ? 'hiver' : j < 621 ? 'printemps' : j < 922 ? 'ete' : 'automne'
}
/** « été » ou « ETE » → `ete`. */
export function lireSaison(mot: string | undefined): Profil['saison'] | undefined {
  const m = (mot ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  return m === 'auto' ? 'auto' : SAISONS.find(s => s === m)
}
