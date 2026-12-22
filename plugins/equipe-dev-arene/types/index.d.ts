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

export type Village = {
  actifs: Record<string, Actif>
  tickets: Ticket[]
  /** Dernier avancement connu de chaque ticket, gardé quand son agent a fini. */
  avancement: Record<string, { role: Role; faites: number; total: number }>
}

/** Un message d'un fil de discussion. */
export type Message = { de: 'moi' | 'agent' | 'info'; texte: string; heure: number }
/** Les fils, par clé `<rôle>|<ticket>` ; le fil général du Chef est `lead|general`. */
export type Fils = Record<string, Message[]>

export type Onglet = 'discussion' | 'quetes' | 'prs' | 'tests' | 'veille' | 'projet'

/** Où part ce qu'on lance ou ce qu'on dit. */
export type Envoi =
  | { par: 'agent'; agentId: string; texte: string }
  | { par: 'conversation'; texte: string }
  | { par: 'commande'; commande: string; args: string }

/** Une action qui attend la confirmation de l'utilisateur. */
export type Demande = { titre: string; envoi: Envoi; fil?: string }
/** Ce qui est coché ou en attente dans la fenêtre ouverte. */
export type Choix = { coches?: string[]; securite?: boolean; toutes?: boolean; tout?: boolean; demande?: Demande }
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

export type TicketSource = { cle: string; titre: string; type: string; statut: string }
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
    }
  }
}
