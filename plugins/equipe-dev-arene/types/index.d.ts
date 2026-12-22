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

export type Onglet = 'discussion' | 'veille' | 'projet'
/** La fenêtre ouverte dans le village, une seule à la fois. */
export type Fenetre =
  | { type: 'agent'; role: Role; onglet: Onglet; sujet?: string }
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
  contexte?: { date: string; commit: string; fichiers: string[] }
}

declare module 'claude-code' {
  interface PluginState {
    'equipe-dev-arene': {
      village: Shaped<Village>
      fils: Shaped<Fils>
      fenetre: Shaped<{ ouverte?: Fenetre }>
      projet: Shaped<Projet>
    }
  }
}
