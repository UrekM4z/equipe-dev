// Où en est chaque ticket, et les trajets de wagonnets que ça déclenche. Aucun accès au moteur : tout est testable directement.
import type { Metier, Parcours, Passages, Role, Route, Ticket, Trafic, Trajet, Village } from '../types'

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

/** Le chemin déjà fait par un ticket, sauf ce que son wagonnet est en train de parcourir. */
function faitesPar(t: Trafic, cle: string): Route[] {
  const p = t.parcours[cle]
  const metiers = metiersDe(p)
  // Livré : les rails s'éteignent une fois le dernier wagonnet arrivé.
  if (!p || (metiers.every(m => p.pos[m] === LIVRE) && !enVoyage(t, cle))) return []
  const roulent = roulentPour(t, cle)
  return metiers.flatMap(m => CHEMIN[m].slice(0, p.pos[m])).filter(r => !roulent.includes(r))
}
const roulentPour = (t: Trafic, cle: string) => [...t.enCours, ...t.attente].filter(x => x.cle === cle).flatMap(x => x.legs.map(l => l.route))

/** Les lignes sur les rails, tous tickets confondus : là où ils sont passés, et là où ils doivent encore passer. */
export function lignes(t: Trafic): { faites: Route[]; restantes: Route[] } {
  const cles = Object.keys(t.parcours)
  const faites = [...new Set(cles.flatMap(cle => faitesPar(t, cle)))]
  // Un tronçon en cours de trajet reste en pointillés : le wagonnet le dore (ou le rougit) en passant.
  const restantes = cles.flatMap(cle => [
    ...metiersDe(t.parcours[cle]).flatMap(m => CHEMIN[m].slice(t.parcours[cle]?.pos[m])),
    ...roulentPour(t, cle),
  ])
  return { faites, restantes: [...new Set(restantes)].filter(r => !faites.includes(r)) }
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
