// Rails et wagonnets, d'après maquette/rails.py. Tracés copiés de blender/rendus/vallee.json (routes), en px 1080 × 780.
import type { Route, Trajet } from '../types'
import { ECHELLE, MAX_SVG, cadre, large, n, xml } from './dessin'
import { TRONCON, chargement } from './trajets'

type Point = readonly [number, number]
const ROUTES: Record<Route, readonly Point[]> = {
  'c-f': [[196.4, 470.7], [204.3, 468.1], [215.0, 464.7], [227.7, 460.2], [241.8, 455.2], [256.5, 450.1], [271.1, 445.0], [284.9, 439.7], [297.1, 434.6], [308.1, 429.7], [318.7, 424.8], [328.9, 419.6], [338.9, 414.2], [348.4, 408.6], [357.7, 402.9], [366.7, 397.2], [375.4, 391.6], [384.0, 385.5], [392.7, 378.5], [401.2, 371.0], [409.4, 363.4], [416.9, 356.3], [423.6, 350.2], [429.3, 345.0], [433.6, 341.1]],
  'c-a': [[196.4, 470.7], [203.1, 473.6], [212.2, 477.6], [223.1, 482.1], [235.2, 487.2], [247.7, 492.6], [260.0, 498.1], [271.6, 503.4], [281.7, 508.6], [290.7, 513.6], [299.4, 518.8], [307.6, 524.0], [315.5, 529.3], [323.1, 534.8], [330.3, 540.2], [337.2, 545.8], [343.8, 551.5], [350.2, 557.7], [356.4, 564.6], [362.4, 571.8], [368.1, 579.0], [373.2, 585.9], [377.7, 592.1], [381.5, 597.3], [384.5, 601.2]],
  'f-r': [[433.6, 341.1], [435.9, 345.1], [438.7, 350.4], [442.1, 356.7], [445.9, 363.6], [450.2, 370.9], [454.7, 378.2], [459.4, 385.1], [464.3, 391.3], [469.4, 397.1], [474.8, 402.9], [480.4, 408.5], [486.3, 413.8], [492.5, 419.0], [499.0, 423.9], [505.8, 428.6], [512.9, 433.2], [521.0, 437.8], [530.2, 442.7], [540.0, 447.6], [550.0, 452.4], [559.5, 457.0], [568.2, 461.1], [575.5, 464.6], [580.9, 467.2]],
  'a-r': [[384.5, 601.2], [388.2, 596.9], [393.0, 590.9], [398.7, 583.9], [405.2, 576.3], [412.1, 568.4], [419.3, 560.4], [426.6, 552.8], [433.9, 546.0], [441.1, 539.9], [448.6, 534.2], [456.3, 528.6], [464.2, 523.0], [472.4, 517.4], [480.9, 512.0], [489.6, 506.8], [498.7, 501.7], [508.7, 496.6], [519.9, 491.5], [531.8, 486.4], [543.8, 481.6], [555.3, 477.2], [565.7, 473.2], [574.4, 469.8], [580.9, 467.2]],
  'r-m': [[580.9, 467.2], [587.2, 466.7], [595.7, 465.9], [605.7, 465.0], [616.9, 464.1], [628.6, 463.2], [640.4, 462.5], [651.8, 461.8], [662.3, 461.4], [672.0, 461.2], [681.6, 461.2], [691.2, 461.3], [700.6, 461.6], [710.0, 462.0], [719.3, 462.5], [728.6, 463.1], [737.9, 463.8], [747.5, 464.7], [757.8, 466.1], [768.3, 467.8], [778.7, 469.6], [788.4, 471.5], [797.1, 473.1], [804.5, 474.4], [810.0, 475.4]],
  'm-d': [[810.0, 475.4], [813.8, 473.4], [818.8, 470.7], [824.8, 467.4], [831.4, 463.6], [838.5, 459.6], [845.6, 455.7], [852.6, 452.1], [859.1, 449.2], [865.4, 446.9], [871.8, 445.1], [878.3, 443.5], [884.8, 441.9], [891.2, 440.4], [897.4, 438.6], [903.3, 436.5], [909.0, 434.0], [914.5, 430.7], [920.1, 426.7], [925.6, 422.3], [930.8, 417.8], [935.7, 413.4], [940.0, 409.4], [943.6, 406.0], [946.4, 403.5]],
}
/** Partie visible de chaque voie, sans les bouts cachés par les bâtiments. */
const VISIBLE: Partial<Record<Route, Point>> = { 'm-d': [0.2, 0.96], 'c-f': [0.16, 0.9], 'f-r': [0.1, 0.84] }
const K = (1080 / 66) * ECHELLE
const COS = Math.cos((58 * Math.PI) / 180)
const CASE = 84
/** Taille d'un wagonnet sur la carte. */
const WAGON = Math.round(CASE * ECHELLE)
const OR = '#ffc83d'
const ROUGE = '#ff5148'
/** Ce qui passe devant les rails, puis devant les wagonnets : feuillage de l'arbre, arène, étals. */
const DEVANT_RAILS = [[388, 556, 33, 32], [580, 456, 50, 38], [815, 460, 42, 30]] as const
const FEUILLAGE = [388, 552, 30, 29] as const
const ARENE = [580, 456, 50, 38] as const

const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])
function auPoint(p: readonly Point[], part: number): Point {
  let reste = part * p.slice(1).reduce((somme, b, i) => somme + distance(p[i] ?? b, b), 0)
  for (const [i, b] of p.slice(1).entries()) {
    const a = p[i] ?? b
    const d = distance(a, b)
    if (d > 0 && reste <= d) return [a[0] + ((b[0] - a[0]) * reste) / d, a[1] + ((b[1] - a[1]) * reste) / d]
    reste -= d
  }
  return p[p.length - 1] ?? [0, 0]
}
function voie(route: Route): Point[] {
  const [a, b] = VISIBLE[route] ?? [0.15, 0.86]
  return Array.from({ length: 41 }, (_, i) => auPoint(ROUTES[route], a + ((b - a) * i) / 40))
}
const adoucir = (x: number) => x * x * (3 - 2 * x) * 0.5 + x * 0.5

/** Les deux rails d'une voie : le tracé décalé de chaque côté, à la hauteur du rail. */
function rails(p: readonly Point[], couleur: string, plus = ''): string {
  return [-0.62, 0.62]
    .map(cote => {
      const points = p.map(([x, y], i) => {
        const a = p[Math.max(0, i - 1)] ?? [x, y]
        const b = p[Math.min(p.length - 1, i + 1)] ?? [x, y]
        const du = b[0] - a[0]
        const dv = -(b[1] - a[1]) / COS
        const norme = Math.hypot(du, dv) || 1
        return `${n(x - (dv / norme) * cote * K)},${n(y - (du / norme) * cote * K * COS - 3.6)}`
      })
      return `<path d="M${points.join(' L')}" fill="none" stroke="${couleur}" stroke-width="2" stroke-linecap="round" ${plus}/>`
    })
    .join('')
}
const masque = (id: string, trous: readonly (readonly number[])[]) =>
  `<mask id="${id}" maskUnits="userSpaceOnUse" x="-153" y="0" width="1386" height="780"><rect x="-153" width="1386" height="780" fill="#fff"/>` +
  trous.map(([x, y, rx, ry]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#000"/>`).join('') + '</mask>'

/** Les lignes sur les rails : pleines là où un ticket est passé, en pointillés là où il doit encore passer. Rien à montrer : pas de dessin. */
export const dorure = (faites: readonly Route[], restantes: readonly Route[] = []) =>
  faites.length + restantes.length
    ? cadre(
        `<defs>${masque('r', DEVANT_RAILS)}</defs><g mask="url(#r)">` +
          restantes.map(r => rails(voie(r), OR, 'stroke-dasharray="3 7" stroke-opacity=".85"')).join('') +
          faites.map(r => rails(voie(r), OR)).join('') + '</g>',
      )
    : ''

/**
 * Un trajet dans son propre dessin, qui ne dépend que de lui : l'activité des agents ne le redessine pas et ne le fait donc pas repartir.
 * `k` grossit la clé quand le panneau est étroit.
 */
export function wagonnet(t: Trajet, images: Record<string, string>, suivi: boolean, k: number): string {
  const image = images[chargement(t)]
  const total = t.legs.length
  if (!image || total === 0) return ''
  const PAS = 20
  const retour = t.legs[0]?.retour === true
  const pct = (part: number) => `${Math.round(part * 1e4) / 100}%`
  const avance: string[] = []
  const cases: string[] = []
  let derniere = -1
  let traces = ''
  let regles = ''
  for (const [i, { route }] of t.legs.entries()) {
    const p = retour ? voie(route).reverse() : voie(route)
    const points = Array.from({ length: PAS + 1 }, (_, j) => auPoint(p, adoucir(j / PAS)))
    for (const [j, [x, y]] of points.entries()) {
      // Le dernier point d'un tronçon tombe juste avant le premier du suivant : le wagonnet passe sous le bâtiment.
      const quand = pct((i + (j === PAS && i < total - 1 ? 0.999 : j / PAS)) / total)
      avance.push(`${quand}{transform:translate(${n(x)}px,${n(y)}px)}`)
      const a = points[Math.min(j, PAS - 1)] ?? [x, y]
      const b = points[Math.min(j, PAS - 1) + 1] ?? [x, y]
      const angle = (Math.atan2(-(b[1] - a[1]) / COS, b[0] - a[0]) * 180) / Math.PI + 45
      const direction = Math.round((((angle % 360) + 360) % 360) / 22.5) % 16
      if (direction !== derniere) cases.push(`${quand}{transform:translateX(${-direction * CASE}px)}`)
      derniere = direction
    }
    const trait = Array.from({ length: 9 }, (_, j) => `${pct((i + j / 8) / total)}{stroke-dashoffset:${n(100.5 * (1 - adoucir(j / 8)))}}`)
    regles += `@keyframes t${i}{0%{stroke-dashoffset:100.5}${trait.join('')}100%{stroke-dashoffset:0}}.t${i}{animation-name:t${i}}`
    traces += rails(p, retour ? ROUGE : OR, `class="a t${i}" pathLength="100" stroke-dasharray="100 101" stroke-dashoffset="100.5"`)
  }
  cases.push(`100%{transform:translateX(${-derniere * CASE}px)}`)
  const duree = (total * TRONCON) / 1000
  const cle = `${retour ? '↩ ' : ''}${t.cle}`
  const w = large(cle, 11 * k) + 18 * k
  const pastille = retour ? ['#6e1010', '#ff8a80', '#fff'] : suivi ? ['#3c2804', '#fbbf24', '#ffe08a'] : ['#0c1428', '#ffffff', '#fff']
  const passeArene = t.legs.some(l => l.route === 'r-m' || l.route === 'f-r')
  const svg = cadre(
    `<style>text{font-family:Inter,"Segoe UI",system-ui,sans-serif}.a{animation-duration:${duree}s;animation-timing-function:linear;animation-fill-mode:both}` +
      `@keyframes m{${avance.join('')}}.m{animation-name:m}@keyframes d{${cases.join('')}}.d{animation-name:d;animation-timing-function:steps(1,end)}` +
      `@keyframes o{0%{opacity:0}${n(8 / total)}%{opacity:1}${n(100 - 8 / total)}%{opacity:1}100%{opacity:0}}.o{animation-name:o}${regles}` +
      `@media (prefers-reduced-motion:reduce){.a{animation:none}.o{display:none}}</style>` +
      `<defs>${masque('r', DEVANT_RAILS)}${masque('w', passeArene ? [FEUILLAGE, ARENE] : [FEUILLAGE])}</defs><g mask="url(#r)">${traces}</g>` +
      `<g class="a o"><g mask="url(#w)"><g class="a m"><svg x="${-WAGON / 2}" y="${n(-WAGON * 0.723 - 3)}" width="${WAGON}" height="${WAGON}" viewBox="0 0 ${CASE} ${CASE}">` +
      `<image class="a d" href="data:image/webp;base64,${image}" width="${CASE * 16}" height="${CASE}"/></svg></g></g>` +
      `<g class="a m"><rect x="${n(-w / 2)}" y="${n(-44 - 18 * k)}" width="${n(w)}" height="${n(18 * k)}" rx="${n(9 * k)}" fill="${pastille[0]}" fill-opacity=".86" stroke="${pastille[1]}" stroke-opacity="${retour || suivi ? 1 : 0.3}"/>` +
      `<text x="0" y="${n(-44 - 5 * k)}" font-size="${n(11 * k)}" font-weight="700" text-anchor="middle" fill="${pastille[2]}">${xml(cle)}</text></g></g>`,
  )
  return svg.length <= MAX_SVG ? svg : ''
}
