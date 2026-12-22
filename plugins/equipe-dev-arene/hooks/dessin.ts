// Le village en SVG. Les positions sont celles du cadre 1080 × 780 de maquette/village.html ; en plein écran, la vallée déborde de 153 de chaque côté.
// Deux dessins superposés : le décor, qui ne change jamais, et la vie du village, redessinée à chaque événement.
import type { Profil, Role, Village } from '../types'
import { ROLES, compter, couper, etapesDe, fraction, lignesAgents, livres } from './etat'
import type { LigneAgent } from './etat'
import { niveauDe, titreDe } from './jeu'

/** Limite du moteur pour un dessin SVG. */
export const MAX_SVG = 131072

/** Échelle des bâtiments, des rails et des personnages face à la montagne : `ECH` dans blender/scripts/vallee.py. */
export const ECHELLE = 0.66
/** Côté de la case d'un personnage. */
export const TAILLE = 48

type Place = { x: number; y: number; px: number; py: number }
/** Position du bâtiment, pieds du personnage (`px`, `py`), puis étiquette dessous : milieu et bord haut, sans dépasser `min` à gauche ni `max` à droite. Celle du Forgeron finit à gauche de la forge (`droite`, `bas`), pour laisser voir les rails. */
export const PLACES: Record<Role, Place & ({ ex: number; ey: number; min?: number; max?: number } | { droite: number; bas: number })> = {
  lead: { x: 196, y: 472, px: 136, py: 505, ex: 184, ey: 516, max: 240 },
  frontend: { x: 434, y: 342, px: 503, py: 348, droite: 386, bas: 334 },
  backend: { x: 385, y: 603, px: 313, py: 568, ex: 385, ey: 641 },
  testeur: { x: 581, y: 469, px: 592, py: 536, ex: 592, ey: 547, max: 736 },
  reviewer: { x: 810, y: 477, px: 784, py: 534, ex: 850, ey: 545, min: 744 },
}

/** Ce qu'on voit de la vallée (`x`, `y`, `l`, `h`, dans le repère des positions) et sa largeur à l'écran en pixels. */
export type Vue = { x: number; y: number; l: number; h: number; px: number; plein: boolean }
const VALLEE = { x: -153, l: 1386, h: 780 }
/** Le panneau à côté de la discussion : la vallée resserrée sur le village. */
export const vuePanneau = (largeur: number): Vue => ({ x: 0, y: 0, l: 1080, h: 780, px: Math.max(1080, largeur), plein: false })
/** Le plein écran : la partie de la vallée qui a la forme de la fenêtre. Trop haute, on rogne les côtés ; trop large, le ciel et la forêt. */
export function vuePleine(largeur: number, hauteur: number): Vue {
  const forme = largeur / Math.max(1, hauteur)
  const l = Math.min(VALLEE.l, Math.max(1080, VALLEE.h * forme))
  const h = Math.min(VALLEE.h, Math.max(660, l / forme))
  return { x: 540 - l / 2, y: (VALLEE.h - h) * 0.45, l, h, px: largeur, plein: true }
}
const VERRE = 'fill="#0c1428" fill-opacity=".74" stroke="#fff" stroke-opacity=".3"'

export const xml = (s: string) =>
  s
    // Un caractère de contrôle ou un demi-emoji rendrait tout le dessin illisible.
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
    .replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
export const n = (x: number) => String(Math.round(x * 10) / 10)
export const large = (s: string, taille: number) => [...s].length * taille * 0.56
const txt = (x: number, y: number, taille: number, s: string, plus = '') =>
  `<text x="${n(x)}" y="${n(y)}" font-size="${n(taille)}" ${plus}>${xml(s)}</text>`
const TETE = '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="780" viewBox="0 0 1080 780">'
export const cadre = (contenu: string) => `${TETE}${contenu}</svg>`
/** Un dessin vu à travers la vue. Un peu plus grand que sa place : l'app le ramène pile à la largeur du panneau. */
export const cadrer = (svg: string, { x, y, l, h, px }: Vue) =>
  svg.replace(TETE, `<svg xmlns="http://www.w3.org/2000/svg" width="${n(px * 1.1)}" height="${n((px * 1.1 * h) / l)}" viewBox="${n(x)} ${n(y)} ${n(l)} ${n(h)}">`)
/** Le bord de la vue, arrondi dans le panneau. */
export const bordure = ({ x, y, l, h, plein }: Vue) => `<rect x="${n(x)}" y="${n(y)}" width="${n(l)}" height="${n(h)}"${plein ? '' : ' rx="16"'}/>`

/** Le décor. Net en plein écran, il dépasse la limite d'un dessin : il arrive en tranches, posées côte à côte. */
export function decor(images: Record<string, string>, vue: Vue): string[] {
  const image = (nom: string, x: number, l: number) =>
    cadre(
      `<defs><clipPath id="c">${bordure(vue)}</clipPath></defs><g clip-path="url(#c)">` +
        `<image href="data:image/webp;base64,${images[nom] ?? ''}" x="${x}" width="${l}" height="${VALLEE.h}" preserveAspectRatio="none"/></g>`,
    )
  if (!vue.plein) return [image('vallee', 0, 1080)]
  // Chaque tranche déborde sur la suivante de 2 : pas de couture visible.
  return TRANCHES.map((nom, i) => image(nom, VALLEE.x + (i * VALLEE.l) / TRANCHES.length, VALLEE.l / TRANCHES.length + (i < TRANCHES.length - 1 ? 2 : 0)))
}
export const TRANCHES = ['vallee_1', 'vallee_2', 'vallee_3']

function anneau(cx: number, cy: number, r: number, couleur: string, l: { faites: number; total: number }) {
  const tour = 2 * Math.PI * r
  const part = l.total > 0 ? l.faites / l.total : 0
  return (
    `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="#0a101e" fill-opacity=".6" stroke="#fff" stroke-opacity=".18" stroke-width="${n(r / 3.5)}"/>` +
    (part > 0
      ? `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="none" stroke="${couleur}" stroke-width="${n(r / 3.5)}" stroke-dasharray="${n(tour * part)} ${n(tour)}" transform="rotate(-90 ${n(cx)} ${n(cy)})"/>`
      : '') +
    txt(cx, cy + r * 0.24, r * 0.68, fraction(l), 'fill="#fff" font-weight="700" text-anchor="middle"')
  )
}

/** L'étiquette d'un agent. `k` grossit le texte quand le panneau est étroit. */
function etiquette(l: LigneAgent, k: number, compact: boolean, xp: number): string {
  const niveau = niveauDe(xp)
  const titre = titreDe(l.role, niveau)
  const { nom, couleur } = ROLES[l.role]
  const place = PLACES[l.role]
  const t = 11 * k
  const occupe = l.actifs.length > 0
  const lignes: { s: string; plus: string; barre?: { faites: number; total: number } }[] = [
    { s: compact ? `${nom} ⭐${niveau}` : `${nom} · ${titre.titre} · niv. ${niveau} ${titre.objet}`, plus: 'fill="#fff" font-weight="700"' },
  ]
  if (!occupe) lignes.push({ s: '💤 au repos', plus: 'fill="#c9d6ea"' })
  else {
    if (!compact) lignes.push({ s: `● ${couper(l.fait, 34)}`, plus: `fill="${couleur}"` })
    const montres = compact && l.actifs.length > 1 ? [] : l.actifs.slice(0, 3)
    for (const a of montres) {
      const nomTicket = compact
        ? couper(a.cle ?? a.mission, 12)
        : couper(a.cle ? `${a.cle} · ${a.mission}` : a.mission, 26)
      lignes.push({ s: nomTicket, plus: 'fill="#fde68a" font-weight="600"', barre: compact ? undefined : compter(a.taches) })
    }
    const reste = l.actifs.length - montres.length
    if (reste > 0) lignes.push({ s: montres.length ? `+ ${reste} de plus` : `${reste} missions`, plus: 'fill="#fde68a"' })
  }
  const r = occupe ? 14 * k : 0
  const gauche = 9 * k + (r ? 2 * r + 9 * k : 0)
  const w = gauche + Math.max(...lignes.map(i => large(i.s, t) + (i.barre ? 74 * k : 0))) + 10 * k
  const h = lignes.length * t * 1.35 + 11 * k
  const x = Math.min(Math.max('ex' in place ? Math.max(place.min ?? 6, Math.min(place.ex - w / 2, (place.max ?? 1074) - w)) : place.droite - w, 6), 1074 - w)
  const y = Math.min('ey' in place ? place.ey : place.bas - h, 774 - h)
  return (
    `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(12 * k)}" ${titre.couleur ? VERRE.replace('"#fff" stroke-opacity=".3"', `"${titre.couleur}" stroke-width="1.6"`) : VERRE}/>` +
    (r ? anneau(x + 9 * k + r, y + h / 2, r, couleur, l) : '') +
    lignes
      .map((ligne, i) => {
        const base = y + 5 * k + t * (1.35 * i + 1.02)
        const droite = x + w - 10 * k
        return (
          txt(x + gauche, base, t, ligne.s, ligne.plus) +
          (ligne.barre ? jauge(droite - 66 * k, base - 4 * k, 36 * k, 3 * k, couleur, ligne.barre) + txt(droite, base, t, fraction(ligne.barre), 'fill="#fff" font-weight="600" text-anchor="end"') : '')
        )
      })
      .join('')
  )
}

const jauge = (x: number, y: number, w: number, h: number, couleur: string, l: { faites: number; total: number }) =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(h / 2)}" fill="#fff" fill-opacity=".2"/>` +
  (l.faites > 0 ? `<rect x="${n(x)}" y="${n(y)}" width="${n((w * l.faites) / l.total)}" height="${n(h)}" rx="${n(h / 2)}" fill="${couleur}"/>` : '')

function personnage(l: LigneAgent, images: Record<string, string>, anime: boolean): string {
  const { x, y, px, py } = PLACES[l.role]
  const { sprite, couleur } = ROLES[l.role]
  const boite = `x="${n(px - TAILLE / 2)}" y="${n(py - TAILLE * 0.92)}" width="${TAILLE}" height="${TAILLE}"`
  const halo = l.actifs.length
    ? `<radialGradient id="h-${l.role}"><stop offset="0" stop-color="${couleur}" stop-opacity=".16"/><stop offset="1" stop-color="${couleur}" stop-opacity="0"/></radialGradient>` +
      `<ellipse class="halo" cx="${x}" cy="${y - 23}" rx="80" ry="60" fill="url(#h-${l.role})"/>`
    : ''
  const bande = images[`${sprite}_anim`]
  if (l.actifs.length && anime && bande) {
    return `${halo}<svg ${boite} viewBox="0 0 84 84"><image class="travail" href="data:image/webp;base64,${bande}" width="672" height="84"/></svg>`
  }
  const fixe = images[sprite]
  return halo + (fixe ? `<image class="repos" ${boite} href="data:image/webp;base64,${fixe}"/>` : '')
}

const STYLE =
  '<style>text{font-family:Inter,"Segoe UI",system-ui,sans-serif}' +
  '@keyframes travail{to{transform:translateX(-672px)}}.travail{animation:travail .9s steps(8) infinite}' +
  '@keyframes repos{50%{transform:translateY(-2px)}}.repos{animation:repos 3s ease-in-out infinite}' +
  '@keyframes halo{50%{opacity:.55}}.halo{animation:halo 2.4s ease-in-out infinite}' +
  '@media (prefers-reduced-motion:reduce){.travail,.repos,.halo{animation:none}}</style>'

/** La vie du village. `largeur` est celle du panneau en pixels : étroit, le texte grossit et le détail passe dessous. */
export function vie(v: Village, images: Record<string, string>, largeur: number, profil: Profil): string {
  const compact = estCompact(largeur)
  const k = grossir(largeur)
  const agents = lignesAgents(v)
  const livre = `✅ Livré · ${livres(v)}`
  const wl = large(livre, 12 * k) + 22 * k
  const xl = Math.min(963, 1074 - wl / 2)
  const dessiner = (anime: boolean) =>
    cadre(
      STYLE +
        agents.map(l => personnage(l, images, anime)).join('') +
        `<rect x="${n(xl - wl / 2)}" y="${n(278 - 20 * k)}" width="${n(wl)}" height="${n(20 * k)}" rx="${n(10 * k)}" fill="#064e3b" fill-opacity=".87"/>` +
        txt(xl, 278 - 6 * k, 12 * k, livre, 'fill="#d1fae5" font-weight="700" text-anchor="middle"') +
        agents.map(l => etiquette(l, k, compact, profil.agents[l.role].xp)).join(''),
    )
  const svg = dessiner(true)
  return svg.length <= MAX_SVG ? svg : dessiner(false)
}

/** Zones cliquables, une par personnage (bâtiment et étiquette), rangées en colonnes : de `x` à `x + l`, puis de `y` à `y + h`. */
const ZONES: { x: number; l: number; zones: { role: Role; y: number; h: number }[] }[] = [
  { x: 80, l: 205, zones: [{ role: 'lead', y: 385, h: 200 }] },
  { x: 285, l: 225, zones: [{ role: 'frontend', y: 235, h: 220 }, { role: 'backend', y: 478, h: 232 }] },
  { x: 510, l: 178, zones: [{ role: 'testeur', y: 382, h: 233 }] },
  { x: 688, l: 312, zones: [{ role: 'reviewer', y: 420, h: 195 }] },
]
/**
 * Les mêmes en pourcentages de la vue, dans l'ordre où on les pose : `vide` puis `haut`. L'app n'accepte que des pourcentages entiers.
 * Tout est relatif à la carte, donc aligné quelle que soit la taille du panneau ou de la police.
 */
export function colonnes({ x, y, l, h }: Vue): { largeur: number; zones: { role: Role; vide: number; haut: number }[] }[] {
  const enX = (v: number) => Math.round(((v - x) / l) * 100)
  const enY = (v: number) => Math.round(((v - y) / h) * 100)
  return [
    { largeur: enX(ZONES[0]?.x ?? x), zones: [] },
    ...ZONES.map(c => {
      let bas = 0
      return {
        largeur: enX(c.x + c.l) - enX(c.x),
        zones: c.zones.map(z => {
          const [haut, fin] = [enY(z.y), enY(z.y + z.h)]
          const vide = haut - bas
          bas = fin
          return { role: z.role, vide, haut: fin - haut }
        }),
      }
    }),
  ]
}

/** Une zone transparente aux proportions exactes de sa place sur la carte. */
export function zone(largeur: number, haut: number, vue: Vue): string {
  const w = n((vue.px * 1.1 * largeur) / 100)
  const h = n((((vue.px * 1.1 * vue.h) / vue.l) * haut) / 100)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#fff" fill-opacity="0"/></svg>`
}

export const estCompact = (largeur: number) => largeur < 860
/** De combien grossir le texte de la carte quand le panneau est étroit. */
export const grossir = (largeur: number) => (estCompact(largeur) ? Math.min(2.1, Math.max(1.35, 1080 / largeur)) : 1)

/** Le village en une phrase, pour un lecteur d'écran. */
export const resume = (v: Village) =>
  lignesAgents(v)
    .map(l => `${ROLES[l.role].nom} : ${l.actifs.map(a => `${a.cle ?? a.mission}, ${etapesDe(a)}, ${fraction(compter(a.taches))}`).join(' ; ') || 'au repos'}`)
    .join('. ')
