// Les pages où l'on choisit des tickets ou des PR, et la confirmation avant tout envoi.
import type { Demande, Fenetre, PullRequest, Verification } from '../types'
import type { Donnees, Gestes, Outils } from './fenetres'
import { CLAIR, DOUX } from './couleurs'
import { ilYA } from './discussion'
import { ROLES, couper } from './etat'
import { apercu, basculer, essai, occupe, prsVisibles, quete, relecture, validation } from './sources'
import { bord } from './verre'

type FenetreAgent = Extract<Fenetre, { type: 'agent' }>
const MAX = 4

const CI: Record<Verification, string> = { '': '', ok: ' · CI ✅', echec: ' · CI ❌', encours: ' · CI ⏳' }

export function confirmation({ Box, Text, Button, v }: Outils, f: Fenetre & { demande: Demande }, g: Gestes) {
  const { demande, ...sans } = f
  return (
    <Box flexDirection="column" gap={0.5}>
      <Text color={CLAIR} weight="semibold">{demande.titre}</Text>
      <Box paddingX={1} paddingY={0.5} {...bord(v.ligne, v.bordDoux)}><Text color={CLAIR}>{apercu(demande.envoi)}</Text></Box>
      <Text color={DOUX} size="footnote">Envoyé dans la conversation principale, après le tour en cours s’il y en a un.</Text>
      <Box gap={1} justifyContent="flex-end">
        <Button key="annuler" onPress={() => g.changer(sans as Fenetre)}>Annuler</Button>
        <Button key="confirmer" variant="primary" onPress={() => g.confirmer(demande)}>Confirmer</Button>
      </Box>
    </Box>
  )
}

/** Fraîcheur des données, ce qui cloche, et de quoi relire. */
function fraicheur({ Box, Text, Button }: Outils, d: Donnees, etat: string, g: Gestes) {
  const { date, enCours } = d.sources
  const quand = enCours ? 'Lecture en cours…' : date ? `Lu ${ilYA(Math.max(0, d.maintenant - date))}` : 'Pas encore lu'
  return (
    <Box flexDirection="column">
      <Box justifyContent="space-between" gap={1}>
        <Text color={DOUX} size="footnote">{quand}</Text>
        <Button key="relire" onPress={() => g.relire()}>⟳ Actualiser</Button>
      </Box>
      {etat !== '' && <Text color="#fde68a" size="footnote">⚠ {etat}</Text>}
    </Box>
  )
}

function ligne({ Box, Text, Button, v }: Outils, id: string, titre: string, detail: string, coche: boolean, choisir: () => Promise<unknown>) {
  return (
    <Button key={`choix-${id}`} plain label={`${coche ? 'Décocher' : 'Cocher'} ${id}`} onPress={choisir}>
      <Box key={`choix-ligne-${id}`} flexDirection="column" paddingX={1} paddingY={0.5} {...(coche ? bord(v.bleu, v.bordBleu) : bord(v.ligne, v.bordDoux))} hover={{ backgroundColor: v.survol }}>
        <Text color={CLAIR} wrap="truncate-end">{coche ? '☑' : '☐'} {id} · {couper(titre, 60)}</Text>
        <Text color={DOUX} size="footnote" wrap="truncate-end">{detail}</Text>
      </Box>
    </Button>
  )
}

const reste = ({ Button }: Outils, f: FenetreAgent, total: number, g: Gestes) =>
  total > MAX && !f.tout ? <Button key="tout-voir" onPress={() => g.changer({ ...f, tout: true })}>{`Afficher les ${total - MAX} autres`}</Button> : null
const combien = (f: FenetreAgent) => (f.tout ? 50 : MAX)

/** Choisir des tickets à confier à l'équipe, ou à un seul agent. */
export function pageQuetes(o: Outils, f: FenetreAgent, d: Donnees, g: Gestes) {
  const { Box, Text, Button, Input } = o
  const actifs = Object.values(d.v.actifs)
  const tous = d.sources.tickets.liste.map(t => ({ ...t, raison: occupe(t.cle, d.v.tickets, actifs) }))
  const libres = tous.filter(t => !t.raison)
  // Un ticket coché puis lancé ailleurs ne doit pas repartir.
  const coches = (f.coches ?? []).filter(c => libres.some(t => t.cle === c))
  const plans = f.role === 'lead' ? d.v.tickets.filter(t => t.etat === 'a-valider') : []
  const qui = f.role === 'lead' ? 'à l’équipe' : `au ${ROLES[f.role].nom} seul`
  return (
    <Box flexDirection="column" gap={0.5}>
      {plans.length > 0 && <Text color={CLAIR} weight="semibold">Plans à valider</Text>}
      {plans.map(t => (
        <Box justifyContent="space-between" gap={1}>
          <Text color={CLAIR} wrap="truncate-end">✋ {t.cle} · {couper(t.titre, 40)}</Text>
          <Button key={`valider-${t.cle}`} onPress={() => g.demander(f, () => demandeValidation(t.cle))}>✓ Valider</Button>
        </Box>
      ))}
      <Text color={CLAIR} weight="semibold">Tickets à confier {qui}</Text>
      {fraicheur(o, d, d.sources.tickets.etat, g)}
      {tous.length === 0 && !d.sources.enCours && d.sources.tickets.etat === '' && <Text color={DOUX}>Aucun ticket ouvert.</Text>}
      {libres.slice(0, combien(f)).map(t =>
        ligne(o, t.cle, t.titre, [t.type, t.statut].filter(Boolean).join(' · ') || ' ', coches.includes(t.cle), () =>
          g.changer({ ...f, coches: basculer(coches, t.cle) }),
        ),
      )}
      {reste(o, f, libres.length, g)}
      {tous.filter(t => t.raison).slice(0, MAX).map(t => (
        <Text color={DOUX} size="footnote" wrap="truncate-end">{t.cle} · {couper(t.titre, 36)} : {t.raison}</Text>
      ))}
      {libres.length > 0 && (
        <Input key={`consigne-${f.role}`} placeholder="Consigne (facultatif)" onInput={g.ecrire} onSubmit={texte => {
          g.ecrire(texte)
          return lancer() as never
        }} />
      )}
      {libres.length > 0 && (
        <Box justifyContent="flex-end">
          <Button key="lancer-quete" variant="primary" onPress={() => lancer()}>{coches.length ? `Lancer la quête (${coches.length})` : 'Coche un ticket'}</Button>
        </Box>
      )}
    </Box>
  )
  function lancer() {
    if (coches.length === 0) return Promise.resolve()
    return g.demander(f, consigne => ({ titre: `Confier ${coches.join(', ')} ${qui} ?`, envoi: quete(f.role, coches, consigne) }))
  }
}

export const demandeValidation = (cle: string): Demande => ({ titre: `Valider le plan de ${cle} ?`, envoi: validation(cle), fil: `lead|${cle}` })
export const demandeRelecture = (prs: readonly string[], securite = false): Demande => ({
  titre: `Faire relire ${prs.join(', ')} par le Marchand ?`, envoi: relecture(prs, securite),
})
export const demandeEssai = (cible: string): Demande => ({
  titre: cible === 'tout' ? 'Lancer toute la suite de tests ?' : `Faire tester ${cible} par l’Aventurier ?`, envoi: essai(cible),
})

const detailPr = (p: PullRequest) =>
  `${p.auteur}${p.demandee ? ' · ta relecture est demandée' : ''}${p.brouillon ? ' · brouillon' : ''}${CI[p.ci]}${p.avis === 'APPROVED' ? ' · approuvée' : p.avis === 'CHANGES_REQUESTED' ? ' · changements demandés' : ''}`

function masquees({ Box, Text, Button }: Outils, f: FenetreAgent, n: number, g: Gestes) {
  if (n === 0) return null
  return (
    <Box justifyContent="space-between" gap={1}>
      <Text color={DOUX} size="footnote">{n} PR d’autres personnes masquées</Text>
      <Button key="toutes" onPress={() => g.changer({ ...f, toutes: true })}>Afficher</Button>
    </Box>
  )
}

/** Choisir des PR à faire relire. */
export function pagePrs(o: Outils, f: FenetreAgent, d: Donnees, g: Gestes) {
  const { Box, Text, Button } = o
  const { visibles, masquees: n } = prsVisibles(d.sources, d.v.tickets, f.toutes ?? d.projet.autres)
  const coches = (f.coches ?? []).filter(c => visibles.some(p => `#${p.n}` === c))
  return (
    <Box flexDirection="column" gap={0.5}>
      <Text color={CLAIR} weight="semibold">PR à inspecter</Text>
      {fraicheur(o, d, d.sources.prs.etat, g)}
      {visibles.length === 0 && !d.sources.enCours && d.sources.prs.etat === '' && <Text color={DOUX}>Aucune PR ouverte à montrer.</Text>}
      {visibles.slice(0, combien(f)).map(p =>
        ligne(o, `#${p.n}`, p.titre, detailPr(p), coches.includes(`#${p.n}`), () => g.changer({ ...f, coches: basculer(coches, `#${p.n}`) })),
      )}
      {reste(o, f, visibles.length, g)}
      {masquees(o, f, n, g)}
      {visibles.length > 0 && (
        <Box gap={1} justifyContent="space-between" flexWrap="wrap">
          <Button key="securite" onPress={() => g.changer({ ...f, securite: !f.securite })}>{f.securite ? '☑ Sécurité et bugs seulement' : '☐ Sécurité et bugs seulement'}</Button>
          <Button key="lancer-review" variant="primary" onPress={() => (coches.length ? g.demander(f, () => demandeRelecture(coches, f.securite)) : Promise.resolve())}>
            {coches.length ? `Faire relire (${coches.length})` : 'Coche une PR'}
          </Button>
        </Box>
      )}
      <Text color={DOUX} size="footnote">Le rapport arrive dans la conversation. Rien n’est publié sur GitHub.</Text>
    </Box>
  )
}

/** Tester un ticket de la file, une PR, ou toute la suite. */
export function pageTests(o: Outils, f: FenetreAgent, d: Donnees, g: Gestes) {
  const { Box, Text, Button } = o
  const { visibles, masquees: n } = prsVisibles(d.sources, d.v.tickets, f.toutes ?? d.projet.autres)
  // Un ticket sans branche n'a pas encore de code à tester.
  const cibles = [
    ...d.v.tickets.filter(t => t.branche && t.etat !== 'termine').map(t => ({ id: t.cle, titre: t.titre })),
    ...visibles.map(p => ({ id: `#${p.n}`, titre: p.titre })),
  ]
  return (
    <Box flexDirection="column" gap={0.5}>
      <Box justifyContent="space-between" gap={1}>
        <Text color={CLAIR} weight="semibold">À tester</Text>
        <Button key="tester-tout" onPress={() => g.demander(f, () => demandeEssai('tout'))}>🧪 Toute la suite</Button>
      </Box>
      {fraicheur(o, d, d.sources.prs.etat, g)}
      {cibles.slice(0, combien(f)).map(c => (
        <Box justifyContent="space-between" gap={1}>
          <Text color={CLAIR} wrap="truncate-end">{c.id} · {couper(c.titre, 44)}</Text>
          <Button key={`tester-${c.id}`} onPress={() => g.demander(f, () => demandeEssai(c.id))}>Tester</Button>
        </Box>
      ))}
      {reste(o, f, cibles.length, g)}
      {masquees(o, f, n, g)}
    </Box>
  )
}

