export type Role = 'lead' | 'frontend' | 'backend' | 'testeur' | 'reviewer'

export type Tache = { id: string; libelle: string; etat: 'afaire' | 'encours' | 'faite' }

/** Un agent d'equipe-dev en train de travailler. */
export type Actif = {
  id: string
  role: Role
  mission: string
  /** Clé du ticket, absente tant qu'on ne la connaît pas. */
  cle?: string
  action: string
  taches: Tache[]
  /** Dernière étape annoncée par `equipe-ticket etape` : un agent en arrière-plan n'a pas de liste de tâches. */
  etape?: { faites: number; total: number; libelle: string }
  /** Avancement deviné d'après ses outils, en pourcentage, tant qu'il n'annonce rien. */
  estime?: number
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
}

/** `estime` : deviné, `faites` est alors un pourcentage. */
export type Compte = { faites: number; total: number; estime?: true }

export type Village = {
  actifs: Record<string, Actif>
  tickets: Ticket[]
  /** Dernier avancement connu de chaque ticket, gardé quand son agent a fini. */
  avancement: Record<string, Compte & { role: Role }>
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

/** Un message d'un fil de discussion. */
export type Message = { de: 'moi' | 'agent' | 'info'; texte: string; heure: number }
/** Les fils, par clé `<rôle>|<ticket>` ; le fil général du Chef est `lead|general`. */
export type Fils = Record<string, Message[]>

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

export type Onglet = 'discussion' | 'fiche' | 'quetes' | 'chroniques' | 'prs' | 'tests' | 'veille' | 'projet'

/** Où part ce qu'on lance ou ce qu'on dit. */
export type Envoi =
  | { par: 'agent'; agentId: string; texte: string }
  | { par: 'conversation'; texte: string }
  | { par: 'commande'; commande: string; args: string }

/** Une action qui attend la confirmation de l'utilisateur. */
export type Demande = { titre: string; envoi: Envoi; fil?: string }
/** Ce qui est coché ou en attente dans la fenêtre ouverte. */
export type Choix = { coches?: string[]; securite?: boolean; toutes?: boolean; tout?: boolean; page?: number; demande?: Demande }
/** La fenêtre ouverte dans le village, une seule à la fois. */
export type Fenetre = Choix &
  ({ type: 'agent'; role: Role; onglet: Onglet; sujet?: string } | { type: 'ticket'; cle: string })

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
export type PullRequest = {
  n: number
  titre: string
  auteur: string
  branche: string
  brouillon: boolean
  ci: Verification
  avis: string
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
      fils: Shaped<Fils>
      fenetre: Shaped<{ ouverte?: Fenetre; annonce?: string }>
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
