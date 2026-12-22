# L'arbre magique : tronc noueux, feuillage en grappes, cabane, lanternes et racines qui abritent les rails.
import sys,math,random; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from lib import *
import gares
reset(7); base_mats(); gares.mats_portes()
mat('bark','#5f4130'); mat('bark2','#493023'); mat('fol','#7b3fe4',rough=.6); mat('fol2','#5b2bb5',rough=.6); mat('fol3','#a26bf2',rough=.6); mat('fol4','#d58cf0',rough=.6)
mat('glow','#7de3ff',emit='#38d6ff',strength=3); mat('mush','#e9e4f5'); mat('portem','#6d4bb0',rough=.6); mat('racine','#6a4a35'); mat('moussev','#4b7440',rough=1)
mat('verrel','#ffe9a8',emit='#ffc94f',strength=7); mat('rune','#c7a6ff',emit='#a56bff',strength=6)
plateau(top='grass')
rnd=random.Random(4)
def branche(pts,r0,r1,m):                         # tube effilé qui suit des points
    cu=bpy.data.curves.new('branche','CURVE'); cu.dimensions='3D'; cu.bevel_depth=1; cu.bevel_resolution=1; cu.resolution_u=4; cu.use_fill_caps=True
    sp=cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts)-1)
    for i,(q,p) in enumerate(zip(sp.bezier_points,pts)): q.co=p; q.handle_left_type=q.handle_right_type='AUTO'; q.radius=r0+(r1-r0)*i/(len(pts)-1)
    o=bpy.data.objects.new('branche',cu); bpy.context.collection.objects.link(o); o.data.materials.append(M[m]); return o
# tronc torsadé : cinq brins qui s'enroulent
for k in range(5):
    p=k*2*math.pi/5; branche([(.95*math.cos(p+t*1.7)*(1-.35*t),.3+.95*math.sin(p+t*1.7)*(1-.35*t),.0+5.2*t) for t in (0,.25,.5,.75,1)],.72,.42,'bark' if k%2 else 'bark2')
cyl((0,.3,.0),1.15,4.8,'bark',10,0)
for k in range(9):                                # racines
    p=k*2*math.pi/9+.2; L=rnd.uniform(2.5,3.6)
    branche([(.9*math.cos(p),.3+.9*math.sin(p),1.1),(1.7*math.cos(p),.3+1.7*math.sin(p),.45),(L*math.cos(p+.15),.3+L*math.sin(p+.15),.02)],.38,.08,'racine')
# branches maîtresses puis grappes de feuilles
for (x,y,z) in [(-2.8,-.4,6.3),(2.8,.2,6.4),(.3,-2.3,6.1),(-.6,2.3,5.6),(.2,.4,7.2),(1.5,2.0,5.4)]:
    branche([(.2*x,.3+.2*y,3.6),(.6*x,.3+.55*y,4.4),(x,.3+y,z)],.34,.12,'bark')
G=[(0.0, 0.3, 7.56, 2.36), (-2.56, -0.47, 6.77, 1.67), (2.56, 0.43, 6.88, 1.74), (0.38, -2.13, 6.66, 1.67), (-0.77, 2.6, 7.11, 1.74), (1.92, 2.35, 6.88, 1.49), (-1.92, 1.58, 7.78, 1.49), (1.66, -1.11, 8.0, 1.49), (-1.02, -1.24, 8.34, 1.43), (0.26, 0.43, 9.24, 1.55), (-3.71, 0.56, 6.1, 1.05), (3.71, 1.32, 6.1, 1.05), (-1.92, -2.26, 5.99, 1.05), (2.43, -2.0, 6.1, 1.05), (0.51, 0.17, 10.36, 0.93)]
for i,(x,y,z,r) in enumerate(G):
    o=sphere((x,y,z),r,('fol','fol2','fol','fol3')[i%4],2)
    o.rotation_euler=(rnd.uniform(0,3),rnd.uniform(0,3),0)
    for k in range(7):                            # petites touffes claires, sur le dessus
        a=rnd.uniform(0,6.28); e=rnd.uniform(.15,1.2); s=rnd.uniform(.2,.36)
        sphere((x+r*.93*math.cos(a)*math.cos(e),y+r*.93*math.sin(a)*math.cos(e),z+r*.93*math.sin(e)),s*r**.5,rnd.choice(('fol3','fol3','fol4','fol')),1)
# fenêtres, balcon et runes
D=-math.pi/4
def Q(a,b,z): return (a*math.cos(D)-b*math.sin(D),.3+a*math.sin(D)+b*math.cos(D),z)
for (b,z) in [(-.35,2.75),(.45,3.35)]: box(Q(1.38,b,z),(.14,.4,.52),'verrel',.05,rot=(0,0,D)); box(Q(1.36,b,z),(.1,.56,.68),'bark2',.04,rot=(0,0,D))
cone(Q(1.0,0,2.0),1.0,.16,'wood2',10,r2=1.05)
for k in range(7): a=-1.2+k*.4; box((Q(1.0,0,0)[0]+1.0*math.cos(D+a),Q(1.0,0,0)[1]+1.0*math.sin(D+a),2.35),(.07,.07,.45),'wood',0)
for k in range(5): box(Q(1.36,-.6+.3*k,1.2+.18*math.sin(k*1.4)),(.08,.1,.2),'rune',0,rot=(0,0,D))
# lanternes pendues aux branches : la lumière est animée par le village
LANTERNES=[(-3.0,-.6,4.0),(3.1,-.2,4.1),(1.1,-2.9,4.0),(-1.0,-2.7,3.9),(2.5,-2.2,3.7),(-3.4,.9,3.9)]
for (x,y,z) in LANTERNES:
    cyl((x,y,z+.2),.025,1.3,'wood',5,0); box((x,y,z),(.24,.24,.32),'verrel',.03); cone((x,y,z+.16),.24,.18,'wood',6)
# les deux terriers de racines par où passent les rails
for nom in ('arbre_e','arbre_s'):
    P,ang=gares.repere(nom)
    o=sphere(P(-1.25,0,.5),1,'moussev',2,scale=(1.15,1.75,2.35)); o.rotation_euler=(0,0,ang)
    gares.entree(nom,'racine','portem',lueur='#7a3cff')
    for b in (-1,1): branche([P(-2.4,.3*b,2.6),P(-.9,.9*b,2.75),P(-.35,1.7*b,1.5),P(.05,2.0*b,.0)],.24,.1,'racine')
    sphere(P(.12,0,3.35),.17,'rune',1)
# champignons lumineux et cristaux, hors des rails
for (x,y,s) in [(.9,-3.4,1.2),(1.7,-4.0,.9),(3.6,-.9,1.1),(3.4,2.6,1.1),(-3.2,2.6,1),(2.5,-2.6,1)]:
    cyl((x,y,.0),.1*s,.5*s,'mush',8,0); cone((x,y,.42*s),.42*s,.34*s,'glow' if s>.95 else 'fol4',10)
for (x,y) in [(2.05,-3.45),(3.45,-1.9),(-3.9,1.2)]:
    cone((x,y,.0),.28,1.2,'glow',5); cone((x+.35,y+.1,.0),.2,.75,'glow',5)
for (x,y) in [(4.6,1.6),(-2.8,4.4)]: pine(x,y)
bpy.ops.object.light_add(type='POINT',location=(1.6,-1.9,3.2)); l=bpy.context.object; l.data.energy=70; l.data.color=(.8,.6,1)
render(sys.argv[-1],'arbre',target_z=3.0,ortho=16)
