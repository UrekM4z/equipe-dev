// La conversation en un seul dessin qui défile. L'app ne fait défiler que le panneau entier ; un `Svg` interactif
// est affiché dans son propre cadre, sans script, où le CSS peut faire défiler. Le texte y est coupé en lignes ici.
import type { Message } from '../types'
import { MAX_SVG, xml } from './dessin'

const TAILLE = 12.5
const LIGNE = 17
const MARGE = 10
/** Hauteur visible au plus, en pixels. */
export const HAUTEUR_FIL = 260

/** Largeur approchée d'un caractère, un peu large pour ne jamais déborder. */
function large(c: string): number {
  if (/[\p{Extended_Pictographic}\u3000-\u9fff]/u.test(c)) return TAILLE * 1.4
  if (/[ijl.,:;'’|!()[\]]/.test(c)) return TAILLE * 0.33
  if (/[ frt/\-]/.test(c)) return TAILLE * 0.4
  if (/[A-ZÀ-Ý@%&mwMW—…]/.test(c)) return TAILLE * 0.8
  return TAILLE * 0.58
}
const mesurer = (s: string) => [...s].reduce((somme, c) => somme + large(c), 0)

/** Coupe un texte en lignes d'au plus `max` pixels, même au milieu d'un mot trop long. */
export function enLignes(texte: string, max: number): string[] {
  const lignes: string[] = []
  for (const paragraphe of texte.split('\n')) {
    let ligne = ''
    let taille = 0
    for (const mot of paragraphe.split(/(?<= )/)) {
      const m = mesurer(mot)
      if (taille + m > max && ligne) {
        lignes.push(ligne.trimEnd())
        ligne = ''
        taille = 0
      }
      if (m <= max) {
        ligne += mot
        taille += m
        continue
      }
      for (const c of mot) {
        if (taille + large(c) > max) {
          lignes.push(ligne)
          ligne = ''
          taille = 0
        }
        ligne += c
        taille += large(c)
      }
    }
    lignes.push(ligne.trimEnd())
  }
  return lignes
}

/** Le Markdown le plus courant, en texte simple. */
const simple = (s: string) =>
  s.replace(/^```.*$/gm, '').replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1').replace(/\*\*|`/g, '').replace(/^#{1,6} +/gm, '').replace(/\n{3,}/g, '\n\n')

const heure = (ms: number) => {
  const d = new Date(ms)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** Dessine un message à partir de y = 0, et dit sa hauteur. */
function bulle(m: Message, largeur: number): { dessin: string; haut: number } {
  const moi = m.de === 'moi'
  const info = m.de === 'info'
  const max = largeur * 0.88 - MARGE * 2
  const lignes = enLignes(info ? `⚠ ${m.texte}` : simple(m.texte), max)
  const pied = `${moi ? 'Toi · ' : ''}${heure(m.heure)}`
  const l = Math.min(max, Math.max(...lignes.map(mesurer), mesurer(pied))) + MARGE * 2
  const haut = lignes.length * LIGNE + (info ? 12 : 28)
  const x = moi ? largeur - l - 1 : 1
  const fond = moi ? 'fill="#548ce6" fill-opacity=".45" stroke="#8fc2ff" stroke-opacity=".75"' : 'fill="#fff" fill-opacity=".08" stroke="#fff" stroke-opacity=".16"'
  const texte = lignes
    .map((t, i) => (t ? `<text x="${(x + MARGE).toFixed(1)}" y="${19 + i * LIGNE}" fill="${info ? '#fde68a' : '#eef4ff'}">${xml(t)}</text>` : ''))
    .join('')
  return {
    haut,
    dessin: info
      ? texte
      : `<rect x="${x.toFixed(1)}" y="1" width="${l.toFixed(1)}" height="${haut - 2}" rx="11" ${fond}/>${texte}` +
        `<text class="h" x="${(x + MARGE).toFixed(1)}" y="${haut - 9}" fill="#b4c3de">${pied}</text>`,
  }
}

/** Toute la discussion, ouverte sur le dernier message. Les plus anciens tombent si le dessin devient trop lourd. */
export function dessinFil(messages: readonly Message[], largeur: number): { source: string; hauteur: number } {
  const bulles: { dessin: string; haut: number }[] = []
  let poids = 1500
  for (const m of [...messages].reverse()) {
    const b = bulle(m, largeur)
    poids += b.dessin.length + 60
    if (poids > MAX_SVG) break
    bulles.unshift(b)
  }
  let y = 0
  const corps = bulles.map(b => {
    const place = `<g transform="translate(0 ${y})">${b.dessin}</g>`
    y += b.haut + 7
    return place
  })
  const total = Math.max(1, y - 7)
  // Une colonne à l'envers s'ouvre en bas, sans script.
  const style =
    'body{display:flex!important;flex-direction:column-reverse;overflow-x:hidden!important;overflow-y:auto!important;' +
    'overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.35) transparent}' +
    'body svg{flex:none;width:100%!important;height:auto!important}' +
    `text{font:${TAILLE}px Inter,"Segoe UI",system-ui,sans-serif;white-space:pre}.h{font-size:10.5px}`
  return {
    source: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${largeur} ${total}"><style>${style}</style>${corps.join('')}</svg>`,
    hauteur: Math.min(HAUTEUR_FIL, total + 4),
  }
}
