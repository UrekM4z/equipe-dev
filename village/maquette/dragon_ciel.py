# Dragon calme qui vole dans le ciel (aller-retour + demi-tour incliné), pour les vues du village.
VOL='/_blob/faf4d872abec2ee457c928ef0d3a04a2'; VIRAGE='/_blob/7d3270aa09df29b252b5a078d527f4c2'
NB=8; NV=16; FW=130
def couche(cls,url,n,miroir=False):
    return (f'<div class="{cls}" style="position:absolute;left:0;top:0;width:{FW}px;height:{FW}px;background:url({url}) 0 0 / {FW*n}px {FW}px no-repeat'
            +(';transform:scaleX(-1)' if miroir else '')+'"></div>')
def dragon_ciel():
    css=f"""<style>
.vol-ciel{{position:absolute;left:0;top:0;pointer-events:none;animation:ciel 46s ease-in-out infinite}}
.vol-bob{{animation:bob 2.4s ease-in-out infinite}}
@keyframes ciel{{0%{{transform:translate(700px,50px)}}44%{{transform:translate(70px,20px);animation-timing-function:linear}}45.5%{{transform:translate(35px,24px);animation-timing-function:linear}}47%{{transform:translate(18px,47px);animation-timing-function:linear}}48.5%{{transform:translate(35px,70px);animation-timing-function:linear}}50%{{transform:translate(70px,74px)}}94%{{transform:translate(680px,96px);animation-timing-function:linear}}95.5%{{transform:translate(718px,92px);animation-timing-function:linear}}97%{{transform:translate(738px,74px);animation-timing-function:linear}}98.5%{{transform:translate(722px,56px);animation-timing-function:linear}}100%{{transform:translate(700px,50px)}}}}
.vol-ciel .v-aller{{animation:sprite-vol 1.1s steps({NB}) infinite,vis-aller 46s infinite}}
.vol-ciel .v-retour{{animation:sprite-vol 1.1s steps({NB}) infinite,vis-retour 46s infinite}}
.vol-ciel .v-virage1{{animation:virage1 46s infinite}}
.vol-ciel .v-virage2{{animation:virage2 46s infinite}}
@keyframes vis-aller{{0%,43.99%{{opacity:1}}44%,99.99%{{opacity:0}}100%{{opacity:1}}}}
@keyframes vis-retour{{0%,49.99%{{opacity:0}}50%,93.99%{{opacity:1}}94%,100%{{opacity:0}}}}
@keyframes virage1{{0%,43.99%{{opacity:0;background-position:0 0}}44%{{opacity:1;background-position:0 0;animation-timing-function:steps({NV},jump-none)}}49.99%{{opacity:1;background-position:-{FW*(NV-1)}px 0}}50%,100%{{opacity:0;background-position:-{FW*(NV-1)}px 0}}}}
@keyframes virage2{{0%,93.99%{{opacity:0;background-position:0 0}}94%{{opacity:1;background-position:0 0;animation-timing-function:steps({NV},jump-none)}}99.99%{{opacity:1;background-position:-{FW*(NV-1)}px 0}}100%{{opacity:0}}}}
@keyframes bob{{50%{{transform:translateY(-9px)}}}}
@keyframes sprite-vol{{to{{background-position:-{FW*NB}px 0}}}}
@media (prefers-reduced-motion: reduce){{.vol-ciel .v-virage1,.vol-ciel .v-virage2,.vol-ciel .v-retour{{display:none}}.vol-ciel .v-aller{{opacity:1}}.vol-ciel,.vol-bob,.vol-ciel .v-aller{{animation:none}}}}
</style>"""
    html=(f'<div class="vol-ciel" role="img" aria-label="Dragon calme en vol"><div class="vol-bob" style="position:relative;width:{FW}px;height:{FW}px">'
          +couche('v-aller',VOL,NB)+couche('v-virage1',VIRAGE,NV)+couche('v-retour',VOL,NB,True)+couche('v-virage2',VIRAGE,NV,True)+'</div></div>')
    return '<!--dragon-ciel-->'+css+html+'<!--/dragon-ciel-->'
