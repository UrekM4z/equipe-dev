// Auras selon le niveau (d'après maquette/aura.py), éclat de montée de niveau et ambiance de saison.
// Chacun a son dessin, qui ne dépend que du niveau ou de la saison : l'activité des agents ne les fait pas repartir.
import type { Role, Saison } from '../types'
import { ECHELLE, PLACES, bordure, cadre, n, xml } from './dessin'
import type { Vue } from './dessin'
import { ROLES, NOMS_ROLES } from './etat'

/** Une suite de nombres entre 0 et 1, toujours la même pour une graine : le dessin reste identique d'un rendu à l'autre. */
function suite(graine: number) {
  let x = graine
  return (a: number, b: number) => {
    x = (x * 16807) % 2147483647
    return a + ((b - a) * x) / 2147483647
  }
}

const STYLE =
  '<style>@keyframes p{50%{opacity:var(--b)}}.p{animation:p ease-in-out infinite}' +
  '@keyframes m{0%{transform:translate(0,0);opacity:0}15%{opacity:1}100%{transform:translate(var(--x),var(--y)) scale(.4);opacity:0}}.m{animation:m linear infinite;transform-box:fill-box;transform-origin:center}' +
  '@keyframes t{to{transform:rotate(360deg)}}.t{animation:t linear infinite}.i{animation-direction:reverse}' +
  '@keyframes f{50%{transform:scaleY(1.25)}}.f{animation:f ease-in-out infinite;transform-box:fill-box;transform-origin:50% 100%}' +
  '@keyframes c{0%{transform:translate(0,0) rotate(0)}100%{transform:translate(var(--x),var(--y)) rotate(var(--r))}}.c{animation:c linear infinite}' +
  '@keyframes s{0%,100%{opacity:0}50%{opacity:.9}}.s{animation:s ease-in-out infinite}' +
  '@media (prefers-reduced-motion:reduce){.p,.t,.f{animation:none}.m,.c,.s{animation:none;opacity:.5}}</style>'
const temps = (duree: number, retard = 0) => `animation-duration:${n(duree)}s;animation-delay:-${n(retard)}s`

function aura(role: Role, niveau: number): string {
  const { px: cx, py: cy } = PLACES[role]
  const i = niveau / 30
  const palier = Math.min(5, Math.floor((niveau - 1) / 6) + 1)
  const g = 1 + 1.2 * i
  const hasard = suite(1000 + niveau * 10 + NOMS_ROLES.indexOf(role))
  let defs = ''
  let s = ''
  const degrade = (couleur: string, opacite: number) => {
    const id = `${role}${defs.length}`
    defs += `<radialGradient id="${id}"><stop offset="0" stop-color="${couleur}" stop-opacity="${opacite}"/><stop offset="1" stop-color="${couleur}" stop-opacity="0"/></radialGradient>`
    return `url(#${id})`
  }
  const sol = (couleur: string, w: number, h: number, duree: number, bas = 0.4 + 0.35 * i) => {
    s += `<ellipse class="p" cx="${cx}" cy="${cy}" rx="${n(w * g * 0.62)}" ry="${n(h * g * 0.62)}" fill="${degrade(couleur, 0.9)}" opacity="${n(bas)}" style="--b:1;${temps(duree)}"/>`
  }
  const particules = (nb: number, couleur: string, taille: number, haut: number, large: number, duree: number, tombe = false) => {
    for (let j = 0; j < nb; j++) {
      const r = (taille / 2) * hasard(0.7, 1.2)
      const px = cx + hasard(-large, large)
      const py = tombe ? cy - 88 : cy - hasard(-4, 10)
      s += `<circle class="m" cx="${n(px)}" cy="${n(py)}" r="${n(r)}" fill="${couleur}" style="--x:${n(hasard(-8, 8))}px;--y:${n((tombe ? haut : -haut) * hasard(0.7, 1.1))}px;${temps(duree * hasard(0.8, 1.2), hasard(0, duree))}"/>`
    }
  }
  const anneau = (r: number, trait: string, duree: number, inverse = false, haut = 2) => {
    s += `<g transform="translate(${cx} ${n(cy - haut)}) scale(1 .34)"><circle class="t${inverse ? ' i' : ''}" r="${n(r)}" fill="none" ${trait} style="${temps(duree)}"/></g>`
  }
  const orbite = (nb: number, r: number, haut: number, duree: number, objet: string) => {
    for (let j = 0; j < nb; j++) s += `<g transform="translate(${cx} ${cy - haut}) scale(1 .45)"><g class="t" style="${temps(duree, (j * duree) / nb)}"><g transform="translate(${n(r)} 0)">${objet}</g></g></g>`
  }
  const colonne = (couleur: string, w: number, h: number, bas: number) => {
    s += `<path class="p" d="M${cx - w / 2} ${cy}A${w / 2} ${h} 0 0 1 ${cx + w / 2} ${cy}Z" fill="${degrade(couleur, 0.9)}" opacity="${bas}" style="--b:${n(bas * 2)};${temps(2.2)}"/>`
    // Le dégradé d'un demi-ovale part de son milieu ; un second, plus fin, renforce la base.
    s += `<ellipse class="p" cx="${cx}" cy="${cy - h * 0.35}" rx="${w * 0.35}" ry="${h * 0.5}" fill="${degrade(couleur, 0.8)}" opacity="${bas}" style="--b:${n(bas * 1.8)};${temps(2.8)}"/>`
  }

  if (role === 'lead') {
    if (palier >= 3) {
      const r = 45 + 30 * i
      const rayon = degrade('#fde68a', 0.75)
      defs += `<radialGradient id="rais" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${n(r)}"><stop offset=".15" stop-color="#fde68a" stop-opacity="${n(0.4 + 0.3 * i)}"/><stop offset="1" stop-color="#fde68a" stop-opacity="0"/></radialGradient>`
      s += `<g transform="translate(${cx} ${cy - 36})"><g class="t" style="${temps(18)}"><circle r="${n(r)}" fill="none"/>`
      for (let a = 0; a < 16; a++) s += `<path d="M0 0L${n(-r * 0.06)} ${n(-r)}H${n(r * 0.06)}Z" fill="url(#rais)" transform="rotate(${a * 22.5})"/>`
      s += `</g><circle r="${n(r * 0.7)}" fill="${rayon}" opacity=".5"/></g>`
    }
    sol('#fcd34d', 70, 26, 2.6)
    if (palier >= 2) particules(2 + Math.floor(niveau / 3), '#fde68a', 3.4, 60 + 30 * i, 22, 2.6)
    if (palier >= 4) anneau(14, 'stroke="#fcd34d" stroke-width="3"', 6, false, 74)
    if (palier >= 5) colonne('#fde68a', 40, 130, 0.35)
  }
  if (role === 'frontend') {
    sol('#ff7a1a', 64, 24, 1.4)
    if (palier >= 3) {
      const nb = 3 + Math.floor((niveau - 13) / 3)
      defs += '<linearGradient id="feu" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff4a00"/><stop offset=".7" stop-color="#ffd23a"/><stop offset="1" stop-color="#ffd23a" stop-opacity="0"/></linearGradient>'
      for (let j = 0; j < nb; j++) {
        const a = (j / nb) * 2 * Math.PI
        const h = 12 + 7 * i
        s += `<path class="f" d="M-3.5 0Q-4 ${n(-h * 0.5)} 0 ${n(-h)}Q4 ${n(-h * 0.5)} 3.5 0Z" fill="url(#feu)" style="translate:${n(cx + Math.cos(a) * 22 * g)}px ${n(cy + Math.sin(a) * 7 * g)}px;${temps(0.5 + 0.3 * (j % 3), j * 0.17)}"/>`
      }
    }
    if (palier >= 2) particules(3 + Math.floor(niveau / 2), '#ffb347', 3, 45 + 35 * i, 18, 1.6)
    if (palier >= 4) anneau(30 * g, 'stroke="#ff8a1a" stroke-width="3" stroke-dasharray="9 6"', 9)
    if (palier >= 5) colonne('#ff6a00', 44, 115, 0.3)
  }
  if (role === 'backend') {
    sol('#38e0ff', 66, 24, 3.2)
    if (palier >= 2) particules(2 + Math.floor(niveau / 3), '#a5f3ff', 3, 55 + 30 * i, 20, 3)
    if (palier >= 3) anneau(28 * g, 'stroke="#67e8f9" stroke-width="2" stroke-dasharray="7 4"', 7)
    if (palier >= 4) {
      anneau(38 * g, 'stroke="#c4b5fd" stroke-width="2.4" stroke-dasharray="2 5"', 11, true)
      orbite(3, 25 * g, 30, 5, '<circle r="7" fill="#22d3ee" fill-opacity=".35"/><circle r="3.6" fill="#a5f3ff"/>')
    }
    if (palier >= 5) {
      colonne('#818cf8', 40, 130, 0.3)
      anneau(48 * g, 'stroke="#a78bfa" stroke-opacity=".55" stroke-width="2.4" stroke-dasharray="40 8"', 16)
    }
  }
  if (role === 'testeur') {
    sol('#dc2626', 70, 26, 2)
    sol('#000', 50, 18, 2, 0.7)
    if (palier >= 2) {
      const fumee = degrade('#0b0b10', 0.9)
      for (let j = 0; j < 2 + niveau / 3; j++) {
        s += `<circle class="m" cx="${n(cx + hasard(-18, 18))}" cy="${n(cy - 6)}" r="${n(hasard(6, 10) * (1 + 0.5 * i))}" fill="${fumee}" style="--x:${n(hasard(-10, 10))}px;--y:${n(-40 - 40 * i)}px;${temps(hasard(2.2, 3.2), hasard(0, 3))}"/>`
      }
    }
    if (palier >= 3) particules(3 + Math.floor(niveau / 3), '#ef4444', 2.6, 50 + 30 * i, 16, 1.8)
    if (palier >= 4) orbite(4, 28 * g, 20, 2.6, '<path d="M0 -8L3 0L0 8L-3 0Z" fill="#dc2626" stroke="#000" stroke-width="1.4"/>')
    if (palier >= 5) colonne('#3a0a10', 46, 125, 0.45)
  }
  if (role === 'reviewer') {
    sol('#34d399', 64, 24, 2.8)
    if (palier >= 2) orbite(2 + Math.floor(niveau / 4), 24 * g, 26, 5, '<ellipse rx="4" ry="7" fill="#e0a422" stroke="#fff3b0" stroke-width="1.2"/>')
    if (palier >= 3) particules(3 + Math.floor(niveau / 3), '#6ee7b7', 3, 50 + 30 * i, 18, 2.4)
    if (palier >= 4) anneau(36 * g, 'stroke="#34d399" stroke-opacity=".7" stroke-width="2.6" stroke-dasharray="30 6"', 12)
    if (palier >= 5) {
      particules(12, '#fbbf24', 6, 90, 26, 2.4, true)
      colonne('#34d399', 40, 120, 0.3)
    }
  }
  // Les tailles ci-dessus sont celles de la maquette : on les ramène à l'échelle du personnage, autour de ses pieds.
  return `<defs>${defs}</defs><g transform="translate(${cx} ${cy}) scale(${ECHELLE}) translate(${-cx} ${-cy})">${s}</g>`
}

/** Les auras des cinq personnages. Au niveau 0, pas encore d'aura. */
export function auras(niveaux: Record<Role, number>): string {
  const presents = NOMS_ROLES.filter(r => niveaux[r] > 0)
  return presents.length ? cadre(STYLE + presents.map(r => aura(r, niveaux[r])).join('')) : ''
}

/** L'éclat d'une montée de niveau : joué une fois, puis invisible. */
export function eclat(role: Role, niveau: number): string {
  const { px: cx, py } = PLACES[role]
  const cy = py - 22
  const { couleur } = ROLES[role]
  return cadre(
    '<style>text{font-family:Inter,"Segoe UI",system-ui,sans-serif}@keyframes e{0%{transform:scale(.2);opacity:1}100%{transform:scale(1);opacity:0}}.e{animation:e 1.4s ease-out both;transform-box:fill-box;transform-origin:center}' +
      '@keyframes n{0%{transform:translateY(16px);opacity:0}15%,75%{opacity:1}100%{transform:translateY(-22px);opacity:0}}.n{animation:n 3.2s ease-out both}@media (prefers-reduced-motion:reduce){.e{display:none}.n{animation-timing-function:steps(1)}}</style>' +
      `<circle class="e" cx="${cx}" cy="${cy}" r="56" fill="none" stroke="#ffe08a" stroke-width="5"/><circle class="e" style="animation-delay:.25s" cx="${cx}" cy="${cy}" r="42" fill="none" stroke="${couleur}" stroke-width="4"/>` +
      `<text class="n" x="${cx}" y="${cy - 32}" font-size="19" font-weight="800" text-anchor="middle" fill="#ffe08a" stroke="#1a1204" stroke-width="4" paint-order="stroke">${xml(`Niveau ${niveau} !`)}</text>`,
  )
}

/** La lumière de la saison et ses particules : pétales, lucioles, feuilles mortes, ou givre et flocons légers. Les arbres et le sol sont dans le décor. */
export function ambiance(saison: Saison, vue: Vue): string {
  const hasard = suite({ printemps: 11, ete: 22, automne: 33, hiver: 44 }[saison])
  const [teinte, force] = ({ printemps: ['#ffb7d5', 0.03], ete: ['#ffc23d', 0.1], automne: ['#e8641e', 0.05], hiver: ['#5ea9ff', 0.05] } as const)[saison]
  let s = `<rect x="-153" width="1386" height="780" fill="${teinte}" fill-opacity="${force}"/>`
  if (saison === 'hiver' || saison === 'ete') {
    const couleur = saison === 'hiver' ? '#e8f6ff' : '#fff0b0'
    for (let j = 0; j < (saison === 'hiver' ? 18 : 44); j++) {
      const [x, y, r] = [hasard(-140, 1220), saison === 'hiver' ? hasard(200, 760) : hasard(260, 740), hasard(1.6, 3.4)]
      const forme = saison === 'hiver' ? `<path d="M0 ${n(-r * 2)}L${n(r * 0.45)} 0L0 ${n(r * 2)}L${n(-r * 0.45)} 0ZM${n(-r * 2)} 0L0 ${n(r * 0.45)}L${n(r * 2)} 0L0 ${n(-r * 0.45)}Z" fill="${couleur}"/>` : `<circle r="${n(r)}" fill="${couleur}"/>`
      s += `<g transform="translate(${n(x)} ${n(y)})"><g class="s" style="${temps(hasard(2.4, 5), hasard(0, 5))}">${forme}</g></g>`
    }
    for (let j = 0; saison === 'hiver' && j < 90; j++) {
      const duree = hasard(14, 30)
      s += `<g transform="translate(${n(hasard(-240, 1220))} -10)"><circle class="c" r="${n(hasard(0.9, 2.3))}" fill="#fff" fill-opacity=".85" style="--x:${n(hasard(-40, 110))}px;--y:810px;--r:0deg;${temps(duree, hasard(0, duree))}"/></g>`
    }
  } else {
    const couleurs = saison === 'printemps' ? ['#ffc4dd', '#ff9fc6', '#fff0f6'] : ['#e8641e', '#f2a33a', '#b8431a']
    for (let j = 0; j < 28; j++) {
      const duree = hasard(11, 20)
      s += `<g transform="translate(${n(hasard(-240, 1200))} -20)"><path class="c" d="M0 -5Q5 0 0 5Q-5 0 0 -5Z" fill="${couleurs[j % 3]}" style="--x:${n(hasard(60, 220))}px;--y:830px;--r:${n(hasard(300, 900))}deg;${temps(duree, hasard(0, duree))}"/></g>`
    }
  }
  return cadre(`${STYLE}<defs><clipPath id="v">${bordure(vue)}</clipPath></defs><g clip-path="url(#v)">${s}</g>`)
}
