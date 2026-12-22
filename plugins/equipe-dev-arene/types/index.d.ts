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

declare module 'claude-code' {
  interface PluginState {
    'equipe-dev-arene': { village: Shaped<Village> }
  }
}
