import { expect, mock, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import { MAX_SVG, decor, vie } from './dessin'
import { VIDE, cleDans, lignesTickets, lireTickets, tachesApres } from './etat'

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
  return { agents, ouverts, tous, horloge }
}
const DEMARRAGE = { cwd: '/projet', surface: 'desktop', isInteractive: true } as const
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
