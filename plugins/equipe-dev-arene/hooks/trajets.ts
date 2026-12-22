// Où en est chaque ticket, et les trajets de wagonnets que ça déclenche. Aucun accès au moteur : tout est testable directement.
import type { Metier, Parcours, Passages, Role, Route, Ticket, Trafic, Trajet, Village } from '../types'
import { ROLES } from './etat'

export const TRAFIC_VIDE: Trafic = { parcours: {}, attente: [], enCours: [] }
/** Durée d'un tronçon, en millisecondes. */
export const TRONCON = 4000
/** Le wagonnet principal de la démonstration, doré comme un ticket suivi. */
export const DEMO = 'DEMO-1'
const DEMO_2 = 'DEMO-2'

const METIER: Partial<Record<Role, Metier>> = { backend: 'back', frontend: 'front' }
// Étapes : 0 château, 1 arbre ou forge, 2 arène, 3 marché, 4 livré. CHEMIN[i] relie l'étape i à la suivante.
const CHEMIN: Record<Metier, readonly Route[]> = { back: ['c-a', 'a-r', 'r-m', 'm-d'], front: ['c-f', 'f-r', 'r-m', 'm-d'] }
const LIVRE = 4
const LIEUX: Record<Metier, readonly string[]> = {
  back: ['Château', 'Arbre', 'Arène', 'Marché', 'Grotte'],
  front: ['Château', 'Forge', 'Arène', 'Marché', 'Grotte'],
}
const metiersDe = (p: Parcours | undefined) => (Object.keys(p?.pos ?? {}) as Metier[])
const fini = (t: Ticket) => t.etat === 'livre' || t.etat === 'termine'

function troncons(metier: Metier, de: number, a: number): Trajet['legs'] {
  return a > de
    ? CHEMIN[metier].slice(de, a).map(route => ({ route, retour: false }))
    : CHEMIN[metier].slice(a, de).reverse().map(route => ({ route, retour: true }))
}

/** Ce qu'on sait d'un ticket déjà commencé, d'après les agents passés dessus. Ceux qui y travaillent encore ne comptent pas. */
function reprendre(ticket: Ticket, passages: Passages, actifs: ReadonlySet<string>): Parcours {
  const passes = passages[ticket.cle] ?? {}
  const date = (role: Role) => {
    const p = passes[role]
    return p && !actifs.has(p.agentId) ? p.date : ''
  }
  const pos: Parcours['pos'] = {}
  for (const role of ['backend', 'frontend'] as const) {
    const debut = date(role)
    const metier = METIER[role]
    if (!debut || !metier) continue
    pos[metier] = fini(ticket) ? LIVRE : date('reviewer') > debut ? 3 : date('testeur') > debut ? 2 : 1
  }
  return { pos, renvois: 0 }
}

/**
 * L'état suivant du trafic. Un agent qui arrive sur un ticket l'amène à son étape ; un développeur rappelé après les tests
 * ou la relecture le fait revenir en arrière. Rend le même objet si rien ne change.
 */
export function avancer(avant: Trafic, v: Village, passages: Passages, maintenant: number): Trafic {
  const actifs = Object.values(v.actifs)
  const ids = new Set(actifs.map(a => a.id))
  const presents = actifs.flatMap(a => (a.cle && a.role !== 'lead' ? [{ cle: a.cle, role: a.role, marque: `${a.id}|${a.cle}` }] : []))
  const vus = presents.map(p => p.marque)
  const premier = avant.vus === undefined

  const parcours: Record<string, Parcours> = {}
  for (const t of v.tickets) if (t.etat !== 'termine') parcours[t.cle] = avant.parcours[t.cle] ?? reprendre(t, passages, ids)

  const nouveaux: Trajet[] = []
  let dernier = avant.dernier
  const deplacer = (cle: string, metier: Metier, vers: number) => {
    const p = parcours[cle]
    if (!p) return
    const de = p.pos[metier] ?? 0
    if (de === vers) return
    parcours[cle] = { pos: { ...p.pos, [metier]: vers }, renvois: p.renvois + (vers < de ? 1 : 0) }
    // À l'ouverture, on constate où en sont les tickets sans rejouer leur voyage.
    if (premier) return
    dernier = cle
    const legs = troncons(metier, de, vers)
    // Deux étapes coup sur coup : le second trajet attend la fin du premier.
    const debut = Math.max(maintenant, ...[...avant.enCours, ...avant.attente, ...nouveaux].filter(t => t.cle === cle && t.metier === metier).map(t => t.fin))
    nouveaux.push({ id: `${cle}-${metier}-${debut}`, cle, metier, legs, debut, fin: debut + legs.length * TRONCON })
  }

  const arrives = presents.filter(p => !avant.vus?.includes(p.marque))
  for (const { cle, role } of arrives) {
    const metier = METIER[role]
    if (metier) deplacer(cle, metier, 1)
  }
  for (const [role, etape] of [['testeur', 2], ['reviewer', 3]] as const) {
    for (const { cle } of arrives.filter(a => a.role === role)) {
      for (const m of metiersDe(parcours[cle])) if ((parcours[cle]?.pos[m] ?? 0) < etape) deplacer(cle, m, etape)
    }
  }
  for (const t of v.tickets.filter(fini)) for (const m of metiersDe(parcours[t.cle])) deplacer(t.cle, m, LIVRE)

  const tous = [...avant.enCours, ...avant.attente, ...nouveaux].filter(t => t.fin > maintenant)
  const suivant: Trafic = {
    vus, parcours,
    enCours: tous.filter(t => t.debut <= maintenant),
    attente: tous.filter(t => t.debut > maintenant),
    ...(avant.suivi && parcours[avant.suivi] ? { suivi: avant.suivi } : {}),
    ...(dernier && parcours[dernier] ? { dernier } : {}),
    ...(avant.demo !== undefined && tous.some(t => estDemo(t.cle)) ? { demo: avant.demo } : {}),
  }
  return JSON.stringify(suivant) === JSON.stringify(avant) ? avant : suivant
}

/** Le ticket suivi : celui qu'on a choisi, sinon le dernier qui a bougé, sinon le plus récent en cours. */
export function suiviDe(t: Trafic, tickets: readonly Ticket[]): string | undefined {
  if (t.suivi) return t.suivi
  const bouge = tickets.find(x => x.cle === t.dernier)
  if (bouge && (!fini(bouge) || enVoyage(t, bouge.cle))) return bouge.cle
  return tickets.filter(x => x.etat === 'encours').pop()?.cle
}
const enVoyage = (t: Trafic, cle: string) => [...t.enCours, ...t.attente].some(x => x.cle === cle)

/** Les voies dorées en permanence : le chemin déjà fait par le ticket suivi, sauf ce qu'un wagonnet est en train de parcourir. */
export function voiesDorees(t: Trafic, cle: string | undefined): Route[] {
  const p = cle ? t.parcours[cle] : undefined
  if (!cle || !p) return []
  const metiers = metiersDe(p)
  // Livré : les rails s'éteignent une fois le dernier wagonnet arrivé.
  if (metiers.every(m => p.pos[m] === LIVRE) && !enVoyage(t, cle)) return []
  const roulent = new Set([...t.enCours, ...t.attente].filter(x => x.cle === cle).flatMap(x => x.legs.map(l => l.route)))
  return [...new Set(metiers.flatMap(m => CHEMIN[m].slice(0, p.pos[m])))].filter(r => !roulent.has(r))
}

/** Ce qui reste à parcourir, en pointillés. Un tronçon en cours de trajet y reste : le wagonnet le dore (ou le rougit) en passant. */
export function voiesRestantes(t: Trafic, cle: string | undefined): Route[] {
  const p = cle ? t.parcours[cle] : undefined
  if (!cle || !p) return []
  const faites = voiesDorees(t, cle)
  const roulent = [...t.enCours, ...t.attente].filter(x => x.cle === cle).flatMap(x => x.legs.map(l => l.route))
  return [...new Set([...metiersDe(p).flatMap(m => CHEMIN[m].slice(p.pos[m])), ...roulent])].filter(r => !faites.includes(r))
}

export type Gare = { emoji: string; nom: string; detail: string; couleur: string; etat: 'fait' | 'ici' | 'refaire' | 'avenir'; faites: number; total: number }
/** Le statut d'un ticket : ses cinq gares, les quatre voies entre elles, et où il est. */
export type Statut = {
  gares: Gare[]
  voies: ('fait' | 'aller' | 'retour' | 'avenir')[]
  ou: string
  retour: boolean
  renvois: number
  /** L'image du wagonnet en route. */
  wagon?: string
}
const ATTENTES: Record<string, string> = { suspendu: 'suspendu', 'a-valider': 'plan à valider', attente: 'dans la file' }

export function statut(t: Trafic, v: Village, ticket: Ticket): Statut {
  const p = t.parcours[ticket.cle]
  const metiers = metiersDe(p)
  // Deux parties : le ticket avance au rythme de la plus en retard.
  const ici = metiers.length ? Math.min(...metiers.map(m => p?.pos[m] ?? 0)) : 0
  const roule = t.enCours.find(x => x.cle === ticket.cle && (p?.pos[x.metier] ?? 0) === ici) ?? t.enCours.find(x => x.cle === ticket.cle)
  const retour = roule?.legs[0]?.retour === true
  const renvois = p?.renvois ?? 0
  const { back, front } = p?.pos ?? {}
  const noms: { emoji: string; nom: string; roles: Role[]; couleur: string }[] = [
    { emoji: '🏰', nom: 'Plan', roles: ['lead'], couleur: ROLES.lead.couleur },
    { emoji: front !== undefined && back === undefined ? '🔥' : '🌳', nom: 'Réalisation', roles: ['backend', 'frontend'], couleur: ROLES[front !== undefined && back === undefined ? 'frontend' : 'backend'].couleur },
    { emoji: '🏟️', nom: 'Tests', roles: ['testeur'], couleur: ROLES.testeur.couleur },
    { emoji: '🏪', nom: 'Review', roles: ['reviewer'], couleur: ROLES.reviewer.couleur },
    { emoji: '✅', nom: 'Livré', roles: [], couleur: '#34d399' },
  ]
  const gares = noms.map(({ roles, ...g }, i): Gare => {
    const taches = Object.values(v.actifs).filter(a => a.cle === ticket.cle && roles.includes(a.role)).flatMap(a => a.taches)
    const present = Object.values(v.actifs).some(a => a.cle === ticket.cle && roles.includes(a.role))
    const compte = { faites: taches.filter(x => x.etat === 'faite').length, total: taches.length }
    if (i < ici || (i === LIVRE && ici === LIVRE && !roule)) return { ...g, ...compte, etat: 'fait', detail: 'fait' }
    if (i > ici) {
      const refaire = renvois > 0 && ici === 1 && i === 2
      return { ...g, ...compte, etat: refaire ? 'refaire' : 'avenir', detail: refaire ? 'à refaire' : 'à venir' }
    }
    const detail = roule ? 'en route' : present ? (compte.total ? `en cours · ${compte.faites}/${compte.total}` : 'en cours') : (ATTENTES[ticket.etat] ?? (i === 0 ? 'en cours' : 'en attente'))
    return { ...g, ...compte, etat: 'ici', detail }
  })
  const rang = (route: Route) => (roule ? CHEMIN[roule.metier].indexOf(route) : -1)
  const roulent = new Set(roule?.legs.map(l => rang(l.route)))
  const voies = [0, 1, 2, 3].map(i => (roulent.has(i) ? (retour ? 'retour' as const : 'aller' as const) : i < ici ? 'fait' as const : 'avenir' as const))
  const gare = gares[ici]
  const ou = roule ? `🛤️ ${enRoute({ ...t, enCours: [roule] })[ticket.cle] ?? ''}` : gare ? `${gare.emoji} ${gare.nom} · ${gare.detail}` : ''
  return { gares, voies, ou, retour, renvois, ...(roule ? { wagon: chargement(roule) } : {}) }
}

/** L'image du chargement : parchemins au départ du château, puis potions (Sorcier) ou armes (Forgeron). */
export function chargement(t: Trajet): string {
  if (t.legs[0]?.route.startsWith('c')) return 'wagon_parchemins'
  return `wagon_${t.metier === 'back' ? 'potions' : 'armes'}${t.legs[0]?.retour ? '_retour' : ''}`
}

/** Pour chaque ticket en route, où il va. */
export function enRoute(t: Trafic): Record<string, string> {
  return Object.fromEntries(
    t.enCours.map(x => {
      const dernier = x.legs[x.legs.length - 1]
      if (!dernier) return [x.cle, '']
      const i = CHEMIN[x.metier].indexOf(dernier.route) + (dernier.retour ? 0 : 1)
      return [x.cle, `${dernier.retour ? '↩' : '→'} ${LIEUX[x.metier][i]}`]
    }),
  )
}

export const renvoyes = (t: Trafic) => Object.values(t.parcours).filter(p => p.renvois > 0 && Object.values(p.pos).some(e => e === 1)).length

/** Le chemin d'un ticket en une ligne. Il avance au rythme de sa partie la plus en retard. */
export function etapes(t: Trafic, cle: string): string {
  const p = t.parcours[cle]
  const metiers = metiersDe(p)
  if (!p || metiers.length === 0) return ''
  const ici = Math.min(...metiers.map(m => p.pos[m] ?? 0))
  const marque = (etape: number, pos: number) => (pos > etape || pos === LIVRE ? '✅' : pos === etape ? '🟠' : '○')
  return [
    ...metiers.map(m => `${marque(1, p.pos[m] ?? 0)} ${LIEUX[m][1]}`),
    `${marque(2, ici)} Arène`, `${marque(3, ici)} Marché`, `${marque(LIVRE, ici)} Livré`,
  ].join(' → ')
}

/** Un voyage complet de deux tickets fictifs, avec des arrêts chez les agents et un renvoi. */
export function demonstration(depart: number): Trajet[] {
  const scene = (cle: string, metier: Metier, t: number, de: number, a: number): Trajet => {
    const legs = troncons(metier, de, a)
    const debut = depart + t * TRONCON
    return { id: `${cle}-${debut}`, cle, metier, legs, debut, fin: debut + legs.length * TRONCON }
  }
  return [
    scene(DEMO, 'back', 0, 0, 1), scene(DEMO, 'back', 2.5, 1, 2), scene(DEMO, 'back', 5, 2, 3),
    scene(DEMO, 'back', 7.5, 3, 1), scene(DEMO, 'back', 11, 1, 4),
    scene(DEMO_2, 'front', 0.5, 0, 1), scene(DEMO_2, 'front', 3, 1, 2), scene(DEMO_2, 'front', 6, 2, 3), scene(DEMO_2, 'front', 8.5, 3, 4),
  ]
}

const TITRES: Record<string, string> = { [DEMO]: 'Connexion par e-mail', [DEMO_2]: 'Bouton export' }
const SCENES: Record<Exclude<Role, 'lead'>, { action: string; taches: string[] }> = {
  backend: { action: 'enchante session.py', taches: ['Écrire la route', 'Gérer le jeton expiré', 'Tests du modèle'] },
  frontend: { action: 'forge BoutonExport.vue', taches: ['Bouton et icône', 'Appel de l’API', 'États de chargement'] },
  testeur: { action: 'affronte pytest', taches: ['Cas nominal', 'Cas limites', 'Suite complète'] },
  reviewer: { action: 'note auth.py', taches: ['Lire le diff', 'Sécurité', 'Rapport'] },
}
export const estDemo = (cle: string) => cle in TITRES

/** Pendant l'exemple, le village avec ses tickets et ses agents fictifs en plus. Sert au dessin seulement, jamais aux envois. */
export function avecDemo(v: Village, t: Trafic, maintenant: number): { v: Village; t: Trafic } {
  if (t.demo === undefined) return { v, t }
  const actifs = { ...v.actifs }
  const tickets = [...v.tickets]
  const parcours = { ...t.parcours }
  for (const [cle, titre] of Object.entries(TITRES)) {
    const partis = demonstration(t.demo).filter(x => x.cle === cle && x.debut <= maintenant)
    const dernier = partis[partis.length - 1]
    if (!dernier) continue
    const leg = dernier.legs[dernier.legs.length - 1]
    const etape = leg ? CHEMIN[dernier.metier].indexOf(leg.route) + (leg.retour ? 0 : 1) : 0
    const arrive = dernier.fin <= maintenant
    parcours[cle] = { pos: { [dernier.metier]: etape }, renvois: partis.filter(x => x.legs[0]?.retour).length }
    tickets.push({ cle, titre, etat: arrive && etape === LIVRE ? 'livre' : 'encours', ordre: 1e6 })
    const role = etape === 1 ? (dernier.metier === 'back' ? 'backend' : 'frontend') : etape === 2 ? 'testeur' : 'reviewer'
    if (!arrive || etape === LIVRE) continue
    const { action, taches } = SCENES[role]
    const liste = taches.map((libelle, i) => ({ id: String(i), libelle, etat: i === 0 ? 'faite' as const : i === 1 ? 'encours' as const : 'afaire' as const }))
    actifs[`${cle}-${role}`] = { id: `${cle}-${role}`, role, mission: titre, cle, action, taches: liste }
  }
  return { v: { ...v, actifs, tickets }, t: { ...t, parcours, suivi: DEMO } }
}
