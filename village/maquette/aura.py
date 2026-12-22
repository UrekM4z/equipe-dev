# Auras des personnages selon le niveau (1 à 30). Chaque perso a son aura ; elle grandit à chaque niveau
# (taille, éclat, nombre de particules) et gagne une couche de plus à chaque palier de 6 niveaux.
#   palier 1 : niv. 1-6   lueur au sol
#   palier 2 : niv. 7-12  + particules
#   palier 3 : niv. 13-18 + motif propre au perso (anneau, rayons, cercle runique…)
#   palier 4 : niv. 19-24 + deuxième motif, plus grand
#   palier 5 : niv. 25-30 légendaire : colonne de lumière et effet final
import math, random

def palier(n): return min(5, (max(1, n) - 1) // 6 + 1)

CSS = '''<style>
@keyframes au-pulse{50%{opacity:var(--o2);transform:translate(-50%,-50%) scale(1.12)}}
@keyframes au-monte{0%{transform:translate(0,0) scale(1);opacity:0}15%{opacity:1}100%{transform:translate(var(--dx),var(--dy)) scale(.4);opacity:0}}
@keyframes au-tombe{0%{transform:translate(0,0) rotateY(0);opacity:0}15%{opacity:1}100%{transform:translate(0,var(--dy)) rotateY(720deg);opacity:0}}
@keyframes au-tourne{to{transform:translate(-50%,-50%) scaleY(var(--sy)) rotate(360deg)}}
@keyframes au-tourne-inv{to{transform:translate(-50%,-50%) scaleY(var(--sy)) rotate(-360deg)}}
@keyframes au-rayons{to{transform:translate(-50%,-100%) rotate(360deg)}}
@keyframes au-flamme{0%,100%{transform:translate(-50%,0) scaleY(1)}50%{transform:translate(-50%,0) scaleY(1.25)}}
@keyframes au-colonne{0%,100%{opacity:var(--o1)}50%{opacity:var(--o2)}}
.au{position:absolute;pointer-events:none}
@media (prefers-reduced-motion: reduce){.au,.au *{animation:none!important}}
</style>'''

def _p(cls, style): return f'<div class="au {cls}" style="{style}"></div>'

def aura(perso, n, cx, cy, s=70, seed=0):
    """HTML de l'aura. (cx, cy) = point des pieds du perso dans la scène, s = taille affichée du perso."""
    n = max(1, min(30, n)); t = palier(n); i = n / 30; k = s / 70; rnd = random.Random(hash((perso, n, seed)) & 0xffff)
    out = []
    def sol(col, w, h, o1, o2, dur=2.6):
        out.append(_p('', f'left:{cx}px;top:{cy}px;width:{w*k:.0f}px;height:{h*k:.0f}px;transform:translate(-50%,-50%);border-radius:50%;'
                          f'background:radial-gradient({col},transparent 68%);opacity:{o1};--o2:{o2};animation:au-pulse {dur}s ease-in-out infinite'))
    def particules(nb, col, taille, haut, larg, dur, forme='50%', glow=True, tomber=False):
        for j in range(nb):
            x = cx + rnd.uniform(-larg, larg) * k; y = cy - (rnd.uniform(-4, 10) if not tomber else s * 1.25) * k
            dx = rnd.uniform(-8, 8) * k; dy = (-haut if not tomber else haut) * k * rnd.uniform(.7, 1.1)
            sz = taille * k * rnd.uniform(.7, 1.2)
            out.append(_p('', f'left:{x:.0f}px;top:{y:.0f}px;width:{sz:.1f}px;height:{sz:.1f}px;border-radius:{forme};background:{col};'
                              + (f'box-shadow:0 0 {sz*1.5:.0f}px {col};' if glow else '')
                              + f'--dx:{dx:.0f}px;--dy:{dy:.0f}px;animation:{"au-tombe" if tomber else "au-monte"} {dur*rnd.uniform(.8,1.2):.1f}s linear infinite;animation-delay:-{rnd.uniform(0,dur):.1f}s'))
    def anneau(r, sy, bord, dur, inv=False, extra=''):
        out.append(_p('', f'left:{cx}px;top:{cy - 2*k:.0f}px;width:{2*r*k:.0f}px;height:{2*r*k:.0f}px;border-radius:50%;border:{bord};--sy:{sy};'
                          f'transform:translate(-50%,-50%) scaleY({sy});animation:{"au-tourne-inv" if inv else "au-tourne"} {dur}s linear infinite;{extra}'))
    def colonne(col, w, h, o1, o2):
        out.append(_p('', f'left:{cx - w*k/2:.0f}px;top:{cy - h*k:.0f}px;width:{w*k:.0f}px;height:{h*k:.0f}px;'
                          f'background:linear-gradient(to top,{col},transparent);filter:blur({3*k:.0f}px);--o1:{o1};--o2:{o2};opacity:{o1};animation:au-colonne 2.2s ease-in-out infinite'))
    g = 1 + 1.2 * i                     # croissance continue à chaque niveau
    if perso == 'chef':                 # Roi : lumière royale dorée, rayons, halo et pluie d'étincelles
        sol('#fcd34dcc', 70 * g, 26 * g, .35 + .4 * i, .6 + .4 * i)
        if t >= 2: particules(2 + n // 3, '#fde68a', 3, 60 + 30 * i, 22, 2.6)
        if t >= 3:
            out.append(_p('', f'left:{cx}px;top:{cy - 34*k:.0f}px;width:{(90+60*i)*k:.0f}px;height:{(90+60*i)*k:.0f}px;border-radius:50%;'
                              f'transform:translate(-50%,-100%);transform-origin:50% 100%;'
                              f'background:repeating-conic-gradient(#fde68a55 0 6deg,transparent 6deg 22deg);'
                              f'-webkit-mask:radial-gradient(#000 20%,transparent 70%);mask:radial-gradient(#000 20%,transparent 70%);'
                              f'opacity:{.4+.4*i:.2f};animation:au-rayons 18s linear infinite'))
        if t >= 4: anneau(14, .35, f'{2*k:.0f}px solid #fcd34d', 6, extra=f'top:{cy - 70*k:.0f}px;box-shadow:0 0 {8*k:.0f}px #fcd34d')
        if t >= 5: colonne('#fde68acc', 34, 150, .35, .7)
    elif perso == 'forgeron':           # Forgeron : braises, chaleur, flammes au sol, cercle de métal en fusion
        sol('#ff7a1acc', 64 * g, 24 * g, .35 + .4 * i, .65 + .35 * i, 1.4)
        if t >= 2: particules(3 + n // 2, '#ffb347', 2.6, 45 + 35 * i, 18, 1.6, forme='1px')
        if t >= 3:
            for j in range(3 + (n - 13) // 3):
                a = j / (3 + (n - 13) // 3) * 2 * math.pi; x = cx + math.cos(a) * 22 * k * g; y = cy + math.sin(a) * 7 * k * g
                h = (10 + 6 * i) * k
                out.append(_p('', f'left:{x:.0f}px;top:{y - h:.0f}px;width:{6*k:.0f}px;height:{h:.0f}px;transform-origin:50% 100%;'
                                  f'background:linear-gradient(to top,#ff4a00,#ffd23a 70%,transparent);border-radius:50% 50% 20% 20%;'
                                  f'animation:au-flamme {0.5+0.3*(j%3):.1f}s ease-in-out infinite;animation-delay:-{j*.17:.2f}s'))
        if t >= 4: anneau(30 * g, .32, f'{2.5*k:.1f}px dashed #ff8a1a', 9, extra=f'box-shadow:0 0 {10*k:.0f}px #ff5a00, inset 0 0 {8*k:.0f}px #ff5a00')
        if t >= 5: colonne('#ff6a00bb', 40, 130, .3, .6); particules(10, '#ffe08a', 3.5, 120, 14, 2.2)
    elif perso == 'sorcier':            # Sorcier : cercles runiques cyan qui tournent, orbes en orbite, glyphes
        sol('#38e0ffcc', 66 * g, 24 * g, .35 + .4 * i, .65 + .35 * i, 3.2)
        if t >= 2: particules(2 + n // 3, '#a5f3ff', 2.4, 55 + 30 * i, 20, 3.0)
        if t >= 3: anneau(28 * g, .34, f'{1.5*k:.1f}px dashed #67e8f9', 7, extra=f'box-shadow:0 0 {6*k:.0f}px #22d3ee')
        if t >= 4:
            anneau(38 * g, .34, f'{1.5*k:.1f}px dotted #c4b5fd', 11, inv=True)
            for j in range(3):                                  # orbes en orbite
                out.append(_p('', f'left:{cx}px;top:{cy - 30*k:.0f}px;width:{50*g*k:.0f}px;height:{50*g*k:.0f}px;--sy:.45;transform:translate(-50%,-50%) scaleY(.45);'
                                  f'animation:au-tourne {4+j}s linear infinite;animation-delay:-{j*1.3:.1f}s">'
                                  f'<div style="position:absolute;left:-4px;top:50%;width:{7*k:.0f}px;height:{7*k:.0f}px;border-radius:50%;background:#a5f3ff;box-shadow:0 0 {8*k:.0f}px #22d3ee"></div></div><div style="display:none'))
        if t >= 5: colonne('#818cf8bb', 36, 150, .3, .65); anneau(48 * g, .34, f'{2*k:.0f}px solid #a78bfa88', 16)
    elif perso == 'aventurier':         # Aventurier : ombre, fumée noire, étincelles rouges, lames d'ombre en orbite
        sol('#dc2626cc', 70 * g, 26 * g, .4 + .35 * i, .7 + .3 * i, 2.0)
        sol('#000000dd', 50 * g, 18 * g, .6, .85, 2.0)
        if t >= 2:
            for j in range(2 + n // 3):                        # volutes noires
                x = cx + rnd.uniform(-18, 18) * k; sz = rnd.uniform(10, 18) * k * (1 + .5 * i)
                out.append(_p('', f'left:{x - sz/2:.0f}px;top:{cy - sz:.0f}px;width:{sz:.0f}px;height:{sz:.0f}px;border-radius:50%;'
                                  f'background:radial-gradient(#0b0b10ee,#0b0b1000 70%);--dx:{rnd.uniform(-10,10):.0f}px;--dy:{-(40+40*i)*k:.0f}px;'
                                  f'animation:au-monte {rnd.uniform(2.2,3.2):.1f}s ease-out infinite;animation-delay:-{rnd.uniform(0,3):.1f}s'))
        if t >= 3: particules(3 + n // 3, '#ef4444', 2, 50 + 30 * i, 16, 1.8, forme='1px')
        if t >= 4:
            for j in range(4):
                out.append(_p('', f'left:{cx}px;top:{cy - 20*k:.0f}px;width:{56*g*k:.0f}px;height:{56*g*k:.0f}px;--sy:.4;transform:translate(-50%,-50%) scaleY(.4);'
                                  f'animation:au-tourne 2.6s linear infinite;animation-delay:-{j*.65:.2f}s">'
                                  f'<div style="position:absolute;left:-2px;top:50%;width:{16*k:.0f}px;height:{3*k:.0f}px;border-radius:2px;background:linear-gradient(90deg,#000,#dc2626);box-shadow:0 0 {6*k:.0f}px #dc2626"></div></div><div style="display:none'))
        if t >= 5: colonne('#1a0508ee', 44, 140, .55, .85); colonne('#dc262666', 20, 120, .3, .6)
    elif perso == 'marchand':           # Marchand : éclat émeraude, pièces d'or en orbite, pluie de pièces
        sol('#34d399cc', 64 * g, 24 * g, .3 + .4 * i, .6 + .35 * i, 2.8)
        if t >= 2:
            nb = 2 + n // 4
            for j in range(nb):                               # pièces en orbite
                out.append(_p('', f'left:{cx}px;top:{cy - 26*k:.0f}px;width:{48*g*k:.0f}px;height:{48*g*k:.0f}px;--sy:.42;transform:translate(-50%,-50%) scaleY(.42);'
                                  f'animation:au-tourne 5s linear infinite;animation-delay:-{j*5/nb:.2f}s">'
                                  f'<div style="position:absolute;left:-4px;top:50%;width:{8*k:.0f}px;height:{8*k:.0f}px;border-radius:50%;background:radial-gradient(#fff3b0,#e0a422 60%,#9a6a0e);box-shadow:0 0 {4*k:.0f}px #fbbf24"></div></div><div style="display:none'))
        if t >= 3: particules(3 + n // 3, '#6ee7b7', 2.6, 50 + 30 * i, 18, 2.4, forme='1px')
        if t >= 4: anneau(36 * g, .34, f'{2*k:.0f}px solid #34d39999', 12, extra=f'box-shadow:0 0 {8*k:.0f}px #10b981')
        if t >= 5: particules(14, '#fbbf24', 6, 110, 26, 2.4, tomber=True); colonne('#34d399aa', 36, 140, .3, .6)
    return ''.join(out)
