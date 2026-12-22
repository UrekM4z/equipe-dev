// Le style verre de la maquette (PLAN-VILLAGE.md §12 bis). L'app ne sait pas flouter ce qui est derrière une fenêtre :
// on y dessine le morceau de vallée qu'elle recouvre, déjà flouté, à la bonne saison (assets/flou*.webp). Le terminal garde des couleurs pleines.
import type { Elements } from 'claude-code'

import type { Role } from '../types'
import { CLAIR } from './couleurs'
import { REFLET, VOILE, flou } from './dessin'
import { ROLES } from './etat'
import type { Outils } from './fenetres'

type Images = Record<string, string>
type Teintes = Record<'fond' | 'creux' | 'ligne' | 'bleu' | 'survol' | 'bord' | 'bordDoux' | 'bordBleu', string>
export type Verre = Teintes & { images?: Images; Svg?: Elements['desktop']['Svg']; largeurFil?: number; derriere?: Derriere }

const TRANSPARENT: Teintes = {
  fond: 'rgba(20,30,55,.85)', creux: 'rgba(255,255,255,.05)', ligne: 'rgba(255,255,255,.08)', bleu: 'rgba(84,140,230,.45)',
  survol: 'rgba(140,190,255,.28)', bord: 'rgba(255,255,255,.28)', bordDoux: 'rgba(255,255,255,.16)', bordBleu: 'rgba(143,194,255,.75)',
}
const PLEIN: Teintes = {
  fond: '#131d34', creux: '#131d34', ligne: '#22304f', bleu: '#2f5fa0', survol: '#35507f', bord: '#5b6f96', bordDoux: '#3a4a6b', bordBleu: '#8fc2ff',
}

export const bord = (fond: string, couleur: string) => ({ borderStyle: 'round', borderColor: couleur, backgroundColor: fond })

/** Les éléments de la surface, avec le verre. Sans images (terminal), les boutons restent ceux de la surface. `largeurFil` : la place de la discussion, là où elle peut défiler. */
export function habiller(base: Omit<Outils, 'v'> & { Svg?: Elements['desktop']['Svg'] }, images: Images | undefined, largeurFil?: number, derriere?: Derriere): Outils {
  if (!images) return { ...base, v: PLEIN }
  const v: Verre = { ...TRANSPARENT, images, ...(base.Svg ? { Svg: base.Svg } : {}), ...(largeurFil ? { largeurFil } : {}), ...(derriere ? { derriere } : {}) }
  const { Box, Text, Button: Natif } = base
  type Props = Parameters<typeof Natif>[0]
  const Button = (props: Props) => {
    const { variant, children, dimColor: _, ...reste } = props
    if (props.plain) return <Natif {...props}>{children}</Natif>
    const texte = props.label ?? [children].flat(3).filter(x => typeof x === 'string' || typeof x === 'number').join('')
    const fort = variant === 'primary'
    return (
      <Natif {...reste} plain label={texte}>
        <Box
          key={`bouton-${props.key}`} paddingX={1} paddingY={0.4} justifyContent="center"
          {...(fort ? bord(v.bleu, v.bordBleu) : bord(v.ligne, v.bord))} hover={{ backgroundColor: v.survol }}
        >
          <Text color={CLAIR} size="footnote" weight={fort ? 'semibold' : 'medium'}>{texte}</Text>
        </Box>
      </Natif>
    )
  }
  return { ...base, Button: Button as typeof Natif, v }
}

/** Le coin de la vallée derrière une fenêtre : son bord gauche, son bord haut et sa largeur, en unités du décor. */
export type Derriere = { x: number; y: number; l: number }
const COIN: Derriere = { x: 840, y: 8, l: 388 }
const vitre = (images: Images, { x, y, l }: Derriere) => {
  // Plus haut que toute fenêtre : elle n'en montre que le début.
  const h = l * 2.8
  const tout = `x="${x}" y="${y}" width="${l}"`
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="1164" height="${Math.round((1164 * h) / l)}" viewBox="${x} ${y} ${l} ${h}"><defs>` +
    `<linearGradient id="g" x1="0" y1="0" x2="1" y2="1">${REFLET}</linearGradient></defs>` +
    `<rect ${tout} height="${h}" fill="#3a4a63"/>${flou(images)}` +
    `<rect ${tout} height="${h}" ${VOILE}/><rect ${tout} height="${l * 1.2}" fill="url(#g)"/>` +
    `<rect ${tout} height="${l / 388}" fill="#fff" fill-opacity=".38"/></svg>`
  )
}

/** Une fenêtre ou une liste, en verre. `derriere` : ce qu'elle recouvre, si ce n'est pas le coin habituel. */
export function panneau({ Box, v }: Outils, contenu: unknown, derriere = v.derriere ?? COIN) {
  const { Svg, images } = v
  if (!Svg || !images?.flou) {
    return <Box flexDirection="column" padding={0.5} width="100%" {...bord(v.fond, v.bord)}>{contenu as never}</Box>
  }
  return (
    <Box flexDirection="column" padding={0} width="100%" overflow="hidden" {...bord(v.fond, v.bord)}>
      <Box position="absolute" top={0} left={0} right={0} bottom={0} overflow="hidden" alignItems="flex-start">
        <Svg source={vitre(images, derriere)} alt="Fond en verre" />
      </Box>
      <Box flexDirection="column" paddingX={1.5} paddingY={1.2}>
        {/* Un enfant « absolute » place ce bloc au-dessus de la vitre. */}
        <Box position="absolute" top={0} left={0} />
        {contenu as never}
      </Box>
    </Box>
  )
}

export function portrait({ v: { Svg, images } }: Outils, role: Role | undefined) {
  const image = role && images?.[ROLES[role].sprite]
  if (!Svg || !image) return null
  return (
    <Svg
      width={42} height={42} alt=" "
      source={
        '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48"><rect x=".5" y=".5" width="47" height="47" rx="12" ' +
        `fill="#fff" fill-opacity=".12" stroke="#fff" stroke-opacity=".28"/><image href="data:image/webp;base64,${image}" x="4" y="4" width="40" height="40"/></svg>`
      }
    />
  )
}
