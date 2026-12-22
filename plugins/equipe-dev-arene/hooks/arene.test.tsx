import { expect, mock, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import { COLONNES, MAX_SVG, decor, vie } from './dessin'
import { GENERAL, ajouterMessage, envoiDe, lireVeille, noterPassages, sujetsDe } from './discussion'
import { HAUTEUR_FIL, dessinFil, enLignes } from './fil'
import { TRAFIC_VIDE, TRONCON, avancer, demonstration, enRoute, etapes, chargement, renvoyes, statut, suiviDe, voiesDorees, voiesRestantes } from './trajets'
import { schema } from './schema'
import { dorure, wagonnet } from './voies'
import { SOURCES_VIDES, lireCache, lireJira, lirePrs, lireReglages, occupe, prsVisibles, quete, relecture } from './sources'
import { ROLES, VIDE, cleDans, lignesTickets, lireTickets, tachesApres } from './etat'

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
  const horloge = mock.clock(on)
  mock.env(on, { USERPROFILE: '/maison' })
  const tous: Record<string, string> = { '/maison/.claude/arene/projets/moi_village/tickets.json': FILE, ...fichiers }
  on('fs.read', (_, e) => {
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
  on('store.get', (_, e) => ({ value: garde[e.key] }) as never)
  on('store.set', (_, e) => {
    garde[e.key] = e.value
    return { value: undefined } as never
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
    return { value: { isPlaced: true } }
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
  return { agents, ouverts, tous, horloge, envois, garde }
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
    const svg = vie({ ...VIDE, actifs, tickets }, images, largeur)
    expect(svg.length <= MAX_SVG).toBe(true)
    expect(svg).toContain('&lt;b&gt;&amp;&quot; piège')
  }
  expect(decor('A'.repeat(91000)).length <= MAX_SVG).toBe(true)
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
    for (const [i, c] of COLONNES.entries()) for (const z of c.zones) {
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
  const zones = COLONNES.flatMap((c, i) => c.zones.map(z => ({ role: z.role, key: `zone-${z.role}-${i}` })))
  // Un seul endroit cliquable par personnage.
  expect(zones.map(z => z.role).sort()).toEqual(['backend', 'frontend', 'lead', 'reviewer', 'testeur'])
  for (const colonnes of [60, 140]) {
    const ui = await monter($, colonnes)
    for (const z of zones) {
      await ui.press({ key: z.key })
      expect(await textes(ui)).toContain(`${ROLES[z.role].nom}\n${ROLES[z.role].lieu} ·`)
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
  expect(voiesDorees(t, 'VIL-1')).toEqual(['c-a'])
  expect(voiesRestantes(t, 'VIL-1')).toEqual(['a-r', 'r-m', 'm-d'])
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
  expect(voiesDorees(t, 'VIL-1')).toEqual([])
  expect(voiesRestantes(t, 'VIL-1')).toEqual([])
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
  expect(await alts()).toContain('Chemin de VIL-1')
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

test('règles : le schéma dit ce qui est fait, en cours, à refaire et à venir', () => {
  const vil = ticket()
  const lire = (pos: number, renvois: number, actifs: object = {}, enCours: typeof TRAFIC_VIDE.enCours = []) =>
    statut({ ...TRAFIC_VIDE, parcours: { 'VIL-1': { pos: { back: pos }, renvois } }, enCours }, { ...VIDE, tickets: [vil], actifs: actifs as never }, vil)
  const travail = { b: { ...chez('backend').backend, taches: [{ id: '1', libelle: 'a', etat: 'faite' }, { id: '2', libelle: 'b', etat: 'encours' }] } }
  expect(lire(1, 0, travail).gares.map(g => g.detail)).toEqual(['fait', 'en cours · 1/2', 'à venir', 'à venir', 'à venir'])
  expect(lire(1, 0, travail).voies).toEqual(['fait', 'avenir', 'avenir', 'avenir'])
  const renvoi = demonstration(0).filter(x => x.legs[0]?.retour).map(x => ({ ...x, cle: 'VIL-1' }))
  const s = lire(1, 1, {}, renvoi)
  expect(s.voies).toEqual(['fait', 'retour', 'retour', 'avenir'])
  expect(s.gares[2]?.detail).toBe('à refaire')
  expect(s.ou).toContain('↩ Arbre')
  expect(s.wagon).toBe('wagon_potions_retour')
  expect(lire(4, 0).gares.every(g => g.etat === 'fait')).toBe(true)
  // Personne n'a encore pris le ticket : il est au plan.
  expect(statut(TRAFIC_VIDE, { ...VIDE, tickets: [vil] }, vil).gares.map(g => g.etat)).toEqual(['ici', 'avenir', 'avenir', 'avenir', 'avenir'])
  for (const w of [280, 1032]) expect(schema(s, w, 'A'.repeat(38_000)).length <= MAX_SVG).toBe(true)
})

test('le schéma du ticket suivi est sous la carte, large ou étroit', async ($, on) => {
  const m = monde(on)
  await $.session.start(DEMARRAGE)
  await m.horloge.advance(2000)
  for (const colonnes of [60, 140]) {
    const ui = await monter($, colonnes)
    expect((await ui.findAll({ type: 'Svg' })).map(x => String(x.props.alt)).some(a => a.startsWith('Étapes de VIL-'))).toBe(true)
    expect(await textes(ui)).toContain('reste à faire')
    await ui.unmount()
  }
})
