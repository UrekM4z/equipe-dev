// Les fenêtres du village et ses éléments cliquables. Aucun accès au moteur ici : tout passe par `Gestes`.
import type { Elements } from 'claude-code'

import type { Chroniques, Compte, Demande, Fenetre, Fils, Message, Onglet, Profil, Projet, Role, Sources, Tache, Trafic, Village } from '../types'
import { confirmation, demandeEssai, demandeRelecture, demandeValidation, pagePrs, pageQuetes, pageTests } from './choix'
import { PAR_PAGE, MAX_QUETES, dateCourte, rolesDe, xpDe } from './chroniques'
import { CLAIR, DOUX } from './couleurs'
import { GENERAL, cleFil, explication, sujetsDe } from './discussion'
import type { Sujet } from './discussion'
import { dessinFil } from './fil'
import { bord, panneau, portrait } from './verre'
import type { Verre } from './verre'
import { enRoute, etapes, suiviDe } from './trajets'
import { BADGES, NIVEAU_MAX, PLAFOND_JOUR, badgesDe, jourDe, milliers, niveauDe, titreDe, xpDuJour, xpPour } from './jeu'
import { ROLES, avancementDe, couper, etapesDe, fraction, lignesTickets } from './etat'

/** Ce que les quatre surfaces ont en commun. */
export type Outils = Pick<Elements['mobile'], 'Box' | 'Text' | 'Button' | 'Input' | 'Select' | 'Progress' | 'Link'> & { v: Verre }

export type Gestes = {
  ouvrir: (f: Fenetre | undefined) => Promise<unknown>
  ecrire: (texte: string) => void
  envoyer: (role: Role, sujet: Sujet, texte?: string) => Promise<unknown>
  pause: () => Promise<unknown>
  /** Change la fenêtre sans perdre le texte en cours de saisie. */
  changer: (f: Fenetre) => Promise<unknown>
  /** Montre l'action et attend la confirmation. `faire` reçoit la consigne tapée. */
  demander: (f: Fenetre, faire: (consigne: string) => Demande) => Promise<unknown>
  confirmer: (d: Demande) => Promise<unknown>
  relire: () => Promise<unknown>
  /** Met ce ticket en avant (étoile, clé dorée) ; sans clé, revient au choix automatique. */
  suivre: (cle: string | undefined) => Promise<unknown>
  /** Lance l'exemple : deux tickets fictifs traversent le village. */
  exemple: () => Promise<unknown>
}

const PASTILLE: Record<Sujet['statut'], string> = { general: '💬', encours: '🔵', avenir: '🟡', termine: '🟢' }
const ETAT: Record<Sujet['statut'], string> = { general: '', encours: ' · en cours', avenir: ' · à venir', termine: ' · terminé' }

const heure = (ms: number) => {
  const d = new Date(ms)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** Les pages de chaque personnage ; la première s'ouvre par défaut. */
const ONGLETS: Record<Role, [Onglet, string][]> = {
  lead: [['discussion', '💬 Discussion'], ['quetes', '🎟️ Quêtes'], ['chroniques', '📖 Chroniques'], ['veille', '🔭 Veille'], ['projet', '📚 Projet'], ['fiche', '⭐ Fiche']],
  frontend: [['discussion', '💬 Discussion'], ['quetes', '🎟️ Confier'], ['fiche', '⭐ Fiche']],
  backend: [['discussion', '💬 Discussion'], ['quetes', '🎟️ Confier'], ['fiche', '⭐ Fiche']],
  testeur: [['tests', '🧪 Tester'], ['discussion', '💬 Discussion'], ['fiche', '⭐ Fiche']],
  reviewer: [['prs', '🔎 PR'], ['discussion', '💬 Discussion'], ['fiche', '⭐ Fiche']],
}

export const fenetreDe = (role: Role, sujet?: string): Fenetre => ({
  type: 'agent', role, onglet: sujet ? 'discussion' : (ONGLETS[role][0]?.[0] ?? 'discussion'), ...(sujet ? { sujet } : {}),
})

export type Donnees = { v: Village; fils: Fils; projet: Projet; sources: Sources; trafic: Trafic; profil: Profil; chroniques: Chroniques; maintenant: number }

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

const MARQUES: Record<Tache['etat'], string> = { faite: '✅', encours: '▶', afaire: '○' }

function fenetreAgent(o: Outils, f: Extract<Fenetre, { type: 'agent' }>, d: Donnees, g: Gestes) {
  const { Box, Button } = o
  const { nom, emoji } = ROLES[f.role]
  const niveau = niveauDe(d.profil.agents[f.role].xp)
  const actifs = Object.values(d.v.actifs).filter(a => a.role === f.role)
  const dernier = actifs[actifs.length - 1]
  const repos = f.role === 'lead' ? 'conversation principale' : 'au repos'
  const detail = `${titreDe(f.role, niveau).titre} · niv. ${niveau} · ${dernier ? couper(etapesDe(dernier), 60) : repos}`
  const pastille = d.projet.veille?.active && !d.projet.pause ? ' 🟢' : ' ⚪'
  const { demande, ...suite } = f
  const page = () => {
    if (demande) return confirmation(o, { ...f, demande }, g)
    if (f.onglet === 'quetes') return pageQuetes(o, f, d, g)
    if (f.onglet === 'prs') return pagePrs(o, f, d, g)
    if (f.onglet === 'tests') return pageTests(o, f, d, g)
    if (f.onglet === 'veille') return pageVeille(o, d.projet, g)
    if (f.onglet === 'projet') return pageProjet(o, d.projet)
    if (f.onglet === 'chroniques') return pageChroniques(o, f, d, g)
    if (f.onglet === 'fiche') return pageFiche(o, f.role, d)
    return discussion(o, f, d, g)
  }
  return cadre(o, o.v.images ? nom : `${emoji} ${nom}`, detail, g, (
    <Box flexDirection="column" gap={0.5}>
      <Box gap={0.5} flexWrap="wrap">
        {ONGLETS[f.role].map(([onglet, libelle]) => (
          <Button key={`onglet-${onglet}`} variant={f.onglet === onglet ? 'primary' : 'secondary'} onPress={() => g.ouvrir({ ...suite, onglet, coches: [], tout: false, page: 0 })}>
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
          {page > 0 ? <Button key="recentes" onPress={() => g.changer({ ...f, page: page - 1 })}>‹ Plus récentes</Button> : <Text> </Text>}
          <Text color={DOUX} size="footnote">{page + 1} / {pages}</Text>
          {page < pages - 1 ? <Button key="anciennes" onPress={() => g.changer({ ...f, page: page + 1 })}>Plus anciennes ›</Button> : <Text> </Text>}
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

function discussion(o: Outils, f: Extract<Fenetre, { type: 'agent' }>, d: Donnees, g: Gestes) {
  const { Box, Text, Button, Input, Select, Progress } = o
  const sujets = sujetsDe(f.role, d.v, d.projet.passages)
  // Un agent lancé sans ticket peut en recevoir un ensuite : on le retrouve aussi par son identifiant.
  const sujet = f.sujet ? sujets.find(s => s.id === f.sujet || s.agentId === f.sujet) : sujets[0]
  if (!sujet && f.sujet) {
    // Jamais de repli sur un autre sujet : le message partirait au mauvais endroit.
    return (
      <Box flexDirection="column" gap={0.5}>
        {conversation(o, d.fils[cleFil(f.role, f.sujet)] ?? [])}
        <Text color={DOUX}>Cette discussion est terminée.</Text>
        <Button key="autres-sujets" onPress={() => g.ouvrir(fenetreDe(f.role))}>Voir ses tickets</Button>
      </Box>
    )
  }
  if (!sujet) {
    return (
      <Box flexDirection="column" gap={0.5}>
        <Text color={DOUX}>{ROLES[f.role].nom} n’a encore aucun ticket. C’est le Chef qui distribue le travail.</Text>
        <Button key="vers-chef" onPress={() => g.ouvrir(fenetreDe('lead'))}>💬 Parler au Chef</Button>
      </Box>
    )
  }
  const choisir = (id: string) => g.ouvrir({ ...f, sujet: id })
  const actif = sujet.agentId ? d.v.actifs[sujet.agentId] : undefined
  const messages = d.fils[cleFil(f.role, sujet.id)] ?? []
  const compte = actif && avancementDe(actif)
  return (
    <Box flexDirection="column" gap={0.5}>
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
      {actif && compte && (
        <Box flexDirection="column">
          <Progress label={titreCompte(compte)} value={compte.faites} max={compte.total} valueText={fraction(compte)} color={ROLES[f.role].couleur} />
          {actif.taches.slice(0, 4).map(t => (
            <Text color={t.etat === 'encours' ? CLAIR : DOUX} size="footnote">{MARQUES[t.etat]} {couper(t.libelle, 70)}</Text>
          ))}
          {actif.taches.length > 4 && <Text color={DOUX} size="footnote">+ {actif.taches.length - 4} de plus</Text>}
        </Box>
      )}
      {messages.length === 0 && <Text color={DOUX} size="footnote">Aucun message pour l’instant.</Text>}
      {conversation(o, messages)}
      {f.role !== 'lead' && <Text color={DOUX} size="footnote">{explication(f.role, sujet)}</Text>}
      <Box gap={1} alignItems="center">
        <Box flexGrow={1}>
          {/* La clé change après chaque message : le champ suivant est vide. */}
          <Input
            key={`message-${f.role}-${sujet.id}-${messages.filter(m => m.de === 'moi').length}`}
            placeholder={`Écris ${f.role === 'lead' ? 'au' : 'à :'} ${ROLES[f.role].nom}`}
            // Pas de `submitLabel` : l'app en ferait un second bouton Envoyer. Entrée envoie quand même.
            autoFocus
            onInput={g.ecrire}
            onSubmit={texte => g.envoyer(f.role, sujet, texte) as never}
          />
        </Box>
        <Button key="envoyer" variant="primary" onPress={() => g.envoyer(f.role, sujet)}>Envoyer</Button>
      </Box>
    </Box>
  )
}

/** Dans l'app, la discussion défile dans la fenêtre. Ailleurs, c'est le panneau entier qui défile. */
function conversation(o: Outils, messages: readonly Message[]) {
  const { Svg, largeurFil } = o.v
  if (!Svg || !largeurFil || messages.length === 0) return messages.slice(-20).map(m => bulle(o, m))
  const { source, hauteur } = dessinFil(messages, largeurFil)
  // La largeur demandée dépasse exprès : l'app la ramène à la place disponible.
  return <Svg isInteractive source={source} alt={`Discussion, ${messages.length} messages`} width={1200} height={hauteur} />
}

function bulle({ Box, Text, v }: Outils, m: Message) {
  if (m.de === 'info') return <Text color="#fde68a" size="footnote">⚠ {m.texte}</Text>
  const moi = m.de === 'moi'
  return (
    <Box justifyContent={moi ? 'flex-end' : 'flex-start'}>
      <Box flexDirection="column" flexShrink={1} paddingX={1} paddingY={0.5} {...(moi ? bord(v.bleu, v.bordBleu) : bord(v.ligne, v.bordDoux))}>
        <Text color={CLAIR} size="footnote">{m.texte}</Text>
        <Text color={DOUX} size="caption">{moi ? 'Toi · ' : ''}{heure(m.heure)}</Text>
      </Box>
    </Box>
  )
}

function pageVeille({ Box, Text, Button, v }: Outils, p: Projet, g: Gestes) {
  return (
    <Box flexDirection="column" gap={1}>
      <Box justifyContent="space-between" gap={1}>
        <Text color={CLAIR}>{p.pause ? '⏸ Veille en pause' : (p.veille?.resume ?? 'La veille n’a jamais tourné sur ce projet.')}</Text>
        {p.dossier !== '' && <Button key="pause" onPress={() => g.pause()}>{p.pause ? '▶ Reprendre' : '⏸ Pause'}</Button>}
      </Box>
      {!p.veille && <Text color={DOUX} size="footnote">Elle démarre avec /equipe-dev:service, dans la session du Chef.</Text>}
      {p.veille?.sources.map(s => (
        <Box justifyContent="space-between" gap={1} paddingX={1} paddingY={0.5} {...bord(v.ligne, v.bordDoux)}>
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

function fenetreTicket(o: Outils, f: Extract<Fenetre, { type: 'ticket' }>, d: Donnees, g: Gestes) {
  const { Box, Text, Button, Link } = o
  const { cle } = f
  if (f.demande) return cadre(o, `📜 ${cle}`, 'À confirmer', g, confirmation(o, { ...f, demande: f.demande }, g))
  const ticket = d.v.tickets.find(t => t.cle === cle)
  const ligne = lignesTickets(d.v, enRoute(d.trafic)).find(l => l.id === cle)
  const quete = d.chroniques.finies.find(q => q.cle === cle)
  const pr = ticket?.pr ?? quete?.pr
  const gains = quete ? rolesDe(quete).filter(r => quete.xp[r]).map(r => `${ROLES[r].nom} ${milliers(quete.xp[r] ?? 0)}`) : []
  const chemin = etapes(d.trafic, cle)
  const renvois = d.trafic.parcours[cle]?.renvois ?? 0
  const suivi = suiviDe(d.trafic, d.v.tickets) === cle
  const presents = Object.values(d.v.actifs).filter(a => a.cle === cle)
  const passes = d.projet.passages[cle] ?? {}
  const { site, depot } = d.projet
  const issue = /^GH-(\d+)$/.exec(cle)?.[1]
  const roles = (Object.keys(ROLES) as Role[]).filter(r => r !== 'lead' && (presents.some(a => a.role === r) || passes[r]))
  return cadre(o, `📜 ${cle}${pr ? ` · PR #${pr}` : ''}`, couper(ticket?.titre || ligne?.titre || quete?.titre || '', 90), g, (
    <Box flexDirection="column" gap={1}>
      <Text color={CLAIR}>{ligne ? `${ligne.ou} · ${fraction(ligne)}` : '✅ terminé'}</Text>
      {chemin !== '' && <Text color={DOUX} size="footnote">{chemin}</Text>}
      {quete && gains.length > 0 && <Text color="#fde68a" size="footnote">⭐ {milliers(xpDe(quete))} XP · {gains.join(' · ')}</Text>}
      {renvois > 0 && <Text color="#ff8a80" size="footnote">↩ Renvoyé {renvois} fois</Text>}
      {roles.map(r => {
        const actif = presents.find(a => a.role === r)
        return (
          <Box justifyContent="space-between" gap={1}>
            <Text color={ROLES[r].couleur}>{ROLES[r].nom} · {actif ? couper(etapesDe(actif), 50) : 'a terminé'}</Text>
            <Button key={`parler-${r}`} onPress={() => g.ouvrir(fenetreDe(r, cle))}>💬 Parler</Button>
          </Box>
        )
      })}
      {roles.length === 0 && gains.length === 0 && <Text color={DOUX} size="footnote">Aucun agent n’a encore travaillé sur ce ticket.</Text>}
      <Box gap={1} flexWrap="wrap">
        {ticket?.etat === 'a-valider' && <Button key="valider" variant="primary" onPress={() => g.demander(f, () => demandeValidation(cle))}>✓ Valider le plan</Button>}
        {ticket?.pr ? <Button key="relire-pr" onPress={() => g.demander(f, () => demandeRelecture([`#${ticket.pr}`]))}>🔎 Envoyer au Marchand</Button> : null}
        {ticket?.branche ? <Button key="tester" onPress={() => g.demander(f, () => demandeEssai(cle))}>🧪 Tester</Button> : null}
        {ticket && ticket.etat !== 'termine' ? (
          <Button key="suivre" variant={suivi ? 'primary' : 'secondary'} onPress={() => g.suivre(d.trafic.suivi === cle ? undefined : cle)}>
            {suivi ? '⭐ Suivi' : '☆ Suivre'}
          </Button>
        ) : null}
        <Button key="parler-chef" onPress={() => g.ouvrir(fenetreDe('lead', cle))}>💬 En parler au Chef</Button>
      </Box>
      <Box gap={2}>
        {site && !issue && ticket ? <Link href={`${site}/browse/${cle}`} label="Voir dans Jira" /> : null}
        {depot && issue ? <Link href={`https://github.com/${depot}/issues/${issue}`} label="Voir l’issue" /> : null}
        {depot && pr ? <Link href={`https://github.com/${depot}/pull/${pr}`} label={`Voir la PR #${pr}`} /> : null}
      </Box>
    </Box>
  ))
}

const titreCompte = (c: Compte) => (c.estime ? 'Avancement estimé' : 'Tâches')

/** Panneau étroit : le détail des agents au travail, trop long pour les étiquettes de la carte. */
export function auTravail({ Box, Text, Progress }: Outils, v: Village) {
  return (
    <Box flexDirection="column" gap={1}>
      <Text weight="semibold">Au travail</Text>
      {Object.values(v.actifs).map(a => {
        const { nom, couleur } = ROLES[a.role]
        const compte = avancementDe(a)
        return (
          <Box flexDirection="column">
            <Text color={couleur} weight="semibold">{nom} · {couper(a.cle ? `${a.cle} · ${a.mission}` : a.mission, 60)}</Text>
            <Text size="footnote">{couper(etapesDe(a), 90)}</Text>
            <Progress label={titreCompte(compte)} value={compte.faites} max={compte.total} valueText={fraction(compte)} color={couleur} />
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
      {lignes.length === 0 && <Text color={DOUX}>Aucun ticket en cours. Parle au Chef pour lancer une quête.</Text>}
      {lignes.length === 0 && (
        <Box gap={1} flexWrap="wrap">
          <Button key="exemple" variant="primary" onPress={() => g.exemple()}>▶ Voir un exemple</Button>
          <Button key="calme-chef" onPress={() => g.ouvrir(fenetreDe('lead', GENERAL))}>💬 Parler au Chef</Button>
        </Box>
      )}
      {lignes.slice(0, max).map(l => (
        <Button key={`ticket-${l.id}`} plain label={`${l.cle} ${l.titre}`} onPress={() => g.ouvrir(l.agentId ? fenetreDe(l.role, l.agentId) : { type: 'ticket', cle: l.id })}>
          <Box key={`ligne-${l.id}`} justifyContent="space-between" gap={1} paddingX={1} paddingY={0.5} {...bord(o.v.ligne, o.v.bordDoux)} hover={{ backgroundColor: o.v.survol }}>
            <Text color={l.actif || l.id === suivi ? '#fde68a' : CLAIR} weight={l.actif ? 'semibold' : 'regular'} wrap="truncate-end">{l.id === suivi ? '⭐ ' : ''}{l.cle} · {couper(l.titre, 32)}</Text>
            <Text color={DOUX} wrap="truncate-end">{l.ou} · {fraction(l)}</Text>
          </Box>
        </Button>
      ))}
      {lignes.length > max && <Text color={DOUX} size="footnote">+ {lignes.length - max} de plus</Text>}
    </Box>
  ))
}
