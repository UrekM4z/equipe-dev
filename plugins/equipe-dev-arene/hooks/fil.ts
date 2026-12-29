// Le déroulé d'un travail en un seul dessin qui défile. L'app ne fait défiler que le panneau entier ; un `Svg` interactif
// est affiché dans son propre cadre, sans script, où le CSS peut faire défiler. Le texte y est coupé en lignes ici.
import type { Travail } from '../types'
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

export const heure = (ms: number) => {
  const d = new Date(ms)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** Une étape faite, celle en cours, ou le compte rendu. */
export type Bloc = { genre: 'fait' | 'encours' | 'rapport'; texte: string; heure: number }

export const blocsDe = (t: Travail): Bloc[] => [
  ...t.etapes.map((e, i) => ({ genre: t.fin === undefined && i === t.etapes.length - 1 ? ('encours' as const) : ('fait' as const), ...e })),
  ...(t.rapport ? [{ genre: 'rapport' as const, texte: t.rapport, heure: t.fin ?? 0 }] : []),
]

const GOUTTIERE = 58
/** Dessine un bloc à partir de y = 0, et dit sa hauteur. */
function dessiner(b: Bloc, largeur: number, couleur: string): { dessin: string; haut: number } {
  const rapport = b.genre === 'rapport'
  const x = rapport ? MARGE : GOUTTIERE
  const lignes = enLignes(rapport ? simple(b.texte).trim() : b.texte, largeur - x - MARGE)
  const haut = lignes.length * LIGNE + (rapport ? 32 : 5)
  const texte = lignes
    .map((t, i) => (t ? `<text x="${x}" y="${(rapport ? 34 : 14) + i * LIGNE}" fill="${b.genre === 'fait' ? '#cdd9ee' : '#eef4ff'}"${b.genre === 'encours' ? ' font-weight="600"' : ''}>${xml(t)}</text>` : ''))
    .join('')
  if (rapport) {
    return {
      haut,
      dessin:
        `<rect x="1" y="1" width="${largeur - 2}" height="${haut - 2}" rx="11" fill="#fff" fill-opacity=".08" stroke="#fff" stroke-opacity=".16"/>` +
        `<text class="h" x="${MARGE}" y="16" fill="#b4c3de">Compte rendu · ${heure(b.heure)}</text>${texte}`,
    }
  }
  return {
    haut,
    dessin:
      `<text class="h" x="2" y="13.5" fill="#b4c3de">${heure(b.heure)}</text><path d="M46 0V${haut}" stroke="#fff" stroke-opacity=".18"/>` +
      `<circle cx="46" cy="9.5" r="${b.genre === 'encours' ? 5 : 3.2}" fill="${b.genre === 'encours' ? couleur : '#8fa3c4'}"/>${texte}`,
  }
}

/** Tout le déroulé, ouvert sur la fin. Les étapes les plus anciennes tombent si le dessin devient trop lourd. */
export function dessinFil(liste: readonly Bloc[], largeur: number, couleur = '#8fc2ff'): { source: string; hauteur: number } {
  const blocs: { dessin: string; haut: number }[] = []
  let poids = 1500
  for (const b of [...liste].reverse()) {
    const d = dessiner(b, largeur, couleur)
    poids += d.dessin.length + 60
    if (poids > MAX_SVG) break
    blocs.unshift(d)
  }
  let y = 0
  const corps = blocs.map(b => {
    const place = `<g transform="translate(0 ${y})">${b.dessin}</g>`
    y += b.haut
    return place
  })
  const total = Math.max(1, y)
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
