// Le village en SVG, dans le cadre 1080 × 780 de maquette/village.html.
// Deux dessins superposés : le décor, qui ne change jamais, et la vie du village, redessinée à chaque événement.
import type { Profil, Role, Village } from '../types'
import { ROLES, compter, couper, etapesDe, fraction, lignesAgents, livres } from './etat'
import type { LigneAgent } from './etat'
import { niveauDe, titreDe } from './jeu'

/** Limite du moteur pour un dessin SVG. */
export const MAX_SVG = 131072

/** Position du bâtiment, puis étiquette dessous : milieu et bord haut. Celle du Forgeron finit à gauche de la forge (`droite`, `bas`), pour laisser voir les rails. */
export const PLACES: Record<Role, { x: number; y: number; ex: number; ey: number } | { x: number; y: number; droite: number; bas: number }> = {
  lead: { x: 196, y: 472, ex: 199, ey: 533 },
  frontend: { x: 434, y: 342, droite: 366, bas: 318 },
  backend: { x: 385, y: 603, ex: 389, ey: 663 },
  testeur: { x: 581, y: 469, ex: 581, ey: 527 },
  reviewer: { x: 810, y: 477, ex: 866, ey: 537 },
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
export const cadre = (contenu: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="780" viewBox="0 0 1080 780">${contenu}</svg>`

export const decor = (vallee: string) =>
  cadre(
    `<defs><clipPath id="c"><rect width="1080" height="780" rx="16"/></clipPath></defs>` +
      `<image href="data:image/webp;base64,${vallee}" width="1080" height="780" preserveAspectRatio="none" clip-path="url(#c)"/>`,
  )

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
  const x = Math.min(Math.max('ex' in place ? place.ex - w / 2 : place.droite - w, 6), 1074 - w)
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
  const { x, y } = PLACES[l.role]
  const { sprite, couleur } = ROLES[l.role]
  const boite = `x="${x - 100}" y="${y - 18}" width="70" height="70"`
  const halo = l.actifs.length
    ? `<radialGradient id="h-${l.role}"><stop offset="0" stop-color="${couleur}" stop-opacity=".55"/><stop offset="1" stop-color="${couleur}" stop-opacity="0"/></radialGradient>` +
      `<ellipse class="halo" cx="${x}" cy="${y - 35}" rx="110" ry="85" fill="url(#h-${l.role})"/>`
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
  const xl = Math.min(949, 1074 - wl / 2)
  const dessiner = (anime: boolean) =>
    cadre(
      STYLE +
        agents.map(l => personnage(l, images, anime)).join('') +
        `<rect x="${n(xl - wl / 2)}" y="${n(338 - 20 * k)}" width="${n(wl)}" height="${n(20 * k)}" rx="${n(10 * k)}" fill="#064e3b" fill-opacity=".87"/>` +
        txt(xl, 338 - 6 * k, 12 * k, livre, 'fill="#d1fae5" font-weight="700" text-anchor="middle"') +
        agents.map(l => etiquette(l, k, compact, profil.agents[l.role].xp)).join(''),
    )
  const svg = dessiner(true)
  return svg.length <= MAX_SVG ? svg : dessiner(false)
}

/**
 * Zones cliquables posées sur la carte, une par personnage (bâtiment et étiquette), en colonnes : `vide` puis `haut`, en pourcentage de la carte.
 * Tout est relatif à la carte, donc aligné quelle que soit la taille du panneau ou de la police.
 */
export const COLONNES: { largeur: number; zones: { role: Role; vide: number; haut: number }[] }[] = [
  { largeur: 7, zones: [] },
  { largeur: 21, zones: [{ role: 'lead', vide: 44, haut: 32 }] },
  { largeur: 19, zones: [{ role: 'frontend', vide: 26, haut: 34 }, { role: 'backend', vide: 2, haut: 31 }] },
  { largeur: 17, zones: [{ role: 'testeur', vide: 50, haut: 27 }] },
  { largeur: 22, zones: [{ role: 'reviewer', vide: 51, haut: 26 }] },
]

/** Une zone transparente aux proportions exactes de sa place sur la carte. */
export function zone(largeur: number, haut: number): string {
  const w = n((1080 * largeur) / 100)
  const h = n((780 * haut) / 100)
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
