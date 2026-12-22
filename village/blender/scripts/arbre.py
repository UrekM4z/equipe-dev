import sys,math,random; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from lib import *
reset(7); base_mats()
mat('bark','#5a3d2b'); mat('fol','#7b3fe4',rough=.6); mat('fol2','#5b2bb5',rough=.6); mat('glow','#7de3ff',emit='#38d6ff',strength=8); mat('spark','#fff2a8',emit='#ffe066',strength=15); mat('mush','#e9e4f5'); mat('door','#c7b3ff',emit='#9f7bff',strength=4)
plateau(top='grass')
# tronc avec racines
cyl((0,.6,.14),1.2,3.4,'bark',12,.06)
cone((0,.6,.14),1.9,1.2,'bark',12,r2=1.1)
for a in range(5):
    t=a*2*math.pi/5; cyl((1.5*math.cos(t),.6+1.5*math.sin(t),.1),.28,.5,'bark',8,.04,rot=(0.6*math.sin(t),-0.6*math.cos(t),0))
box((.0+.55,.6-1.05,.14+.8),(.8,.12,1.5),'door',.02,rot=(0,0,math.radians(-25)))
box((-.7,.6-1.0,2.3),(.35,.1,.35),'win',0,rot=(0,0,math.radians(30)))
# feuillage
for (x,y,z,r,m) in [(0,.6,5.0,2.2,'fol'),(-1.6,.2,4.4,1.5,'fol2'),(1.6,1.0,4.5,1.5,'fol2'),(.4,-.9,4.3,1.4,'fol'),(-.6,1.9,4.6,1.5,'fol'),(.2,.5,6.4,1.5,'fol2')]:
    sphere((x,y,z),r,m,2)
for i in range(22):
    a=random.uniform(0,2*math.pi); r=random.uniform(2.4,3.4); z=random.uniform(3.4,7.2)
    sphere((r*math.cos(a),.6+r*math.sin(a),z),.07,'spark',1)
bpy.ops.object.light_add(type='POINT',location=(0,-.8,4.5)); l=bpy.context.object; l.data.energy=250; l.data.color=(.7,.5,1)
# champignons lumineux + cristaux
for (x,y,s) in [(-3,-2,1),(2.8,-2.6,1.2),(-3.6,2.4,.9),(3.4,2.8,1),(1.6,-3.6,.8)]:
    cyl((x,y,.14),.08*s,.4*s,'mush',8,0); cone((x,y,.5*s),.35*s,.3*s,'glow',12)
for (x,y) in [(-2.2,-3.6),(3.8,.2)]:
    cone((x,y,.14),.25,1.1,'glow',5); cone((x+.3,y+.1,.14),.18,.7,'glow',5)
for (x,y) in [(-4.6,-1.2),(4.6,-1.4),(-2.8,4.4)]: pine(x,y)
render(sys.argv[-1],'arbre',target_z=3.0,ortho=16)
