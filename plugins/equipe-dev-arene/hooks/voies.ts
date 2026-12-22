// Rails et wagonnets, d'après maquette/rails.py. Les tracés et les portes viennent de Blender (gares.ts), en px 1080 × 780.
import type { Route, Trajet } from '../types'
import { ECHELLE, MAX_SVG, cadre, large, n, xml } from './dessin'
import { PLANCHE, PORTES, VOIES } from './gares'
import { TRONCON, chargement } from './trajets'

type Point = readonly [number, number]
const K = (1080 / 66) * ECHELLE
const COS = Math.cos((58 * Math.PI) / 180)
const CASE = 84
/** Taille d'un wagonnet sur la carte. */
const WAGON = Math.round(CASE * ECHELLE)
const OR = '#ffc83d'
const ROUGE = '#ff5148'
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
/** Le marché se traverse à découvert : la voie ne s'y arrête pas à la porte. */
const DEHORS = /^marche/
/** La part visible d'une voie, d'une porte à l'autre. */
function visible(route: Route): Point {
  const [[de, a], [vers, b]] = VOIES[route].gares
  return [DEHORS.test(de) ? 0 : a, DEHORS.test(vers) ? 1 : b]
}
function voie(route: Route): Point[] {
  const [a, b] = visible(route)
  return Array.from({ length: 41 }, (_, i) => auPoint(VOIES[route].points, a + ((b - a) * i) / 40))
}
const longueur = (p: readonly Point[]) => p.slice(1).reduce((somme, b, i) => somme + distance(p[i] ?? b, b), 0)
const adoucir = (x: number) => x * x * (3 - 2 * x) * 0.5 + x * 0.5

/** Quand le wagonnet atteint une part de son tronçon : l'inverse d'`adoucir`. */
function moment(part: number): number {
  let [a, b] = [0, 1]
  for (let i = 0; i < 12; i++) adoucir((a + b) / 2) < part ? (a = (a + b) / 2) : (b = (a + b) / 2)
  return a
}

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
/** Les lignes sur les rails : pleines là où un ticket est passé, en pointillés là où il doit encore passer. Rien à montrer : pas de dessin. */
export const dorure = (faites: readonly Route[], restantes: readonly Route[] = []) =>
  faites.length + restantes.length
    ? cadre(
        restantes.map(r => rails(voie(r), OR, 'stroke-dasharray="3 7" stroke-opacity=".85"')).join('') +
          faites.map(r => rails(voie(r), OR)).join(''),
      )
    : ''

/**
 * Un trajet dans son propre dessin, avec les portes qu'il ouvre, qui ne dépend que de lui : l'activité des agents ne le redessine pas et ne le fait donc pas repartir.
 * `k` grossit la clé quand le panneau est étroit.
 */
export function wagonnet(t: Trajet, images: Record<string, string>, suivi: boolean, k: number): string {
  const image = images[chargement(t)]
  const total = t.legs.length
  const planche = images['portes']
  if (!image || total === 0) return ''
  const PAS = 20
  const retour = t.legs[0]?.retour === true
  const pct = (part: number) => `${Math.round(part * 1e4) / 100}%`
  const quandLeg = (i: number, part: number) => pct((i + Math.min(0.999, Math.max(0, part))) / total)
  const avance: string[] = []
  const cases: string[] = []
  const montre: string[] = []
  let derniere = -1
  let traces = ''
  let regles = ''
  let defs = ''
  let ouvertures = ''
  let caches = ''
  for (const [i, { route }] of t.legs.entries()) {
    const { points: trace, gares } = VOIES[route]
    const p = retour ? [...trace].reverse() : trace
    const portes = (retour ? [...gares].reverse().map(([g, part]) => [g, 1 - part] as const) : gares)
    const points = Array.from({ length: PAS + 1 }, (_, j) => auPoint(p, adoucir(j / PAS)))
    for (const [j, [x, y]] of points.entries()) {
      // Le dernier point d'un tronçon tombe juste avant le premier du suivant : le wagonnet traverse le bâtiment sans qu'on le voie.
      const quand = i === total - 1 && j === PAS ? '100%' : quandLeg(i, j / PAS)
      avance.push(`${quand}{transform:translate(${n(x)}px,${n(y)}px)}`)
      const a = points[Math.min(j, PAS - 1)] ?? [x, y]
      const b = points[Math.min(j, PAS - 1) + 1] ?? [x, y]
      const angle = (Math.atan2(-(b[1] - a[1]) / COS, b[0] - a[0]) * 180) / Math.PI + 45
      const direction = Math.round((((angle % 360) + 360) % 360) / 22.5) % 16
      if (direction !== derniere) cases.push(`${quand}{transform:translateX(${-direction * CASE}px)}`)
      derniere = direction
    }
    // Il sort de l'ombre d'un bâtiment, et disparaît dans le suivant. Au marché, à découvert, il reste visible.
    const [entree, sortie] = [portes[0]?.[0] ?? '', portes[1]?.[0] ?? '']
    const noir = sortie === 'grotte' ? 1 : 0.96
    montre.push(`${quandLeg(i, 0)}{opacity:${DEHORS.test(entree) && i > 0 ? 1 : 0}}${quandLeg(i, 0.05)}{opacity:1}${quandLeg(i, noir - 0.05)}{opacity:1}${quandLeg(i, noir)}{opacity:${DEHORS.test(sortie) && i < total - 1 ? 1 : 0}}`)

    const long = longueur(p)
    for (const [j, [gare, part]] of portes.entries()) {
      const porte = PORTES[gare]
      if (!porte) continue
      // Un peu en retrait du bord de la planche, où les portes voisines bavent.
      const [x, y, l, h] = [porte.boite[0] + 1, porte.boite[1] + 1, porte.boite[2] - 2, porte.boite[3] - 2]
      const id = `${i}${j}`
      const a = moment(part - 44 / long)
      const b = moment(part + 24 / long)
      // La porte se lève quand le wagonnet approche et retombe derrière lui.
      const [leve, baisse] = [Math.max(0, a - 0.06), Math.min(1, Math.max(b, a + 0.1))]
      regles +=
        `@keyframes p${id}{0%,${quandLeg(i, leve)}{transform:translateY(${n(h)}px)}${quandLeg(i, leve + 0.07)}{transform:none}${quandLeg(i, Math.min(0.93, baisse))}{transform:none}${quandLeg(i, Math.min(1, baisse + 0.07))},100%{transform:translateY(${n(h)}px)}}.p${id}{animation-name:p${id}}`
      defs += `<clipPath id="c${id}"><rect class="a p${id}" x="${n(x)}" y="${n(y)}" width="${n(l)}" height="${n(h)}"/></clipPath>`
      if (planche) ouvertures += `<g clip-path="url(#c${id})"><svg x="${n(x)}" y="${n(y)}" width="${n(l)}" height="${n(h)}" viewBox="${n(porte.x + 1)} 1 ${n(l)} ${n(h)}"><use href="#planche"/></svg></g>`
      if (porte.devant) {
        // Le mur ne passe devant le wagonnet que pendant qu'il franchit la porte.
        const [dedans, dehors] = j === 0 ? [0, moment(part + 15 / long)] : [moment(part - 15 / long), 1]
        regles += `@keyframes w${id}{0%{opacity:${i === 0 && dedans === 0 ? 1 : 0}}${dedans > 0 || i > 0 ? `${quandLeg(i, dedans)}{opacity:1}` : ''}${quandLeg(i, dehors)}{opacity:0}100%{opacity:0}}.w${id}{animation-name:w${id};animation-timing-function:steps(1,end)}`
        caches += `<path class="a w${id}" d="${porte.devant}" fill="#000"/>`
      }
    }
    const [debut, fin] = visible(route)
    const [de, a] = retour ? [1 - fin, 1 - debut] : [debut, fin]
    const reste = (part: number) => n(100.5 * (1 - Math.min(1, Math.max(0, (adoucir(part) - de) / (a - de)))))
    const trait = Array.from({ length: 13 }, (_, j) => `${pct((i + j / 12) / total)}{stroke-dashoffset:${reste(j / 12)}}`)
    regles += `@keyframes t${i}{0%{stroke-dashoffset:100.5}${trait.join('')}100%{stroke-dashoffset:0}}.t${i}{animation-name:t${i}}`
    const rail = retour ? voie(route).reverse() : voie(route)
    traces += rails(rail, retour ? ROUGE : OR, `class="a t${i}" pathLength="100" stroke-dasharray="100 101" stroke-dashoffset="100.5"`)
  }
  cases.push(`100%{transform:translateX(${-derniere * CASE}px)}`)
  const duree = (total * TRONCON) / 1000
  const cle = `${retour ? '↩ ' : ''}${t.cle}`
  const w = large(cle, 11 * k) + 18 * k
  const pastille = retour ? ['#6e1010', '#ff8a80', '#fff'] : suivi ? ['#3c2804', '#fbbf24', '#ffe08a'] : ['#0c1428', '#ffffff', '#fff']
  const svg = cadre(
    `<style>text{font-family:Inter,"Segoe UI",system-ui,sans-serif}.a{animation-duration:${duree}s;animation-timing-function:linear;animation-fill-mode:both}` +
      `@keyframes m{${avance.join('')}}.m{animation-name:m}@keyframes d{${cases.join('')}}.d{animation-name:d;animation-timing-function:steps(1,end)}` +
      `@keyframes o{${montre.join('')}}.o{animation-name:o}${regles}` +
      `@media (prefers-reduced-motion:reduce){.a{animation:none}.o,.f{display:none}}</style>` +
      `<defs>${planche ? `<image id="planche" href="data:image/webp;base64,${planche}" width="${PLANCHE.l}" height="${PLANCHE.h}" preserveAspectRatio="none"/>` : ''}${defs}` +
      `<mask id="w" maskUnits="userSpaceOnUse" x="-153" y="0" width="1386" height="780"><rect x="-153" width="1386" height="780" fill="#fff"/>${caches}</mask></defs><g class="f">${ouvertures}</g>${traces}` +
      `<g class="a o"><g mask="url(#w)"><g class="a m"><svg x="${-WAGON / 2}" y="${n(-WAGON * 0.723 - 3)}" width="${WAGON}" height="${WAGON}" viewBox="0 0 ${CASE} ${CASE}">` +
      `<image class="a d" href="data:image/webp;base64,${image}" width="${CASE * 16}" height="${CASE}"/></svg></g></g>` +
      `<g class="a m"><rect x="${n(-w / 2)}" y="${n(-44 - 18 * k)}" width="${n(w)}" height="${n(18 * k)}" rx="${n(9 * k)}" fill="${pastille[0]}" fill-opacity=".86" stroke="${pastille[1]}" stroke-opacity="${retour || suivi ? 1 : 0.3}"/>` +
      `<text x="0" y="${n(-44 - 5 * k)}" font-size="${n(11 * k)}" font-weight="700" text-anchor="middle" fill="${pastille[2]}">${xml(cle)}</text></g></g>`,
  )
  return svg.length <= MAX_SVG ? svg : ''
}
