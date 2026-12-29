// Le village en SVG. Les positions sont celles du cadre 1080 × 780 de maquette/village.html ; en plein écran, la vallée déborde de 153 de chaque côté.
// Deux dessins superposés : le décor, qui ne change jamais, et la vie du village, redessinée à chaque événement.
import type { Profil, Role, Village } from '../types'
import { ROLES, activite, couper, enTickets, lignesAgents, livres } from './etat'
import type { LigneAgent } from './etat'
import { niveauDe, titreDe } from './jeu'

/** Limite du moteur pour un dessin SVG. */
export const MAX_SVG = 131072

/** Échelle des bâtiments, des rails et des personnages face à la montagne : `ECH` dans blender/scripts/vallee.py. */
export const ECHELLE = 0.66
/** Côté de la case d'un personnage. */
export const TAILLE = 48

type Place = { x: number; y: number; px: number; py: number }
/**
 * Position du bâtiment, pieds du personnage (`px`, `py`), puis étiquette : dessous (`ex` au milieu, `ey` en haut), dessus (`ex`, `bas`) ou à gauche (`droite`, `bas`).
 * L'étiquette laisse voir les rails : celle du Forgeron est à gauche de la forge, celle de l'Aventurier au-dessus de l'arène.
 */
export const PLACES: Record<Role, Place & ({ ex: number; ey: number } | { ex: number; bas: number } | { droite: number; bas: number })> = {
  lead: { x: 139, y: 457, px: 153, py: 509, ex: 124, ey: 521 },
  frontend: { x: 455, y: 370, px: 455, py: 428, droite: 392, bas: 358 },
  backend: { x: 494, y: 556, px: 494, py: 586, ex: 494, ey: 598 },
  testeur: { x: 664, y: 405, px: 692, py: 456, ex: 690, bas: 308 },
  reviewer: { x: 822, y: 422, px: 795, py: 479, ex: 850, ey: 490 },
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
/** Largeur d'un texte, lettre par lettre : l'étiquette épouse son contenu, sans vide à droite. */
export const large = (s: string, taille: number) =>
  taille * [...s].reduce((somme, c) => somme + (/[iljI.,:;'’|!·]/.test(c) ? 0.29 : /[frt()[\]\- ]/.test(c) ? 0.36 : /[mwMW…●]/.test(c) ? 0.88 : /[A-ZÀ-Ý]/.test(c) ? 0.67 : (c.codePointAt(0) ?? 0) > 0x2190 ? 1.35 : 0.57), 0)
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
/** La vallée floutée, à sa vraie place : ce qu'on voit à travers le verre. Rougie quand le village brûle (`incendie`). */
export const flou = (images: Record<string, string>, plus = '') =>
  `<g ${plus}><image href="data:image/webp;base64,${images['flou'] ?? ''}" x="${VALLEE.x}" y="0" width="${VALLEE.l}" height="${VALLEE.h}" preserveAspectRatio="none"/>` +
  `${images['incendie'] ? `<rect x="${VALLEE.x}" width="${VALLEE.l}" height="${VALLEE.h}" fill="#7a2208" fill-opacity=".64"/>` : ''}</g>`
/** Le reflet du verre de la maquette, puis son voile sombre. */
export const REFLET = '<stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".55" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#fff" stop-opacity=".1"/>'
export const VOILE = 'fill="#0c1428" fill-opacity=".52"'

/** Le nombre de tickets de l'agent, dans un cercle de sa couleur. */
const compteur = (cx: number, cy: number, r: number, couleur: string, tickets: number) =>
  `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="#0a101e" fill-opacity=".6" stroke="${couleur}" stroke-width="${n(r / 3.5)}"/>` +
  txt(cx, cy + r * 0.36, r, String(tickets), 'fill="#fff" font-weight="700" text-anchor="middle"')

/** Trois points qui sautent l'un après l'autre : l'agent travaille. `x` est le bord gauche, `r` le rayon d'un point. */
const points = (x: number, y: number, r: number, couleur: string) =>
  [0, 1, 2].map(i => `<circle class="point" style="animation-delay:${i * 0.16}s" cx="${n(x + r + i * 3.4 * r)}" cy="${n(y)}" r="${n(r)}" fill="${couleur}"/>`).join('')
const STYLE_POINTS =
  '@keyframes point{0%,60%,100%{transform:none;opacity:.45}30%{transform:translateY(-45%);opacity:1}}.point{transform-box:fill-box;animation:point 1.2s ease-in-out infinite}'
const POINTS_FIXES = '@media (prefers-reduced-motion:reduce){.point{animation:none}}'
/** Les mêmes, seuls, pour les listes et les fenêtres. */
export const auTravailSvg = (couleur: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="12" viewBox="0 0 24 12"><style>${STYLE_POINTS}${POINTS_FIXES}</style>${points(1.5, 7, 2.3, couleur)}</svg>`

type Morceau = { s: string; plus: string }
type Ligne = { texte: Morceau[]; points?: true }
const BLANC = 'fill="#fff" font-weight="700"'

type Boite = { x: number; y: number; w: number; h: number }
/** L'étiquette d'un agent, en verre comme dans maquette/etiquette.py. `k` grossit le texte quand le panneau est étroit. */
function etiquette(l: LigneAgent, images: Record<string, string>, k: number, compact: boolean, xp: number, suivi?: string): { dessin: string; boite: Boite } {
  const niveau = niveauDe(xp)
  const titre = titreDe(l.role, niveau)
  const { nom, couleur, sprite } = ROLES[l.role]
  const place = PLACES[l.role]
  const t = 11 * k
  const occupe = l.actifs.length > 0
  const doux = 'fill="#fff" fill-opacity=".86" font-weight="500"'
  const lignes: Ligne[] = [
    {
      texte: [
        { s: nom, plus: BLANC },
        { s: compact ? ` ⭐${niveau}` : ` · ${titre.titre} · niv. ${niveau}`, plus: doux },
        ...(!compact && l.tickets > 1 ? [{ s: ` · ${enTickets(l.tickets)}`, plus: 'fill="#fff" font-weight="500"' }] : []),
      ],
    },
  ]
  if (!occupe) lignes.push({ texte: [{ s: compact ? '💤 au repos' : '💤 au repos · aucun ticket', plus: 'fill="#e2ecfa" fill-opacity=".9"' }] })
  else {
    if (!compact) lignes.push({ texte: [{ s: '● ', plus: `fill="${couleur}"` }, { s: couper(l.fait, 34), plus: 'fill="#fff"' }] })
    const montres = compact && l.actifs.length > 1 ? [] : l.actifs.slice(0, 2)
    for (const a of montres) {
      const teinte = a.cle && a.cle === suivi ? '#fde68a' : '#fff'
      const cle = { s: a.cle ?? couper(a.mission, compact ? 12 : 26), plus: `fill="${teinte}" font-weight="700"` }
      lignes.push({ points: true, texte: compact || !a.cle ? [cle] : [cle, { s: `  ${couper(a.mission, 20)}`, plus: `fill="${teinte}" fill-opacity=".92"` }] })
    }
    const reste = l.actifs.length - montres.length
    if (reste > 0) lignes.push({ ...(montres.length ? {} : { points: true }), texte: [{ s: montres.length ? `+ ${reste} autre${reste > 1 ? 's' : ''}` : `${reste} missions`, plus: doux }] })
  }
  const r = 15 * k
  const gauche = 7 * k + 2 * r + 8 * k
  const w = gauche + Math.max(...lignes.map(i => i.texte.reduce((somme, m) => somme + large(m.s, t), 0) + (i.points ? 30 * k : 0))) + 11 * k
  const h = Math.max(lignes.length * t * 1.4 + 9 * k, 2 * r + 10 * k)
  const x = Math.min(Math.max('ex' in place ? place.ex - w / 2 : place.droite - w, 6), 1074 - w)
  const y = Math.min('ey' in place ? place.ey : place.bas - h, 774 - h)
  const cadreDe = `x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(Math.min(16 * k, h / 2))}"`
  const [cx, cy] = [x + 7 * k + r, y + h / 2]
  const image = images[sprite]
  // Au repos, son portrait ; au travail, le nombre de ses tickets. La couleur de son titre cerne le portrait.
  const rond = occupe
    ? compteur(cx, cy, r - 2 * k, couleur, l.tickets)
    : `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="#fff" fill-opacity=".16" stroke="${titre.couleur ?? '#fff'}" stroke-opacity="${titre.couleur ? 0.9 : 0.3}"/>` +
      (image ? `<clipPath id="p-${l.role}"><circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r - 0.5)}"/></clipPath><image clip-path="url(#p-${l.role})" x="${n(cx - r * 1.6)}" y="${n(cy - r * 1.65)}" width="${n(r * 3.2)}" height="${n(r * 3.2)}" href="data:image/webp;base64,${image}"/>` : '')
  const haut = y + (h - lignes.length * t * 1.4) / 2
  const dessin =
    `<rect ${cadreDe} transform="translate(0 ${n(3 * k)})" fill="#000" fill-opacity=".2"/>` +
    `<clipPath id="v-${l.role}"><rect ${cadreDe}/></clipPath><g clip-path="url(#v-${l.role})"><use href="#flou"/><rect ${cadreDe} ${VOILE}/><rect ${cadreDe} fill="url(#reflet)"/></g>` +
    `<rect ${cadreDe} fill="none" stroke="#fff" stroke-opacity=".34"/>` + rond +
    lignes
      .map((ligne, i) => {
        const base = haut + t * (1.4 * i + 1.05)
        const droite = x + w - 11 * k
        return (
          `<text xml:space="preserve" x="${n(x + gauche)}" y="${n(base)}" font-size="${n(t)}">${ligne.texte.map(m => `<tspan ${m.plus}>${xml(m.s)}</tspan>`).join('')}</text>` +
          (ligne.points ? points(droite - 19 * k, base - 3.5 * k, 2.2 * k, couleur) : '')
        )
      })
      .join('')
  return { dessin, boite: { x, y, w, h } }
}

/** Ce qui attend l'utilisateur, au-dessus du château. Se pose plus haut si l'étiquette du Forgeron est dans le passage. */
function bulleDuChef(lignes: readonly { emoji: string; texte: string }[], k: number, voisine: Boite | undefined): string {
  if (lignes.length === 0) return ''
  const t = 12 * k
  const w = Math.max(...lignes.map(l => large(`${l.emoji} ${l.texte}`, t))) + 22 * k
  const h = lignes.length * t * 1.45 + 10 * k
  const x = Math.max(8, PLACES.lead.x - w / 2)
  const croise = voisine && x + w > voisine.x - 6
  const y = (croise ? Math.min(352, voisine.y - 6) : 352) - h
  const pointe = Math.min(Math.max(PLACES.lead.x, x + 16 * k), x + w - 16 * k)
  const r = Math.min(16 * k, h / 2)
  const [d, b] = [x + w, y + h]
  // La pointe fait partie du contour : le verre et son bord la suivent, comme pour les étiquettes.
  const contour =
    `d="M${n(x + r)} ${n(y)}H${n(d - r)}Q${n(d)} ${n(y)} ${n(d)} ${n(y + r)}V${n(b - r)}Q${n(d)} ${n(b)} ${n(d - r)} ${n(b)}` +
    `H${n(pointe + 7 * k)}L${n(pointe)} ${n(b + 9 * k)}L${n(pointe - 7 * k)} ${n(b)}H${n(x + r)}Q${n(x)} ${n(b)} ${n(x)} ${n(b - r)}V${n(y + r)}Q${n(x)} ${n(y)} ${n(x + r)} ${n(y)}Z"`
  return (
    `<g class="bulle"><path ${contour} transform="translate(0 ${n(3 * k)})" fill="#000" fill-opacity=".2"/>` +
    `<clipPath id="v-bulle"><path ${contour}/></clipPath><g clip-path="url(#v-bulle)"><use href="#flou"/><path ${contour} ${VOILE}/><path ${contour} fill="url(#reflet)"/></g>` +
    `<path ${contour} fill="none" stroke="#fff" stroke-opacity=".34"/>` +
    lignes.map((l, i) => txt(x + 11 * k, y + 5 * k + t * (1.45 * i + 1.08), t, `${l.emoji} ${l.texte}`, BLANC)).join('') +
    '</g>'
  )
}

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
  '@keyframes bulle{50%{transform:translateY(-3px)}}.bulle{animation:bulle 2.6s ease-in-out infinite}' +
  STYLE_POINTS + POINTS_FIXES +
  '@media (prefers-reduced-motion:reduce){.travail,.repos,.halo,.bulle{animation:none}}</style>'

/** La vie du village. `largeur` est celle du panneau en pixels : étroit, le texte grossit et le détail passe dessous. */
export function vie(v: Village, images: Record<string, string>, largeur: number, profil: Profil, suivi?: string, attend: readonly { emoji: string; texte: string }[] = []): string {
  const compact = estCompact(largeur)
  const k = grossir(largeur)
  const agents = lignesAgents(v)
  const livre = `✅ Livré · ${livres(v)}`
  const wl = large(livre, 12 * k) + 22 * k
  const xl = Math.min(963, 1074 - wl / 2)
  const etiquettes = agents.map(l => etiquette(l, images, k, compact, profil.agents[l.role].xp, suivi))
  const bulle = bulleDuChef(attend, k, etiquettes[agents.findIndex(l => l.role === 'frontend')]?.boite)
  const dessiner = (anime: boolean) =>
    cadre(
      `${STYLE}<defs><linearGradient id="reflet" x1="0" y1="0" x2="1" y2="1">${REFLET}</linearGradient>${flou(images, 'id="flou"')}</defs>` +
        agents.map(l => personnage(l, images, anime)).join('') +
        `<rect x="${n(xl - wl / 2)}" y="${n(278 - 20 * k)}" width="${n(wl)}" height="${n(20 * k)}" rx="${n(10 * k)}" fill="#064e3b" fill-opacity=".87"/>` +
        txt(xl, 278 - 6 * k, 12 * k, livre, 'fill="#d1fae5" font-weight="700" text-anchor="middle"') +
        etiquettes.map(e => e.dessin).join('') + bulle,
    )
  const svg = dessiner(true)
  return svg.length <= MAX_SVG ? svg : dessiner(false)
}

/** Zones cliquables, une par personnage (bâtiment et étiquette), rangées en colonnes : de `x` à `x + l`, puis de `y` à `y + h`. */
const ZONES: { x: number; l: number; zones: { role: Role; y: number; h: number }[] }[] = [
  { x: 20, l: 240, zones: [{ role: 'lead', y: 265, h: 305 }] },
  { x: 260, l: 310, zones: [{ role: 'frontend', y: 280, h: 148 }, { role: 'backend', y: 428, h: 240 }] },
  { x: 570, l: 185, zones: [{ role: 'testeur', y: 250, h: 215 }] },
  { x: 755, l: 245, zones: [{ role: 'reviewer', y: 365, h: 195 }] },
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
    .map(l => `${ROLES[l.role].nom} : ${l.actifs.map(a => `${a.cle ?? a.mission}, ${activite(a)}`).join(' ; ') || 'au repos'}`)
    .join('. ')
