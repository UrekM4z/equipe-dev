import { expect, mock, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import { CHRONIQUES_VIDES, MAX_QUETES, crediter, dateCourte, lireChroniques, tenir, xpDe } from './chroniques'
import { MAX_SVG, cadrer, colonnes as zonesDe, decor, vie, vuePanneau, vuePleine } from './dessin'
import { GENERAL, ajouterMessage, envoiDe, lireVeille, noterPassages, sujetsDe } from './discussion'
import { HAUTEUR_FIL, dessinFil, enLignes } from './fil'
import { TRAFIC_VIDE, TRONCON, avancer, demonstration, enRoute, etapes, chargement, lignes, renvoyes, suiviDe } from './trajets'
import type { Trajet } from '../types'
import { EFFETS, PORTES, SILHOUETTES, VOIES } from './gares'
import { lueur, vivant } from './vivant'
import { dorure, wagonnet } from './voies'
import {
  BADGES, PROFIL_VIDE, compterBloquants, gagner, gainOutil, lireProfil, lireSaison, niveauDe, profilDemo, saisonDe, titreDe, xpDuJour,
} from './jeu'
import { ambiance, auras, eclat } from './magie'
import { ALERTE_VIDE, dangers, enClair, eteindre, lireAlerte } from './incident'
import { SOURCES_VIDES, lireCache, lireIssues, lireJira, lirePrs, lireReglages, occupe, prsVisibles, quete, relecture } from './sources'
import { ROLES, VIDE, cleDans, cumuler, estimer, etapeDans, fraction, lignesTickets, lireTickets, tachesApres, NOMS_ROLES } from './etat'

const PANNEAU = {
  plugin: 'equipe-dev-arene',
  component: 'Pane',
  requestId: 'village',
  props: { title: 'Village', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const

const FILE = JSON.stringify({
  tickets: {
    'VIL-1': { cle: 'VIL-1', titre: 'Connexion', etat: 'encours', ordre: 1 },
    'VIL-2': { cle: 'VIL-2', titre: 'Export', etat: 'attente', ordre: 2 },
    'VIL-0': { cle: 'VIL-0', titre: 'Fini', etat: 'termine', ordre: 0 },
  },
})

type Moteur = Parameters<TestBody>[0]
type On = Parameters<TestBody>[1]
// Sous Windows, le moteur rend les chemins absolus : C:\\maison\\…
const chemin = (p: string) => p.replace(/^[A-Za-z]:/, '').replace(/\\/g, '/')
/** Le moteur sous le mod : un dépôt, une file de tickets, et les agents que le test déclare. */
function monde(on: On, fichiers: Record<string, string> = {}) {
  const agents: { id: string; type: string; description: string; status: string }[] = []
  const ouverts: string[] = []
  const places: unknown[] = []
  const lus: string[] = []
  const verrou = { ferme: false }
  const horloge = mock.clock(on)
  mock.env(on, { USERPROFILE: '/maison' })
  const tous: Record<string, string> = { '/maison/.claude/arene/projets/moi_village/tickets.json': FILE, ...fichiers }
  on('fs.read', (_, e) => {
    lus.push(chemin(e.path).split('/').pop() ?? '')
    if (chemin(e.path).endsWith('.webp')) return { value: { base64: 'AAAA' } }
    const contenu = tous[chemin(e.path)]
    if (contenu === undefined) throw new Error('ENOENT')
    return { value: contenu }
  })
  on('fs.stat', (_, e) => {
    const contenu = tous[chemin(e.path)]
    if (contenu === undefined) throw new Error('ENOENT')
    return { value: { kind: 'file', size: contenu.length, mtimeMs: 1, isLink: false } }
  })
  on('fs.write', (_, e) => {
    tous[chemin(e.path)] = e.text
    return { value: undefined } as never
  })
  on('fs.remove', (_, e) => {
    delete tous[chemin(e.path)]
    return { value: undefined } as never
  })
  const garde: Record<string, unknown> = {}
  const versions: Record<string, number> = {}
  on('store.get', (_, e) => ({ value: garde[e.key], ...(e.isVersioned ? { version: versions[e.key] ?? 0 } : {}) }) as never)
  on('store.set', (_, e) => {
    const version = versions[e.key] ?? 0
    if (verrou.ferme || (e.ifVersion !== undefined && e.ifVersion !== version)) return { value: { isSet: false, version } } as never
    garde[e.key] = e.value
    versions[e.key] = version + 1
    return { value: e.ifVersion === undefined ? undefined : { isSet: true, version: version + 1 } } as never
  })
  const envois: { a?: string; texte: string }[] = []
  on('session.send', (_, e) => {
    envois.push({ a: e.to, texte: e.text })
    return { isDelivered: true }
  })
  on('prompt.submit', (_, e) => {
    envois.push({ texte: e.text })
    return { text: e.text }
  })
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('session.id', () => ({ value: 'session-1' }))
  on('session.root', () => ({ value: '/projet' }))
  on('vcs.detect', () => ({
    vcs: 'git', root: '/projet', mainRoot: '/projet', revision: null, branch: 'main', defaultBranch: 'main',
    remote: 'https://github.com/moi/village.git',
  }))
  on('agent.list', () => ({ value: agents as never }))
  on('command.register', () => ({ value: { command: 'arene' } }))
  on('ui.open', (_, e) => {
    ouverts.push(e.id)
    places.push(e.placement)
    return { value: { isPlaced: true } }
  })
  const toasts: string[] = []
  on('ui.toast', (_, e) => {
    toasts.push(String(e.text))
    return { value: undefined } as never
  })
  on('ui.log', () => ({ value: undefined }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('agent.spawn', (_, e) => {
    const id = `a${agents.length + 1}`
    agents.push({ id, type: e.subagentType, description: e.description, status: 'running' })
    return { model: 'm', agentId: id }
  })
  on('agent.report', (_, e) => ({ text: e.text }))
  let taches = 0
  on('tool.call', (_, e) => {
    if (e.tool === 'TaskCreate') return { result: { task: { id: String(++taches), subject: e.subject } } }
    if (e.tool === 'TaskUpdate') return { result: { success: true, taskId: e.taskId, updatedFields: [] } }
    return { result: {} }
  })
  return { agents, ouverts, places, lus, verrou, tous, horloge, envois, garde, toasts }
}
const DEMARRAGE = { cwd: '/projet', surface: 'desktop', isInteractive: true } as const
const ETAT = '/maison/.claude/arene/projets/moi_village'
const PROVIDER = { plugin: 'equipe-dev', tier: 'user' } as const
const lancer = ($: Moteur, subagentType: string, description: string, prompt = '') =>
  $.agent.spawn({
    subagentType, description, prompt, tool_use_id: 't', provider: PROVIDER, parentModel: 'm', background: true, fork: false,
  })
const rapport = (agentId: string) =>
  ({ agentId, subagentType: 'equipe-dev:backend', provider: PROVIDER, status: 'completed', text: 'ok' }) as const

/** Tout le texte du panneau, dessin SVG compris. */
async function lire($: Moteur, surface: 'terminal' | 'desktop' | 'vscode' | 'mobile', bodyColumns = 60) {
  const ui = await $.ui.mount({ ...PANNEAU, surface, props: { ...PANNEAU.props, bodyColumns } })
  const morceaux = [...(await ui.findAll({ type: 'Text' })).map(t => t.text)]
  if (surface !== 'terminal') morceaux.push(...(await ui.findAll({ type: 'Svg' })).map(s => String(s.props.source)))
  await ui.unmount()
  return morceaux.join('\n')
}

test('un agent de l’équipe apparaît avec son ticket et ses tâches, partout', async ($, on) => {
  const m = monde(on)
  await $.session.start(DEMARRAGE)
  await lancer($, 'equipe-dev:backend', 'Écrire la connexion', 'CLE=VIL-1')
  expect(m.ouverts).toEqual(['village'])
  await $.tool.call({ tool: 'TaskCreate', subject: 'Modèle', description: '', agentId: 'a1' })
  await $.tool.call({ tool: 'TaskCreate', subject: 'Route', description: '', agentId: 'a1' })
  await $.tool.call({ tool: 'TaskUpdate', taskId: '1', status: 'completed', agentId: 'a1' })
  await $.tool.call({ tool: 'TaskUpdate', taskId: '2', status: 'in_progress', agentId: 'a1' })
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const vu = await lire($, surface)
    expect(vu).toContain('VIL-1')
    expect(vu).toContain('1/2')
    expect(vu).toContain('Route')
    expect(vu).toContain('en attente')
    expect(vu).not.toContain('VIL-0')
  }
  expect(await lire($, 'desktop', 140)).toContain('Tickets en cours')
})

test('les autres agents et la boucle principale sont ignorés', async ($, on) => {
  const m = monde(on)
  await $.session.start(DEMARRAGE)
  await lancer($, 'Explore', 'Chercher')
  await $.tool.call({ tool: 'Bash', command: 'ls', agentId: 'a1' })
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  expect(m.ouverts).toEqual([])
  expect(await lire($, 'terminal')).toContain('0 en cours')
})

test('un agent qui finit quitte le village, son avancement reste sur le ticket', async ($, on) => {
  monde(on)
  await $.session.start(DEMARRAGE)
  await lancer($, 'equipe-dev:backend', 'Connexion', 'VIL-1')
  await $.tool.call({
    tool: 'TodoWrite', agentId: 'a1',
    todos: [{ content: 'A', status: 'completed', activeForm: 'A' }, { content: 'B', status: 'pending', activeForm: 'B' }],
  })
  await $.agent.report(rapport('a1'))
  const vu = await lire($, 'terminal')
  expect(vu).toContain('0 en cours')
  expect(vu).toContain('entre deux étapes · 1/2')
})

test('sans liste de tâches, une estimation puis les étapes annoncées, jamais « – »', async ($, on) => {
  monde(on)
  await $.session.start(DEMARRAGE)
  await lancer($, 'equipe-dev:backend', 'Connexion', 'VIL-1')
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) expect(await lire($, surface)).toContain('~10%')
  await $.tool.call({ tool: 'Edit', file_path: '/projet/a.py', old_string: 'a', new_string: 'b', agentId: 'a1' })
  expect(await lire($, 'terminal')).toContain('~36%')
  await $.tool.call({ tool: 'Bash', command: 'equipe-ticket etape 1/3 "Écrire la route"', agentId: 'a1' })
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const vu = await lire($, surface)
    expect(vu).toContain('1/3')
    expect(vu).toContain('Écrire la route')
    expect(vu).not.toContain('~')
  }
  await $.agent.report(rapport('a1'))
  expect(await lire($, 'terminal')).toContain('entre deux étapes · 1/3')
})

test('règles : étape annoncée et estimation', () => {
  expect(etapeDans('equipe-ticket etape 0/1 "Corriger"')).toEqual({ faites: 0, total: 1, libelle: 'Corriger' })
  expect(etapeDans('/c/plugins/bin/equipe-ticket etape 2/4')).toEqual({ faites: 2, total: 4, libelle: '' })
  expect(etapeDans('equipe-ticket etape 9/4 "x"')?.faites).toBe(4)
  for (const rien of ['equipe-ticket etape 1/0', 'equipe-ticket liste', 'mon-equipe-ticket etape 1/2', 'ls 1/2']) expect(etapeDans(rien)).toBeUndefined()

  let p = estimer('backend', undefined, 'Read', {})
  for (let i = 0; i < 50; i++) p = estimer('backend', p, 'Read', {})
  expect(p).toBe(30)
  p = estimer('backend', p, 'Bash', { command: 'npm test' })
  expect(p > 70 && p < 95).toBe(true)
  expect(estimer('backend', p, 'Edit', {})).toBe(p)

  const agent = { id: 'a', role: 'backend' as const, mission: '', action: '', taches: [] }
  expect(fraction(cumuler([{ ...agent, etape: { faites: 1, total: 2, libelle: '' } }, { ...agent, etape: { faites: 0, total: 3, libelle: '' } }]))).toBe('1/5')
  expect(fraction(cumuler([{ ...agent, etape: { faites: 1, total: 2, libelle: '' } }, { ...agent, estime: 30 }]))).toBe('~40%')
  expect(fraction(cumuler([]))).toBe('–')
})

test('la garde donne le ticket, et un agent tué sans rapport disparaît', async ($, on) => {
  const m = monde(on)
  await $.session.start(DEMARRAGE)
  await lancer($, 'equipe-dev:testeur', 'Tester')
  m.tous['/maison/.claude/arene/projets/moi_village/garde/a1'] = 'VIL-2'
  await m.horloge.advance(2000)
  expect(await lire($, 'terminal')).toContain('📜 VIL-2')
  const agent = m.agents[0]
  if (agent) agent.status = 'killed'
  await m.horloge.advance(2000)
  expect(await lire($, 'terminal')).toContain('0 en cours')
})

test('un agent déjà parti quand le mod se charge est rattrapé', async ($, on) => {
  const m = monde(on)
  await $.session.start(DEMARRAGE)
  m.agents.push({ id: 'vieux', type: 'equipe-dev:reviewer', description: 'Relire', status: 'running' })
  await $.tool.call({ tool: 'Read', file_path: '/projet/a.ts', agentId: 'vieux' })
  expect(await lire($, 'terminal')).toContain('lit a.ts')
})

test('un outil refusé reste refusé et ne compte pas', async ($, on) => {
  on('tool.call', { tool: 'TaskCreate' }, () => ({ deny: 'non' }))
  monde(on)
  await $.session.start(DEMARRAGE)
  await lancer($, 'equipe-dev:lead', 'Plan')
  const r = await $.tool.call({ tool: 'TaskCreate', subject: 'X', description: '', agentId: 'a1' })
  expect(r.deny).toBe('non')
  expect(await lire($, 'terminal')).not.toContain('0/1')
})

test('une file illisible ne casse rien', async ($, on) => {
  monde(on, { '/maison/.claude/arene/projets/moi_village/tickets.json': '{"tick' })
  await $.session.start(DEMARRAGE)
  expect(await lire($, 'desktop')).toContain('Aucun ticket en cours')
})

test('la commande /arene ouvre le panneau', async ($, on) => {
  const m = monde(on)
  await $.session.start(DEMARRAGE)
  await $.command.run({ command: 'arene', args: '' } as never)
  expect(m.ouverts).toEqual(['village'])
})

test('règles : clé, tâches, file, dessin', () => {
  const tickets = lireTickets(FILE) ?? []
  expect(cleDans('DOSSIER=C:\\p\\.claude\\worktrees\\VIL-2\\src VIL-1', tickets)).toBe('VIL-2')
  expect(cleDans('voir VIL-10', tickets)).toBeUndefined()
  expect(cleDans('/p/.claude/worktrees/autre/a.ts', tickets)).toBeUndefined()
  expect(lignesTickets({ ...VIDE, tickets: [{ cle: 'VIL-1', titre: '', etat: 'livre', ordre: 1, pr: 12 }] })[0]?.cle).toBe('VIL-1 #12')
  expect(lireTickets('[]')).toBeUndefined()
  const une = tachesApres([], 'TaskCreate', { subject: 'A' }, { task: { id: '7' } })
  expect(tachesApres(une, 'TaskUpdate', { taskId: '7', status: 'deleted' }, { success: true })).toEqual([])
  expect(tachesApres(une, 'TaskUpdate', { taskId: '7', status: 'completed' }, { success: false })).toEqual(une)
  expect(lignesTickets({ ...VIDE, tickets }).map(t => t.cle)).toEqual(['VIL-1', 'VIL-2'])

  // Les cinq agents au travail, avec des images de la taille réelle : le dessin tient dans la limite du moteur.
  const actifs = Object.fromEntries(
    (['lead', 'frontend', 'backend', 'testeur', 'reviewer'] as const).map(role => [
      role, { id: role, role, mission: '<b>&"\u0007 piège', action: '', taches: [] },
    ]),
  )
  const images: Record<string, string> = {}
  for (const nom of ['chef', 'forgeron', 'sorcier', 'aventurier', 'marchand']) {
    images[nom] = 'A'.repeat(3700)
    images[`${nom}_anim`] = 'A'.repeat(23000)
  }
  for (const largeur of [400, 1080]) {
    const svg = vie({ ...VIDE, actifs, tickets }, images, largeur, profilDemo(PROFIL_VIDE))
    expect(svg.length <= MAX_SVG).toBe(true)
    expect(svg).toContain('&lt;b&gt;&amp;&quot; piège')
  }
  const pleine = vuePleine(1920, 1000)
  const tranche = 'A'.repeat(127000)
  const decors = decor({ vallee: tranche, vallee_1: tranche, vallee_2: tranche, vallee_3: tranche }, pleine)
  expect(decors.length).toBe(3)
  expect(decors.every(d => cadrer(d, pleine).length <= MAX_SVG)).toBe(true)
})

const monter = ($: Moteur, bodyColumns = 60) =>
  $.ui.mount({ ...PANNEAU, surface: 'desktop', props: { ...PANNEAU.props, bodyColumns } })
type Ui = Awaited<ReturnType<typeof monter>>
/** Tout le texte affiché, celui de la discussion dessinée compris. */
const textes = async (ui: Ui) => {
  const fil = (await ui.findAll({ type: 'Svg' })).filter(x => x.props.isInteractive).map(x => String(x.props.source))
  const lu = fil.map(x => x.replace(/<style>.*?<\/style>/, '').replace(/<\/text>\s*/g, ' ').replace(/<[^>]*>/g, ''))
  return [...(await ui.findAll({ type: 'Text' })).map(t => t.text), ...lu].join('\n')
}
const champ = async (ui: Ui) => String((await ui.find({ type: 'Input' }))?.key)

test('cliquer sur un bâtiment ouvre sa fenêtre, ✕ la ferme, dans les deux largeurs', async ($, on) => {
  monde(on)
  await $.session.start(DEMARRAGE)
  for (const colonnes of [60, 140]) {
    const ui = await monter($, colonnes)
    for (const [i, c] of zonesDe(vuePanneau(1080)).entries()) for (const z of c.zones) {
      await ui.press({ key: `zone-${z.role}-${i}` })
      expect(await ui.find({ type: 'Button', key: 'fermer' })).toBeDefined()
      await ui.press({ key: 'fermer' })
    }
    expect(await ui.find({ type: 'Button', key: 'fermer' })).toBeUndefined()
    await ui.unmount()
  }
})

test('on passe d’un bâtiment à l’autre sans fermer la fenêtre', async ($, on) => {
  monde(on)
  await $.session.start(DEMARRAGE)
  const zones = zonesDe(vuePanneau(1080)).flatMap((c, i) => c.zones.map(z => ({ role: z.role, key: `zone-${z.role}-${i}` })))
  // Un seul endroit cliquable par personnage.
  expect(zones.map(z => z.role).sort()).toEqual(['backend', 'frontend', 'lead', 'reviewer', 'testeur'])
  for (const colonnes of [60, 140]) {
    const ui = await monter($, colonnes)
    for (const z of zones) {
      await ui.press({ key: z.key })
      expect(await textes(ui)).toContain(`${ROLES[z.role].nom}\nApprenti · niv. 0 ·`)
      expect((await ui.findAll({ type: 'Button', key: 'fermer' })).length).toBe(1)
    }
    await ui.press({ key: 'fermer' })
    await ui.unmount()
  }
})

test('les fenêtres se dessinent sur toutes les surfaces', async ($, on) => {
  const m = monde(on)
  m.tous[`${ETAT}/contexte.json`] = '{"date":"2026-12-22","commit":"abcdef","fichiers":["Makefile"]}'
  await $.session.start(DEMARRAGE)
  await lancer($, 'equipe-dev:backend', 'Connexion', 'VIL-1')
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANNEAU, surface })
    await ui.press({ key: 'ticket-VIL-1' })
    await ui.press({ key: 'parler-backend' })
    expect((await ui.findAll({ type: 'Input' })).length).toBe(1)
    await ui.press({ key: 'fermer' })
    await ui.press({ key: surface === 'terminal' ? 'voir-lead' : 'parler-au-chef' })
    await ui.press({ key: 'onglet-veille' })
    await ui.press({ key: 'onglet-projet' })
    const vu = (await ui.findAll({ type: 'Text' })).map(t => t.text).join('\n')
    expect(vu).toContain('Makefile')
    await ui.press({ key: 'fermer' })
    await ui.unmount()
  }
})

test('parler au Chef : le message part une fois, sa réponse revient dans le fil', async ($, on) => {
  const m = monde(on)
  await $.session.start(DEMARRAGE)
  const ui = await monter($)
  await ui.press({ key: 'parler-au-chef' })
  await ui.input({ key: await champ(ui), text: 'Où en est-on ?' })
  expect(m.envois).toEqual([{ texte: 'Où en est-on ?' }])
  await $.turn.start({ text: 'Où en est-on ?', turnId: 't1' } as never)
  await $.turn.complete({ turnId: 't1', answer: 'Deux tickets en cours.', reason: 'answer', isAborted: false, durationMs: 1 } as never)
  const vu = await textes(ui)
  expect(vu).toContain('Deux tickets en cours.')
  expect(vu.split('Où en est-on ?').length).toBe(2)
  // La conversation générale n'est pas gardée d'une session à l'autre.
  expect(JSON.stringify(m.garde)).not.toContain('Où en est-on')
  await ui.unmount()
})

test('la discussion défile : tous les messages sont là, sans bouton, dans une hauteur limitée', async ($, on) => {
  monde(on)
  await $.session.start(DEMARRAGE)
  for (let i = 1; i <= 15; i++) {
    await $.turn.start({ text: `question ${i}`, turnId: `t${i}` } as never)
    await $.turn.complete({ turnId: `t${i}`, answer: `**réponse ${i}** <b> ${'mot '.repeat(200)}FIN${i}`, reason: 'answer', isAborted: false, durationMs: 1 } as never)
  }
  for (const colonnes of [60, 140]) {
    const ui = await monter($, colonnes)
    await ui.press({ key: 'parler-au-chef' })
    const fil = (await ui.findAll({ type: 'Svg' })).find(x => x.props.isInteractive)
    const source = String(fil?.props.source)
    for (const texte of ['question 1<', 'réponse 1 &lt;b&gt;', 'FIN1<', 'FIN15<']) expect(source).toContain(texte)
    expect(Number(fil?.props.height)).toBe(HAUTEUR_FIL)
    expect(await ui.find({ type: 'Button', key: 'tout-lire' })).toBeUndefined()
    await ui.unmount()
  }
})

test('règles : découpage du texte et poids du dessin', () => {
  const long = 'x'.repeat(300)
  expect(enLignes(long, 200).join('')).toBe(long)
  expect(enLignes('un deux\n\ntrois', 500)).toEqual(['un deux', '', 'trois'])
  const messages = Array.from({ length: 40 }, (_, i) => ({ de: 'agent' as const, texte: `n${i} ${'&<\n'.repeat(500)}`, heure: 0 }))
  const { source } = dessinFil(messages, 250)
  expect(source.length <= MAX_SVG).toBe(true)
  // Si tout ne tient pas, ce sont les plus anciens qui tombent.
  expect(source).toContain('>n39 ')
  expect(source).not.toContain('>n0 ')
  expect(dessinFil(messages.slice(0, 1).map(m => ({ ...m, texte: 'court' })), 250).hauteur < 80).toBe(true)
})

test('le bouton Envoyer envoie le texte tapé, et rien quand le champ est vide', async ($, on) => {
  const m = monde(on)
  await $.session.start(DEMARRAGE)
  const ui = await monter($)
  await ui.press({ key: 'parler-au-chef' })
  await ui.press({ key: 'envoyer' })
  expect(m.envois).toEqual([])
  await ui.input({ key: await champ(ui), text: 'Bonjour', kind: 'change' })
  await ui.press({ key: 'envoyer' })
  await ui.press({ key: 'envoyer' })
  expect(m.envois).toEqual([{ texte: 'Bonjour' }])
  await ui.unmount()
})

test('une commande tapée au Chef est lancée comme une commande', async ($, on) => {
  const m = monde(on)
  on('command.run', { command: 'equipe-dev:ronde' }, (_, e) => {
    m.envois.push({ texte: `commande ${e.command} ${e.args}` })
    return { text: '' }
  })
  await $.session.start(DEMARRAGE)
  const ui = await monter($)
  await ui.press({ key: 'parler-au-chef' })
  await ui.input({ key: await champ(ui), text: '/equipe-dev:ronde VIL-1' })
  expect(m.envois).toEqual([{ texte: 'commande equipe-dev:ronde VIL-1' }])
  await ui.unmount()
})

test('parler à un agent au travail lui parle en direct, son rapport arrive dans le fil gardé', async ($, on) => {
  const m = monde(on)
  await $.session.start(DEMARRAGE)
  await lancer($, 'equipe-dev:backend', 'Connexion', 'VIL-1')
  const ui = await monter($)
  await ui.press({ key: 'ticket-VIL-1' })
  await ui.press({ key: 'parler-backend' })
  await ui.input({ key: await champ(ui), text: 'Ajoute un test' })
  expect(m.envois.map(e => e.texte)).toEqual(['Ajoute un test'])
  expect(m.envois[0]?.a).toContain('a1')
  await $.agent.report({ ...rapport('a1'), text: 'Test ajouté.' })
  expect(await textes(ui)).toContain('Test ajouté.')
  expect(JSON.stringify(m.garde)).toContain('Test ajouté.')
  // Le skill `parler` retrouve l'agent, maintenant terminé.
  expect(JSON.parse(m.tous[`${ETAT}/agents.json`] ?? '{}')['VIL-1'].backend).toMatchObject({ agentId: 'a1', statut: 'termine', session: 'session-1' })
  await ui.input({ key: await champ(ui), text: 'Et "la doc" ?' })
  expect(m.envois[1]).toEqual({ texte: 'Transmets avec /equipe-dev:parler : VIL-1 sorcier "Et ’la doc’ ?"' })
  await ui.unmount()
})

test('un agent sans ticket qui finit ne fait pas glisser la discussion sur un autre ticket', async ($, on) => {
  const m = monde(on)
  await $.session.start(DEMARRAGE)
  await lancer($, 'equipe-dev:reviewer', 'Relire la PR 12')
  const ui = await monter($)
  await ui.press({ key: 'ticket-a1' })
  await ui.input({ key: await champ(ui), text: 'Regarde les tests' })
  expect(m.envois.length).toBe(1)
  await $.agent.report({ ...rapport('a1'), subagentType: 'equipe-dev:reviewer', text: 'Rien à signaler.' })
  const vu = await textes(ui)
  expect(vu).toContain('Rien à signaler.')
  expect(vu).toContain('terminée')
  expect(await ui.find({ type: 'Input' })).toBeUndefined()
  await ui.unmount()
})

test('la pause de la veille se pose et se retire', async ($, on) => {
  const m = monde(on)
  await $.session.start(DEMARRAGE)
  const ui = await monter($)
  await ui.press({ key: 'parler-au-chef' })
  await ui.press({ key: 'onglet-veille' })
  await ui.press({ key: 'pause' })
  expect(`${ETAT}/pause` in m.tous).toBe(true)
  expect(await textes(ui)).toContain('en pause')
  await ui.press({ key: 'pause' })
  expect(`${ETAT}/pause` in m.tous).toBe(false)
  await ui.unmount()
})

test('un agents.json illisible n’est jamais écrasé', async ($, on) => {
  const m = monde(on, { [`${ETAT}/agents.json`]: '{"VIL' })
  await $.session.start(DEMARRAGE)
  await lancer($, 'equipe-dev:backend', 'Connexion', 'VIL-1')
  await m.horloge.advance(2000)
  expect(m.tous[`${ETAT}/agents.json`]).toBe('{"VIL')
})

test('règles : sujets, envois, passages, veille', () => {
  const tickets = lireTickets(FILE) ?? []
  const v = { ...VIDE, tickets }
  expect(sujetsDe('lead', v, {}).map(s => s.id)).toEqual([GENERAL, 'VIL-1', 'VIL-2'])
  const passe = { agentId: 'x', statut: 'termine', session: 's', date: '2026-01-01' } as const
  expect(sujetsDe('backend', v, { 'VIL-1': { backend: passe } }).map(s => `${s.id} ${s.statut}`)).toEqual(['VIL-2 avenir', 'VIL-1 termine'])
  expect(envoiDe('lead', { id: 'VIL-2', libelle: '', statut: 'avenir' }, 'go')).toEqual({ par: 'conversation', texte: '[VIL-2] go' })
  const general = { id: GENERAL, libelle: '', statut: 'general' } as const
  expect(envoiDe('lead', general, '/equipe-dev:ronde VIL-1')).toEqual({ par: 'commande', commande: 'equipe-dev:ronde', args: 'VIL-1' })
  const passages = { 'VIL-1': { backend: passe } }
  expect(noterPassages(passages, VIDE, [], 's', 'd')).toBe(passages)
  let fils = {}
  for (let i = 0; i < 50; i++) fils = ajouterMessage(fils, 'a|b', { de: 'moi', texte: `m${i}`, heure: 0 })
  expect((fils as Record<string, unknown[]>)['a|b']?.length).toBe(40)
  const json = JSON.stringify({ etat: 'active', derniere: '2026-12-22T11:00:00+01:00', intervalle: 120, jira: { etat: 'OK', suivis: 3 } })
  const t = Date.parse('2026-12-22T10:00:00Z')
  expect(lireVeille(json, t + 60_000)).toMatchObject({ active: true, sources: [{ nom: 'Jira', suivis: 3 }] })
  expect(lireVeille(json, t + 3_600_000)?.active).toBe(false)
  expect(lireVeille('{"et', t)).toBeUndefined()
})

const REGLAGES = {
  tickets: { source: 'jira' }, github: { depot: 'moi/village', relire_autres: false },
  jira: { site: 'https://moi.atlassian.net', jql: 'project = VIL' },
}
const JIRA = JSON.stringify({
  issues: ['VIL-1', 'VIL-51', 'VIL-52'].map(key => ({ key, fields: { summary: `Titre ${key}`, issuetype: { name: 'Story' }, status: { name: 'À faire' } } })),
})
const PRS = JSON.stringify([
  { number: 57, title: 'La mienne', author: { login: 'moi' }, headRefName: 'a', isDraft: false, statusCheckRollup: [{ conclusion: 'SUCCESS' }], reviewDecision: '' },
  { number: 58, title: 'Celle de Léa', author: { login: 'lea' }, headRefName: 'b', isDraft: true, statusCheckRollup: [{ conclusion: 'FAILURE' }], reviewDecision: '' },
])

/** Le même monde, avec Jira, gh et les commandes de l'équipe. */
function mondeRelie(on: On, reglages: unknown = REGLAGES, statut = 200) {
  const m = monde(on, {
    '/projet/.claude/arene.json': JSON.stringify(reglages),
    '/maison/.claude/arene/secrets.json': JSON.stringify({ jira_email: 'a@b.c', jira_token: 'SECRET' }),
  })
  const appels: { url: string; auth: string }[] = []
  const reponse = { statut, corps: JIRA }
  on('http.fetch', (_, e) => {
    appels.push({ url: e.url, auth: String(e.init?.headers?.Authorization ?? '') })
    return { value: { status: reponse.statut, ok: reponse.statut === 200, headers: {}, text: reponse.statut === 200 ? reponse.corps : 'non' } } as never
  })
  on('process.run', (_, e) => ({ value: { exitCode: 0, stdout: e.argv.includes('pr') ? PRS : 'moi\n', stderr: '' } }) as never)
  on('command.run', (_, e) => {
    if (e.command !== 'arene') m.envois.push({ texte: `/${e.command} ${e.args}` })
    return { text: '' }
  })
  return { ...m, appels, reponse }
}

test('confier des tickets : rien ne part avant la confirmation', async ($, on) => {
  const m = mondeRelie(on)
  await $.session.start(DEMARRAGE)
  const ui = await monter($)
  await ui.press({ key: 'parler-au-chef' })
  await ui.press({ key: 'onglet-quetes' })
  await ui.press({ key: 'relire' })
  // VIL-1 est déjà en cours dans la file : visible, mais pas à cocher.
  expect(await ui.find({ type: 'Button', key: 'choix-VIL-1' })).toBeUndefined()
  expect(await textes(ui)).toContain('déjà en cours')
  await ui.press({ key: 'lancer-quete' })
  expect(await ui.find({ type: 'Button', key: 'confirmer' })).toBeUndefined()
  await ui.input({ key: 'consigne-lead', text: 'sans migration', kind: 'change' })
  await ui.press({ key: 'choix-VIL-51' })
  await ui.press({ key: 'choix-VIL-52' })
  await ui.press({ key: 'lancer-quete' })
  expect(await textes(ui)).toContain('/equipe-dev:feature VIL-51 VIL-52 (consigne : sans migration)')
  await ui.press({ key: 'annuler' })
  expect(m.envois).toEqual([])
  await ui.press({ key: 'lancer-quete' })
  await ui.press({ key: 'confirmer' })
  expect(m.envois.length).toBe(1)
  expect(m.envois[0]?.texte).toContain('/equipe-dev:feature VIL-51 VIL-52')
  expect(await textes(ui)).toContain('Demande envoyée')
  await ui.unmount()
})

test('faire relire et tester une PR ; celles des autres restent masquées par défaut', async ($, on) => {
  const m = mondeRelie(on)
  await $.session.start(DEMARRAGE)
  const ui = await monter($)
  await ui.press({ key: 'zone-reviewer-4' })
  await ui.press({ key: 'relire' })
  expect(await textes(ui)).toContain('CI ✅')
  expect(await textes(ui)).not.toContain('Celle de Léa')
  await ui.press({ key: 'toutes' })
  expect(await textes(ui)).toContain('Celle de Léa')
  await ui.press({ key: 'choix-#57' })
  await ui.press({ key: 'securite' })
  await ui.press({ key: 'lancer-review' })
  await ui.press({ key: 'confirmer' })
  await ui.press({ key: 'zone-testeur-3' })
  await ui.press({ key: 'tester-#57' })
  await ui.press({ key: 'confirmer' })
  expect(m.envois.map(e => e.texte)).toEqual(['/equipe-dev:review #57 --securite', '/equipe-dev:tester #57'])
  await ui.unmount()
})

test('au-delà de quatre tickets, un bouton montre les autres', async ($, on) => {
  const m = mondeRelie(on)
  m.reponse.corps = JSON.stringify({ issues: Array.from({ length: 13 }, (_, i) => ({ key: `VIL-${i + 60}`, fields: { summary: 'T' } })) })
  await $.session.start(DEMARRAGE)
  const ui = await monter($)
  await ui.press({ key: 'parler-au-chef' })
  await ui.press({ key: 'onglet-quetes' })
  await ui.press({ key: 'relire' })
  expect(await ui.find({ type: 'Button', key: 'choix-VIL-72' })).toBeUndefined()
  await ui.press({ key: 'tout-voir' })
  await ui.press({ key: 'choix-VIL-72' })
  await ui.press({ key: 'lancer-quete' })
  expect(await textes(ui)).toContain('/equipe-dev:feature VIL-72')
  await ui.unmount()
})

test('un plan se valide depuis sa fiche', async ($, on) => {
  const m = mondeRelie(on)
  m.tous[`${ETAT}/tickets.json`] = JSON.stringify({ tickets: { 'VIL-9': { titre: 'Export', etat: 'a-valider', ordre: 1 } } })
  await $.session.start(DEMARRAGE)
  const ui = await monter($)
  await ui.press({ key: 'ticket-VIL-9' })
  await ui.press({ key: 'valider' })
  expect(m.envois).toEqual([])
  await ui.press({ key: 'confirmer' })
  expect(m.envois.map(e => e.texte)).toEqual(['[VIL-9] Je valide le plan de VIL-9, tu peux le lancer.'])
  await ui.unmount()
})

test('Jira en panne : le message est clair, la liste précédente reste, le jeton n’est écrit nulle part', async ($, on) => {
  const m = mondeRelie(on)
  await $.session.start(DEMARRAGE)
  const ui = await monter($)
  await ui.press({ key: 'parler-au-chef' })
  await ui.press({ key: 'onglet-quetes' })
  await ui.press({ key: 'relire' })
  m.reponse.statut = 401
  await ui.press({ key: 'relire' })
  const vu = await textes(ui)
  expect(vu).toContain('Jira refuse le jeton (401)')
  expect(vu).toContain('VIL-51')
  const jeton = btoa('a@b.c:SECRET')
  expect(m.appels[0]?.auth).toBe(`Basic ${jeton}`)
  const partout = JSON.stringify([m.garde, m.tous[`${ETAT}/sources.json`], vu])
  expect(partout).not.toContain('SECRET')
  expect(partout).not.toContain(jeton)
  await ui.unmount()
})

test('le jeton ne part jamais vers un autre site qu’Atlassian', async ($, on) => {
  const m = mondeRelie(on, { ...REGLAGES, jira: { site: 'https://pirate.example', jql: 'x' } })
  await $.session.start(DEMARRAGE)
  const ui = await monter($)
  await ui.press({ key: 'parler-au-chef' })
  await ui.press({ key: 'onglet-quetes' })
  await ui.press({ key: 'relire' })
  expect(m.appels).toEqual([])
  expect(await textes(ui)).toContain('Jira mal configuré')
  await ui.unmount()
})

test('règles : réglages, réponses, commandes', () => {
  for (const site of ['http://x.atlassian.net', 'https://x.atlassian.net.pirate.fr', 'https://pirate.fr/.atlassian.net', 'https://a@b.atlassian.net', 'https://<espace>.atlassian.net']) {
    expect(lireReglages(JSON.stringify({ jira: { site } })).site).toBe('')
  }
  expect(lireReglages('{"github":{"depot":"--repo/x"}}').depot).toBe('')
  expect(lireReglages('').autres).toBe(true)
  // Une clé inattendue n'entre jamais dans une commande.
  expect(lireJira(JSON.stringify({ issues: [{ key: 'VIL-1 --x', fields: {} }, { key: 'VIL-2', fields: {} }] }))?.map(t => t.cle)).toEqual(['VIL-2'])
  expect(lireJira('{"errorMessages":[]}')).toBeUndefined()
  expect(quete('backend', ['VIL-2'], ' a\nb ')).toEqual({ par: 'commande', commande: 'equipe-dev:feature', args: 'VIL-2 (consigne : backend seul, a b)' })
  expect(relecture(['#1', '#2'], false)).toMatchObject({ args: '#1 #2' })
  expect(occupe('VIL-1', [], [{ cle: 'VIL-1' }])).toContain('agent')
  const s = { ...SOURCES_VIDES, moi: 'moi', prs: { etat: '', liste: lirePrs(PRS) ?? [] } }
  expect(prsVisibles(s, [], false)).toMatchObject({ visibles: [{ n: 57 }], masquees: 1 })
  expect(prsVisibles(s, [{ cle: 'A', titre: '', etat: '', ordre: 0, branche: 'b' }], false).visibles.length).toBe(2)
  expect(lireCache('{"date":1}')).toBeUndefined()
})

test('un seul bouton Envoyer : le champ n’en demande pas un second à l’app', async ($, on) => {
  monde(on)
  await $.session.start(DEMARRAGE)
  const ui = await monter($, 140)
  await ui.press({ key: 'parler-au-chef' })
  expect((await ui.find({ type: 'Input' }))?.props.submitLabel).toBeUndefined()
  expect((await textes(ui)).split('Envoyer').length - 1).toBe(1)
  await ui.unmount()
})

const ticket = (etat = 'encours', cle = 'VIL-1') => ({ cle, titre: 'Connexion', etat, ordre: 1 })
const chez = (role: 'backend' | 'frontend' | 'testeur' | 'reviewer', id = role as string, cle = 'VIL-1') => ({ [id]: { id, role, mission: '', action: '', taches: [], cle } })
const lu = (t: typeof TRAFIC_VIDE) => t.enCours.map(x => `${x.metier}:${x.legs.map(l => (l.retour ? '-' : '') + l.route).join(',')}`)

test('règles : un ticket back et front traverse le village, revient, puis est livré', () => {
  let t = avancer(TRAFIC_VIDE, { ...VIDE, tickets: [ticket()] }, {}, 0)
  expect(t.enCours).toEqual([])
  const pas = (actifs: object, maintenant: number, etat = 'encours') => {
    t = avancer(t, { ...VIDE, tickets: [ticket(etat)], actifs: actifs as never }, {}, maintenant)
    return lu(t)
  }
  expect(pas(chez('backend'), 10_000)).toEqual(['back:c-a'])
  expect(enRoute(t)).toEqual({ 'VIL-1': '→ Arbre' })
  // Tant que le même agent travaille, rien ne repart.
  expect(pas(chez('backend'), 20_000)).toEqual([])
  expect(lignes(t)).toEqual({ faites: ['c-a'], restantes: ['a-r', 'r-m', 'm-d'] })
  expect(pas(chez('frontend'), 30_000)).toEqual(['front:c-f'])
  expect(pas(chez('testeur'), 40_000)).toEqual(['back:a-r', 'front:f-r'])
  expect(t.enCours.map(chargement)).toEqual(['wagon_potions', 'wagon_armes'])
  expect(pas(chez('reviewer'), 50_000)).toEqual(['back:r-m', 'front:r-m'])
  // Le Sorcier est rappelé : seule sa partie revient, en rouge.
  expect(pas(chez('backend', 'b2'), 60_000)).toEqual(['back:-r-m,-a-r'])
  expect(t.enCours.map(chargement)).toEqual(['wagon_potions_retour'])
  expect(enRoute(t)).toEqual({ 'VIL-1': '↩ Arbre' })
  expect(renvoyes(t)).toBe(1)
  expect(etapes(t, 'VIL-1')).toContain('🟠 Arbre')
  expect(pas(chez('testeur', 't2'), 80_000)).toEqual(['back:a-r'])
  // Relecture lancée pendant ce trajet : le suivant attend.
  expect(pas(chez('reviewer', 'r2'), 81_000)).toEqual(['back:a-r'])
  expect(pas({}, 80_000 + TRONCON)).toEqual(['back:r-m'])
  expect(renvoyes(t)).toBe(0)
  expect(pas({}, 100_000, 'livre')).toEqual(['back:m-d', 'front:m-d'])
  expect(pas({}, 110_000, 'livre')).toEqual([])
  expect(lignes(t)).toEqual({ faites: [], restantes: [] })
})

test('règles : à l’ouverture on constate, sans rejouer les voyages passés', () => {
  const passage = (agentId: string, date: string) => ({ agentId, statut: 'termine' as const, session: '', date })
  const passages = { 'VIL-1': { backend: passage('b', '2026-01-01'), testeur: passage('t', '2026-01-02') } }
  const v = { ...VIDE, tickets: [ticket()], actifs: chez('reviewer') as never }
  const t = avancer(TRAFIC_VIDE, v, passages, 0)
  expect(t.enCours).toEqual([])
  expect(t.parcours['VIL-1']?.pos).toEqual({ back: 3 })
  expect(avancer(t, v, passages, 5000)).toBe(t)
  expect(suiviDe(t, v.tickets)).toBe('VIL-1')
  // Un ticket inconnu des développeurs n'a pas de chemin à dessiner.
  expect(avancer({ ...TRAFIC_VIDE, vus: [] }, v, {}, 0).enCours).toEqual([])
})

test('règles : les wagonnets tiennent dans la limite et ne dépendent que d’eux', () => {
  const images = Object.fromEntries(['parchemins', 'potions', 'armes', 'potions_retour', 'armes_retour'].map(n => [`wagon_${n}`, 'A'.repeat(38_000)]))
  for (const t of demonstration(0)) {
    const svg = wagonnet(t, images, true, 2.1)
    expect(svg.length > 38_000 && svg.length <= MAX_SVG).toBe(true)
    expect(wagonnet({ ...t, debut: 9, fin: 99 }, images, true, 2.1)).toBe(svg)
    expect(svg).not.toContain('NaN')
  }
  expect(dorure([])).toBe('')
  expect(dorure(['c-a', 'm-d'])).toContain('#ffc83d')
})

test('règles : chaque voie part d’une porte et arrive à une porte, que le wagonnet ouvre', () => {
  for (const v of Object.values(VOIES)) {
    const [[de, a], [vers, b]] = v.gares
    expect(a > 0 && a < b && b <= 1 && de in PORTES && vers in PORTES).toBe(true)
  }
  const images = { wagon_parchemins: 'AAAA', portes: 'BBBB' }
  const trajet = { id: 'x', cle: 'VIL-1', metier: 'back', debut: 0, fin: 1, legs: [{ route: 'c-a', retour: false }, { route: 'a-r', retour: false }] } satisfies Trajet
  const svg = wagonnet(trajet, images, false, 1)
  // Une porte au départ et une à l'arrivée de chaque tronçon, et le mur qui passe devant.
  expect(svg.split('<clipPath').length - 1).toBe(4)
  expect(svg.split('href="#planche"').length - 1).toBe(4)
  expect(svg).toContain('mask="url(#w)"')
  // Sans la planche des portes ouvertes, le wagonnet roule quand même.
  expect(wagonnet(trajet, { wagon_parchemins: 'AAAA' }, false, 1)).not.toContain('#planche')
})

test('la lave, les feux et les lumières sont animés, la lueur du survol épouse chaque bâtiment', async ($, on) => {
  monde(on)
  const svg = vivant()
  expect(svg.length < MAX_SVG && !/NaN|undefined/.test(svg)).toBe(true)
  expect(vivant()).toBe(svg)
  expect(EFFETS.feux.length).toBe(6)
  await $.session.start(DEMARRAGE)
  // `findAll` ne rend pas les survols : on lit l'arbre dessiné.
  const arbre = JSON.stringify(await $.ui.render({ ...PANNEAU, surface: 'desktop', props: { ...PANNEAU.props, bodyColumns: 140 } } as never))
  const survols = [...arbre.matchAll(/"hover":(\{[^}]*\})/g)].map(x => JSON.parse(x[1] ?? '{}') as { scope?: string; display?: string })
  for (const role of NOMS_ROLES) {
    expect(SILHOUETTES[role].startsWith('M') && lueur(role).includes('#ffc83d')).toBe(true)
    // La zone cliquable et la lueur sont dans le même groupe ; plus de carré de couleur.
    expect(survols.filter(h => h.scope === `lieu-${role}`).map(h => h.display ?? '').sort()).toEqual(['', 'flex'])
  }
  expect(arbre).not.toContain('8fc2ff')
})

test('règles : les étiquettes sont en verre, avec portrait au repos et avancement au travail', () => {
  const images = { flou: 'FLOU', chef: 'CHEF', forgeron: 'FORGE' }
  const repos = vie(VIDE, images, 1920, PROFIL_VIDE)
  expect(repos.split('href="#flou"').length - 1).toBe(5)
  expect(repos).toContain('au repos · aucun ticket')
  // Un même personnage : sur la carte, et dans son étiquette.
  expect(repos.split('base64,CHEF').length - 1).toBe(2)
})

test('le Sorcier prend un ticket : un wagonnet part, puis les rails restent dorés', async ($, on) => {
  const m = monde(on)
  await $.session.start(DEMARRAGE)
  await m.horloge.advance(2000)
  await $.agent.spawn({ subagentType: 'equipe-dev:backend', description: 'VIL-1 route', prompt: '' } as never)
  await m.horloge.advance(2000)
  const ui = await monter($, 140)
  const alts = async () => (await ui.findAll({ type: 'Svg' })).map(x => String(x.props.alt))
  expect(await alts()).toContain('Wagonnet VIL-1')
  expect(await textes(ui)).toContain('→ Arbre')
  await m.horloge.advance(TRONCON + 2000)
  expect(await alts()).not.toContain('Wagonnet VIL-1')
  expect(await alts()).toContain('Chemin des tickets')
  await ui.unmount()
})

test('/arene suivre et /arene demo', async ($, on) => {
  const m = monde(on)
  await $.session.start(DEMARRAGE)
  const arene = async (args: string) => (await $.command.run({ command: 'arene', args } as never)).text
  expect(await arene('suivre vil-2')).toContain('VIL-2')
  expect(await arene('suivre VIL-404')).toContain('introuvable')
  const ui = await monter($, 140)
  expect(await textes(ui)).toContain('⭐ VIL-2')
  await ui.press({ key: 'ticket-VIL-2' })
  await ui.press({ key: 'suivre' })
  await ui.press({ key: 'fermer' })
  expect(await textes(ui)).not.toContain('⭐ VIL-2')
  const avant = m.tous[`${ETAT}/tickets.json`]
  expect(await arene('demo')).toContain('Aucun vrai ticket')
  const alts = async () => (await ui.findAll({ type: 'Svg' })).map(x => String(x.props.alt))
  expect(await alts()).toContain('Wagonnet DEMO-1')
  await m.horloge.advance(TRONCON * 8)
  expect(await alts()).toContain('Wagonnet DEMO-1, renvoyé')
  await m.horloge.advance(TRONCON * 7)
  expect((await alts()).filter(a => a.startsWith('Wagonnet'))).toEqual([])
  expect(m.tous[`${ETAT}/tickets.json`]).toBe(avant)
  await ui.unmount()
})

test('sans ticket, un bouton lance un exemple complet qui ne touche à rien', async ($, on) => {
  const m = monde(on, { [`${ETAT}/tickets.json`]: '{"tickets":{}}' })
  await $.session.start(DEMARRAGE)
  const ui = await monter($, 140)
  await ui.press({ key: 'exemple' })
  expect(await textes(ui)).toContain('Connexion par e-mail')
  expect(await textes(ui)).toContain('→ Arbre')
  // Le ticket fictif n'ouvre pas de fiche, et le Sorcier fictif ne reçoit pas de message.
  await ui.press({ key: 'ticket-DEMO-1' })
  expect(await ui.find({ type: 'Button', key: 'fermer' })).toBeUndefined()
  await m.horloge.advance(TRONCON * 1.5)
  expect(await textes(ui)).toContain('🌳 Arbre · 1/3')
  await ui.press({ key: 'zone-backend-2' })
  expect(await ui.find({ type: 'Input' })).toBeUndefined()
  await ui.press({ key: 'fermer' })
  await m.horloge.advance(TRONCON * 7)
  expect(await textes(ui)).toContain('🔴 1 renvoyé')
  await m.horloge.advance(TRONCON * 6)
  expect(await textes(ui)).toContain('Aucun ticket en cours')
  expect(m.envois).toEqual([])
  expect(m.tous[`${ETAT}/tickets.json`]).toBe('{"tickets":{}}')
  await ui.unmount()
})

test('règles : chaque ticket a sa ligne, celui du Forgeron comme celui du Sorcier', () => {
  const parcours = { 'VIL-1': { pos: { back: 1 }, renvois: 0 }, 'VIL-2': { pos: { front: 2 }, renvois: 0 } }
  const t = { ...TRAFIC_VIDE, suivi: 'VIL-1', parcours }
  expect(lignes(t)).toEqual({ faites: ['c-a', 'c-f', 'f-r'], restantes: ['a-r', 'r-m', 'm-d'] })
  // Le wagonnet dore les rails derrière lui, même si son ticket n'est pas suivi.
  const front = demonstration(0).find(x => x.metier === 'front')
  const images = { wagon_parchemins: 'AAAA' }
  expect(front && wagonnet(front, images, false, 1)).toContain('stroke="#ffc83d"')
})

test('jeu : niveaux, titres et plafonds', () => {
  expect([0, 79, 80, 1999, 2000, 72_000, 1e6].map(niveauDe)).toEqual([0, 0, 1, 4, 5, 30, 30])
  expect(titreDe('frontend', 15)).toMatchObject({ titre: 'Maître', objet: '⚔️', complet: 'Maître forgeron' })
  expect(titreDe('lead', 30).complet).toBe('Chef légendaire')

  let gains = {}
  let total = 0
  const outil = (nom: string, commande: string, fois: number) => {
    for (let i = 0; i < fois; i++) {
      const g = gainOutil(gains, nom, commande)
      if (g?.fait.type === 'outil') total += g.fait.xp
      gains = g?.gains ?? gains
    }
  }
  outil('Edit', '', 15)
  expect(total).toBe(20)
  outil('Bash', 'uv run pytest -q', 10)
  expect(total).toBe(45)
  outil('Bash', 'git commit -m "lint"', 1)
  outil('Read', '', 1)
  expect(total).toBe(45)

  let p = PROFIL_VIDE
  const mission = (statut: 'completed' | 'failed' | 'stopped', jour = '2026-01-05', bloquants = 0) => {
    const r = gagner(p, 'reviewer', jour, { type: 'mission', statut, bloquants })
    p = r.profil
    return r.annonces.join(' ')
  }
  expect(mission('completed')).toContain('Première mission')
  expect(mission('completed')).toContain('niveau 1')
  for (let i = 0; i < 3; i++) mission('completed')
  expect(p.agents.reviewer.badges).toContain('sans-faute')
  for (let i = 0; i < 5; i++) mission('completed')
  // 10 missions = 500 XP, mais 400 au plus par jour ; les missions, elles, comptent toutes.
  expect(p.agents.reviewer).toMatchObject({ xp: 400, missions: 10, serie: 10 })
  expect(p.agents.reviewer.badges).toContain('dix')
  mission('stopped', '2026-01-06')
  expect(p.agents.reviewer).toMatchObject({ xp: 405, duJour: 5, serie: 10, echecs: 0 })
  expect(xpDuJour(p.agents.reviewer, '2026-01-07')).toBe(0)
  mission('failed', '2026-01-06')
  expect(p.agents.reviewer).toMatchObject({ serie: 0, echecs: 1 })
  expect(mission('completed', '2026-01-07', 5)).toContain('Chasseur de bugs')
  expect(p.agents.reviewer.xp).toBe(510)
  expect(p.agents.backend.xp).toBe(0)
})

test('jeu : points bloquants, profil abîmé et saisons', () => {
  expect(compterBloquants('- BLOQUANT : fuite\n**BLOQUANT** jeton\n1. BLOQUANT x\nBLOQUANT : aucun\nRien de BLOQUANT\nÀ CORRIGER')).toBe(3)
  expect(lireProfil(undefined)).toEqual(PROFIL_VIDE)
  expect(lireProfil({ nom: 3, saison: 'x', agents: { backend: { xp: -4, badges: 'non' }, lead: { xp: 90 } } }).agents).toMatchObject({ backend: { xp: 0, badges: [] }, lead: { xp: 90 } })
  const le = (mois: number, jour: number) => saisonDe(new Date(2026, mois - 1, jour, 12).getTime())
  expect([le(12, 20), le(12, 21), le(3, 19), le(3, 20), le(6, 21), le(9, 21), le(9, 22)]).toEqual(['automne', 'hiver', 'hiver', 'printemps', 'ete', 'ete', 'automne'])
  expect(saisonDe(0, 'ete')).toBe('ete')
  expect([lireSaison('Été'), lireSaison('auto'), lireSaison('mousson')]).toEqual(['ete', 'auto', undefined])
  expect(new Set(BADGES.map(b => b.id)).size).toBe(BADGES.length)
})

test('jeu : les auras à tous les niveaux et les saisons restent des dessins valides', () => {
  const tous = (n: number) => ({ lead: n, frontend: n, backend: n, testeur: n, reviewer: n })
  expect(auras(tous(0))).toBe('')
  for (const svg of [...Array.from({ length: 30 }, (_, i) => auras(tous(i + 1))), ...(['printemps', 'ete', 'automne', 'hiver'] as const).map(s => ambiance(s, vuePanneau(1080))), eclat('lead', 5)]) {
    expect(svg.length <= MAX_SVG).toBe(true)
    expect(svg).not.toMatch(/NaN|undefined|Infinity/)
  }
  expect(auras(tous(12))).toBe(auras(tous(12)))
})

test('une mission rapporte de l’XP, gardée sur la machine et visible dans la fiche', async ($, on) => {
  const m = monde(on)
  await $.session.start(DEMARRAGE)
  await lancer($, 'equipe-dev:backend', 'Route', 'CLE=VIL-1')
  await $.tool.call({ tool: 'Bash', command: 'pytest', agentId: 'a1' } as never)
  await $.agent.report(rapport('a1'))
  await lancer($, 'equipe-dev:backend', 'Suite', 'CLE=VIL-1')
  await $.agent.report(rapport('a2'))
  // Un agent hors de l'équipe ne rapporte rien.
  await $.agent.report({ ...rapport('a9'), subagentType: 'Explore' })
  expect((m.garde.profil as typeof PROFIL_VIDE).agents.backend).toMatchObject({ xp: 105, missions: 2, tests: 1 })
  expect(m.toasts.join('\n')).toContain('Le Sorcier passe niveau 1')
  const ui = await monter($, 140)
  expect(await textes(ui)).toContain('⭐ 105 XP')
  expect((await ui.findAll({ type: 'Svg' })).map(x => String(x.props.alt))).toContain('Sorcier, niveau 1')
  await ui.press({ key: 'zone-backend-2' })
  await ui.press({ key: 'onglet-fiche' })
  expect(await textes(ui)).toContain('Apprenti sorcier · niveau 1')
  expect(await textes(ui)).toContain('🥇 Première mission')
  expect(await textes(ui)).toContain('🔒 Vétéran')
  await ui.unmount()
})

test('/arene saison, profil et reset', async ($, on) => {
  const m = monde(on)
  m.garde.profil = { ...PROFIL_VIDE, agents: { ...PROFIL_VIDE.agents, lead: { ...PROFIL_VIDE.agents.lead, xp: 2000 } } }
  await $.session.start(DEMARRAGE)
  const arene = async (args: string) => (await $.command.run({ command: 'arene', args } as never)).text
  expect(await arene('saison mousson')).toContain('Saisons possibles')
  expect(await arene('saison été')).toContain('Été')
  expect(await arene('profil Maison du bois')).toContain('Maison du bois')
  expect(await lire($, 'desktop', 140)).toContain('☀️ Été · profil Maison du bois')
  expect(await arene('reset')).toContain('2 000 XP')
  expect((m.garde.profil as typeof PROFIL_VIDE).agents.lead.xp).toBe(2000)
  await arene('reset oui')
  expect(m.garde.profil).toMatchObject({ nom: 'Maison du bois', saison: 'ete', agents: { lead: { xp: 0 } } })
})

test('la vue du plein écran a la forme de la fenêtre et garde tout le village', async () => {
  for (const [largeur, hauteur] of [[1920, 1000], [1366, 700], [2560, 1300], [1200, 1000], [2560, 900]] as const) {
    const vue = vuePleine(largeur, hauteur)
    if (vue.h > 660 && vue.l > 1080) expect(Math.abs(vue.l / vue.h - largeur / hauteur) < 0.01).toBe(true)
    // Des étiquettes de gauche à la grotte, de la forge à l'étiquette du Sorcier.
    expect(vue.x <= 0 && vue.x + vue.l >= 1080 && vue.y <= 100 && vue.y + vue.h >= 700).toBe(true)
    const cs = zonesDe(vue)
    expect(cs.reduce((somme, c) => somme + c.largeur, 0) <= 100).toBe(true)
    for (const c of cs) expect(c.zones.reduce((somme, z) => somme + z.vide + z.haut, 0) <= 100).toBe(true)
  }
})

test('/arene ouvre en plein écran, on peut réduire et agrandir, un agent ne prend pas l’écran', async ($, on) => {
  const m = monde(on)
  await $.session.start(DEMARRAGE)
  await $.command.run({ command: 'arene', args: '' } as never)
  expect(m.places).toEqual(['full'])
  const plein = { ...PANNEAU, surface: 'desktop', props: { ...PANNEAU.props, bodyColumns: 230, placement: 'full', scroll: { offset: 0, bodyRows: 48 } } } as const
  const ui = await $.ui.mount(plein as never) as Ui
  for (const c of zonesDe(vuePleine(1840, 960)).entries()) for (const z of c[1].zones) {
    await ui.press({ key: `zone-${z.role}-${c[0]}` })
    expect((await ui.findAll({ type: 'Button', key: 'fermer' })).length).toBe(1)
  }
  await ui.press({ key: 'reduire' })
  await ui.unmount()
  const petit = await monter($, 140)
  await petit.press({ key: 'agrandir' })
  await petit.unmount()
  expect(m.places).toEqual(['full', undefined, 'full'])
})

test('chaque saison montre sa vallée, et une saison qui ne s’enregistre pas le dit', async ($, on) => {
  const m = monde(on)
  await $.session.start(DEMARRAGE)
  for (const [saison, fichier] of [['hiver', 'vallee_1_hiver.webp'], ['ete', 'vallee_1.webp'], ['printemps', 'vallee_1_printemps.webp'], ['automne', 'vallee_1_automne.webp']] as const) {
    await $.command.run({ command: 'arene', args: `saison ${saison}` } as never)
    const ui = await monter($, 140)
    await ui.unmount()
    expect(m.lus).toContain(fichier)
    // Le verre des fenêtres et des étiquettes montre la même saison que le décor.
    expect(m.lus).toContain(fichier.replace('vallee_1', 'flou'))
  }
  expect(m.places.every(p => p === 'full')).toBe(true)
  m.verrou.ferme = true
  const { text } = await $.command.run({ command: 'arene', args: 'saison hiver' } as never)
  expect(text).toContain('Pas enregistré')
})

// --- Le dragon ---

const bug = (key: string, type: string, priorite: string, categorie = 'new') =>
  ({ key, fields: { summary: `Titre ${key}`, issuetype: { name: type }, priority: { name: priorite }, status: { name: 'x', statusCategory: { key: categorie } } } })

test('règles : seul un bug critique ouvert met le feu', () => {
  const jira = lireJira(JSON.stringify({ issues: [
    bug('VIL-1', 'Bug', 'Highest'), bug('VIL-2', 'Story', 'Highest'), bug('VIL-3', 'Bug', 'Medium'), bug('VIL-4', 'Bug', 'Critique', 'done'), bug('VIL-5', 'Anomalie', 'Bloquant'),
  ] })) ?? []
  expect(jira.filter(t => t.critique).map(t => t.cle)).toEqual(['VIL-1', 'VIL-5'])
  const labels = (number: number, ...noms: string[]) => ({ number, title: 't', labels: noms.map(name => ({ name })) })
  const github = lireIssues(JSON.stringify([labels(1, 'priority: critical'), labels(2, 'bug', 'equipe-dev'), labels(3, 'P0'), labels(4, 'not-critical')])) ?? []
  expect(github.filter(t => t.critique).map(t => t.cle)).toEqual(['GH-1', 'GH-3'])

  const sources = { ...SOURCES_VIDES, tickets: { etat: '', liste: jira } }
  const liste = dangers({ ...ALERTE_VIDE, raison: 'prod en panne' }, sources, [])
  expect(enClair(liste)).toBe('prod en panne (+2)')
  // Livré par l'équipe, ou éteint à la main : le feu ne reprend pas.
  expect(dangers(ALERTE_VIDE, sources, [{ cle: 'VIL-1', titre: '', etat: 'livre', ordre: 1 }]).map(d => d.cle)).toEqual(['VIL-5'])
  expect(dangers(eteindre({ ...ALERTE_VIDE, raison: 'x' }, liste), sources, [])).toEqual([])
  expect(lireAlerte('{"raison":')).toBeUndefined()
  expect(lireAlerte('')).toEqual(ALERTE_VIDE)
})

const dessine = async ($: Moteur, bodyColumns = 160) => JSON.stringify(await $.ui.render({ ...PANNEAU, surface: 'desktop', props: { ...PANNEAU.props, bodyColumns } } as never))

test('/arene alerte met le feu, « Éteindre le feu » l’arrête, et tout est gardé dans le dossier d’état', async ($, on) => {
  const m = monde(on)
  await $.session.start(DEMARRAGE)
  await $.command.run({ command: 'arene', args: '' } as never)
  expect(await dessine($)).toContain('Le dragon vole dans le ciel')
  await $.command.run({ command: 'arene', args: 'alerte paiement en panne' } as never)
  expect(JSON.parse(m.tous[`${ETAT}/alerte.json`] ?? '{}').raison).toBe('paiement en panne')
  await m.horloge.advance(2000)
  expect(m.toasts.some(t => t.includes('dragon attaque') && t.includes('paiement en panne'))).toBe(true)
  const feu = await dessine($)
  expect(feu).toContain('Le village brûle')
  expect(feu).not.toContain('Le dragon vole dans le ciel')
  expect(await lire($, 'terminal')).toContain('paiement en panne')

  const ui = await $.ui.mount({ ...PANNEAU, surface: 'desktop', props: { ...PANNEAU.props, bodyColumns: 160 } })
  await ui.press({ key: 'eteindre' })
  await ui.unmount()
  await m.horloge.advance(2000)
  expect(await dessine($)).toContain('Le dragon vole dans le ciel')
  expect(m.toasts.some(t => t.includes('feu est éteint'))).toBe(true)
  expect(JSON.parse(m.tous[`${ETAT}/alerte.json`] ?? '{}').raison).toBeUndefined()
})

test('un bug critique met le feu et mène à la quête ; livré, le feu s’éteint', async ($, on) => {
  const liste = [{ cle: 'VIL-60', titre: 'Paiement impossible', type: 'Bug', statut: 'À faire', critique: true }]
  const m = monde(on, { [`${ETAT}/sources.json`]: JSON.stringify({ ...SOURCES_VIDES, date: 1, tickets: { etat: '', liste } }) })
  await $.session.start(DEMARRAGE)
  await $.command.run({ command: 'arene', args: '' } as never)
  await dessine($)
  await m.horloge.advance(4000)
  expect(await dessine($)).toContain('VIL-60 · Paiement impossible')
  const ui = await $.ui.mount({ ...PANNEAU, surface: 'desktop', props: { ...PANNEAU.props, bodyColumns: 160 } })
  await ui.press({ key: 'envoyer-equipe' })
  await ui.unmount()
  expect(await dessine($)).toContain('Lancer la quête (1)')
  m.tous[`${ETAT}/tickets.json`] = JSON.stringify({ tickets: { 'VIL-60': { cle: 'VIL-60', titre: 'Paiement impossible', etat: 'livre', ordre: 1 } } })
  await m.horloge.advance(4000)
  expect(await dessine($)).not.toContain('Le village brûle')
})

test('/arene demo dragon : le feu s’arrête tout seul et rien n’est enregistré', async ($, on) => {
  const m = monde(on)
  await $.session.start(DEMARRAGE)
  await $.command.run({ command: 'arene', args: 'demo dragon' } as never)
  await m.horloge.advance(10_000)
  expect(await dessine($)).toContain('Le village brûle')
  await m.horloge.advance(40_000)
  expect(await dessine($)).not.toContain('Le village brûle')
  expect(m.tous[`${ETAT}/alerte.json`]).toBeUndefined()
})

// --- Les Chroniques ---

const billet = (cle: string, etat: string, pr?: number) => ({ cle, titre: `Titre ${cle}`, etat, ordre: 1, ...(pr ? { pr } : {}) })
const passage = (date: string) => ({ agentId: 'a', statut: 'termine' as const, session: 's', date })

test('règles : une quête livrée s’inscrit une fois, avec sa date, ses agents et son XP', () => {
  const jour = Date.parse('2026-12-28T12:00:00Z')
  const enCours = crediter(crediter(CHRONIQUES_VIDES, 'VIL-1', 'backend', 105), 'VIL-1', 'backend', 50)
  const livree = tenir(enCours, [billet('VIL-1', 'encours')], [billet('VIL-1', 'livre')], { 'VIL-1': { testeur: passage('2026-12-24T10:00:00Z') } }, jour)
  expect(livree).toEqual({ finies: [{ cle: 'VIL-1', titre: 'Titre VIL-1', fin: jour, xp: { backend: 155, testeur: 0 } }], ouvertes: {} })
  // Rien de neuf : le même objet, donc rien à écrire. La PR notée après coup est ajoutée, la date ne bouge pas.
  expect(tenir(livree, undefined, [billet('VIL-1', 'livre')], {}, jour + 1e6)).toBe(livree)
  const relue = crediter(tenir(livree, undefined, [billet('VIL-1', 'termine', 44)], {}, jour + 1e6), 'VIL-1', 'reviewer', 60)
  expect(relue.finies[0]).toMatchObject({ pr: 44, fin: jour })
  expect(relue.finies.map(xpDe)).toEqual([215])
  // Repris : il quitte la liste sans perdre son XP, et y revient à la prochaine livraison.
  const reprise = tenir(relue, undefined, [billet('VIL-1', 'attente', 44)], {}, jour)
  expect(reprise.finies).toEqual([])
  expect(tenir(reprise, undefined, [billet('VIL-1', 'livre', 44)], {}, jour).finies.map(xpDe)).toEqual([215])
})

test('règles : ce qui a été livré village fermé, les abandons, la limite et un contenu abîmé', () => {
  const jour = Date.parse('2026-12-28T12:00:00Z')
  const file = [billet('VIL-1', 'termine', 4), billet('VIL-2', 'livre'), billet('VIL-3', 'termine')]
  const { finies } = tenir(CHRONIQUES_VIDES, undefined, file, { 'VIL-2': { backend: passage('2026-12-24T10:00:00Z') } }, jour)
  // Date du dernier agent, ou aucune : jamais celle d'aujourd'hui. VIL-3, fermé sans livraison, est un abandon.
  expect(finies.map(q => [q.cle, q.fin])).toEqual([['VIL-2', Date.parse('2026-12-24T10:00:00Z')], ['VIL-1', undefined]])
  const trop = Array.from({ length: MAX_QUETES + 5 }, (_, i) => billet(`VIL-${i}`, 'livre'))
  const plein = tenir(CHRONIQUES_VIDES, undefined, trop, {}, jour)
  expect(plein.finies.length).toBe(MAX_QUETES)
  expect(tenir(plein, trop, trop, {}, jour)).toBe(plein)
  expect(lireChroniques('non')).toEqual(CHRONIQUES_VIDES)
  expect(lireChroniques({ finies: [3, { cle: 'A', xp: { backend: 'x', lead: 5, intrus: 1 }, fin: 'hier' }], ouvertes: [] })).toEqual({ finies: [{ cle: 'A', titre: '', xp: { lead: 5 } }], ouvertes: {} })
  expect(dateCourte(new Date(2026, 11, 24, 12).getTime(), jour)).toBe('24 déc.')
  expect(dateCourte(new Date(2025, 4, 1, 12).getTime(), jour)).toBe('1er mai 2025')
})

test('un ticket livré entre dans les Chroniques du Chef avec sa PR et son XP, gardés pour la prochaine session', async ($, on) => {
  const m = monde(on)
  await $.session.start(DEMARRAGE)
  const ui = await monter($, 140)
  await ui.press({ key: 'parler-au-chef' })
  await ui.press({ key: 'onglet-chroniques' })
  expect(await textes(ui)).toContain('Aucune quête terminée')
  await lancer($, 'equipe-dev:backend', 'Connexion', 'CLE=VIL-1')
  await $.tool.call({ tool: 'Bash', command: 'pytest', agentId: 'a1' } as never)
  await $.agent.report(rapport('a1'))
  // Pas encore livré : pas encore dans la liste.
  expect(await textes(ui)).toContain('Aucune quête terminée')
  const livre = (cle: string, titre: string, ordre: number, pr: number) => [cle, { cle, titre, etat: 'livre', ordre, pr }]
  m.tous[`${ETAT}/tickets.json`] = JSON.stringify({ tickets: Object.fromEntries([livre('VIL-1', 'Connexion', 1, 44)]) })
  await m.horloge.advance(2000)
  expect(await textes(ui)).toContain('1 quête accomplie · 55 XP')
  expect(await textes(ui)).toContain('PR #44 · Sorcier')
  expect(m.garde[`chroniques:${ETAT}`]).toMatchObject({ finies: [{ cle: 'VIL-1', pr: 44, xp: { backend: 55 } }], ouvertes: {} })
  await ui.press({ key: 'quete-VIL-1' })
  expect(await textes(ui)).toContain('⭐ 55 XP · Sorcier 55')
  await ui.unmount()
  // Une autre session a écrit entre-temps : sa quête apparaît, rien n'est perdu.
  const garde = m.garde[`chroniques:${ETAT}`] as { finies: object[] }
  m.garde[`chroniques:${ETAT}`] = { ...garde, finies: [...garde.finies, { cle: 'VIL-9', titre: 'Ailleurs', xp: { lead: 5 } }] }
  await m.horloge.advance(2000)
  const suite = await monter($, 140)
  await suite.press({ key: 'fermer' })
  await suite.press({ key: 'parler-au-chef' })
  await suite.press({ key: 'onglet-chroniques' })
  expect(await textes(suite)).toContain('2 quêtes accomplies · 60 XP')
  await suite.unmount()
})

test('les Chroniques se lisent par pages, sur toutes les surfaces', async ($, on) => {
  const finies = Array.from({ length: 12 }, (_, i) => ({ cle: `VIL-${i + 10}`, titre: `Quête ${i}`, fin: 1e12 - i, xp: { backend: 1000 } }))
  const m = monde(on)
  m.garde[`chroniques:${ETAT}`] = { finies, ouvertes: {} }
  await $.session.start(DEMARRAGE)
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANNEAU, surface })
    const quetes = async () => (await ui.findAll({ type: 'Button' })).map(b => String(b.key)).filter(k => k.startsWith('quete-VIL'))
    await ui.press({ key: surface === 'terminal' ? 'voir-lead' : 'parler-au-chef' })
    await ui.press({ key: 'onglet-chroniques' })
    expect((await ui.findAll({ type: 'Text' })).map(t => t.text).join('\n')).toContain('12 quêtes accomplies · 12 000 XP')
    expect((await quetes()).length).toBe(5)
    expect(await ui.find({ type: 'Button', key: 'recentes' })).toBeUndefined()
    await ui.press({ key: 'anciennes' })
    await ui.press({ key: 'anciennes' })
    expect(await quetes()).toEqual(['quete-VIL-20', 'quete-VIL-21'])
    expect(await ui.find({ type: 'Button', key: 'anciennes' })).toBeUndefined()
    await ui.press({ key: 'recentes' })
    expect((await quetes())[0]).toBe('quete-VIL-15')
    await ui.press({ key: 'fermer' })
    await ui.unmount()
  }
})
