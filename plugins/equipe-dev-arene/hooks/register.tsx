import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Actif, Alerte, Chroniques, Demande, Envoi, Fenetre, Message, Profil, Projet, Role, Saison, Sources, Ticket, Village } from '../types'
import { CHRONIQUES_VIDES, crediter, lireChroniques, tenir } from './chroniques'
import { CLAIR } from './couleurs'
import { TRANCHES, cadrer, colonnes, decor, estCompact, grossir, resume, vie, vuePanneau, vuePleine, zone } from './dessin'
import {
  GENERAL, PROJET_VIDE, aGarder, ajouterMessage, cleFil, envoiDe, lireContexte, lireJournal, lirePassages, lireVeille, noterPassages,
} from './discussion'
import type { Sujet } from './discussion'
import {
  NOMS_ROLES, ROLES, VIDE, actionDe, cleDans, couper, estimer, etapeDans, fraction, lignesAgents, lignesTickets, lireTickets, livres, modifier, retirer, roleDe, tachesApres,
} from './etat'
import type { LigneAgent } from './etat'
import { dragonCalme, dragonColere, incendie } from './dragon'
import { auTravail, fenetre, fenetreDe, listeTickets } from './fenetres'
import type { Gestes } from './fenetres'
import { ALERTE_VIDE, EXEMPLE, dangers, enClair, eteindre, lireAlerte } from './incident'
import { PROFIL_VIDE, SAISON, compterBloquants, gagner, gainOutil, jourDe, lireProfil, lireSaison, milliers, niveauDe, profilDemo, saisonDe, titreDe, xpTotal } from './jeu'
import type { Fait } from './jeu'
import { ambiance, auras, eclat } from './magie'
import { FRAICHEUR, SOURCES_VIDES, apercu, depotValide, lireCache, lireIssues, lireJira, lirePrs, lireReglages, occupe, urlJira } from './sources'
import type { Reglages } from './sources'
import { TRAFIC_VIDE, TRONCON, avancer, demonstration, enRoute, renvoyes, suiviDe, lignes, DEMO, avecDemo, estDemo } from './trajets'
import { habiller, panneau } from './verre'
import { lueur, vivant } from './vivant'
import { dorure, wagonnet } from './voies'

const PANNEAU = 'village'
const TITRE = "Village de l'équipe"
// Taille d'une case du panneau, en pixels, hors terminal : sert à choisir la taille du texte et la forme de la carte.
const PX_COLONNE = 8
const PX_LIGNE = 20
const village = atom({ plugin: 'equipe-dev-arene', key: 'village' } as const, VIDE, { shape: 'village-1' })
const fils = atom({ plugin: 'equipe-dev-arene', key: 'fils' } as const, {}, { shape: 'fils-1' })
const ouverte = atom({ plugin: 'equipe-dev-arene', key: 'fenetre' } as const, {}, { shape: 'fenetre-1' })
const projet = atom({ plugin: 'equipe-dev-arene', key: 'projet' } as const, PROJET_VIDE, { shape: 'projet-2' })
const sources = atom({ plugin: 'equipe-dev-arene', key: 'sources' } as const, SOURCES_VIDES, { shape: 'sources-1' })
const trafic = atom({ plugin: 'equipe-dev-arene', key: 'trafic' } as const, TRAFIC_VIDE, { shape: 'trafic-1' })
const alerte = atom({ plugin: 'equipe-dev-arene', key: 'alerte' } as const, ALERTE_VIDE, { shape: 'alerte-1' })
const profil = atom({ plugin: 'equipe-dev-arene', key: 'profil' } as const, PROFIL_VIDE, { shape: 'profil-1' })
const chroniques = atom({ plugin: 'equipe-dev-arene', key: 'chroniques' } as const, CHRONIQUES_VIDES, { shape: 'chroniques-1' })
const monte = atom({ plugin: 'equipe-dev-arene', key: 'eclat' } as const, {}, { shape: 'eclat-1' })

const WAGONS = ['parchemins', 'potions', 'armes', 'potions_retour', 'armes_retour'].map(nom => `wagon_${nom}`)
const IMAGES = [...WAGONS, 'dragon_vol', 'dragon_virage', 'dragon_alerte', ...Object.values(ROLES).flatMap(r => [r.sprite, `${r.sprite}_anim`])]
let images: Promise<Record<string, string>> | undefined
const decors: Partial<Record<Saison, Promise<Record<string, string>>>> = {}
/** Des images du mod. `suffixe` choisit la version d'une saison ; les clés restent les noms simples. */
const lireImages = async ($: EngineInterface, noms: readonly string[], suffixe = ''): Promise<Record<string, string>> =>
  Object.fromEntries(
    await Promise.all(
      noms.map(async nom => {
        const lu = await $.fs.read(`${$.plugin.root}/assets/${nom}${suffixe}.webp`, { as: 'bytes' }).catch(() => undefined)
        return [nom, lu?.base64 ?? ''] as const
      }),
    ),
  )
/** Les personnages, puis la vallée de la saison, lue la première fois qu'on la montre. */
async function chargerImages($: EngineInterface, saison: Saison) {
  const communes = (images ??= lireImages($, IMAGES))
  const vallee = (decors[saison] ??= lireImages($, ['vallee', 'flou', 'portes', ...TRANCHES], saison === 'ete' ? '' : `_${saison}`))
  return { ...(await communes), ...(await vallee) }
}

/** Le village observe : une erreur ici ne doit jamais gêner l'équipe. */
async function sansGener($: EngineInterface, travail: () => Promise<unknown>) {
  try {
    await travail()
  } catch (erreur) {
    $.ui.log(`village : ${erreur instanceof Error ? erreur.message : String(erreur)}`)
  }
}

// --- La file de tickets : <état>/tickets.json, écrit par equipe-ticket (voir plugins/equipe-dev/scripts/commun.sh) ---

type Lieu = { dossier: string; arene: string; racine: string; reglages: Reglages }

/** Le projet ouvert : ses réglages et son dossier d'état, calculé comme dans commun.sh. */
async function lieu($: EngineInterface): Promise<Lieu | undefined> {
  const maison = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME'))
  const arene = (await $.env.get('EQUIPE_ARENE')) ?? (maison && `${maison}/.claude/arene`)
  const copie = await $.vcs.detect({ path: await $.session.root() })
  if (!arene || !copie) return undefined
  const racine = copie.mainRoot ?? copie.root
  const reglages = lireReglages(await $.fs.read(`${racine}/.claude/arene.json`).catch(() => ''))
  const depot = reglages.depot || depotValide(/github\.com[:/]([^/]+\/[^/]+?)(?:\.git)?\/?$/.exec(copie.remote ?? '')?.[1] ?? '')
  const ici = { arene, racine, reglages: { ...reglages, depot } }
  if (depot) return { ...ici, dossier: `${arene}/projets/${depot.replace(/\//g, '_')}` }
  // Sans dépôt GitHub, le nom est <dossier>-<somme de contrôle> : on ne le prend que s'il est seul.
  const debut = `${racine.split(/[\\/]/).pop()}-`
  const noms = (await $.fs.list(`${arene}/projets`).catch(() => []))
    .map(f => f.name)
    .filter(nom => nom.startsWith(debut) && /^\d+$/.test(nom.slice(debut.length)))
  return noms.length === 1 ? { ...ici, dossier: `${arene}/projets/${noms[0]}` } : undefined
}

let derniereLecture = ''
let releveEnCours = false
/** Relit la file, le ticket de chaque agent, et retire les agents qui ne tournent plus. */
async function relever($: EngineInterface) {
  if (releveEnCours) return
  releveEnCours = true
  try {
    await sansGener($, () => aLaSuite(() => releverProfil($)))
    const avant = await read($, village)
    const ids = Object.keys(avant.actifs)
    if (ids.length > 0) {
      const vivants = new Set(
        (await $.agent.list()).filter(a => !['completed', 'failed', 'killed'].includes(a.status)).map(a => a.id),
      )
      const partis = ids.filter(id => !vivants.has(id))
      if (partis.length > 0) await partir($, partis)
    }
    const ici = await lieu($)
    if (!ici) return
    const etat = ici.dossier
    const fichier = `${etat}/tickets.json`
    const stat = await $.fs.stat(fichier).catch(() => undefined)
    const marque = `${fichier} ${stat?.mtimeMs} ${stat?.size}`
    if (stat && marque !== derniereLecture) {
      // Lu pendant une écriture, le fichier peut être incomplet : on garde alors l'ancien et on relit au tour suivant.
      const tickets = lireTickets(await $.fs.read(fichier))
      if (tickets) {
        derniereLecture = marque
        await update($, village, v => ({ ...v, tickets }))
      }
    }
    for (const id of ids) {
      const cle = (await $.fs.read(`${etat}/garde/${id}`).catch(() => '')).trim()
      if (cle) await update($, village, v => modifier(v, id, { cle }))
    }
    await releverProjet($, ici)
    await sansGener($, () => releverChroniques($, ici.dossier))
    await surveiller($, ici.dossier)
  } finally {
    await sansGener($, () => finirExemple($))
    await sansGener($, () => circuler($))
    releveEnCours = false
  }
}

async function jouerExemple($: EngineInterface) {
  const depart = await $.clock.now()
  await update($, trafic, t => (t.demo !== undefined ? t : { ...t, demo: depart, attente: [...t.attente, ...demonstration(depart)] }))
  await circuler($)
}

// --- Le dragon ---

/** Le village a été affiché dans cette session : on peut alors relire Jira et GitHub de temps en temps, pour voir venir le dragon. */
let affiche = false
const RONDE_DRAGON = 5 * 60 * 1000
let danger: string | undefined
const menaces = async ($: EngineInterface) => dangers(await read($, alerte), await read($, sources), (await read($, village)).tickets)

/** Relit alerte.json, et prévient quand le dragon attaque ou s'en va. */
async function surveiller($: EngineInterface, dossier: string) {
  const lue = lireAlerte(await $.fs.read(`${dossier}/alerte.json`).catch(() => ''))
  const avant = await read($, alerte)
  const suivante = lue && { ...lue, ...(avant.demo !== undefined ? { demo: avant.demo } : {}) }
  if (suivante && JSON.stringify(suivante) !== JSON.stringify(avant)) await update($, alerte, () => suivante)
  if (affiche) void sansGener($, () => relireSources($, false, RONDE_DRAGON))
  const maintenant = enClair(await menaces($))
  if (danger !== undefined && maintenant !== danger) {
    if (maintenant) $.ui.toast(`🐉 Le dragon attaque le village : ${maintenant}`)
    else $.ui.toast('🌤️ Le feu est éteint, le dragon repart dans le ciel.')
  }
  danger = maintenant
}

async function finirExemple($: EngineInterface) {
  const { demo } = await read($, alerte)
  if (demo !== undefined && (await $.clock.now()) - demo >= EXEMPLE) await update($, alerte, a => eteindre(a, []))
}

/** Garde l'alerte dans le dossier d'état : toutes les sessions du projet voient le même feu. */
async function changerAlerte($: EngineInterface, changer: (a: Alerte) => Alerte) {
  const { dossier } = await read($, projet)
  const suivante = changer(await read($, alerte))
  const { demo: _, ...gardee } = suivante
  if (dossier) await $.fs.write(`${dossier}/alerte.json`, JSON.stringify(gardee))
  await update($, alerte, () => suivante)
}
const calmer = async ($: EngineInterface) => {
  const liste = await menaces($)
  await changerAlerte($, a => eteindre(a, liste))
}

/** Fait partir et arriver les wagonnets. */
async function circuler($: EngineInterface) {
  const avant = await read($, trafic)
  const suivant = avancer(avant, await read($, village), (await read($, projet)).passages, await $.clock.now())
  if (suivant !== avant) await update($, trafic, () => suivant)
}

/** Ce que la veille, la ronde et les agents ont laissé dans le dossier d'état. */
async function releverProjet($: EngineInterface, { dossier, reglages }: Lieu) {
  const lire = (nom: string) => $.fs.read(`${dossier}/${nom}`).catch(() => '')
  const [veille, journal, contexte] = await Promise.all([lire('veille.json'), lire('journal.json'), lire('contexte.json')])
  const pause = await $.fs.stat(`${dossier}/pause`).then(() => true, () => false)
  const passages = await noter($, dossier, [])
  const lueVeille = veille ? lireVeille(veille, await $.clock.now()) : undefined
  const lu = lireContexte(contexte)
  const suivant: Projet = {
    dossier, passages, pause, journal: lireJournal(journal), depot: reglages.depot, site: reglages.site, autres: reglages.autres,
    ...(lueVeille ? { veille: lueVeille } : {}), ...(lu ? { contexte: lu } : {}),
  }
  // Rien de neuf : on ne redessine pas.
  if (JSON.stringify(await read($, projet)) !== JSON.stringify(suivant)) await update($, projet, () => suivant)
}

/** Les écritures passent l'une après l'autre, pour qu'aucune n'en efface une autre. */
let ecritures: Promise<unknown> = Promise.resolve()
function aLaSuite<T>(travail: () => Promise<T>): Promise<T> {
  const suite = ecritures.then(travail)
  ecritures = suite.catch(() => undefined)
  return suite
}

/** Tient agents.json à jour : le skill `parler` y retrouve l'agent d'un ticket. */
const noter = ($: EngineInterface, dossier: string, finis: readonly Actif[]) =>
  aLaSuite(async () => {
    const fichier = `${dossier}/agents.json`
    const connu = await $.fs.read(fichier).catch(() => '{}')
    const avant = lirePassages(connu)
    // Lu pendant une écriture : on n'y touche pas, le tour suivant réessaie.
    if (!avant) return (await read($, projet)).passages
    const date = new Date(await $.clock.now()).toISOString()
    const apres = noterPassages(avant, await read($, village), finis, await $.session.id(), date)
    if (apres !== avant) await $.fs.write(fichier, JSON.stringify(apres, null, 2))
    return apres
  })

// --- Jira et GitHub, en lecture seule ---

type Reponse<T> = { etat: string; liste?: T[] }
const raison = (e: unknown) => (e instanceof Error ? e.message : String(e))

async function gh($: EngineInterface, args: readonly string[]): Promise<{ sortie?: string; etat: string }> {
  try {
    const r = await $.process.run(['gh', ...args], { timeoutMs: 30_000 })
    if (r.exitCode === 0) return { sortie: r.stdout, etat: '' }
    return { etat: /auth|login/i.test(r.stderr) ? 'GitHub : connecte-toi avec gh auth login.' : 'GitHub n’a pas répondu.' }
  } catch {
    return { etat: 'GitHub : la commande gh est introuvable ou trop lente.' }
  }
}

async function lireTicketsSource($: EngineInterface, { arene, reglages: r }: Lieu): Promise<Reponse<Sources['tickets']['liste'][number]>> {
  if (r.source === 'github') {
    if (!r.depot) return { etat: 'Pas de dépôt GitHub.' }
    const { sortie, etat } = await gh($, ['api', '-X', 'GET', `repos/${r.depot}/issues`, '-f', 'state=open', '-f', `labels=${r.label}`, '-f', 'per_page=50'])
    const liste = sortie === undefined ? undefined : lireIssues(sortie)
    return liste ? { etat: '', liste } : { etat: etat || 'Réponse de GitHub illisible.' }
  }
  if (r.source === 'aucune') return { etat: 'Aucune source de tickets : lance /equipe-dev:configurer.' }
  if (!r.site || !r.jql) return { etat: 'Jira mal configuré : voir jira.site et jira.jql dans .claude/arene.json.' }
  const secrets = await $.fs.read(`${arene}/secrets.json`).then(s => JSON.parse(s) as Record<string, unknown>).catch(() => ({}) as Record<string, unknown>)
  const email = (await $.env.get('JIRA_EMAIL')) || secrets.jira_email
  const jeton = (await $.env.get('JIRA_API_TOKEN')) || secrets.jira_token
  if (typeof email !== 'string' || typeof jeton !== 'string' || !email || !jeton || jeton.startsWith('<')) {
    return { etat: 'Jira non configuré sur cette machine : il manque ~/.claude/arene/secrets.json.' }
  }
  try {
    // Pas de redirection suivie : le jeton ne doit aller nulle part ailleurs.
    const rep = await $.http.fetch(urlJira(r.site, r.jql), {
      headers: { Authorization: `Basic ${btoa(`${email}:${jeton}`)}`, Accept: 'application/json' }, redirect: 'manual',
    })
    if (rep.status === 401 || rep.status === 403) return { etat: `Jira refuse le jeton (${rep.status}).` }
    if (!rep.ok) return { etat: `Jira a répondu ${rep.status} : vérifie jira.jql.` }
    const liste = lireJira(rep.text)
    return liste ? { etat: '', liste } : { etat: 'Réponse de Jira illisible.' }
  } catch {
    return { etat: 'Jira est injoignable.' }
  }
}

async function lirePrsSource($: EngineInterface, { reglages: { depot } }: Lieu): Promise<Reponse<Sources['prs']['liste'][number]>> {
  if (!depot) return { etat: 'Pas de dépôt GitHub.' }
  const { sortie, etat } = await gh($, [
    'pr', 'list', '--repo', depot, '--state', 'open', '--limit', '50',
    '--json', 'number,title,author,headRefName,isDraft,statusCheckRollup,reviewDecision',
  ])
  const liste = sortie === undefined ? undefined : lirePrs(sortie)
  return liste ? { etat: '', liste } : { etat: etat || 'Réponse de GitHub illisible.' }
}

let relecture = false
/** Relit Jira et GitHub. Sans `force`, seulement si les données ont plus de deux minutes. Une panne garde l'ancienne liste. */
async function relireSources($: EngineInterface, force: boolean, age = FRAICHEUR) {
  if (relecture) return
  relecture = true
  try {
    const ici = await lieu($)
    if (!ici) return
    const fichier = `${ici.dossier}/sources.json`
    let avant = await read($, sources)
    if (!avant.date) avant = lireCache(await $.fs.read(fichier).catch(() => '')) ?? avant
    if (!force && (await $.clock.now()) - avant.date < age) {
      if (avant !== (await read($, sources))) await update($, sources, () => avant)
      return
    }
    await update($, sources, () => ({ ...avant, enCours: true }))
    const [tickets, prs, moi] = await Promise.all([
      lireTicketsSource($, ici),
      lirePrsSource($, ici),
      avant.moi || gh($, ['api', 'user', '--jq', '.login']).then(r => (r.sortie ?? '').trim()),
    ])
    const suivant: Sources = {
      date: await $.clock.now(), enCours: false, moi,
      tickets: { etat: tickets.etat, liste: tickets.liste ?? avant.tickets.liste },
      prs: { etat: prs.etat, liste: prs.liste ?? avant.prs.liste },
    }
    await update($, sources, () => suivant)
    await $.fs.write(fichier, JSON.stringify(suivant))
  } finally {
    relecture = false
    await update($, sources, s => (s.enCours ? { ...s, enCours: false } : s))
  }
}

// --- Les discussions ---

const cleStore = (dossier: string) => `fils:${dossier}`

const dire = ($: EngineInterface, fil: string, de: Message['de'], texte: string) =>
  aLaSuite(async () => {
    const message: Message = { de, texte, heure: await $.clock.now() }
    await update($, fils, f => ajouterMessage(f, fil, message))
    const { dossier } = await read($, projet)
    if (!dossier || fil.endsWith(`|${GENERAL}`)) return
    // Une autre session a pu écrire entre-temps : on ajoute à ce qui est gardé, sans le remplacer.
    const gardes = ((await $.store.get(cleStore(dossier))) ?? {}) as Record<string, Message[]>
    await $.store.set(cleStore(dossier), aGarder(ajouterMessage(gardes, fil, message)))
  })

let brouillon = ''
/** Messages partis dans la conversation dont la réponse n'est pas encore là. */
let attentes: { fil: string; texte: string }[] = []
const tours = new Map<string, string>()

async function envoyer($: EngineInterface, role: Role, sujet: Sujet, texte: string) {
  if (!texte.trim()) return
  brouillon = ''
  const fil = cleFil(role, sujet.id)
  await expedier($, fil, envoiDe(role, sujet, texte), texte)
}

/** Envoie, et note dans le fil ce qui est parti ou pourquoi ça n'est pas parti. */
async function expedier($: EngineInterface, fil: string, envoi: Envoi, texte: string) {
  const echec = (pourquoi: string) =>
    sansGener($, async () => {
      await update($, ouverte, o => (o.annonce ? { ...o, annonce: `⚠ Pas envoyé : ${pourquoi}` } : o))
      await dire($, fil, 'info', `Pas envoyé : ${pourquoi}`)
    })
  if (envoi.par === 'agent') {
    await dire($, fil, 'moi', texte)
    const r = await $.session.send({ to: { agentId: envoi.agentId }, text: envoi.texte }).catch((e: unknown) => ({
      isDelivered: false as const, reason: raison(e),
    }))
    if (!r.isDelivered) await echec(r.reason)
    return
  }
  if (envoi.par === 'commande') {
    await dire($, fil, 'moi', texte)
    // Sa réponse arrive par le tour qu'elle lance, dans le fil général. On n'attend pas : elle passe après le tour en cours.
    void $.command.run({ command: envoi.commande, args: envoi.args }).catch((e: unknown) => echec(raison(e)))
    return
  }
  const attente = { fil, texte: envoi.texte }
  attentes.push(attente)
  const oublier = (pourquoi: string) => {
    attentes = attentes.filter(a => a !== attente)
    return echec(pourquoi)
  }
  // On n'attend pas l'envoi : la conversation peut être occupée un long moment.
  const parti = $.prompt.submit({ text: envoi.texte, asUser: true, consent: 'Message écrit dans le village' })
  void parti.then(
    r => (r.drop === undefined ? undefined : oublier(r.drop)),
    (e: unknown) => oublier(raison(e)),
  )
  await dire($, fil, 'moi', texte)
}

/** L'action confirmée part ; la fenêtre revient à sa page, plus rien n'est coché. */
async function confirmer($: EngineInterface, f: Fenetre, demande: Demande) {
  brouillon = ''
  const { demande: _, coches: __, ...suite } = f
  await update($, ouverte, () => ({ ouverte: suite as Fenetre, annonce: `✅ Demande envoyée : ${apercu(demande.envoi)}` }))
  await expedier($, demande.fil ?? cleFil('lead', GENERAL), demande.envoi, apercu(demande.envoi))
}

async function basculerPause($: EngineInterface) {
  const { dossier, pause } = await read($, projet)
  if (!dossier) return
  if (pause) await $.fs.remove(`${dossier}/pause`)
  else await $.fs.write(`${dossier}/pause`, '')
  await update($, projet, p => ({ ...p, pause: !pause }))
}

// --- Le score de la machine : $.store, partagé par toutes les sessions ---

const CLE_PROFIL = 'profil'
/** Relit et réécrit une valeur gardée sans perdre ce qu'une autre session vient d'y mettre. `valeur` absente : rien à écrire. */
const changerGarde = <T extends { valeur?: unknown }>($: EngineInterface, cle: string, changer: (brut: unknown) => T) =>
  aLaSuite(async () => {
    for (let essai = 0; essai < 5; essai++) {
      const garde = await $.store.get(cle, { isVersioned: true })
      const fait = changer(garde.value)
      if (fait.valeur === undefined) return fait
      const { isSet } = await $.store.set(cle, fait.valeur as never, { ifVersion: garde.version })
      if (isSet) return fait
    }
    throw new Error('données occupées par une autre session')
  })

const changerProfil = async <T extends { profil: Profil }>($: EngineInterface, changer: (p: Profil) => T) => {
  const fait = await changerGarde($, CLE_PROFIL, brut => {
    const suivant = changer(lireProfil(brut))
    return { ...suivant, valeur: suivant.profil }
  })
  await update($, profil, () => fait.profil)
  return fait
}

// --- Les Chroniques : $.store, une liste par projet ---

async function changerChroniques($: EngineInterface, dossier: string, changer: (c: Chroniques) => Chroniques) {
  const { suivantes } = await changerGarde($, `chroniques:${dossier}`, brut => {
    const avant = lireChroniques(brut)
    const suivantes = changer(avant)
    return { suivantes, ...(suivantes === avant ? {} : { valeur: suivantes }) }
  })
  if (JSON.stringify(suivantes) !== JSON.stringify(await read($, chroniques))) await update($, chroniques, () => suivantes)
}

let fileVue: { dossier: string; tickets: readonly Ticket[] } | undefined
/** Inscrit les tickets livrés depuis le dernier relevé, et reprend ce que les autres sessions ont inscrit. */
async function releverChroniques($: EngineInterface, dossier: string) {
  const { tickets } = await read($, village)
  const { passages } = await read($, projet)
  const maintenant = await $.clock.now()
  const avant = fileVue?.dossier === dossier ? fileVue.tickets : undefined
  await changerChroniques($, dossier, c => tenir(c, avant, tickets, passages, maintenant))
  fileVue = { dossier, tickets }
}

async function recompenser($: EngineInterface, id: string, role: Role, fait: Fait) {
  const quand = await $.clock.now()
  const jour = jourDe(quand)
  const { annonces, niveau, xp } = await changerProfil($, p => {
    const gain = gagner(p, role, jour, fait)
    return { ...gain, xp: gain.profil.agents[role].xp - p.agents[role].xp }
  })
  await update($, village, v => modifier(v, id, { xp: (v.actifs[id]?.xp ?? 0) + xp }))
  if (niveau !== undefined) await update($, monte, () => ({ role, niveau, quand }))
  for (const annonce of annonces) $.ui.toast(annonce)
}

/** Ce qui a raté, en clair : une commande qui échoue sans rien dire laisse croire que le mod est éteint. */
const tenter = (travail: () => Promise<unknown>): Promise<string> =>
  travail().then(() => '', erreur => `Pas enregistré : ${raison(erreur)}. Réessaie.`)

/** Les gains des autres sessions de la machine. */
async function releverProfil($: EngineInterface) {
  const lu = lireProfil(await $.store.get(CLE_PROFIL))
  if (JSON.stringify(lu) !== JSON.stringify(await read($, profil))) await update($, profil, () => lu)
}

// --- Les agents ---

/** Des agents quittent le village ; leur passage reste noté sur leur ticket. */
async function partir($: EngineInterface, ids: readonly string[]) {
  const { actifs } = await read($, village)
  const finis = ids.flatMap(id => (actifs[id] ? [actifs[id]] : []))
  const { dossier } = await read($, projet)
  await update($, village, v => retirer(v, ids))
  if (!dossier || !finis.some(a => a.cle)) return
  const passages = await noter($, dossier, finis)
  await update($, projet, p => ({ ...p, passages }))
  await changerChroniques($, dossier, c => finis.reduce((suite, a) => (a.cle ? crediter(suite, a.cle, a.role, a.xp ?? 0) : suite), c))
}

async function arriver($: EngineInterface, id: string, role: Role, mission: string, consigne: string) {
  await update($, village, v => {
    const connu = v.actifs[id]
    const cle = connu?.cle ?? cleDans(`${mission}\n${consigne}`, v.tickets)
    const actif: Actif = { id, role, mission, action: '', taches: connu?.taches ?? [], ...(connu?.etape ? { etape: connu.etape } : {}), ...(connu?.estime ? { estime: connu.estime } : {}), ...(cle ? { cle } : {}) }
    return { ...v, actifs: { ...v.actifs, [id]: actif } }
  })
}

const etrangers = new Set<string>()
/** Vrai si cet agent est de l'équipe. Rattrape un agent parti avant le chargement du mod. */
async function estDeLEquipe($: EngineInterface, id: string): Promise<boolean> {
  if (etrangers.has(id)) return false
  if ((await read($, village)).actifs[id]) return true
  const agent = (await $.agent.list()).find(a => a.id === id)
  if (!agent) return false
  const role = roleDe(agent.type)
  if (!role) {
    etrangers.add(id)
    return false
  }
  await arriver($, id, role, agent.description, '')
  return true
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await sansGener($, async () => {
      await $.command.register({ name: 'arene', description: "Ouvrir le village de l'équipe" })
      await relever($)
      $.clock.every(2000, () => void sansGener($, () => relever($)))
    })
    await sansGener($, async () => {
      const { dossier } = await read($, projet)
      if (dossier) {
        const gardes = ((await $.store.get(cleStore(dossier))) ?? {}) as Record<string, Message[]>
        await update($, fils, f => ({ ...gardes, ...f }))
      }
    })
    return next(e)
  })

  on('command.run', { command: 'arene' }, async ($, e) => {
    await sansGener($, () => relever($))
    const [mot, cle] = e.args.trim().split(/\s+/)
    let text = 'Village ouvert.'
    if (mot === 'suivre') {
      const connu = (await read($, village)).tickets.find(t => t.etat !== 'termine' && t.cle.toLowerCase() === cle?.toLowerCase())
      if (!connu) return { text: `Ticket ${cle ?? ''} introuvable dans la file.` }
      await update($, trafic, t => ({ ...t, suivi: connu.cle }))
      text = `Ticket suivi : ${connu.cle}.`
    } else if (mot === 'alerte') {
      const raison = couper(e.args.trim().slice(mot.length).trim(), 80)
      if (!(await read($, projet)).dossier) return { text: 'Aucun projet reconnu ici : pas d’alerte possible.' }
      const fin = /^(fin|stop|off)$/i.test(raison)
      const rate = await tenter(() => (fin ? calmer($) : changerAlerte($, a => ({ ...a, raison: raison || 'prod en panne' }))))
      if (rate) return { text: rate }
      text = fin ? 'Alerte levée : le dragon repart.' : `Alerte donnée : ${raison || 'prod en panne'}. Pour l’arrêter : /arene alerte fin.`
    } else if (mot === 'demo' && /^dragon$/i.test(cle ?? '')) {
      const demo = await $.clock.now()
      await update($, alerte, a => ({ ...a, demo }))
      text = 'Exemple lancé : le dragon attaque pendant 45 secondes. Rien n’est enregistré.'
    } else if (mot === 'demo') {
      await sansGener($, () => jouerExemple($))
      text = 'Exemple lancé : deux tickets fictifs traversent le village en une minute, avec un renvoi. Aucun vrai ticket n’est touché.'
    }
    if (mot === 'saison') {
      const saison = lireSaison(cle)
      if (!saison) return { text: 'Saisons possibles : printemps, ete, automne, hiver, auto.' }
      const rate = await tenter(() => changerProfil($, p => ({ profil: { ...p, saison } })))
      if (rate) return { text: rate }
      text = saison === 'auto' ? 'La saison suit le calendrier.' : `Saison : ${SAISON[saison].nom}.`
    } else if (mot === 'profil') {
      const nom = couper(e.args.trim().slice(mot.length).trim(), 30)
      if (!nom) return { text: `Profil de cette machine : ${(await read($, profil)).nom}. Pour le changer : /arene profil <nom>.` }
      const rate = await tenter(() => changerProfil($, p => ({ profil: { ...p, nom } })))
      if (rate) return { text: rate }
      text = `Profil renommé : ${nom}.`
    } else if (mot === 'sync') {
      await sansGener($, () => relireSources($, true))
      text = 'Tickets et PR relus.'
    } else if (mot === 'reset') {
      if (cle !== 'oui') return { text: `Remettre à zéro les ${milliers(xpTotal(await read($, profil)))} XP, niveaux et badges de cette machine ? C’est définitif. Pour confirmer : /arene reset oui` }
      const rate = await tenter(() => changerProfil($, p => ({ profil: { ...PROFIL_VIDE, nom: p.nom, saison: p.saison } })))
      if (rate) return { text: rate }
      await update($, monte, () => ({}))
      text = 'XP, niveaux et badges remis à zéro.'
    }
    await sansGener($, () => $.ui.open({ id: PANNEAU, title: TITRE, placement: 'full' }))
    return { text }
  })

  on('agent.spawn', async ($, e, next) => {
    const lance = await next(e)
    const role = roleDe(e.subagentType)
    const id = lance.agentId
    if (role && id) {
      await sansGener($, async () => {
        await arriver($, id, role, e.description, e.prompt)
        // Demandé par un agent, « full » ne prend jamais l'écran : il garde seulement le plein écran déjà ouvert.
        void $.ui.open({ id: PANNEAU, title: TITRE, placement: 'full' }).catch(() => undefined)
      })
    }
    return lance
  })

  on('tool.call', async ($, e, next) => {
    const id = e.agentId
    if (!id) return next(e)
    const args = e as unknown as Record<string, unknown>
    const outil = String(e.tool)
    let suivi = false
    await sansGener($, async () => {
      suivi = await estDeLEquipe($, id)
      if (!suivi) return
      await update($, village, v => {
        const actif = v.actifs[id]
        if (!actif) return v
        const action = actionDe(actif.role, outil, args)
        const cle = actif.cle ?? cleDans(`${args.file_path ?? ''} ${args.command ?? ''}`, v.tickets)
        return modifier(v, id, { ...(action ? { action } : {}), ...(cle ? { cle } : {}) })
      })
    })
    const fait = await next(e)
    if (suivi && fait.deny === undefined) {
      await sansGener($, async () => {
        const actif = (await read($, village)).actifs[id]
        // Des tests qui échouent ont bien été lancés ; une modification ratée ne compte pas.
        const gain = actif && (outil === 'Bash' || !fait.isError) ? gainOutil(actif.gains ?? {}, outil, String(args.command ?? '')) : undefined
        if (!actif || !gain) return
        await update($, village, v => modifier(v, id, { gains: gain.gains }))
        await recompenser($, id, actif.role, gain.fait)
      })
    }
    if (suivi && fait.deny === undefined) {
      await sansGener($, () =>
        update($, village, v => {
          const actif = v.actifs[id]
          if (!actif) return v
          const etape = outil === 'Bash' ? etapeDans(String(args.command ?? '')) : undefined
          return modifier(v, id, etape ? { etape } : { estime: estimer(actif.role, actif.estime, outil, args) })
        }),
      )
    }
    if (suivi && fait.deny === undefined && !fait.isError) {
      await sansGener($, () =>
        update($, village, v => {
          const actif = v.actifs[id]
          return actif ? modifier(v, id, { taches: tachesApres(actif.taches, outil, args, fait.result) }) : v
        }),
      )
    }
    return fait
  })

  on('agent.report', async ($, e, next) => {
    const rapport = await next(e)
    const role = roleDe(e.subagentType)
    if (role) {
      const bloquants = role === 'reviewer' ? compterBloquants(e.text) : 0
      await sansGener($, () => recompenser($, e.agentId, role, { type: 'mission', statut: e.status, bloquants }))
    }
    await sansGener($, async () => {
      const actif = (await read($, village)).actifs[e.agentId]
      if (!actif) return
      await dire($, cleFil(actif.role, actif.cle ?? actif.id), 'agent', e.text)
      if (e.status === 'completed') await update($, village, v => modifier(v, e.agentId, { estime: 100 }))
      await partir($, [e.agentId])
    })
    return rapport
  })

  // La conversation principale est celle du Chef : ses tours alimentent le fil général, ou celui du message qui les a lancés.
  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      await sansGener($, async () => {
        const attente = attentes.find(a => e.text.includes(a.texte))
        if (attente) attentes = attentes.filter(a => a !== attente)
        const fil = attente?.fil ?? cleFil('lead', GENERAL)
        tours.set(e.turnId, fil)
        // Notifications (balises), commandes et corps de skills ne sont pas des messages tapés.
        if (!attente && e.text.length < 600 && !/^\s*[<\/#]/.test(e.text)) await dire($, fil, 'moi', e.text)
      })
    }
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const fin = await next(e)
    const fil = e.agentId === undefined ? tours.get(e.turnId) : undefined
    if (fil) {
      tours.delete(e.turnId)
      await sansGener($, () => (e.reason === 'answer' ? dire($, fil, 'agent', e.answer) : dire($, fil, 'info', 'Tour interrompu.')))
    }
    return fin
  })

  on('ui.render', { component: 'Pane', requestId: PANNEAU }, async ($, e) => {
    affiche = true
    const reel: Village = await read($, village)
    const { ouverte: f, annonce } = await read($, ouverte)
    // Les fenêtres gardent les vraies données : on n'écrit jamais à un agent fictif.
    const donnees = { v: reel, fils: await read($, fils), projet: await read($, projet), sources: await read($, sources), trafic: await read($, trafic), profil: await read($, profil), chroniques: await read($, chroniques), maintenant: await $.clock.now() }
    const { v, t } = avecDemo(reel, donnees.trafic, donnees.maintenant)
    if (t.demo !== undefined) donnees.profil = profilDemo(donnees.profil)
    const p = donnees.profil
    const saison = saisonDe(donnees.maintenant, p.saison)
    const cri = await read($, alerte)
    const menace = dangers(cri, donnees.sources, reel.tickets)
    const feu = menace.length > 0
    const sprites = e.surface === 'terminal' ? undefined : { ...(await chargerImages($, saison)), ...(feu ? { incendie: 'oui' } : {}) }
    const largeur = e.props.bodyColumns * PX_COLONNE
    const compact = estCompact(largeur)
    const plein = e.props.placement === 'full' && !compact
    const vue = plein ? vuePleine(largeur, e.props.scroll.bodyRows * PX_LIGNE) : vuePanneau(largeur)
    // Une fenêtre garde sa taille quand la carte grandit.
    const part = (max: number, px: number) => Math.min(max, Math.round((px / largeur) * 100))
    // Les marges et les bords des deux cadres prennent environ 48 pixels.
    const largeurFil = Math.max(200, Math.round((compact ? largeur : (largeur * part(36, 420)) / 100) - 48))
    // Ce qu'une fenêtre posée sur la carte recouvre : à une demi-ligne du haut et une colonne du bord.
    const surCarte = (pourcent: number, aDroite: boolean) => {
      const u = vue.l / largeur
      const l = (vue.l * pourcent) / 100
      const marge = PX_COLONNE * u
      return { x: Math.round(aDroite ? vue.x + vue.l - l - marge : vue.x + marge), y: Math.round(vue.y + (PX_LIGNE / 2) * u), l: Math.round(l) }
    }
    const outils = habiller($.ui.resolve(e), sprites, e.surface === 'desktop' ? largeurFil : undefined, compact ? undefined : surCarte(part(f ? 36 : 34, f ? 420 : 380), true))
    const gestes: Gestes = {
      ouvrir: async (suivante: Fenetre | undefined) => {
        if (suivante?.type === 'ticket' && estDemo(suivante.cle)) return
        brouillon = ''
        const { onglet } = suivante?.type === 'agent' ? suivante : { onglet: undefined }
        if (onglet === 'quetes' || onglet === 'prs' || onglet === 'tests') void sansGener($, () => relireSources($, false))
        return update($, ouverte, () => (suivante ? { ouverte: suivante } : {}))
      },
      changer: suivante => update($, ouverte, () => ({ ouverte: suivante })),
      demander: (depuis, faire) => {
        const demande = faire(brouillon)
        return update($, ouverte, () => ({ ouverte: { ...depuis, demande } }))
      },
      confirmer: demande => (f ? sansGener($, () => confirmer($, f, demande)) : Promise.resolve()),
      relire: () => sansGener($, () => relireSources($, true)),
      exemple: () => sansGener($, () => jouerExemple($)),
      suivre: cle => update($, trafic, ({ suivi: _, ...t }) => (cle ? { ...t, suivi: cle } : t)),
      ecrire: texte => {
        brouillon = texte
      },
      envoyer: (role, sujet, texte) => sansGener($, () => envoyer($, role, sujet, texte ?? brouillon)),
      pause: () => sansGener($, () => basculerPause($)),
    }
    const bandeau = annonce ? (
      <outils.Box justifyContent="space-between" gap={1}>
        <outils.Text>{couper(annonce, 160)}</outils.Text>
        <outils.Button key="fermer-annonce" onPress={() => update($, ouverte, o => (o.ouverte ? { ouverte: o.ouverte } : {}))}>✕</outils.Button>
      </outils.Box>
    ) : null
    const visee = menace.find(d => d.cle)
    const surLeFeu = !!visee && occupe(visee.cle, reel.tickets, Object.values(reel.actifs)) !== ''
    const sinistre = feu && (
      <outils.Box flexDirection="column" gap={0.5}>
        <outils.Text color="#ffb4a2" size="footnote" weight="semibold">🔥 Alerte · {couper(enClair(menace), 90)}</outils.Text>
        <outils.Box gap={1}>
          {visee && !surLeFeu && (
            <outils.Button key="envoyer-equipe" variant="primary" onPress={() => gestes.ouvrir({ type: 'agent', role: 'lead', onglet: 'quetes', coches: [visee.cle] })}>Envoyer l’équipe</outils.Button>
          )}
          <outils.Button key="eteindre" onPress={() => sansGener($, () => calmer($))}>{cri.demo === undefined ? 'Éteindre le feu' : 'Arrêter l’exemple'}</outils.Button>
        </outils.Box>
      </outils.Box>
    )
    const agents = lignesAgents(v)
    const tickets = lignesTickets(v, enRoute(t))
    const retours = renvoyes(t)
    const occupes = agents.reduce((somme, l) => somme + l.actifs.length, 0)
    const bilan = `🟠 ${occupes} en cours · 📜 ${tickets.length} tickets${t.enCours.length ? ` · 🛤️ ${t.enCours.length} en route` : ''}${retours ? ` · 🔴 ${retours} renvoyé${retours > 1 ? 's' : ''}` : ''} · ✅ ${livres(v)} livrés · ⭐ ${milliers(xpTotal(p))} XP`
    const enseigne = `${SAISON[saison].emoji} ${SAISON[saison].nom} · profil ${p.nom}`

    if (e.surface === 'terminal') {
      const { Box, Text, Button } = $.ui.resolve(e)
      const maison = (l: LigneAgent) => {
        const { nom, lieu, emoji, couleur } = ROLES[l.role]
        const niveau = niveauDe(p.agents[l.role].xp)
        const titre = titreDe(l.role, niveau)
        const cle = l.actifs.map(a => a.cle ?? '—').join(', ')
        return (
          <Box flexDirection="column" width="50%" paddingX={1} borderStyle={cle ? 'bold' : 'round'} borderColor={cle ? couleur : 'promptBorder'}>
            <Text bold wrap="truncate-end">{emoji} {lieu} · {nom}</Text>
            <Text wrap="truncate-end">{titre.objet} {titre.titre} · niv. {niveau}</Text>
            <Text dimColor={!cle} wrap="truncate-end">{cle ? l.fait : '💤 au repos'}</Text>
            <Text color={couleur} wrap="truncate-end">{cle ? `📜 ${cle}  ${fraction(l)}` : ' '}</Text>
          </Box>
        )
      }
      const [chateau, forge, arbre, arene, marche] = agents.map(maison)
      return (
        <Box flexDirection="column">
          <Text color={SAISON[saison].accent}>{enseigne}</Text>
          <Text dimColor>{bilan}</Text>
          {sinistre}
          {bandeau}
          <Box>{forge}{arbre}</Box>
          <Box justifyContent="center">{chateau}</Box>
          <Box>{arene}{marche}</Box>
          <Box gap={1} flexWrap="wrap">
            {agents.map(l => <Button key={`voir-${l.role}`} onPress={() => gestes.ouvrir(fenetreDe(l.role))}>{ROLES[l.role].nom}</Button>)}
          </Box>
          {f ? fenetre(outils, f, donnees, gestes) : listeTickets(outils, v, t, gestes, 12)}
        </Box>
      )
    }

    const { Box, Text, Svg } = $.ui.resolve(e)
    const { Button } = outils
    const suivi = suiviDe(t, v.tickets)
    const { faites, restantes } = lignes(t)
    // L'éclat ne dure que quelques secondes : rouvrir le panneau plus tard ne le rejoue pas. L'exemple en montre un au renvoi réparé.
    const reelle = await read($, monte)
    const montee = t.demo === undefined ? reelle : { role: 'backend' as const, niveau: niveauDe(p.agents.backend.xp), quand: t.demo + 11 * TRONCON }
    const depuis = donnees.maintenant - (montee.quand ?? 0)
    const calques = [
      ...(feu ? [{ source: incendie(vue), alt: 'Le village brûle' }] : []),
      { source: vivant(), alt: 'Lave, feux et lumières' },
      { source: ambiance(saison, vue), alt: SAISON[saison].nom },
      { source: dorure(faites, restantes), alt: 'Chemin des tickets' },
      ...t.enCours.slice(0, 6).map(x => ({
        source: wagonnet(x, sprites ?? {}, x.cle === suivi || x.cle === DEMO, grossir(largeur)),
        alt: `Wagonnet ${x.cle}${x.legs[0]?.retour ? ', renvoyé' : ''}`,
      })),
      { source: auras(Object.fromEntries(Object.entries(p.agents).map(([role, a]) => [role, niveauDe(a.xp)])) as Record<Role, number>), alt: 'Auras' },
      feu ? { source: dragonColere(sprites ?? {}, vue, compact), alt: 'Le dragon crache du feu sur le village' } : { source: dragonCalme(sprites ?? {}, vue), alt: 'Le dragon vole dans le ciel' },
    ].filter(c => c.source !== '')
    const [fond = '', ...tranches] = decor(sprites ?? {}, vue)
    const dessin = [
      <Svg source={cadrer(fond, vue)} alt="La vallée du village" />,
      ...[...tranches.map(source => ({ source, alt: ' ' })), ...calques].map(c => <Box position="absolute" top={0} left={0} right={0}><Svg source={cadrer(c.source, vue)} alt={c.alt} /></Box>),
      <Box position="absolute" top={0} left={0} right={0}>
        <Svg source={cadrer(vie(v, sprites ?? {}, largeur, p, suivi), vue)} alt={resume(v)} />
      </Box>,
      montee.role && montee.niveau !== undefined && depuis >= 0 && depuis < 5000 && (
        <Box position="absolute" top={0} left={0} right={0}><Svg source={cadrer(eclat(montee.role, montee.niveau), vue)} alt={`${ROLES[montee.role].nom}, niveau ${montee.niveau}`} /></Box>
      ),
    ]
    if (e.props.placement === 'widget') return <Box position="relative">{dessin}</Box>

    // Le cadre épouse la carte (`alignSelf`) : les pourcentages des zones sont donc ceux de la carte.
    const carte = (
      <Box position="relative" alignSelf="flex-start">
        {dessin}
        {/* Sous les zones cliquables : la lueur ne prend pas le clic. Elle s'allume avec la zone du même groupe, sans repasser par le mod. */}
        {NOMS_ROLES.map(role => (
          <Box position="absolute" top={0} left={0} right={0} display="none" hover={{ scope: `lieu-${role}`, display: 'flex' }}>
            <Svg source={cadrer(lueur(role), vue)} alt=" " />
          </Box>
        ))}
        <Box position="absolute" top={0} left={0} right={0} bottom={0} gap={0}>
          {colonnes(vue).map((c, i) => (
            <Box flexDirection="column" flexShrink={0} width={`${c.largeur}%`} height="100%" gap={0}>
              {c.zones.flatMap(z => [
                <Box flexShrink={0} height={`${z.vide}%`} />,
                <Button key={`zone-${z.role}-${i}`} plain label={`Ouvrir ${ROLES[z.role].nom}`} onPress={() => gestes.ouvrir(fenetreDe(z.role))}>
                  <Box key={`survol-${z.role}-${i}`} hover={{ scope: `lieu-${z.role}` }}>
                    <Svg source={zone(c.largeur, z.haut, vue)} alt={ROLES[z.role].nom} />
                  </Box>
                </Button>,
              ])}
            </Box>
          ))}
        </Box>
        {!compact && !f && (
          <Box position="absolute" top={0.5} right={1} width={`${part(34, 380)}%`}>{listeTickets(outils, v, t, gestes, 7)}</Box>
        )}
        {!compact && f && (
          // En haut à droite, là où il n'y a pas de bâtiment : toute la carte reste cliquable.
          <Box position="absolute" top={0.5} right={1} width={`${part(36, 420)}%`}>{fenetre(outils, f, donnees, gestes)}</Box>
        )}
      </Box>
    )

    const parler = <Button key="parler-au-chef" onPress={() => gestes.ouvrir(fenetreDe('lead', GENERAL))}>💬 Parler au Chef</Button>
    if (plein) {
      return (
        // Toute la fenêtre, rien à faire défiler : si la carte dépasse d'un rien, c'est la forêt du bas qui est rognée.
        <Box position="relative" height={e.props.scroll.bodyRows} width="100%" overflow="hidden" alignItems="flex-start">
          {carte}
          <Box position="absolute" top={0.5} left={1} flexDirection="column" gap={0.5} width={`${part(44, 470)}%`}>
            {panneau(outils, (
              <Box flexDirection="column" gap={0.5}>
                <Box flexDirection="column">
                  <Text color={SAISON[saison].accent} size="footnote" weight="semibold">{enseigne}</Text>
                  <Text color={CLAIR} size="footnote">{bilan}</Text>
                </Box>
                <Box gap={1}>
                  {parler}
                  <Button key="reduire" onPress={() => $.ui.open({ id: PANNEAU, title: TITRE }).then(() => undefined)}>Réduire</Button>
                </Box>
                {sinistre}
                {bandeau}
              </Box>
            ), surCarte(part(44, 470), false))}
          </Box>
        </Box>
      )
    }
    return (
      <Box flexDirection="column" gap={1}>
        <Box justifyContent="space-between" gap={1}>
          <Box flexDirection="column" flexShrink={1}>
            <Text color={SAISON[saison].accent} size="footnote" weight="semibold">{enseigne}</Text>
            <Text dimColor size="footnote">{bilan}</Text>
          </Box>
          <Box gap={1} flexShrink={0}>
            {parler}
            <Button key="agrandir" onPress={() => $.ui.open({ id: PANNEAU, title: TITRE, placement: 'full' }).then(() => undefined)}>Plein écran</Button>
          </Box>
        </Box>
        {sinistre}
        {bandeau}
        {carte}
        {compact && !f && occupes > 0 && auTravail(outils, v)}
        {compact && (f ? fenetre(outils, f, donnees, gestes) : listeTickets(outils, v, t, gestes, 12))}
      </Box>
    )
  })
}
