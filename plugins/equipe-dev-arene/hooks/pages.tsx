// Les pages des fenêtres, à lire seulement : rien ici n'envoie quoi que ce soit à l'équipe.
import type { Fenetre, Projet, PullRequest, Travail, Verification } from '../types'
import { attentesDe } from './attente'
import type { Attente } from './attente'
import { CLAIR, DOUX } from './couleurs'
import { ROLES, couper } from './etat'
import { enAction } from './fenetres'
import type { Donnees, Gestes, Outils } from './fenetres'
import { blocsDe, dessinFil, heure } from './fil'
import { ilYA } from './projet'
import { prsVisibles } from './sources'
import { etapes } from './trajets'
import { duree, travauxDe } from './travaux'
import { bord } from './verre'

type FenetreAgent = Extract<Fenetre, { type: 'agent' }>
const MAX = 4

// --- Le déroulé du travail ---

const nomDe = (t: Travail) => t.cle ?? couper(t.mission, 24)

export function pageTravail(o: Outils, f: FenetreAgent, d: Donnees, g: Gestes) {
  const { Box, Text, Button } = o
  const tous = travauxDe(f.role, d.v, d.travaux)
  const choisi = tous.find(t => t.id === f.travail || (!!f.travail && t.cle === f.travail)) ?? tous[0]
  if (!choisi) return <Text color={DOUX}>{ROLES[f.role].nom} n’a pas encore travaillé ici. Demande au Chef, dans la conversation, de lui confier un ticket.</Text>
  // Un clic rapide : ce qui tourne, puis les derniers finis.
  const montres = tous.slice(0, MAX).includes(choisi) ? tous.slice(0, MAX) : [...tous.slice(0, MAX - 1), choisi]
  return (
    <Box flexDirection="column" gap={0.5}>
      {tous.length > 1 && (
        <Box gap={0.5} flexWrap="wrap">
          {montres.map(t => (
            <Button key={`travail-${t.id}`} variant={t === choisi ? 'primary' : 'secondary'} onPress={() => g.ouvrir({ ...f, travail: t.id })}>
              {`${t.fin === undefined ? '🔵' : t.rate ? '🔴' : '🟢'} ${nomDe(t)}`}
            </Button>
          ))}
        </Box>
      )}
      {deroule(o, choisi, d, g)}
    </Box>
  )
}

function deroule(o: Outils, t: Travail, d: Donnees, g: Gestes) {
  const { Box, Text, Button } = o
  const { couleur } = ROLES[t.role]
  const enCours = t.fin === undefined
  const depuis = t.debut ? duree((t.fin ?? d.maintenant) - t.debut) : ''
  const quand = enCours
    ? `En cours${depuis ? ` depuis ${depuis}` : ''}`
    : `${t.rate ? 'Arrêté' : 'Terminé'}${t.fin ? ` ${ilYA(Math.max(0, d.maintenant - t.fin))}` : ''}${depuis ? ` · a duré ${depuis}` : ''}`
  const chemin = t.cle ? etapes(d.trafic, t.cle) : ''
  const renvois = t.cle ? (d.trafic.parcours[t.cle]?.renvois ?? 0) : 0
  return (
    <Box flexDirection="column" gap={0.5}>
      <Text color={CLAIR} weight="semibold">{t.cle ? `${t.cle} · ` : ''}{couper(t.mission, 90)}</Text>
      <Box gap={1}>
        <Text color={DOUX} size="footnote">{quand}</Text>
        {enCours && enAction(o, couleur)}
      </Box>
      {chemin !== '' && <Text color={DOUX} size="footnote">{chemin}</Text>}
      {renvois > 0 && <Text color="#ff8a80" size="footnote">↩ Ticket renvoyé {renvois} fois</Text>}
      {fil(o, t, couleur)}
      {t.cle && d.v.tickets.some(x => x.cle === t.cle) && (
        <Box><Button key="voir-ticket" onPress={() => g.ouvrir({ type: 'ticket', cle: t.cle ?? '' })}>📜 Voir le ticket</Button></Box>
      )}
    </Box>
  )
}

/** Dans l'app, le déroulé défile dans la fenêtre. Ailleurs, on montre la fin. */
function fil(o: Outils, t: Travail, couleur: string) {
  const { Box, Text, v } = o
  const blocs = blocsDe(t)
  if (blocs.length === 0) return <Text color={DOUX} size="footnote">{t.fin === undefined ? 'Il vient d’arriver, rien à montrer pour l’instant.' : 'Aucune étape notée.'}</Text>
  if (v.Svg && v.largeurFil) {
    const { source, hauteur } = dessinFil(blocs, v.largeurFil, couleur)
    // La largeur demandée dépasse exprès : l'app la ramène à la place disponible.
    return <v.Svg isInteractive source={source} alt={`Déroulé, ${t.etapes.length} étapes`} width={1200} height={hauteur} />
  }
  return (
    <Box flexDirection="column">
      {blocs.slice(-12).map(b =>
        b.genre === 'rapport' ? (
          <Box flexDirection="column" paddingX={1} paddingY={0.5} {...bord(v.ligne, v.bordDoux)}>
            <Text color={DOUX} size="caption">Compte rendu · {heure(b.heure)}</Text>
            <Text color={CLAIR} size="footnote">{b.texte}</Text>
          </Box>
        ) : (
          <Text color={b.genre === 'encours' ? CLAIR : DOUX} size="footnote">{heure(b.heure)} {b.genre === 'encours' ? '●' : '·'} {b.texte}</Text>
        ),
      )}
    </Box>
  )
}

// --- Le Chef : ce qui attend l'utilisateur ---

const EMOJI: Record<Attente['genre'], string> = { question: '❓', plan: '✋', relecture: '🔎' }
const DIT: Record<Attente['genre'], string> = { question: '', plan: 'Plan à valider', relecture: 'Ta relecture est demandée sur GitHub' }

export function pageSuivi(o: Outils, f: FenetreAgent, d: Donnees, g: Gestes) {
  const { Box, Text, v } = o
  const attentes = attentesDe(d.v.tickets, d.sources.prs.liste)
  const { journal } = d.projet
  return (
    <Box flexDirection="column" gap={0.5}>
      <Text color={CLAIR} weight="semibold">Ce qui t’attend</Text>
      {attentes.length === 0 && <Text color={DOUX}>Rien pour l’instant.</Text>}
      {attentes.slice(0, MAX).map(a => (
        <Box key={`attente-${a.id}`} flexDirection="column" paddingX={1} paddingY={0.5} {...bord(v.ligne, v.bordDoux)}>
          <Text color={CLAIR} wrap="truncate-end">{EMOJI[a.genre]} {a.cle} · {couper(a.titre, 60)}</Text>
          <Text color={DOUX} size="footnote">{couper(a.texte || DIT[a.genre], 260)}</Text>
        </Box>
      ))}
      {attentes.length > MAX && <Text color={DOUX} size="footnote">+ {attentes.length - MAX} de plus : demande la liste au Chef.</Text>}
      {attentes.length > 0 && <Text color={DOUX} size="footnote">Réponds au Chef dans la conversation, par exemple « ok pour {attentes.find(a => a.genre !== 'relecture')?.cle ?? attentes[0]?.cle} ».</Text>}
      {journal.length > 0 && <Text color={CLAIR} weight="semibold">Ce que le Chef a fait</Text>}
      {journal.slice(0, MAX).map(l => <Text color={DOUX} size="footnote">{l.heure} · {couper(l.texte, 160)}</Text>)}
      {travauxDe(f.role, d.v, d.travaux).length > 0 && pageTravail(o, f, d, g)}
    </Box>
  )
}

export function pageVeille({ Box, Text, v }: Outils, p: Projet) {
  return (
    <Box flexDirection="column" gap={0.5}>
      <Text color={CLAIR}>{p.pause ? '⏸ Veille en pause' : (p.veille?.resume ?? 'La veille n’a jamais tourné sur ce projet.')}</Text>
      {!p.veille && <Text color={DOUX} size="footnote">Elle démarre avec /equipe-dev:service, dans la session du Chef.</Text>}
      {p.veille?.sources.map(s => (
        <Box justifyContent="space-between" gap={1} paddingX={1} paddingY={0.5} {...bord(v.ligne, v.bordDoux)}>
          <Text color={CLAIR}>{s.nom} · {s.etat}</Text>
          <Text color={DOUX}>{s.suivis} suivis</Text>
        </Box>
      ))}
      {p.veille?.ligne ? <Text color={DOUX} size="footnote">{couper(p.veille.ligne, 220)}</Text> : null}
      {p.dossier !== '' && <Text color={DOUX} size="footnote">{p.pause ? 'Pour la reprendre : /arene reprendre' : 'Pour l’arrêter un moment : /arene pause'}</Text>}
      <Text color={DOUX} size="footnote">{p.contexte ? `Projet découvert le ${p.contexte.date} · commit ${p.contexte.commit}` : 'Projet pas encore découvert : /equipe-dev:decouvrir'}</Text>
    </Box>
  )
}

// --- Les PR ---

const CI: Record<Verification, string> = { '': '', ok: ' · CI ✅', echec: ' · CI ❌', encours: ' · CI ⏳' }
const detailPr = (p: PullRequest) =>
  `${p.auteur}${p.demandee ? ' · ta relecture est demandée' : ''}${p.brouillon ? ' · brouillon' : ''}${CI[p.ci]}${p.avis === 'APPROVED' ? ' · approuvée' : p.avis === 'CHANGES_REQUESTED' ? ' · changements demandés' : ''}`

export function pagePrs(o: Outils, f: FenetreAgent, d: Donnees, g: Gestes) {
  const { Box, Text, Button, Link, v } = o
  const { visibles, masquees } = prsVisibles(d.sources, d.v.tickets, f.toutes ?? d.projet.autres)
  const { date, enCours, prs } = d.sources
  return (
    <Box flexDirection="column" gap={0.5}>
      <Text color={DOUX} size="footnote">{enCours ? 'Lecture en cours…' : date ? `Lu ${ilYA(Math.max(0, d.maintenant - date))}` : 'Pas encore lu'}</Text>
      {prs.etat !== '' && <Text color="#fde68a" size="footnote">⚠ {prs.etat}</Text>}
      {visibles.length === 0 && !enCours && prs.etat === '' && <Text color={DOUX}>Aucune PR ouverte à montrer.</Text>}
      {visibles.slice(0, f.tout ? 50 : MAX).map(p => (
        <Box key={`pr-${p.n}`} flexDirection="column" paddingX={1} paddingY={0.5} {...(p.demandee ? bord(v.bleu, v.bordBleu) : bord(v.ligne, v.bordDoux))}>
          <Text color={CLAIR} wrap="truncate-end">#{p.n} · {couper(p.titre, 60)}</Text>
          <Text color={DOUX} size="footnote" wrap="truncate-end">{detailPr(p)}</Text>
          {d.projet.depot ? <Link href={`https://github.com/${d.projet.depot}/pull/${p.n}`} label="Ouvrir sur GitHub" /> : null}
        </Box>
      ))}
      {visibles.length > MAX && !f.tout && <Button key="tout-voir" onPress={() => g.ouvrir({ ...f, tout: true })}>{`Afficher les ${visibles.length - MAX} autres`}</Button>}
      {masquees > 0 && (
        <Box justifyContent="space-between" gap={1}>
          <Text color={DOUX} size="footnote">{masquees} PR d’autres personnes masquées</Text>
          <Button key="toutes" onPress={() => g.ouvrir({ ...f, toutes: true })}>Afficher</Button>
        </Box>
      )}
    </Box>
  )
}
