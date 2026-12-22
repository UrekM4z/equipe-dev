// Les fenêtres du village et ses éléments cliquables. Aucun accès au moteur ici : tout passe par `Gestes`.
import type { Elements } from 'claude-code'

import type { Fenetre, Fils, Message, Onglet, Projet, Role, Tache, Village } from '../types'
import { GENERAL, cleFil, explication, sujetsDe } from './discussion'
import type { Sujet } from './discussion'
import { ROLES, compter, couper, etapesDe, fraction, lignesTickets } from './etat'

/** Ce que les quatre surfaces ont en commun. */
export type Outils = Pick<Elements['mobile'], 'Box' | 'Text' | 'Button' | 'Input' | 'Select' | 'Progress'>

export type Gestes = {
  ouvrir: (f: Fenetre | undefined) => Promise<unknown>
  ecrire: (texte: string) => void
  envoyer: (role: Role, sujet: Sujet, texte?: string) => Promise<unknown>
  pause: () => Promise<unknown>
}

const FOND = '#131d34'
const LIGNE = '#22304f'
const BORD = '#5b6f96'
const CLAIR = '#eef4ff'
const DOUX = '#b4c3de'
const PASTILLE: Record<Sujet['statut'], string> = { general: '💬', encours: '🔵', avenir: '🟡', termine: '🟢' }
const ETAT: Record<Sujet['statut'], string> = { general: '', encours: ' · en cours', avenir: ' · à venir', termine: ' · terminé' }

const heure = (ms: number) => {
  const d = new Date(ms)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export const fenetreDe = (role: Role, sujet?: string): Fenetre => ({
  type: 'agent', role, onglet: 'discussion', ...(sujet ? { sujet } : {}),
})

type Donnees = { v: Village; fils: Fils; projet: Projet }

/** `surCarte` : la fenêtre cache une partie de la carte, elle porte alors de quoi aller chez chaque personnage. */
export function fenetre(o: Outils, f: Fenetre, d: Donnees, g: Gestes, surCarte = false) {
  const contenu = f.type === 'ticket' ? fenetreTicket(o, f.cle, d, g) : fenetreAgent(o, f, d, g)
  if (!surCarte) return contenu
  const { Box, Button } = o
  return (
    <Box flexDirection="column" gap={0.5} width="100%">
      <Box gap={0.5} flexWrap="wrap" padding={0.5} borderStyle="round" borderColor={BORD} backgroundColor={FOND}>
        {(Object.keys(ROLES) as Role[]).map(r => (
          <Button key={`aller-${r}`} variant={f.type === 'agent' && f.role === r ? 'primary' : 'secondary'} onPress={() => g.ouvrir(fenetreDe(r))}>
            {`${ROLES[r].emoji} ${ROLES[r].nom}`}
          </Button>
        ))}
      </Box>
      {contenu}
    </Box>
  )
}

function cadre({ Box, Text, Button }: Outils, titre: string, detail: string, g: Gestes, contenu: unknown) {
  return (
    <Box flexDirection="column" gap={1} padding={1} width="100%" borderStyle="round" borderColor={BORD} backgroundColor={FOND}>
      <Box justifyContent="space-between" gap={1}>
        <Box flexDirection="column" flexShrink={1}>
          <Text color={CLAIR} weight="semibold">{titre}</Text>
          <Text color={DOUX} size="footnote">{detail}</Text>
        </Box>
        <Button key="fermer" onPress={() => g.ouvrir(undefined)}>✕</Button>
      </Box>
      {contenu as never}
    </Box>
  )
}

const MARQUES: Record<Tache['etat'], string> = { faite: '✅', encours: '▶', afaire: '○' }

function fenetreAgent(o: Outils, f: Extract<Fenetre, { type: 'agent' }>, d: Donnees, g: Gestes) {
  const { Box, Button } = o
  const { nom, lieu, emoji } = ROLES[f.role]
  const actifs = Object.values(d.v.actifs).filter(a => a.role === f.role)
  const dernier = actifs[actifs.length - 1]
  const repos = f.role === 'lead' ? 'conversation principale' : 'au repos'
  const detail = `${lieu} · ${dernier ? couper(etapesDe(dernier), 60) : repos}`
  const onglets: [Onglet, string][] = [
    ['discussion', '💬 Discussion'],
    ['veille', `🔭 Veille ${d.projet.veille?.active && !d.projet.pause ? '🟢' : '⚪'}`],
    ['projet', '📚 Projet'],
  ]
  return cadre(o, `${emoji} ${nom}`, detail, g, (
    <Box flexDirection="column" gap={1}>
      {f.role === 'lead' && (
        <Box gap={1} flexWrap="wrap">
          {onglets.map(([onglet, libelle]) => (
            <Button key={`onglet-${onglet}`} variant={f.onglet === onglet ? 'primary' : 'secondary'} onPress={() => g.ouvrir({ ...f, onglet })}>
              {libelle}
            </Button>
          ))}
        </Box>
      )}
      {f.role === 'lead' && f.onglet === 'veille'
        ? pageVeille(o, d.projet, g)
        : f.role === 'lead' && f.onglet === 'projet'
          ? pageProjet(o, d.projet)
          : discussion(o, f, d, g)}
    </Box>
  ))
}

function discussion({ Box, Text, Button, Input, Select, Progress }: Outils, f: Extract<Fenetre, { type: 'agent' }>, d: Donnees, g: Gestes) {
  const sujets = sujetsDe(f.role, d.v, d.projet.passages)
  // Un agent lancé sans ticket peut en recevoir un ensuite : on le retrouve aussi par son identifiant.
  const sujet = f.sujet ? sujets.find(s => s.id === f.sujet || s.agentId === f.sujet) : sujets[0]
  if (!sujet && f.sujet) {
    // Jamais de repli sur un autre sujet : le message partirait au mauvais endroit.
    return (
      <Box flexDirection="column" gap={1}>
        {(d.fils[cleFil(f.role, f.sujet)] ?? []).slice(-6).map(m => bulle({ Box, Text }, m))}
        <Text color={DOUX}>Cette discussion est terminée.</Text>
        <Button key="autres-sujets" onPress={() => g.ouvrir(fenetreDe(f.role))}>Voir ses tickets</Button>
      </Box>
    )
  }
  if (!sujet) {
    return (
      <Box flexDirection="column" gap={1}>
        <Text color={DOUX}>{ROLES[f.role].nom} n’a encore aucun ticket. C’est le Chef qui distribue le travail.</Text>
        <Button key="vers-chef" onPress={() => g.ouvrir(fenetreDe('lead'))}>💬 Parler au Chef</Button>
      </Box>
    )
  }
  const choisir = (id: string) => g.ouvrir({ ...f, sujet: id })
  const actif = sujet.agentId ? d.v.actifs[sujet.agentId] : undefined
  const messages = d.fils[cleFil(f.role, sujet.id)] ?? []
  const compte = actif && compter(actif.taches)
  return (
    <Box flexDirection="column" gap={1}>
      {f.role === 'lead' && sujets.length > 1 && (
        <Select
          key="sujet" label="Sujet" value={sujet.id} onSelect={id => void choisir(id)}
          options={sujets.map(s => ({ value: s.id, label: `${PASTILLE[s.statut]} ${s.libelle}` }))}
        />
      )}
      {f.role !== 'lead' && (
        <Box gap={1} flexWrap="wrap">
          {sujets.map(s => (
            <Button key={`sujet-${s.id}`} variant={s.id === sujet.id ? 'primary' : 'secondary'} onPress={() => choisir(s.id)}>
              {`${PASTILLE[s.statut]} ${s.libelle}${ETAT[s.statut]}`}
            </Button>
          ))}
        </Box>
      )}
      {actif && compte && compte.total > 0 && (
        <Box flexDirection="column">
          <Progress label="Tâches" value={compte.faites} max={compte.total} valueText={fraction(compte)} color={ROLES[f.role].couleur} />
          {actif.taches.slice(0, 6).map(t => (
            <Text color={t.etat === 'encours' ? CLAIR : DOUX} size="footnote">{MARQUES[t.etat]} {couper(t.libelle, 70)}</Text>
          ))}
          {actif.taches.length > 6 && <Text color={DOUX} size="footnote">+ {actif.taches.length - 6} de plus</Text>}
        </Box>
      )}
      {messages.length === 0 && <Text color={DOUX} size="footnote">Aucun message pour l’instant.</Text>}
      {messages.slice(-6).map(m => bulle({ Box, Text }, m))}
      <Text color={DOUX} size="footnote">{explication(f.role, sujet)}</Text>
      <Box gap={1} alignItems="flex-end">
        <Box flexGrow={1}>
          {/* La clé change après chaque message : le champ suivant est vide. */}
          <Input
            key={`message-${f.role}-${sujet.id}-${messages.filter(m => m.de === 'moi').length}`}
            placeholder={`Écris ${f.role === 'lead' ? 'au' : 'à :'} ${ROLES[f.role].nom}`}
            submitLabel="envoyer" autoFocus
            onInput={g.ecrire}
            onSubmit={texte => g.envoyer(f.role, sujet, texte) as never}
          />
        </Box>
        <Button key="envoyer" variant="primary" onPress={() => g.envoyer(f.role, sujet)}>Envoyer</Button>
      </Box>
    </Box>
  )
}

function bulle({ Box, Text }: Pick<Outils, 'Box' | 'Text'>, m: Message) {
  if (m.de === 'info') return <Text color="#fde68a" size="footnote">⚠ {m.texte}</Text>
  const moi = m.de === 'moi'
  return (
    <Box justifyContent={moi ? 'flex-end' : 'flex-start'}>
      <Box flexDirection="column" flexShrink={1} paddingX={1} backgroundColor={moi ? '#2f5fa0' : LIGNE}>
        <Text color={CLAIR}>{m.texte.length > 600 ? `${m.texte.slice(0, 600)}…` : m.texte}</Text>
        <Text color={DOUX} size="caption">{moi ? 'Toi · ' : ''}{heure(m.heure)}</Text>
      </Box>
    </Box>
  )
}

function pageVeille({ Box, Text, Button }: Outils, p: Projet, g: Gestes) {
  return (
    <Box flexDirection="column" gap={1}>
      <Box justifyContent="space-between" gap={1}>
        <Text color={CLAIR}>{p.pause ? '⏸ Veille en pause' : (p.veille?.resume ?? 'La veille n’a jamais tourné sur ce projet.')}</Text>
        {p.dossier !== '' && <Button key="pause" onPress={() => g.pause()}>{p.pause ? '▶ Reprendre' : '⏸ Pause'}</Button>}
      </Box>
      {!p.veille && <Text color={DOUX} size="footnote">Elle démarre avec /equipe-dev:service, dans la session du Chef.</Text>}
      {p.veille?.sources.map(s => (
        <Box justifyContent="space-between" gap={1} paddingX={1} backgroundColor={LIGNE}>
          <Text color={CLAIR}>{s.nom} · {s.etat}</Text>
          <Text color={DOUX}>{s.suivis} suivis</Text>
        </Box>
      ))}
      {p.veille?.ligne ? <Text color={DOUX} size="footnote">{couper(p.veille.ligne, 220)}</Text> : null}
      {p.veille && p.veille.calmes > 0 ? <Text color={DOUX} size="footnote">{p.veille.calmes} passages sans nouveauté · 0 token</Text> : null}
      {p.journal.length > 0 && <Text color={CLAIR} weight="semibold">Ce que le Chef en a fait</Text>}
      {p.journal.map(l => <Text color={DOUX} size="footnote">{l.heure} · {couper(l.texte, 200)}</Text>)}
    </Box>
  )
}

function pageProjet({ Box, Text }: Outils, p: Projet) {
  if (!p.contexte) {
    return <Text color={DOUX}>Projet pas encore découvert. Demande-le au Chef avec /equipe-dev:decouvrir.</Text>
  }
  return (
    <Box flexDirection="column">
      <Text color={CLAIR}>Découvert le {p.contexte.date} · commit {p.contexte.commit}</Text>
      <Text color={DOUX} size="footnote">Fichiers suivis, qui déclenchent une nouvelle découverte :</Text>
      {p.contexte.fichiers.slice(0, 10).map(x => <Text color={DOUX} size="footnote">· {x}</Text>)}
    </Box>
  )
}

function fenetreTicket(o: Outils, cle: string, d: Donnees, g: Gestes) {
  const { Box, Text, Button } = o
  const ticket = d.v.tickets.find(t => t.cle === cle)
  const ligne = lignesTickets(d.v).find(l => l.id === cle)
  const presents = Object.values(d.v.actifs).filter(a => a.cle === cle)
  const passes = d.projet.passages[cle] ?? {}
  const roles = (Object.keys(ROLES) as Role[]).filter(r => r !== 'lead' && (presents.some(a => a.role === r) || passes[r]))
  return cadre(o, `📜 ${cle}${ticket?.pr ? ` · PR #${ticket.pr}` : ''}`, couper(ticket?.titre || ligne?.titre || '', 90), g, (
    <Box flexDirection="column" gap={1}>
      <Text color={CLAIR}>{ligne ? `${ligne.ou} · ${fraction(ligne)}` : '✅ terminé'}</Text>
      {roles.map(r => {
        const actif = presents.find(a => a.role === r)
        return (
          <Box justifyContent="space-between" gap={1}>
            <Text color={ROLES[r].couleur}>{ROLES[r].nom} · {actif ? couper(etapesDe(actif), 50) : 'a terminé'}</Text>
            <Button key={`parler-${r}`} onPress={() => g.ouvrir(fenetreDe(r, cle))}>💬 Parler</Button>
          </Box>
        )
      })}
      {roles.length === 0 && <Text color={DOUX} size="footnote">Aucun agent n’a encore travaillé sur ce ticket.</Text>}
      <Button key="parler-chef" onPress={() => g.ouvrir(fenetreDe('lead', cle))}>💬 En parler au Chef</Button>
    </Box>
  ))
}

/** Panneau étroit : le détail des agents au travail, trop long pour les étiquettes de la carte. */
export function auTravail({ Box, Text, Progress }: Outils, v: Village) {
  return (
    <Box flexDirection="column" gap={1}>
      <Text weight="semibold">Au travail</Text>
      {Object.values(v.actifs).map(a => {
        const { nom, couleur } = ROLES[a.role]
        const compte = compter(a.taches)
        return (
          <Box flexDirection="column">
            <Text color={couleur} weight="semibold">{nom} · {couper(a.cle ? `${a.cle} · ${a.mission}` : a.mission, 60)}</Text>
            <Text size="footnote">{couper(etapesDe(a), 90)}</Text>
            {compte.total > 0 && <Progress label="Tâches" value={compte.faites} max={compte.total} valueText={fraction(compte)} color={couleur} />}
          </Box>
        )
      })}
    </Box>
  )
}

/** La liste des tickets, chaque ligne ouvre sa fiche. */
export function listeTickets({ Box, Text, Button }: Outils, v: Village, g: Gestes, max: number) {
  const lignes = lignesTickets(v)
  return (
    <Box flexDirection="column" gap={0.5} padding={1} width="100%" borderStyle="round" borderColor={BORD} backgroundColor={FOND}>
      <Text color={CLAIR} weight="semibold">Tickets en cours</Text>
      {lignes.length === 0 && <Text color={DOUX}>Aucun ticket en cours. Parle au Chef pour lancer une quête.</Text>}
      {lignes.length === 0 && (
        <Button key="calme-chef" onPress={() => g.ouvrir(fenetreDe('lead', GENERAL))}>💬 Parler au Chef</Button>
      )}
      {lignes.slice(0, max).map(l => (
        <Button key={`ticket-${l.id}`} plain label={`${l.cle} ${l.titre}`} onPress={() => g.ouvrir(l.agentId ? fenetreDe(l.role, l.agentId) : { type: 'ticket', cle: l.id })}>
          <Box key={`ligne-${l.id}`} justifyContent="space-between" gap={1} paddingX={1} backgroundColor={LIGNE} hover={{ backgroundColor: '#35507f' }}>
            <Text color={l.actif ? '#fde68a' : CLAIR} weight={l.actif ? 'semibold' : 'regular'} wrap="truncate-end">{l.cle} · {couper(l.titre, 32)}</Text>
            <Text color={DOUX} wrap="truncate-end">{l.ou} · {fraction(l)}</Text>
          </Box>
        </Button>
      ))}
      {lignes.length > max && <Text color={DOUX} size="footnote">+ {lignes.length - max} de plus</Text>}
    </Box>
  )
}
