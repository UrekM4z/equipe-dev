export type Role = 'lead' | 'frontend' | 'backend' | 'testeur' | 'reviewer'

export type Etape = { heure: number; texte: string }
/** Le travail d'un agent. `fin` absent : en cours. */
export type Travail = { id: string; role: Role; mission: string; cle?: string; debut: number; fin?: number; etapes: Etape[]; rapport?: string; rate?: boolean }
/** Les derniers travaux finis de chaque personnage, gardés par projet. */
export type Travaux = Partial<Record<Role, Travail[]>>

/** Un agent d'equipe-dev en train de travailler. */
export type Actif = {
  id: string
  role: Role
  mission: string
  /** Clé du ticket, absente tant qu'on ne la connaît pas. */
  cle?: string
  action: string
  /** Arrivée, et ce qu'il a fait depuis, dans l'ordre. */
  debut?: number
  etapes?: Etape[]
  /** XP déjà pris sur cette mission, pour les plafonds. */
  gains?: { edits?: number; tests?: number }
  /** XP vraiment reçu sur cette mission, plafond du jour compris. */
  xp?: number
}

/** Un ticket tel que `equipe-ticket` l'écrit dans tickets.json. */
export type Ticket = {
  cle: string
  titre: string
  etat: string
  ordre: number
  pr?: number
  branche?: string
  /** Questions du Chef sans réponse. */
  questions?: string[]
}

export type Village = {
  actifs: Record<string, Actif>
  tickets: Ticket[]
  /** Le dernier à avoir travaillé sur chaque ticket, gardé quand il a fini. */
  derniers: Record<string, Role>
}

/** Une voie : c château, a arbre, f forge, r arène, m marché, d livré. */
export type Route = 'c-a' | 'c-f' | 'a-r' | 'f-r' | 'r-m' | 'm-d'
export type Metier = 'back' | 'front'
/** Un wagonnet : un ou plusieurs tronçons à la suite, entre deux instants. */
export type Trajet = { id: string; cle: string; metier: Metier; legs: { route: Route; retour: boolean }[]; debut: number; fin: number }
/** Où en est chaque partie d'un ticket, de 0 (château) à 4 (livré), et combien de fois il est revenu. */
export type Parcours = { pos: Partial<Record<Metier, number>>; renvois: number }
export type Trafic = {
  /** Agents déjà pris en compte ; absent tant que rien n'a été lu. */
  vus?: string[]
  parcours: Record<string, Parcours>
  attente: Trajet[]
  enCours: Trajet[]
  /** Ticket choisi par l'utilisateur, et dernier qui a bougé. */
  suivi?: string
  dernier?: string
  /** Départ de l'exemple en cours. */
  demo?: number
}

export type Saison = 'printemps' | 'ete' | 'automne' | 'hiver'
/** Ce qu'un personnage a gagné. `duJour` ne vaut que pour `jour` (AAAA-MM-JJ local). */
export type FichePerso = {
  xp: number
  duJour: number
  jour: string
  missions: number
  echecs: number
  /** Missions terminées d'affilée sans échec. */
  serie: number
  bloquants: number
  tests: number
  badges: string[]
}
/** Le score de cette machine, gardé d'une session à l'autre. */
export type Profil = { nom: string; saison: 'auto' | Saison; agents: Record<Role, FichePerso> }

/** Une quête terminée. `fin` absent : date inconnue. `xp` : ce que chaque agent passé dessus y a gagné. */
export type Quete = { cle: string; titre: string; pr?: number; fin?: number; xp: Partial<Record<Role, number>> }
/** Gardées par projet, de la plus récente à la plus ancienne. `ouvertes` : l'XP des tickets pas encore livrés. */
export type Chroniques = { finies: Quete[]; ouvertes: Record<string, Quete['xp']> }

export type Onglet = 'travail' | 'suivi' | 'chroniques' | 'veille' | 'prs' | 'fiche'
/** La fenêtre ouverte dans le village, une seule à la fois. `travail` : celui qu'on regarde ; `toutes`, `tout` et `page` : ce que la liste montre. */
export type Fenetre =
  | { type: 'agent'; role: Role; onglet: Onglet; travail?: string; toutes?: boolean; tout?: boolean; page?: number }
  | { type: 'ticket'; cle: string }

export type Passage = { agentId: string; statut: 'encours' | 'termine'; session: string; date: string }
/** agents.json : pour chaque ticket et chaque rôle, le dernier agent passé dessus. Lu aussi par /equipe-dev:parler. */
export type Passages = Record<string, Partial<Record<Role, Passage>>>

export type Source = { nom: string; etat: string; suivis: number }
export type Veille = {
  active: boolean
  resume: string
  sources: Source[]
  ligne: string
  calmes: number
}
/** Ce que le village lit dans le dossier d'état, en plus de la file. */
export type Projet = {
  dossier: string
  passages: Passages
  pause: boolean
  veille?: Veille
  journal: { heure: string; texte: string }[]
  /** Dépôt GitHub et site Jira, pour les liens. */
  depot: string
  site: string
  /** Faux : les PR des autres sont masquées. */
  autres: boolean
  contexte?: { date: string; commit: string; fichiers: string[] }
}

/** `critique` : ce ticket met le feu au village. */
export type TicketSource = { cle: string; titre: string; type: string; statut: string; critique?: boolean }
/** alerte.json : l'alerte donnée à la main, et les tickets critiques qu'on a choisi d'ignorer. `demo` : départ de l'exemple, jamais écrit. */
export type Alerte = { raison?: string; ignores: string[]; demo?: number }
export type Verification = '' | 'ok' | 'echec' | 'encours'
/** `demandee` : la relecture de l'utilisateur est demandée sur GitHub. */
export type PullRequest = {
  n: number
  titre: string
  auteur: string
  branche: string
  brouillon: boolean
  ci: Verification
  avis: string
  demandee?: boolean
}
/** Ce que Jira et GitHub ont répondu. `etat` vide : tout va bien ; sinon, ce qui cloche. */
export type Sources = {
  date: number
  enCours: boolean
  tickets: { etat: string; liste: TicketSource[] }
  prs: { etat: string; liste: PullRequest[] }
  moi: string
}

declare module 'claude-code' {
  interface PluginState {
    'equipe-dev-arene': {
      village: Shaped<Village>
      travaux: Shaped<Travaux>
      fenetre: Shaped<{ ouverte?: Fenetre }>
      projet: Shaped<Projet>
      sources: Shaped<Sources>
      trafic: Shaped<Trafic>
      alerte: Shaped<Alerte>
      profil: Shaped<Profil>
      chroniques: Shaped<Chroniques>
      eclat: Shaped<{ role?: Role; niveau?: number; quand?: number }>
    }
  }
}
