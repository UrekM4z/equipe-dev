// Ce qui vit dans le décor : la lave de la forge, les feux de l'arène, les lumières de l'arbre. Et la lueur dorée du bâtiment survolé.
// Ces dessins ne dépendent de rien : l'activité des agents ne les fait donc jamais repartir.
import type { Role } from '../types'
import { cadre, n } from './dessin'
import { EFFETS, SILHOUETTES } from './gares'

type Point = readonly [number, number]
const trace = (p: readonly Point[]) => `M${p.map(([x, y]) => `${n(x)},${n(y)}`).join(' ')}Z`
const bornes = (p: readonly Point[]) => {
  const xs = p.map(q => q[0])
  const ys = p.map(q => q[1])
  const [x, y] = [Math.min(...xs), Math.min(...ys)]
  return { x, y, l: Math.max(...xs) - x, h: Math.max(...ys) - y }
}
const rythme = (duree: number, retard: number) => `animation-duration:${n(duree)}s;animation-delay:-${n(retard)}s`

function lave(): string {
  const { bassin, coulee, four, cheminee } = EFFETS
  const b = bornes(bassin)
  const f = bornes(four)
  const c = bornes(coulee)
  const [bx, by] = [b.x + b.l / 2, b.y + b.h / 2]
  // Des plaques sombres dérivent sur le bassin, des bulles y crèvent ; dans le four, des langues de feu montent.
  const plaques = [0, 1, 2, 3, 4].map(i => `<ellipse class="v derive" cx="${n(b.x + b.l * (0.12 + 0.19 * i))}" cy="${n(b.y + b.h * (0.3 + 0.4 * ((i * 0.618) % 1)))}" rx="${n(b.l * 0.13)}" ry="${n(b.h * 0.1)}" fill="${i % 2 ? '#a81f00' : '#ffd257'}" opacity=".75" style="--x:${i % 2 ? 5 : -5}px;${rythme(4 + i * 0.7, i)}"/>`)
  const bulles = [0, 1, 2].map(i => `<circle class="v bulle" cx="${n(b.x + b.l * (0.28 + 0.22 * i))}" cy="${n(by + (i - 1) * 1.5)}" r="1.8" fill="#fff0a8" style="${rythme(2.2 + i * 0.5, i * 0.8)}"/>`)
  const vagues = [0, 1, 2, 3].map(i => `<rect class="v coule" x="${n(c.x)}" y="${n(c.y)}" width="${n(c.l)}" height="1.6" fill="${i % 2 ? '#ffe07a' : '#c52b00'}" opacity=".8" style="--y:${n(c.h)}px;${rythme(2, i * 0.5)}"/>`)
  const langues = [0, 1, 2, 3, 4].map(i => {
    const x = f.x + f.l * (0.14 + 0.18 * i)
    const h = f.h * (0.62 + 0.24 * ((i * 0.618) % 1))
    return `<path class="v langue" d="M${n(x - f.l * 0.13)} ${n(f.y + f.h)}Q${n(x - f.l * 0.1)} ${n(f.y + f.h - h * 0.5)} ${n(x)} ${n(f.y + f.h - h)}Q${n(x + f.l * 0.12)} ${n(f.y + f.h - h * 0.45)} ${n(x + f.l * 0.13)} ${n(f.y + f.h)}Z" fill="${i % 2 ? '#ffc93d' : '#ff7a12'}" opacity=".9" style="${rythme(0.9 + i * 0.17, i * 0.3)}"/>`
  })
  const braises = [0, 1, 2, 3, 4, 5].map(i => `<circle class="v monte" cx="${n(bx + (i - 2.5) * 4)}" cy="${n(by)}" r=".9" fill="#ffb03a" style="--x:${(i % 3) * 5 - 5}px;--y:-34px;${rythme(2.6 + i * 0.3, i * 0.7)}"/>`)
  const fumee = [0, 1, 2, 3].map(i => `<circle class="v fume" cx="${n(cheminee[0])}" cy="${n(cheminee[1])}" r="7" fill="#8a8791" style="--x:${12 + i * 3}px;${rythme(6, i * 1.5)}"/>`)
  return (
    `<defs><clipPath id="b"><path d="${trace(bassin)}"/></clipPath><clipPath id="c"><path d="${trace(coulee)}"/></clipPath><clipPath id="f"><path d="${trace(four)}"/></clipPath>` +
    '<radialGradient id="g"><stop offset="0" stop-color="#ff7a1a" stop-opacity=".6"/><stop offset="1" stop-color="#ff5a00" stop-opacity="0"/></radialGradient>' +
    '<linearGradient id="l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8f1d00"/><stop offset="1" stop-color="#ff8a1e"/></linearGradient></defs>' +
    `<ellipse class="v souffle" cx="${n(bx)}" cy="${n(by - 4)}" rx="${n(b.l * 1.1)}" ry="${n(b.l * 0.75)}" fill="url(#g)"/>` +
    `<g clip-path="url(#f)"><path d="${trace(four)}" fill="url(#l)"/>${langues.join('')}</g>` +
    `<g clip-path="url(#c)"><path d="${trace(coulee)}" fill="#ff7414"/>${vagues.join('')}</g>` +
    `<g clip-path="url(#b)"><path d="${trace(bassin)}" fill="#ff6a10"/>${plaques.join('')}${bulles.join('')}</g>` +
    `${braises.join('')}${fumee.join('')}`
  )
}

/** Un feu : trois flammes, sa lueur (`#g`) et ses étincelles. */
export function feu([x, y, taille]: readonly [number, number, number], i: number): string {
  const h = 13 * taille
  const flamme = (l: number, haut: number, couleur: string, duree: number) =>
    `<path class="v langue" d="M${n(x - l)} ${n(y)}C${n(x - l * 1.3)} ${n(y - haut * 0.45)} ${n(x - l * 0.2)} ${n(y - haut * 0.55)} ${n(x)} ${n(y - haut)}C${n(x + l * 0.35)} ${n(y - haut * 0.6)} ${n(x + l * 1.3)} ${n(y - haut * 0.4)} ${n(x + l)} ${n(y)}Q${n(x)} ${n(y + l * 0.6)} ${n(x - l)} ${n(y)}Z" fill="${couleur}" style="${rythme(duree, i * 0.37)}"/>`
  return (
    `<circle class="v souffle" cx="${n(x)}" cy="${n(y - h * 0.4)}" r="${n(h * 1.5)}" fill="url(#g)" style="${rythme(1.7, i * 0.4)}"/>` +
    flamme(h * 0.3, h, '#ff6a14', 0.8 + i * 0.07) + flamme(h * 0.2, h * 0.66, '#ffb52e', 0.65 + i * 0.05) + flamme(h * 0.1, h * 0.36, '#fff3b0', 0.5) +
    [0, 1].map(j => `<circle class="v monte" cx="${n(x + j * 3 - 1.5)}" cy="${n(y - h * 0.5)}" r=".8" fill="#ffc04a" style="--x:${j * 8 - 4}px;--y:${n(-h * 1.6)}px;${rythme(1.9 + j * 0.5, i * 0.5 + j)}"/>`).join('')
  )
}

function lumieres(): string {
  const lanternes = EFFETS.lanternes.map(([x, y], i) => `<circle class="v souffle" cx="${n(x)}" cy="${n(y)}" r="11" fill="url(#o)" style="${rythme(2.4 + (i % 3) * 0.6, i * 0.7)}"/>`)
  // Des lucioles dans le feuillage et autour : chacune scintille à son rythme en flottant un peu.
  const [cx, cy] = EFFETS.couronne
  const lucioles = Array.from({ length: 34 }, (_, i) => {
    const a = i * 2.39996
    const r = Math.sqrt((i + 0.5) / 34)
    const couleur = ['#fff2a8', '#e9c8ff', '#9fe8ff'][i % 3]
    return `<g class="v flotte" style="--x:${((i * 7) % 9) - 4}px;--y:${-3 - (i % 4)}px;${rythme(5 + (i % 5), i)}"><circle class="v scintille" cx="${n(cx + 62 * r * Math.cos(a))}" cy="${n(cy + 48 * r * Math.sin(a))}" r="${n(1 + (i % 3) * 0.35)}" fill="${couleur}" style="${rythme(1.8 + (i % 7) * 0.4, i * 0.6)}"/></g>`
  })
  return `<defs><radialGradient id="o"><stop offset="0" stop-color="#ffe08a" stop-opacity=".95"/><stop offset=".3" stop-color="#ffc14a" stop-opacity=".45"/><stop offset="1" stop-color="#ffb020" stop-opacity="0"/></radialGradient></defs>${lanternes.join('')}${lucioles.join('')}`
}

export const STYLE =
  '<style>.v{transform-box:fill-box;transform-origin:50% 50%;animation:0s ease-in-out infinite}' +
  '@keyframes derive{50%{transform:translateX(var(--x)) scaleX(1.25)}}.derive{animation-name:derive}' +
  '@keyframes bulle{0%,55%{transform:scale(0);opacity:1}85%{transform:scale(1.2);opacity:1}100%{transform:scale(1.8);opacity:0}}.bulle{animation-name:bulle}' +
  '@keyframes coule{to{transform:translateY(var(--y))}}.coule{animation-name:coule;animation-timing-function:linear}' +
  '@keyframes langue{0%,100%{transform:scale(1,.82)}35%{transform:scale(.86,1.12) skewX(5deg)}70%{transform:scale(1.06,.94) skewX(-5deg)}}.langue{animation-name:langue;transform-origin:50% 100%}' +
  '@keyframes monte{0%{transform:none;opacity:0}15%{opacity:1}100%{transform:translate(var(--x),var(--y)) scale(.4);opacity:0}}.monte{animation-name:monte;animation-timing-function:ease-out}' +
  '@keyframes fume{0%{transform:scale(.5);opacity:0}20%{opacity:.35}100%{transform:translate(var(--x),-46px) scale(2);opacity:0}}.fume{animation-name:fume;animation-timing-function:linear}' +
  '@keyframes souffle{0%,100%{opacity:.55}50%{opacity:1}}.souffle{animation-name:souffle;animation-duration:2.6s}' +
  '@keyframes scintille{0%,100%{opacity:.1}50%{opacity:1}}.scintille{animation-name:scintille}' +
  '@keyframes flotte{50%{transform:translate(var(--x),var(--y))}}.flotte{animation-name:flotte}' +
  '@media (prefers-reduced-motion:reduce){.v{animation:none}.monte,.fume,.bulle{display:none}}</style>'

/** Lave, feux de camp et lumières de l'arbre, animés sans fin. */
export const vivant = () => cadre(`${STYLE}${lave()}${EFFETS.feux.map(feu).join('')}${lumieres()}`)

/** Une lueur dorée qui épouse le bâtiment d'un rôle. */
export const lueur = (role: Role) =>
  cadre(
    '<defs><filter id="d" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter></defs>' +
      `<path d="${SILHOUETTES[role]}" fill="none" stroke="#ffc83d" stroke-width="7" stroke-opacity=".75" filter="url(#d)"/>` +
      `<path d="${SILHOUETTES[role]}" fill="#ffd257" fill-opacity=".16" stroke="#ffe08a" stroke-width="1.2" stroke-opacity=".85" stroke-linejoin="round"/>`,
  )
