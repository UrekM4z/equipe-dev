// Le dragon du village et l'incendie (PLAN-VILLAGE.md §7 bis, d'après maquette/dragon_ciel.py).
// Ces dessins ne changent qu'avec la vue : l'activité des agents ne les fait pas repartir.
import type { Role } from '../types'
import { bordure, cadre, n } from './dessin'
import type { Vue } from './dessin'
import { SILHOUETTES } from './gares'
import { STYLE, feu } from './vivant'

/** Côté d'une case de vol dans la bande, et à l'écran. */
const CASE = 170
const VOL = 104
const image = (images: Record<string, string>, nom: string, l: number, h: number) =>
  `<image id="${nom}" href="data:image/webp;base64,${images[`dragon_${nom}`] ?? ''}" width="${l}" height="${h}"/>`
const case_ = (classe: string, nom: string, miroir = false) =>
  `<g class="${classe}"${miroir ? ` transform="translate(${VOL} 0) scale(-1 1)"` : ''}><svg width="${VOL}" height="${VOL}" preserveAspectRatio="none" viewBox="7 0 ${CASE - 9} ${CASE}"><use class="${nom === 'vol' ? 'bat' : `${classe}b`}" href="#${nom}"/></svg></g>`

// Un aller-retour en 46 s ; à chaque bout, un demi-tour incliné entre 44 et 50 %, puis entre 94 et 100 %.
const CIEL =
  '<style>.ciel{animation:ciel 46s ease-in-out infinite}.bob{animation:bob 2.4s ease-in-out infinite}.bat{animation:bat 1.1s steps(8) infinite}' +
  '@keyframes ciel{' +
  ([[0, 830, 62], [44, 190, 34], [45.5, 155, 38], [47, 138, 60], [48.5, 155, 84], [50, 190, 88], [94, 810, 110], [95.5, 848, 106], [97, 868, 88], [98.5, 852, 70], [100, 830, 62]] as const)
    .map(([t, x, y]) => `${t}%{transform:translate(${x}px,${y}px)${t >= 44 && t !== 50 && t < 100 ? ';animation-timing-function:linear' : ''}}`)
    .join('') +
  `}@keyframes bob{50%{transform:translateY(-8px)}}@keyframes bat{to{transform:translateX(${-8 * CASE}px)}}` +
  '.va{animation:va 46s infinite}.vr{animation:vr 46s infinite}.t1{animation:t1 46s infinite}.t2{animation:t2 46s infinite}' +
  '@keyframes va{0%,43.99%{opacity:1}44%,99.99%{opacity:0}100%{opacity:1}}@keyframes vr{0%,49.99%{opacity:0}50%,93.99%{opacity:1}94%,100%{opacity:0}}' +
  '@keyframes t1{0%,43.99%{opacity:0}44%,49.99%{opacity:1}50%,100%{opacity:0}}@keyframes t2{0%,93.99%{opacity:0}94%,99.99%{opacity:1}100%{opacity:0}}' +
  `.t1b{animation:t1b 46s infinite}.t2b{animation:t2b 46s infinite}` +
  `@keyframes t1b{0%,44%{transform:none;animation-timing-function:steps(16,jump-none)}50%,100%{transform:translateX(${-15 * CASE}px)}}` +
  `@keyframes t2b{0%,94%{transform:none;animation-timing-function:steps(16,jump-none)}100%{transform:translateX(${-15 * CASE}px)}}` +
  '@media (prefers-reduced-motion:reduce){.ciel,.bob,.bat,.va,.vr,.t1,.t2,.t1b,.t2b{animation:none}.vr,.t1,.t2{display:none}.ciel{transform:translate(560px,60px)}}</style>'

const dansLaVue = (vue: Vue, contenu: string) => `<defs><clipPath id="vue">${bordure(vue)}</clipPath></defs><g clip-path="url(#vue)">${contenu}</g>`

/** Tout va bien : il vole dans le ciel. */
export const dragonCalme = (images: Record<string, string>, vue: Vue) =>
  images.dragon_vol
    ? cadre(
        `${CIEL}<defs>${image(images, 'vol', 8 * CASE, CASE)}${image(images, 'virage', 16 * CASE, CASE)}</defs>` +
          dansLaVue(vue, `<g class="ciel"><g class="bob">${case_('va', 'vol')}${case_('t1', 'virage')}${case_('vr', 'vol', true)}${case_('t2', 'virage', true)}</g></g>`),
      )
    : ''

/** Il se pose dans la prairie, à droite de l'arbre : coin de sa case, et échelle de l'image (case de 263 × 210). Plus petit dans le panneau étroit, sous les étiquettes. */
const PERCHE = { x: 578, y: 496, k: 0.9 }
const PERCHE_ETROITE = { x: 590, y: 592, k: 0.7 }
/** Quand il touche le sol, en secondes ; les bâtiments prennent feu ensuite, l'un après l'autre. */
const POSE = 2.6

/** Alerte : il descend du ciel, se pose et crache du feu. */
export const dragonColere = (images: Record<string, string>, vue: Vue, compact: boolean) => {
  if (!images.dragon_alerte) return ''
  const { x, y, k } = compact ? PERCHE_ETROITE : PERCHE
  return cadre(
    STYLE +
      `<style>@keyframes bat{to{transform:translateX(${-8 * CASE}px)}}.bat{animation:bat .7s steps(8) infinite}` +
      `@keyframes pique{0%{transform:translate(900px,-60px) scale(.8)}60%{transform:translate(640px,110px) scale(1.2)}100%{transform:translate(${n(x + 22)}px,${n(y - 6)}px) scale(${n(k * 1.9)})}}` +
      `.pique{animation:pique ${POSE}s cubic-bezier(.4,0,.5,1) both,part .25s ${POSE}s linear forwards}@keyframes part{to{opacity:0}}` +
      `.pose{animation:arrive .25s ${POSE}s linear both}@keyframes arrive{from{opacity:0}}` +
      '@keyframes crache{to{transform:translateX(-2104px)}}.crache{animation:crache .9s steps(8) infinite}' +
      '@media (prefers-reduced-motion:reduce){.pique{display:none}.pose,.crache{animation:none}}</style>' +
      `<defs>${LUEUR}${image(images, 'vol', 8 * CASE, CASE)}</defs>` +
      dansLaVue(
        vue,
        `<g class="pique"><svg width="${VOL}" height="${VOL}" preserveAspectRatio="none" viewBox="7 0 ${CASE - 9} ${CASE}"><use class="bat" href="#vol"/></svg></g>` +
          `<g class="pose"><svg x="${x}" y="${y}" width="${n(263 * k)}" height="${n(210 * k)}" viewBox="0 0 263 210"><image class="crache" href="data:image/webp;base64,${images.dragon_alerte}" width="2104" height="210"/>${feu([44, 196, 2.2], 1)}${feu([70, 200, 1.7], 3)}</svg></g>`,
      ),
  )
}

const LUEUR = '<radialGradient id="g"><stop offset="0" stop-color="#ff7a1a" stop-opacity=".6"/><stop offset="1" stop-color="#ff5a00" stop-opacity="0"/></radialGradient>'

type Foyer = readonly [number, number, number]
/** Les bâtiments dans l'ordre où ils prennent, et leurs foyers : place et taille. */
const FOYERS: readonly { role: Role; feux: readonly Foyer[] }[] = [
  { role: 'backend', feux: [[470, 492, 1.9], [496, 466, 2.2], [522, 494, 1.8]] },
  { role: 'testeur', feux: [[628, 372, 1.9], [664, 350, 1.6], [704, 372, 2]] },
  { role: 'frontend', feux: [[432, 356, 1.7], [480, 356, 2.1], [456, 326, 1.5]] },
  { role: 'reviewer', feux: [[768, 398, 1.6], [820, 396, 1.4], [776, 446, 1.7], [832, 446, 1.6]] },
  { role: 'lead', feux: [[94, 416, 1.7], [140, 392, 2.2], [184, 418, 1.7], [120, 452, 1.4]] },
]
/** L'herbe qui brûle entre les bâtiments. */
const HERBE: readonly Foyer[] = [[560, 440, 1], [590, 480, 1.2], [345, 470, 1.1], [300, 400, 0.9], [850, 590, 1.1], [410, 545, 0.9]]

/** Le village brûle : ciel rouge, bâtiments noircis, foyers, fumée et braises. */
export function incendie(vue: Vue): string {
  let i = 0
  const prend = (retard: number, contenu: string) => `<g class="prend" style="animation-delay:${n(retard)}s">${contenu}</g>`
  const fumee = ([x, y, t]: Foyer, j: number) =>
    [0, 1, 2].map(m => `<circle class="noire" cx="${n(x)}" cy="${n(y - 12 * t)}" r="${n(8 * t)}" fill="url(#suie)" style="animation-duration:${n(4 + (j % 3) * 0.6)}s;animation-delay:-${n(m * 1.4 + j * 0.5)}s"/>`).join('')
  const batiments = FOYERS.map(({ role, feux }, rang) =>
    prend(POSE + 0.6 + rang * 1.1, `<path d="${SILHOUETTES[role]}" fill="#160603" fill-opacity=".5"/>` + feux.map(f => fumee(f, i) + feu(f, i++)).join('')),
  )
  const herbe = HERBE.map((f, j) => prend(POSE + 1 + j * 0.8, `<ellipse cx="${f[0]}" cy="${f[1]}" rx="${n(15 * f[2])}" ry="${n(6 * f[2])}" fill="#1a0a05" fill-opacity=".55"/>` + feu(f, i++)))
  const braises = Array.from({ length: 36 }, (_, j) => {
    const [x, y] = [(j * 197) % 1260 - 90, 360 + ((j * 83) % 380)]
    return `<circle class="v monte" cx="${x}" cy="${y}" r="${n(0.9 + (j % 3) * 0.4)}" fill="#ffab3d" style="--x:${((j * 37) % 90) - 30}px;--y:${-130 - (j % 5) * 30}px;animation-duration:${n(4 + (j % 6) * 0.7)}s;animation-delay:-${n(j * 0.43)}s"/>`
  })
  return cadre(
    STYLE +
      '<style>.prend{animation:prend 1.4s ease-out both}@keyframes prend{from{opacity:0}}' +
      '.noire{transform-box:fill-box;transform-origin:50% 50%;opacity:0;animation:noire linear infinite}' +
      '@keyframes noire{0%{transform:scale(.5);opacity:0}15%{opacity:1}100%{transform:translate(26px,-88px) scale(2.9);opacity:0}}' +
      '@media (prefers-reduced-motion:reduce){.prend,.noire{animation:none}}</style>' +
      '<defs><linearGradient id="rouge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b0503" stop-opacity=".86"/><stop offset=".22" stop-color="#c03a08" stop-opacity=".66"/><stop offset=".5" stop-color="#7a2806" stop-opacity=".5"/><stop offset="1" stop-color="#2a0c04" stop-opacity=".62"/></linearGradient>' +
      `<radialGradient id="suie"><stop offset="0" stop-color="#140c0c" stop-opacity=".62"/><stop offset="1" stop-color="#1c1312" stop-opacity="0"/></radialGradient>${LUEUR}</defs>` +
      dansLaVue(
        vue,
        prend(0.4, '<rect x="-153" width="1386" height="780" fill="url(#rouge)"/>') +
          prend(POSE + 1, '<ellipse class="v souffle" cx="560" cy="430" rx="430" ry="190" fill="url(#g)" opacity=".5"/>') + herbe.join('') + batiments.join('') + prend(POSE, braises.join('')),
      ),
  )
}
