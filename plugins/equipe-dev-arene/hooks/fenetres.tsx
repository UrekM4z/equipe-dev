// Les fenêtres du village et ses éléments cliquables. On y regarde le travail ; pour agir, on parle au Chef dans la conversation.
import type { Elements } from 'claude-code'

import type { Chroniques, Fenetre, Onglet, Profil, Projet, Role, Sources, Trafic, Travaux, Village } from '../types'
import { attentesDe } from './attente'
import { PAR_PAGE, MAX_QUETES, dateCourte, rolesDe, xpDe } from './chroniques'
import { CLAIR, DOUX } from './couleurs'
import { auTravailSvg } from './dessin'
import { pagePrs, pageSuivi, pageTravail, pageVeille } from './pages'
import { bord, panneau, portrait } from './verre'
import type { Verre } from './verre'
import { enRoute, etapes, suiviDe } from './trajets'
import { BADGES, NIVEAU_MAX, PLAFOND_JOUR, badgesDe, jourDe, milliers, niveauDe, titreDe, xpDuJour, xpPour } from './jeu'
import { ROLES, activite, couper, lignesTickets } from './etat'

/** Ce que les quatre surfaces ont en commun. */
export type Outils = Pick<Elements['mobile'], 'Box' | 'Text' | 'Button' | 'Progress' | 'Link'> & { v: Verre }

/** Les seuls gestes du village : changer ce qu'on regarde. */
export type Gestes = { ouvrir: (f: Fenetre | undefined) => Promise<unknown> }

/** Les pages de chaque personnage ; la première s'ouvre par défaut. */
const ONGLETS: Record<Role, [Onglet, string][]> = {
  lead: [['suivi', '👑 Suivi'], ['chroniques', '📖 Chroniques'], ['veille', '🔭 Veille'], ['fiche', '⭐ Fiche']],
  frontend: [['travail', '📋 Travail'], ['fiche', '⭐ Fiche']],
  backend: [['travail', '📋 Travail'], ['fiche', '⭐ Fiche']],
  testeur: [['travail', '📋 Travail'], ['fiche', '⭐ Fiche']],
  reviewer: [['travail', '📋 Travail'], ['prs', '🔎 PR'], ['fiche', '⭐ Fiche']],
}

/** `travail` : l'identifiant d'un agent ou la clé d'un ticket à montrer d'abord. */
export const fenetreDe = (role: Role, travail?: string): Fenetre => ({
  type: 'agent', role, onglet: ONGLETS[role][0]?.[0] ?? 'travail', ...(travail ? { travail } : {}),
})

export type Donnees = { v: Village; travaux: Travaux; projet: Projet; sources: Sources; trafic: Trafic; profil: Profil; chroniques: Chroniques; maintenant: number }

export function fenetre(o: Outils, f: Fenetre, d: Donnees, g: Gestes) {
  return f.type === 'ticket' ? fenetreTicket(o, f, d, g) : fenetreAgent(o, f, d, g)
}

function cadre(o: Outils, titre: string, detail: string, g: Gestes, contenu: unknown, role?: Role) {
  const { Box, Text, Button } = o
  return panneau(o, (
    <Box flexDirection="column" gap={1}>
      <Box justifyContent="space-between" alignItems="center" gap={1}>
        <Box gap={1} flexShrink={1} alignItems="center">
          {portrait(o, role)}
          <Box flexDirection="column" flexShrink={1}>
            <Text color={CLAIR} weight="semibold">{titre}</Text>
            <Text color={DOUX} size="footnote" maxLines={2}>{detail}</Text>
          </Box>
        </Box>
        <Button key="fermer" onPress={() => g.ouvrir(undefined)}>✕</Button>
      </Box>
      {contenu as never}
    </Box>
  ))
}


function fenetreAgent(o: Outils, f: Extract<Fenetre, { type: 'agent' }>, d: Donnees, g: Gestes) {
  const { Box, Button } = o
  const { nom, emoji } = ROLES[f.role]
  const niveau = niveauDe(d.profil.agents[f.role].xp)
  const actifs = Object.values(d.v.actifs).filter(a => a.role === f.role)
  const dernier = actifs[actifs.length - 1]
  const repos = f.role === 'lead' ? 'conversation principale' : 'au repos'
  const detail = `${titreDe(f.role, niveau).titre} · niv. ${niveau} · ${dernier ? couper(activite(dernier), 60) : repos}`
  const pastille = d.projet.veille?.active && !d.projet.pause ? ' 🟢' : ' ⚪'
  const page = () => {
    if (f.onglet === 'suivi') return pageSuivi(o, f, d, g)
    if (f.onglet === 'prs') return pagePrs(o, f, d, g)
    if (f.onglet === 'veille') return pageVeille(o, d.projet)
    if (f.onglet === 'chroniques') return pageChroniques(o, f, d, g)
    if (f.onglet === 'fiche') return pageFiche(o, f.role, d)
    return pageTravail(o, f, d, g)
  }
  return cadre(o, o.v.images ? nom : `${emoji} ${nom}`, detail, g, (
    <Box flexDirection="column" gap={0.5}>
      <Box gap={0.5} flexWrap="wrap">
        {ONGLETS[f.role].map(([onglet, libelle]) => (
          <Button key={`onglet-${onglet}`} variant={f.onglet === onglet ? 'primary' : 'secondary'} onPress={() => g.ouvrir({ ...f, onglet, tout: false, page: 0 })}>
            {onglet === 'veille' ? libelle + pastille : libelle}
          </Button>
        ))}
      </Box>
      <Box flexDirection="column" padding={1} {...bord(o.v.creux, o.v.bordDoux)}>{page()}</Box>
    </Box>
  ), f.role)
}

/** Les quêtes terminées, par pages : en plein écran, une fenêtre trop haute ne défile pas. */
function pageChroniques(o: Outils, f: Extract<Fenetre, { type: 'agent' }>, d: Donnees, g: Gestes) {
  const { Box, Text, Button, v } = o
  const { finies } = d.chroniques
  if (finies.length === 0) {
    return <Text color={DOUX}>Aucune quête terminée pour l’instant. Chaque ticket livré s’inscrira ici, avec sa PR et l’XP gagné.</Text>
  }
  const pages = Math.ceil(finies.length / PAR_PAGE)
  const page = Math.min(f.page ?? 0, pages - 1)
  const total = finies.reduce((somme, q) => somme + xpDe(q), 0)
  const s = finies.length > 1 ? 's' : ''
  const titre = finies.length >= MAX_QUETES ? `Les ${MAX_QUETES} dernières quêtes` : `${finies.length} quête${s} accomplie${s}`
  return (
    <Box flexDirection="column" gap={0.5}>
      <Text color={CLAIR} weight="semibold">{titre}{total > 0 ? ` · ${milliers(total)} XP` : ''}</Text>
      {finies.slice(page * PAR_PAGE, (page + 1) * PAR_PAGE).map(q => {
        const xp = xpDe(q)
        const detail = [q.fin ? dateCourte(q.fin, d.maintenant) : '', q.pr ? `PR #${q.pr}` : '', rolesDe(q).map(r => ROLES[r].nom).join(', ')]
        return (
          <Button key={`quete-${q.cle}`} plain label={`${q.cle} ${q.titre}`} onPress={() => g.ouvrir({ type: 'ticket', cle: q.cle })}>
            <Box key={`quete-ligne-${q.cle}`} flexDirection="column" paddingX={1} paddingY={0.5} {...bord(v.ligne, v.bordDoux)} hover={{ backgroundColor: v.survol }}>
              <Box justifyContent="space-between" gap={1}>
                <Text color={CLAIR} wrap="truncate-end">{q.cle} · {couper(q.titre, 36)}</Text>
                {xp > 0 && <Text color="#fde68a">+{milliers(xp)} XP</Text>}
              </Box>
              <Text color={DOUX} size="footnote" wrap="truncate-end">{detail.filter(Boolean).join(' · ') || 'date inconnue'}</Text>
            </Box>
          </Button>
        )
      })}
      {pages > 1 && (
        <Box justifyContent="space-between" alignItems="center" gap={1}>
          {page > 0 ? <Button key="recentes" onPress={() => g.ouvrir({ ...f, page: page - 1 })}>‹ Plus récentes</Button> : <Text> </Text>}
          <Text color={DOUX} size="footnote">{page + 1} / {pages}</Text>
          {page < pages - 1 ? <Button key="anciennes" onPress={() => g.ouvrir({ ...f, page: page + 1 })}>Plus anciennes ›</Button> : <Text> </Text>}
        </Box>
      )}
    </Box>
  )
}

function pageFiche({ Box, Text, Progress }: Outils, role: Role, d: Donnees) {
  const f = d.profil.agents[role]
  const niveau = niveauDe(f.xp)
  const titre = titreDe(role, niveau)
  const jour = xpDuJour(f, jourDe(d.maintenant))
  const [bas, haut] = [xpPour(niveau), xpPour(niveau + 1)]
  const possibles = badgesDe(role)
  const plusieurs = (x: number) => (x > 1 ? 's' : '')
  const faits = [
    `${f.missions} mission${plusieurs(f.missions)}`, `${f.echecs} échec${plusieurs(f.echecs)}`, `série de ${f.serie}`,
    ...(role === 'testeur' ? [`${f.tests} lancement${plusieurs(f.tests)} de tests`] : []),
    ...(role === 'reviewer' ? [`${f.bloquants} BLOQUANT trouvé${plusieurs(f.bloquants)}`] : []),
  ]
  return (
    <Box flexDirection="column" gap={0.5}>
      <Text color={titre.couleur || CLAIR} weight="semibold">{titre.objet} {titre.complet} · niveau {niveau}</Text>
      {niveau < NIVEAU_MAX
        ? <Progress label={`Vers le niveau ${niveau + 1}`} value={f.xp - bas} max={haut - bas} valueText={`${milliers(f.xp)} / ${milliers(haut)} XP`} color={ROLES[role].couleur} />
        : <Text color={DOUX}>{milliers(f.xp)} XP · niveau maximum</Text>}
      <Text color={DOUX} size="footnote">Aujourd’hui : {jour} / {PLAFOND_JOUR} XP{jour >= PLAFOND_JOUR ? ' · 🌙 repos mérité' : ''}</Text>
      <Text color={DOUX} size="footnote">{faits.join(' · ')}</Text>
      <Text color={CLAIR} weight="semibold">Badges · {f.badges.filter(b => BADGES.some(x => x.id === b)).length}/{possibles.length}</Text>
      {possibles.map(b => {
        const gagne = f.badges.includes(b.id)
        return <Text color={gagne ? '#fde68a' : DOUX} size="footnote">{gagne ? b.emoji : '🔒'} {b.nom}{gagne ? '' : ` · ${b.condition}`}</Text>
      })}
    </Box>
  )
}

function fenetreTicket(o: Outils, f: Extract<Fenetre, { type: 'ticket' }>, d: Donnees, g: Gestes) {
  const { Box, Text, Button, Link } = o
  const { cle } = f
  const ticket = d.v.tickets.find(t => t.cle === cle)
  const ligne = lignesTickets(d.v, enRoute(d.trafic)).find(l => l.id === cle)
  const quete = d.chroniques.finies.find(q => q.cle === cle)
  const pr = ticket?.pr ?? quete?.pr
  const gains = quete ? rolesDe(quete).filter(r => quete.xp[r]).map(r => `${ROLES[r].nom} ${milliers(quete.xp[r] ?? 0)}`) : []
  const chemin = etapes(d.trafic, cle)
  const renvois = d.trafic.parcours[cle]?.renvois ?? 0
  const attend = attentesDe(ticket ? [ticket] : [], [])
  const presents = Object.values(d.v.actifs).filter(a => a.cle === cle)
  const passes = d.projet.passages[cle] ?? {}
  const { site, depot } = d.projet
  const issue = /^GH-(\d+)$/.exec(cle)?.[1]
  const roles = (Object.keys(ROLES) as Role[]).filter(r => r !== 'lead' && (presents.some(a => a.role === r) || passes[r]))
  return cadre(o, `📜 ${cle}${pr ? ` · PR #${pr}` : ''}`, couper(ticket?.titre || ligne?.titre || quete?.titre || '', 90), g, (
    <Box flexDirection="column" gap={1}>
      <Box gap={1}>
        <Text color={CLAIR}>{ligne ? ligne.ou : '✅ terminé'}</Text>
        {ligne?.actif && enAction(o, ligne.couleur)}
      </Box>
      {chemin !== '' && <Text color={DOUX} size="footnote">{chemin}</Text>}
      {quete && gains.length > 0 && <Text color="#fde68a" size="footnote">⭐ {milliers(xpDe(quete))} XP · {gains.join(' · ')}</Text>}
      {renvois > 0 && <Text color="#ff8a80" size="footnote">↩ Renvoyé {renvois} fois</Text>}
      {roles.map(r => {
        const actif = presents.find(a => a.role === r)
        return (
          <Box justifyContent="space-between" gap={1}>
            <Text color={ROLES[r].couleur}>{ROLES[r].nom} · {actif ? couper(activite(actif), 50) : 'a terminé'}</Text>
            <Button key={`voir-travail-${r}`} onPress={() => g.ouvrir(fenetreDe(r, cle))}>📋 Voir son travail</Button>
          </Box>
        )
      })}
      {roles.length === 0 && gains.length === 0 && <Text color={DOUX} size="footnote">Aucun agent n’a encore travaillé sur ce ticket.</Text>}
      {attend.map(a => <Text color="#fde68a" size="footnote">{a.genre === 'plan' ? '✋ Plan à valider' : `❓ ${couper(a.texte, 260)}`}</Text>)}
      {attend.length > 0 && <Text color={DOUX} size="footnote">Réponds au Chef dans la conversation.</Text>}
      <Box gap={2}>
        {site && !issue && ticket ? <Link href={`${site}/browse/${cle}`} label="Voir dans Jira" /> : null}
        {depot && issue ? <Link href={`https://github.com/${depot}/issues/${issue}`} label="Voir l’issue" /> : null}
        {depot && pr ? <Link href={`https://github.com/${depot}/pull/${pr}`} label={`Voir la PR #${pr}`} /> : null}
      </Box>
    </Box>
  ))
}

/** Trois points animés : quelqu'un travaille. Sans images (terminal), en toutes lettres. */
export const enAction = ({ Text, v: { Svg } }: Outils, couleur: string) =>
  Svg ? <Svg width={24} height={12} source={auTravailSvg(couleur)} alt="au travail" /> : <Text color={DOUX}>· au travail…</Text>

/** Panneau étroit : le détail des agents au travail, trop long pour les étiquettes de la carte. */
export function auTravail(o: Outils, v: Village) {
  const { Box, Text } = o
  return (
    <Box flexDirection="column" gap={1}>
      <Text weight="semibold">Au travail</Text>
      {Object.values(v.actifs).map(a => {
        const { nom, couleur } = ROLES[a.role]
        return (
          <Box flexDirection="column">
            <Box gap={1}>
              <Text color={couleur} weight="semibold">{nom} · {couper(a.cle ? `${a.cle} · ${a.mission}` : a.mission, 60)}</Text>
              {enAction(o, couleur)}
            </Box>
            <Text size="footnote">{couper(activite(a), 90)}</Text>
          </Box>
        )
      })}
    </Box>
  )
}

/** La liste des tickets, chaque ligne ouvre sa fiche. */
export function listeTickets(o: Outils, v: Village, trafic: Trafic, g: Gestes, max: number) {
  const { Box, Text, Button } = o
  const lignes = lignesTickets(v, enRoute(trafic))
  const suivi = suiviDe(trafic, v.tickets)
  return panneau(o, (
    <Box flexDirection="column" gap={0.5}>
      <Text color={CLAIR} weight="semibold">Tickets en cours</Text>
      {lignes.length === 0 && <Text color={DOUX}>Aucun ticket en cours. Demande au Chef, dans la conversation, d’en lancer un. Pour voir un exemple : /arene demo</Text>}
      {lignes.slice(0, max).map(l => (
        <Button key={`ticket-${l.id}`} plain label={`${l.cle} ${l.titre}`} onPress={() => g.ouvrir(l.agentId ? fenetreDe(l.role, l.agentId) : { type: 'ticket', cle: l.id })}>
          <Box key={`ligne-${l.id}`} justifyContent="space-between" gap={1} paddingX={1} paddingY={0.5} {...bord(o.v.ligne, o.v.bordDoux)} hover={{ backgroundColor: o.v.survol }}>
            <Text color={l.actif || l.id === suivi ? '#fde68a' : CLAIR} weight={l.actif ? 'semibold' : 'regular'} wrap="truncate-end">{l.id === suivi ? '⭐ ' : ''}{l.cle} · {couper(l.titre, 32)}</Text>
            <Box gap={0.5} flexShrink={0}>
              <Text color={DOUX} wrap="truncate-end">{l.ou}</Text>
              {l.actif && enAction(o, l.couleur)}
            </Box>
          </Box>
        </Button>
      ))}
      {lignes.length > max && <Text color={DOUX} size="footnote">+ {lignes.length - max} de plus</Text>}
    </Box>
  ))
}
