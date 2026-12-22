// La carte du ticket suivi, sous la vallée : une ligne de chemin de fer avec une gare par étape, et la légende des rails.
import type { Trafic, Village } from '../types'
import { CLAIR, DOUX } from './couleurs'
import { MAX_SVG, large, n, xml } from './dessin'
import { ROLES, couper, etapesDe, fraction } from './etat'
import type { Outils } from './fenetres'
import { etapes, statut, suiviDe } from './trajets'
import type { Gare, Statut } from './trajets'
import { panneau } from './verre'
import { OR, ROUGE } from './voies'

const HAUT = 116
const Y = 50
const VERT = '#34d399'

/** Le tronçon entre deux gares : deux rails sur des traverses. Plein = fait, pointillé = à venir, rouge = renvoi. */
function troncon(x1: number, x2: number, etat: Statut['voies'][number]): string {
  let s = ''
  for (let x = x1 + 5; x < x2 - 2; x += 11) s += `<path d="M${n(x)} ${Y - 7}V${Y + 7}" stroke="#7a5a3c" stroke-width="3.4" stroke-opacity=".75"/>`
  const rails = (couleur: string, plus = '') =>
    [-4, 4].map(d => `<path d="M${n(x1)} ${Y + d}H${n(x2)}" stroke="${couleur}" stroke-width="2.4" ${plus}/>`).join('')
  s += rails('#66738c')
  if (etat === 'fait') s += rails(OR)
  if (etat === 'avenir') s += rails(OR, 'stroke-dasharray="5 7" stroke-opacity=".7"')
  if (etat === 'aller') s += rails(OR, 'class="f" stroke-dasharray="8 6"')
  if (etat === 'retour') s += rails(ROUGE, 'class="f r" stroke-dasharray="8 6"')
  return s
}

function gare(g: Gare, x: number): string {
  const ici = g.etat === 'ici'
  const r = ici ? 19 : 15
  const tour = 2 * Math.PI * r
  const part = g.total > 0 ? g.faites / g.total : 0
  const bord = g.etat === 'fait' ? OR : g.etat === 'refaire' ? ROUGE : ici ? '#fff' : '#8a98b3'
  return (
    (ici ? `<circle class="h" cx="${n(x)}" cy="${Y}" r="27" fill="${g.couleur}" fill-opacity=".35"/>` : '') +
    `<circle cx="${n(x)}" cy="${Y}" r="${r}" fill="#131d34" stroke="${bord}" stroke-opacity="${ici ? 0.35 : 1}" stroke-width="${ici ? 4 : 2}" ${g.etat === 'avenir' ? 'stroke-dasharray="4 4"' : ''}/>` +
    (ici && part > 0
      ? `<circle cx="${n(x)}" cy="${Y}" r="${r}" fill="none" stroke="${g.couleur}" stroke-width="4" stroke-dasharray="${n(tour * part)} ${n(tour)}" transform="rotate(-90 ${n(x)} ${Y})"/>`
      : '') +
    `<text x="${n(x)}" y="${Y + 5.5}" font-size="${ici ? 17 : 14}" text-anchor="middle" ${g.etat === 'avenir' ? 'opacity=".55"' : ''}>${g.emoji}</text>` +
    (g.etat === 'fait'
      ? `<circle cx="${n(x + 12)}" cy="${Y - 12}" r="7" fill="${VERT}"/><path d="M${n(x + 8.8)} ${Y - 12}l2.4 2.6 4.2-4.8" fill="none" stroke="#052e1f" stroke-width="1.8" stroke-linecap="round"/>`
      : '')
  )
}

/** Le schéma, dessiné à la largeur exacte de sa carte pour que le texte garde sa taille. */
export function schema(s: Statut, largeur: number, wagon: string | undefined): string {
  const w = Math.max(300, Math.round(largeur))
  const pas = w / s.gares.length
  const xs = s.gares.map((_, i) => pas * (i + 0.5))
  const taille = Math.min(12.5, Math.max(10, pas / 8.2))
  const police = (texte: string, max: number) => Math.min(max, (max * (pas - 6)) / Math.max(1, large(texte, max)))
  const voies = s.voies.map((etat, i) => troncon((xs[i] ?? 0) + 14, (xs[i + 1] ?? 0) - 14, etat)).join('')
  const roulant = s.voies.findIndex(v => v === 'aller' || v === 'retour')
  // Case 2 de la bande : le wagonnet vu de côté, roulant vers la droite ; case 10, vers la gauche.
  const pose = roulant >= 0 && wagon ? { x: ((xs[roulant] ?? 0) + (xs[roulant + 1] ?? 0)) / 2, sens: s.voies[roulant] === 'retour' ? 10 : 2 } : undefined
  const dessiner = (avecWagon: boolean) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${HAUT}" viewBox="0 0 ${w} ${HAUT}"><style>text{font-family:Inter,"Segoe UI",system-ui,sans-serif}` +
    '@keyframes f{to{stroke-dashoffset:-14}}.f{animation:f .7s linear infinite}.r{animation-direction:reverse}' +
    '@keyframes h{50%{opacity:.35}}.h{animation:h 2.4s ease-in-out infinite}@media (prefers-reduced-motion:reduce){.f,.h{animation:none}}</style>' +
    voies +
    s.gares.map((g, i) => gare(g, xs[i] ?? 0)).join('') +
    (avecWagon && pose
      ? `<svg x="${n(pose.x - 32)}" y="${Y - 47}" width="64" height="64" viewBox="0 0 84 84"><image x="${-84 * pose.sens}" href="data:image/webp;base64,${wagon}" width="1344" height="84"/></svg>`
      : '') +
    s.gares
      .map((g, i) => {
        const x = n(xs[i] ?? 0)
        const vif = g.etat === 'ici' || g.etat === 'fait'
        const detail = g.etat === 'refaire' ? '#ff8a80' : g.etat === 'ici' ? '#fde68a' : g.etat === 'fait' ? '#a7f3d0' : DOUX
        return (
          `<text x="${x}" y="92" font-size="${n(police(g.nom, taille))}" font-weight="700" text-anchor="middle" fill="${vif ? '#fff' : DOUX}">${xml(g.nom)}</text>` +
          `<text x="${x}" y="108" font-size="${n(police(g.detail, taille - 1))}" text-anchor="middle" fill="${detail}">${xml(g.detail)}</text>`
        )
      })
      .join('') +
    '</svg>'
  const svg = dessiner(true)
  return svg.length <= MAX_SVG ? svg : dessiner(false)
}

/** La carte entière. Rien de suivi : pas de carte. */
export function carteSuivi(o: Outils, v: Village, t: Trafic, largeur: number) {
  const cle = suiviDe(t, v.tickets)
  const ticket = v.tickets.find(x => x.cle === cle)
  if (!cle || !ticket) return null
  const { Box, Text } = o
  const { Svg, images } = o.v
  const s = statut(t, v, ticket)
  const chez = Object.values(v.actifs).filter(a => a.cle === cle)
  const trait = (couleur: string, signe: string, texte: string) => (
    <Box gap={0.5}>
      <Text color={couleur} size="footnote" weight="bold">{signe}</Text>
      <Text color={DOUX} size="footnote">{texte}</Text>
    </Box>
  )
  return panneau(o, (
    <Box flexDirection="column" gap={0.5}>
      <Box justifyContent="space-between" gap={1} flexWrap="wrap">
        <Text color="#fde68a" weight="semibold" wrap="truncate-end">⭐ {cle} · {couper(ticket.titre, 60)}</Text>
        <Text color={s.retour ? '#ff8a80' : CLAIR} size="footnote">{s.ou}</Text>
      </Box>
      {Svg && images ? <Svg source={schema(s, largeur, s.wagon ? images[s.wagon] : undefined)} alt={`Étapes de ${cle} : ${s.gares.map(g => `${g.nom} ${g.detail}`).join(', ')}`} /> : <Text color={DOUX}>{etapes(t, cle)}</Text>}
      {chez.map(a => (
        <Text color={DOUX} size="footnote" wrap="truncate-end">{ROLES[a.role].emoji} {ROLES[a.role].nom} : {couper(etapesDe(a), 80)}{a.taches.length ? ` (${fraction({ faites: a.taches.filter(x => x.etat === 'faite').length, total: a.taches.length })})` : ''}</Text>
      ))}
      {s.renvois > 0 && <Text color="#ff8a80" size="footnote">↩ Renvoyé {s.renvois} fois</Text>}
      <Box gap={2} flexWrap="wrap">
        {trait(OR, '━━', 'déjà fait')}
        {trait(OR, '- - -', 'reste à faire')}
        {trait(ROUGE, '━━', 'renvoi')}
        <Text color={DOUX} size="footnote">📜 wagon du Chef</Text>
        <Text color={DOUX} size="footnote">🧪 wagon du Sorcier</Text>
        <Text color={DOUX} size="footnote">🛡️ wagon du Forgeron</Text>
      </Box>
    </Box>
  ))
}
