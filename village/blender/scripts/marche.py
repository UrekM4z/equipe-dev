import sys,math,random; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from lib import *
reset(11); base_mats()
for k,v in dict(red='#d9443b',blue='#2f6fd6',green='#2e9e5b',yellow='#e8b23a',white='#f2efe6',water='#4cc3f0',fruitA='#f6c344',fruitB='#e8632b',fruitC='#8bc34a',cloth='#7b4fb3').items(): mat(k,v)
plateau(path=True)
def stall(x,y,rot,col):
    import math
    c,s=math.cos(rot),math.sin(rot)
    P=lambda dx,dy:(x+dx*c-dy*s,y+dx*s+dy*c)
    box((x,y,.14+.45),(2.0,1.2,.9),'wood2',.03,rot=(0,0,rot))
    for (dx,dy) in [(-.95,-.55),(.95,-.55),(-.95,.55),(.95,.55)]:
        px,py=P(dx,dy); cyl((px,py,.14),.06,2.0,'wood',6,0)
    # auvent rayé
    for i in range(6):
        dx=-1.0+i*.4+.2; px,py=P(dx,-.1)
        box((px,py,2.25),(.4,1.6,.08),col if i%2==0 else 'white',.01,rot=(math.radians(-14),0,rot))
    for j,m in enumerate(['fruitA','fruitB','fruitC','fruitA']):
        px,py=P(-.7+j*.47,-.25); box((px,py,1.15),(.4,.4,.2),'wood',.01,rot=(0,0,rot))
        for k in range(3): sphere((px+random.uniform(-.1,.1),py+random.uniform(-.1,.1),1.32),.1,m,1)
stall(-2.4,1.6,0,'red'); stall(2.0,2.4,0,'blue'); stall(-2.6,-1.6,math.pi/2,'green'); stall(2.6,-1.0,math.pi/2,'yellow')
# fontaine centrale
cyl((0,.3,.14),1.1,.5,'stone',20); cyl((0,.3,.6),.95,.06,'water',20,0); cyl((0,.3,.14),.2,1.4,'stone',10); cyl((0,.3,1.5),.5,.15,'stone',14); sphere((0,.3,1.75),.2,'water',2)
# tonneaux, caisses, sacs
for (x,y) in [(-.9,-2.4),(1.1,-2.6),(3.9,.9)]: cyl((x,y,.14),.32,.75,'wood2',12,.03)
for (x,y) in [(-4.0,.0),(.4,3.9),(3.8,-2.6)]: box((x,y,.14+.3),(.6,.6,.6),'wood',.03)
for (x,y) in [(-1.6,3.6),(4.2,2.6)]: sphere((x,y,.4),.35,'cloth',2,scale=(1,1,1.2))
# guirlande de fanions
for i in range(9):
    t=i/8; x=-2.4+4.4*t; y=1.6+.8*t; z=2.9-math.sin(t*math.pi)*.4
    box((x,y,z),(.22,.02,.28),['red','yellow','blue','green'][i%4],0,rot=(0,0,math.atan2(.8,4.4)))
for (x,y) in [(-4.7,-2.2),(4.8,-2.8),(-3.6,4.2)]: pine(x,y)
render(sys.argv[-1],'marche',target_z=1.6,ortho=15.5)
