import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Actif, Role, Village } from '../types'
import { decor, estCompact, resume, vie } from './dessin'
import {
  ROLES, VIDE, actionDe, cleDans, couper, fraction, lignesAgents, lignesTickets, lireTickets, livres, modifier, retirer, roleDe, tachesApres,
} from './etat'
import type { LigneAgent } from './etat'

const PANNEAU = 'village'
const TITRE = "Village de l'équipe"
// Largeur d'une colonne du panneau, en pixels, hors terminal : sert seulement à choisir la taille du texte.
const PX_COLONNE = 8
const village = atom({ plugin: 'equipe-dev-arene', key: 'village' } as const, VIDE, { shape: 'village-1' })

const IMAGES = ['vallee', ...Object.values(ROLES).flatMap(r => [r.sprite, `${r.sprite}_anim`])]
let images: Promise<Record<string, string>> | undefined
const chargerImages = ($: EngineInterface) =>
  (images ??= Promise.all(
    IMAGES.map(async nom => {
      const lu = await $.fs.read(`${$.plugin.root}/assets/${nom}.webp`, { as: 'bytes' }).catch(() => undefined)
      return [nom, lu?.base64 ?? ''] as const
    }),
  ).then(paires => Object.fromEntries(paires)))

/** Le village observe : une erreur ici ne doit jamais gêner l'équipe. */
async function sansGener($: EngineInterface, travail: () => Promise<unknown>) {
  try {
    await travail()
  } catch (erreur) {
    $.ui.log(`village : ${erreur instanceof Error ? erreur.message : String(erreur)}`)
  }
}

// --- La file de tickets : <état>/tickets.json, écrit par equipe-ticket (voir plugins/equipe-dev/scripts/commun.sh) ---

/** Le dossier d'état du projet, calculé comme dans commun.sh. */
async function dossierEtat($: EngineInterface): Promise<string | undefined> {
  const maison = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME'))
  const arene = (await $.env.get('EQUIPE_ARENE')) ?? (maison && `${maison}/.claude/arene`)
  const copie = await $.vcs.detect({ path: await $.session.root() })
  if (!arene || !copie) return undefined
  const racine = copie.mainRoot ?? copie.root
  let depot = await $.fs
    .read(`${racine}/.claude/arene.json`)
    .then(s => String((JSON.parse(s) as { github?: { depot?: string } }).github?.depot ?? ''))
    .catch(() => '')
  if (!depot || depot.includes('<')) {
    depot = /github\.com[:/]([^/]+\/[^/]+?)(?:\.git)?\/?$/.exec(copie.remote ?? '')?.[1] ?? ''
  }
  if (depot) return `${arene}/projets/${depot.replace(/\//g, '_')}`
  // Sans dépôt GitHub, le nom est <dossier>-<somme de contrôle> : on ne le prend que s'il est seul.
  const debut = `${racine.split(/[\\/]/).pop()}-`
  const noms = (await $.fs.list(`${arene}/projets`).catch(() => []))
    .map(f => f.name)
    .filter(nom => nom.startsWith(debut) && /^\d+$/.test(nom.slice(debut.length)))
  return noms.length === 1 ? `${arene}/projets/${noms[0]}` : undefined
}

let derniereLecture = ''
let releveEnCours = false
/** Relit la file, le ticket de chaque agent, et retire les agents qui ne tournent plus. */
async function relever($: EngineInterface) {
  if (releveEnCours) return
  releveEnCours = true
  try {
    const avant = await read($, village)
    const ids = Object.keys(avant.actifs)
    if (ids.length > 0) {
      const vivants = new Set(
        (await $.agent.list()).filter(a => !['completed', 'failed', 'killed'].includes(a.status)).map(a => a.id),
      )
      const partis = ids.filter(id => !vivants.has(id))
      if (partis.length > 0) await update($, village, v => retirer(v, partis))
    }
    const etat = await dossierEtat($)
    if (!etat) return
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
  } finally {
    releveEnCours = false
  }
}

// --- Les agents ---

async function arriver($: EngineInterface, id: string, role: Role, mission: string, consigne: string) {
  await update($, village, v => {
    const connu = v.actifs[id]
    const cle = connu?.cle ?? cleDans(`${mission}\n${consigne}`, v.tickets)
    const actif: Actif = { id, role, mission, action: '', taches: connu?.taches ?? [], ...(cle ? { cle } : {}) }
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
    return next(e)
  })

  on('command.run', { command: 'arene' }, async $ => {
    await sansGener($, () => relever($))
    await $.ui.open({ id: PANNEAU, title: TITRE })
    return { text: 'Village ouvert.' }
  })

  on('agent.spawn', async ($, e, next) => {
    const lance = await next(e)
    const role = roleDe(e.subagentType)
    const id = lance.agentId
    if (role && id) {
      await sansGener($, async () => {
        await arriver($, id, role, e.description, e.prompt)
        void $.ui.open({ id: PANNEAU, title: TITRE }).catch(() => undefined)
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
    await sansGener($, () => update($, village, v => retirer(v, [e.agentId])))
    return rapport
  })

  on('ui.render', { component: 'Pane', requestId: PANNEAU }, async ($, e) => {
    const v: Village = await read($, village)
    const agents = lignesAgents(v)
    const tickets = lignesTickets(v)
    const occupes = agents.reduce((somme, l) => somme + l.actifs.length, 0)
    const bilan = `🟠 ${occupes} en cours · 📜 ${tickets.length} tickets · ✅ ${livres(v)} livrés`

    if (e.surface === 'terminal') {
      const { Box, Text } = $.ui.resolve(e)
      const maison = (l: LigneAgent) => {
        const { nom, lieu, emoji, couleur } = ROLES[l.role]
        const cle = l.actifs.map(a => a.cle ?? '—').join(', ')
        return (
          <Box flexDirection="column" width="50%" paddingX={1} borderStyle={cle ? 'bold' : 'round'} borderColor={cle ? couleur : 'promptBorder'}>
            <Text bold wrap="truncate-end">{emoji} {lieu} · {nom}</Text>
            <Text dimColor={!cle} wrap="truncate-end">{cle ? l.fait : '💤 au repos'}</Text>
            <Text color={couleur} wrap="truncate-end">{cle ? `📜 ${cle}  ${fraction(l)}` : ' '}</Text>
          </Box>
        )
      }
      const [chateau, forge, arbre, arene, marche] = agents.map(maison)
      return (
        <Box flexDirection="column">
          <Text dimColor>{bilan}</Text>
          <Box>{forge}{arbre}</Box>
          <Box justifyContent="center">{chateau}</Box>
          <Box>{arene}{marche}</Box>
          {tickets.map(l => (
            <Text dimColor={!l.actif} wrap="truncate-end">📜 {l.cle} {l.titre} · {l.ou} · {fraction(l)}</Text>
          ))}
        </Box>
      )
    }

    const { Box, Text, Svg, Progress } = $.ui.resolve(e)
    const sprites = await chargerImages($)
    const largeur = e.props.bodyColumns * PX_COLONNE
    const image = (
      <Box position="relative">
        <Svg source={decor(sprites.vallee ?? '')} alt="La vallée du village" />
        <Box position="absolute" top={0} left={0} right={0}>
          <Svg source={vie(v, sprites, largeur)} alt={resume(v)} />
        </Box>
      </Box>
    )
    if (e.props.placement === 'widget') return image

    return (
      <Box flexDirection="column" gap={1}>
        <Text dimColor size="footnote">{bilan}</Text>
        {image}
        {estCompact(largeur) && occupes > 0 && (
          <Box flexDirection="column" gap={1}>
            <Text weight="semibold">Au travail</Text>
            {agents.flatMap(l =>
              l.actifs.map(a => {
                const seul = lignesAgents({ ...v, actifs: { [a.id]: a } }).find(x => x.role === a.role) ?? l
                return (
                  <Box flexDirection="column">
                    <Text color={ROLES[l.role].couleur} weight="semibold">
                      {ROLES[l.role].nom} · {couper(a.cle ? `${a.cle} · ${a.mission}` : a.mission, 60)}
                    </Text>
                    <Text size="footnote">{couper(seul.fait, 90)}</Text>
                    {seul.total > 0 && (
                      <Progress label="Tâches" value={seul.faites} max={seul.total} valueText={fraction(seul)} color={ROLES[l.role].couleur} />
                    )}
                  </Box>
                )
              }),
            )}
          </Box>
        )}
        {estCompact(largeur) && (
          <Box flexDirection="column">
            <Text weight="semibold">Tickets</Text>
            {tickets.length === 0 && <Text dimColor>Aucun ticket en cours.</Text>}
            {tickets.map(l => (
              <Box justifyContent="space-between" gap={1}>
                <Text weight={l.actif ? 'semibold' : 'regular'}>{l.cle} · {couper(l.titre, 40)}</Text>
                <Text dimColor>{l.ou} · {fraction(l)}</Text>
              </Box>
            ))}
          </Box>
        )}
      </Box>
    )
  })
}
