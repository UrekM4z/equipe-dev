# Planche « Dragon » : design + village calme / en alerte (bascule CSS sans script)
import json, sys
SRC='Village3D.dc.html'; OUT='Dragon.dc.html'
VOL, ALERTE, BRASIER, PLANCHE, VIRAGE = sys.argv[1:6]
J=json.load(open('dragon_alerte.json'))
s=open(SRC,encoding='utf-8').read()
i=s.index('<div style="position:relative;height:780px'); j=s.index('<div style="display:flex;gap:18px;flex-wrap:wrap;font-size:12px;color:#9fb3cf;align-items:center">')
stage=s[i:j].rstrip(); assert stage.endswith('</div>')
ouv=stage.index('>')+1
NB=8
# ---- état calme : dragon qui vole dans le ciel
FW=130
NV=16
def couche(cls,url,n,miroir=False):
    return (f'<div class="{cls}" style="position:absolute;left:0;top:0;width:{FW}px;height:{FW}px;background:url({url}) 0 0 / {FW*n}px {FW}px no-repeat'
            +(';transform:scaleX(-1)' if miroir else '')+'"></div>')
calme=('<sc-if value="{{ calme }}" hint-placeholder-val="{{ true }}">'
       f'<div class="vol-ciel" role="img" aria-label="Dragon calme en vol"><div class="vol-bob" style="position:relative;width:{FW}px;height:{FW}px">'
       +couche('v-aller vol-sprite',VOL,NB)+couche('v-virage1',VIRAGE,NV)+couche('v-retour vol-sprite',VOL,NB,True)+couche('v-virage2',VIRAGE,NV,True)
       +'</div></div></sc-if>')
# ---- état alerte : teinte, brasiers, fumée (sous les étiquettes) ; dragon posé (au-dessus)
FEUX=[(196,430,74,0),(160,470,52,.3),(434,300,70,.15),(470,330,50,.5),(385,560,66,.4),(420,600,48,.1),(810,430,70,.25),(845,465,50,.6),(300,520,44,.35),(690,520,46,.2),(520,380,40,.45)]
fe=[]
for k,(x,y,w,d) in enumerate(FEUX):
    fe.append(f'<div class="brasier" style="left:{x-w/2:.0f}px;top:{y-w:.0f}px;width:{w}px;height:{w}px;background:url({BRASIER}) 0 0 / {w*NB}px {w}px no-repeat;animation-delay:-{d}s"></div>')
    for n in range(2):
        fe.append(f'<div class="fumee" style="left:{x-14:.0f}px;top:{y-w-6:.0f}px;animation-delay:-{(k*.7+n*1.6)%3.2:.1f}s"></div>')
teinte=('<sc-if value="{{ alerte }}" hint-placeholder-val="{{ false }}"><div aria-hidden="true" style="position:absolute;inset:0;pointer-events:none">'
        '<div style="position:absolute;inset:0;background:linear-gradient(#3a0d08 0%,#b4482a 38%,#c86a48 100%);mix-blend-mode:multiply;opacity:.62"></div>'
        '<div style="position:absolute;inset:0;background:radial-gradient(ellipse 460px 300px at 620px 420px,#ff6a1a66,#ff6a1a00 70%);mix-blend-mode:screen"></div>'
        +''.join(fe)+'</div></sc-if>')
gx,gy,gw,gh=J['calque']
perche=('<sc-if value="{{ alerte }}" hint-placeholder-val="{{ false }}">'+f'<div class="perche" role="img" aria-label="Dragon posé au-dessus de l\'arène, crachant du feu" style="position:absolute;left:{gx}px;top:{gy}px;width:{gw}px;height:{gh}px;'
        f'background:url({ALERTE}) 0 0 / {gw*NB}px {gh}px no-repeat;animation:sprite-al .9s steps({NB}) infinite;pointer-events:none"></div>'
        '<div style="position:absolute;left:14px;top:14px;display:flex;align-items:center;gap:8px;background:rgba(60,8,8,.72);backdrop-filter:blur(8px);'
        'border:1px solid #f87171;border-radius:12px;padding:7px 12px;font-size:12px;color:#fee2e2"><b style="color:#fff">🔥 Alerte</b> prod en panne · <span style="color:#fca5a5">VIL-60 bug critique</span></div></sc-if>')
scene=stage[:ouv]+calme+teinte+stage[ouv:-6]+perche+'</div>'
scene=scene.replace('<div style="position:relative;height:780px','<div class="scene" style="position:relative;height:780px',1)
css=f'''<style>
.barre button{{font:inherit;cursor:pointer;min-height:32px;border:1px solid #2a3b5e;border-radius:999px;padding:6px 14px;font-size:13px;font-weight:600;color:#c9d6ea;background:#141f36}}
.barre .b-calme[aria-pressed=true]{{background:#123048;border-color:#60a5fa;color:#fff}}
.barre .b-alerte[aria-pressed=true]{{background:#4a1010;border-color:#f87171;color:#fff}}
.barre button:focus-visible{{outline:2px solid #93c5fd;outline-offset:2px}}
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
@keyframes sprite-al{{to{{background-position:-{gw*NB}px 0}}}}
.brasier{{position:absolute;pointer-events:none;animation:sprite-br .8s steps({NB}) infinite}}
@keyframes sprite-br{{to{{background-position:-100% 0}}}}
.fumee{{position:absolute;width:28px;height:28px;border-radius:50%;background:radial-gradient(#2a2222dd,#2a222200 70%);pointer-events:none;animation:fumee 3.2s ease-out infinite}}
@keyframes fumee{{0%{{transform:translate(0,0) scale(.6);opacity:.85}}100%{{transform:translate(22px,-90px) scale(2.6);opacity:0}}}}
@media (prefers-reduced-motion: reduce){{.vol-ciel .v-virage1,.vol-ciel .v-virage2,.vol-ciel .v-retour{{display:none}}.vol-ciel .v-aller{{opacity:1}}.vol-ciel,.vol-bob,.vol-sprite,.vol-ciel .v-aller,.brasier,.fumee,.perche{{animation:none}}}}
</style>'''
# sprite-br : la largeur varie, on règle la position finale élément par élément
for k,(x,y,w,d) in enumerate(FEUX):
    pass
corps=f'''<div style="width:1120px;box-sizing:border-box;padding:22px 26px;background:radial-gradient(ellipse at 50% 45%,#121c33 0%,#070b14 70%);color:#e6edf7;font-family:Inter,system-ui,sans-serif;display:flex;flex-direction:column;gap:14px">
<div><h1 style="margin:0;font-size:24px">Le dragon du village</h1><div style="color:#9fb3cf;font-size:13px">Calme : il vole dans le ciel. Bug critique ou prod en panne : il se pose au-dessus de l'arène, crache du feu, et le village brûle.</div></div>
<div style="display:flex;gap:14px;align-items:center"><img src="{PLANCHE}" alt="Planche de design du dragon : deux poses de vol et la pose posée crachant du feu" style="width:640px;border-radius:12px;border:1px solid #1c2a47"><div style="font-size:12px;color:#9fb3cf;line-height:1.6">Modèle Blender low-poly, même style que les bâtiments.<br>Vol : 8 images de battement d'ailes, aller-retour lent dans le ciel, demi-tour incliné en 16 images à chaque bout.<br>Alerte : 8 images rendues avec la caméra du village, ombre portée sur la place.<br>Brasiers : petite flamme animée posée sur chaque bâtiment, fumée et teinte rouge.</div></div>
<div class="barre" role="group" aria-label="État du projet" style="display:flex;gap:8px;align-items:center"><span style="font-size:13px;color:#9fb3cf">État du projet :</span><button type="button" class="b-calme" aria-pressed="{{ pCalme }}" style="{{ sCalme }}" onClick="{{ goCalme }}">🌤️ Tout va bien</button><button type="button" class="b-alerte" aria-pressed="{{ pAlerte }}" style="{{ sAlerte }}" onClick="{{ goAlerte }}">🔥 Incident</button></div>
{scene}
</div>'''
head=s[:s.index('<div style="width:1120px')]
head=head.replace("<title>Village de l'équipe, vue 3D</title>","<title>Le dragon du village</title>").replace('</helmet>',css+'\n</helmet>')
tail='\n</x-dc>\n<script type="text/x-dc" data-dc-script data-props=\'{"etat":{"editor":"enum","options":["calme","alerte"],"default":"alerte"},"$preview":{"width":1120,"height":1200}}\'>\nclass Component extends DCLogic {\nconstructor(p){ super(p); this.state={etat:p.etat||"alerte"}; }\ncomponentDidUpdate(prev){ if(prev.etat!==this.props.etat) this.setState({etat:this.props.etat}); }\nrenderVals() { const a=this.state.etat==="alerte"; return { calme:!a, alerte:a, pCalme:String(!a), pAlerte:String(a), sCalme:!a?"background:#123048;border-color:#60a5fa;color:#fff":"", sAlerte:a?"background:#4a1010;border-color:#f87171;color:#fff":"", goCalme:()=>this.setState({etat:"calme"}), goAlerte:()=>this.setState({etat:"alerte"}) }; }\n}\n</script>\n</body>\n</html>\n'
out=head+corps+tail
# position finale des brasiers en px (background-position en % ne marche pas pour les bandes)
import re
for k,(x,y,w,d) in enumerate(FEUX):
    out=out.replace(f'width:{w}px;height:{w}px;background:url({BRASIER})', f'width:{w}px;height:{w}px;--fin:-{w*NB}px;background:url({BRASIER})',1)
out=out.replace('@keyframes sprite-br{to{background-position:-100% 0}}','@keyframes sprite-br{to{background-position:var(--fin) 0}}')
open(OUT,'w',encoding='utf-8').write(out); print('ok', len(out))
