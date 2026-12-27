from lib import *
ORI,MODE=sys.argv.pop(1),sys.argv.pop(1)
TALL=ORI=='tall';REST=MODE.startswith('rest')
s=reset(*((1080,1920) if TALL else ((2560,1440) if REST else (1920,1080))),110 if REST else 16)
s.world.node_tree.nodes['Background'].inputs[0].default_value=(.0025,.0035,.003,1)
s.cycles.adaptive_threshold=.012 if REST else .03
if MODE.endswith('test'):s.cycles.samples=20;s.render.resolution_percentage=50
lens=open(S+'cinematic.py').read();pre=lens[lens.index("body=mat("):lens.index("floor=mesh")]
G={}
def grp(n):
    e=bpy.data.objects.new('G_'+n,None);s.collection.objects.link(e);G[n]=e;return e
pre=pre.replace("1.255,-.062,.105","1.255,-.0665,.105").replace("ringtext('MISO","lathe('front',[(1.165,-.02),(1.17,-.0625),(1.335,-.0625),(1.34,-.02)],mat('matt',(.006,.007,.007),0,.75))\nringtext('MISO")
exec(pre)
before=set(s.collection.objects)
# ---- sort the lens parts into groups by where they sit
for n in('matte','ring1','glass1','focus','iris','glass2','barrel','rear','mount','sensor','board','front','shell','side','fins','back','top','mon','rods'):grp(n)
def put(o,g):o.parent=G[g]
nm=lambda o:o.name.split('.')[0]
for o in list(before):
    k=nm(o)
    if o.parent and o.parent!=ring:continue
    if k=='front' or k.startswith('thr') or k=='hood':put(o,'ring1')
    elif k=='t' and o.parent is None:put(o,'ring1')
    elif k in('b1','line'):put(o,'focus')
    elif k=='b2':put(o,'barrel')
    elif k in('b3','in2','back'):put(o,'rear')
    elif k=='in':put(o,'iris')
    elif k=='bl':put(o,'iris')
    elif k=='el':pass
els=[o for o in before if nm(o)=='el'];put(els[0],'glass1');put(els[1],'glass2');put(els[2],'rear')
ring.parent=G['barrel']
lathe('gr1',[(1.0,.43),(1.055,.43),(1.06,.44),(1.06,.52),(1.055,.53),(1.0,.53),(1.0,.43)],steel).parent=G['glass1']
lathe('gr2',[(.78,1.06),(.86,1.06),(.865,1.07),(.865,1.15),(.86,1.16),(.78,1.16),(.78,1.06)],steel).parent=G['glass2']
T=[o for o in before if nm(o)=='teeth'];ring2=bpy.data.objects.new('r2',None);s.collection.objects.link(ring2);ring2.parent=G['rear'];T[1].parent=ring2
lathe('ih',[(.86,1.5),(1.24,1.52),(1.26,1.55),(1.26,1.8),(1.24,1.83),(.7,1.85),(.68,1.7),(.86,1.66)],steel).parent=G['iris']
paint=mat('paint',(.022,.025,.024),.55,.42,bump=70,coat=.12);trim=mat('trim',(.05,.056,.053),.9,.28,bump=40);hole=mat('hole',(.003,.003,.003),0,.7);gold=mat('gold',(.85,.58,.2),1,.25)
pcb=mat('pcb',(.004,.05,.022),.1,.35,coat=.5);chip=mat('chip',(.012,.013,.014),.1,.4);red=mat('red',(.6,.01,.01),0,.3,(1,.03,.02),4);lcd=mat('lcd',(0,.02,.01),0,.2,(.05,.9,.3),.5)
def B(g,size,loc,m=paint,bevel=.03,**k):o=box('x',size,loc,m,bevel,**k);o.parent=G[g];return o
def C(g,r,l,loc,m,ax='X',seg=32):
    o=lathe('cy',[(.0001,-l/2),(r*.94,-l/2),(r,-l/2+r*.08),(r,l/2-r*.08),(r*.94,l/2),(.0001,l/2)],m,seg)
    o.rotation_euler={'X':(0,0,math.pi/2),'Y':(0,0,0),'Z':(math.pi/2,0,0)}[ax];o.location=loc;o.parent=G[g];return o
def screws(g,pts,ax='X',r=.045):
    for p in pts:C(g,r,.05,p,steel,ax,16)
def T3(t,size,loc,rot,m,g):
    c=bpy.data.curves.new('t','FONT');c.body=t;c.font=font;c.size=size;c.align_x='CENTER';c.align_y='CENTER';c.extrude=.006;c.materials.append(m);o=bpy.data.objects.new('t',c);s.collection.objects.link(o);o.location=loc;o.rotation_euler=rot;o.parent=G[g];return o
# matte box: a hollow, tapered hood with flags
def frame(g,w0,h0,w1,h1,y0,y1,iw,ih,m):
    v=[];
    for w,h,y in((w0,h0,y0),(w1,h1,y1),(iw,ih,y1),(iw+.35,ih+.35,y0+.03)):v+=[(-w/2,y,-h/2),(w/2,y,-h/2),(w/2,y,h/2),(-w/2,y,h/2)]
    f=[]
    for a,b in((0,4),(4,8),(8,12),(12,0)):f+=[(a+i,a+(i+1)%4,b+(i+1)%4,b+i) for i in range(4)]
    o=mesh('fr',v,f,m,bevel=.035);o.parent=G[g]
    bpy.context.view_layer.objects.active=o;o.data.update();return o
frame('matte',4.1,3.7,3.7,3.4,-1.15,-.55,3.05,2.95,paint);frame('matte',3.55,3.3,3.55,3.3,-.52,-.3,2.95,2.95,trim)
fl=B('matte',(3.9,1.0,.045),(0,-1.62,2.1),paint,.015);fl.rotation_euler.x=.42
for q in(-1,1):C('matte',.09,.45,(q*1.5,-.42,1.74),steel,'X')
C('matte',.05,3.9,(0,-1.13,1.88),steel,'X')
# rods
for q in(-1,1):C('rods',.13,9.4,(q*.62,2.9,-2.1),steel,'Y')
B('rods',(1.9,.5,.5),(0,-.45,-2.02),trim);B('rods',(1.9,1.3,.42),(0,5.3,-2.05),trim);C('rods',.16,.35,(-1.05,5.3,-2.05),blk:=rub,'X')
# mount and front plate
lathe('mt',[(1.02,3.86),(1.5,3.86),(1.56,3.9),(1.56,4.08),(1.5,4.12),(1.02,4.12),(1.02,3.86)],steel).parent=G['mount']
for i in range(4):a=TAU*i/4+.4;o=box('tab',(.62,.1,.2),(1.62*math.cos(a),3.99,1.62*math.sin(a)),steel,.02);o.rotation_euler=(0,-a+math.pi/2,0);o.parent=G['mount']
lathe('mt2',[(1.08,4.16),(1.72,4.16),(1.74,4.2),(1.74,4.34),(1.08,4.34),(1.08,4.16)],trim).parent=G['mount']
B('front',(3.7,.3,3.6),(0,4.52,0),paint,.09);lathe('fh',[(.001,4.36),(1.12,4.36),(1.16,4.35)],hole).parent=G['front']
screws('front',[(x,4.36,z) for x in(-1.66,1.66) for z in(-1.6,1.6)],'Y',.07)
# sensor stack
B('sensor',(2.5,.1,1.75),(0,4.86,0),trim,.04);sn=B('sensor',(1.95,.03,1.12),(0,4.8,0),mat('sens',(.02,.05,.07),.9,.06,(0,.8,.25),.35,coat=1,film=480),.01)
B('sensor',(2.1,.02,1.27),(0,4.795,0),gold,.004);screws('sensor',[(x,4.8,z) for x in(-1.12,1.12) for z in(-.75,.75)],'Y',.05)
random.seed(4);B('board',(3.1,.06,3.0),(0,5.12,0),pcb,.02)
for i in range(90):
    x,z=random.uniform(-1.4,1.4),random.uniform(-1.35,1.35);w,h=random.choice([(.1,.06),(.16,.1),(.07,.12),(.22,.22),(.34,.3)]);B('board',(w,.05+.05*random.random(),h),(x,5.07,z),chip if random.random()<.62 else (gold if random.random()<.6 else steel),.006,smooth=False)
B('board',(.8,.14,.8),(.6,5.05,-.5),trim,.02);B('board',(.6,.12,.6),(-.75,5.05,.6),chip,.02)
# shell
B('shell',(3.6,2.3,3.5),(0,6.5,0),paint,.12)
for i in range(9):B('shell',(3.4,.07,.03),(0,5.7+i*.2,1.755),hole,.004,smooth=False)
B('side',(.16,2.15,3.2),(-1.92,6.5,0),trim,.06)
for i in range(8):B('side',(.05,.08,1.05),(-2.0,5.72+i*.17,-.95),hole,.01,smooth=False)
B('side',(.05,1.0,.5),(-2.0,6.1,1.05),mat('gls',(.004,.006,.005),0,.08,coat=1),.02);T3('MISO_VISUALS',.19,(-2.012,6.72,.3),(math.pi/2,0,-math.pi/2),white,'side');T3('4K  24.00  800',.125,(-2.03,6.1,1.05),(math.pi/2,0,-math.pi/2),lcd,'side')
for i in range(5):C('side',.075,.09,(-2.02,6.82+(i%3)*.24,1.18-(i//3)*.26),rub if i else red,'X',24)
C('side',.23,.2,(-2.06,7.2,-.35),trim,'X',48);C('side',.18,.05,(-2.18,7.2,-.35),steel,'X',48);screws('side',[(-2.0,y,z) for y in(5.55,7.45) for z in(-1.45,1.45)],'X',.05)
for i in range(15):B('fins',(3.2,.05,3.0),(0,7.75+i*.085,0),steel if i%2 else trim,.01,smooth=False)
B('back',(3.3,.95,3.3),(0,9.6,0),paint,.12);B('back',(2.5,.5,2.6),(0,10.3,0),trim,.1)
for i in range(4):B('back',(.05,.1,.05),(-1.66,9.4+i*.17,1.25),gre,.01)
T3('V-MOUNT 26V',.17,(-1.665,9.6,-.6),(math.pi/2,0,-math.pi/2),white,'back')
# top plate, handle, monitor
B('top',(2.9,3.1,.16),(0,6.2,1.92),trim,.05)
for i in range(6):
    for j in range(9):C('top',.055,.04,(-1.1+i*.44,4.95+j*.31,2.0),hole,'Z',12)
for y in(4.95,7.4):B('top',(.5,.34,.95),(.35,y,2.45),paint,.08)
C('top',.24,3.2,(.35,6.15,2.98),rub,'Y',40);C('top',.26,.12,(.35,4.55,2.98),steel,'Y',40);C('top',.05,.05,(.35,4.47,2.98),red,'Y')
C('mon',.08,1.0,(-1.05,5.0,2.5),steel,'Z');C('mon',.13,.3,(-1.05,5.0,2.35),trim,'X')
mb=B('mon',(.17,3.3,1.98),(-1.55,5.0,3.75),paint,.05)
sc=mesh('sc',[(-1.64,6.52,2.9),(-1.64,3.48,2.9),(-1.64,3.48,4.61),(-1.64,6.52,4.61)],[(0,1,2,3)],imgmat('show',S+'tex/show/0001.jpg',120,1.35,.06),smooth=False);sc.parent=G['mon']
uv=sc.data.uv_layers.new()
for l,u in zip(uv.data,[(0,0),(1,0),(1,1),(0,1)]):l.uv=u
fr_=[('matte',-5.9,0),('ring1',-4.9,.03),('glass1',-3.9,.06),('focus',-2.75,.08),('iris',-1.95,.1),('glass2',-1.35,.12),('barrel',-.2,.14),('rear',1.25,.16),('mount',2.6,.18),('front',3.7,.2),('sensor',4.75,.21),('board',5.55,.22),('shell',6.7,.24),('fins',8.0,.26),('back',9.0,.28)]
mesh('floor',[(-90,-90,-2.6),(90,-90,-2.6),(90,90,-2.6),(-90,90,-2.6)],[(0,1,2,3)],flm:=mat('fl',(.0015,.002,.0018),0,.055),smooth=False)
flm.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=.4
area((-9,-8,9),(0,2,0),4,4200,(1,.98,.95),9);rimL=area((8,2,5),(0,3,0),1.6,1500,(.3,1,.55),12);area((-2,16,9),(0,4,0),7,3600,(.8,.95,1),2);area((0,3,13),(0,4,0),3,4200,(1,1,1),14);bar=area((-6,-14,4),(0,0,0),.5,1500,(1,1,1),8)
for i in range(3):a=TAU*i/3+.5;q=area((.62*math.cos(a),1.22,.62*math.sin(a)),(0,1.6,0),.22,16,(1,1,1) if i else (.4,1,.6));q.parent=G['iris']
cam=camera(50,2.8);iris(.42)
ease=lambda u:0 if u<=0 else 1 if u>=1 else (4*u**3 if u<.5 else 1-(-2*u+2)**3/2)
mix=lambda a,b,k:a+(b-a)*k
IDLE=60
def pose(e,l):
    """e 0-1 exploded, l light phase"""
    a=TAU*l
    for n,y,d in fr_:
        k=ease((e*1.32-d));G[n].location=(0,y*k,0)
    k=ease(e*1.3-.2);G['side'].location=(-2.6*k,6.7*k,.1*k);G['top'].location=(.4*k,6.2*k,2.1*k);G['mon'].location=(-1.5*k,3.4*k,2.0*k);G['rods'].location=(0,1.6*k,-.2*k)
    for n,r in(('ring1',.5),('focus',-.4),('rear',.35)):G[n].rotation_euler=(0,r*k,0)
    ring.rotation_euler=(0,.15*math.sin(a)+1.0*k,0);iris(mix(.44+.05*math.cos(a),.2,k))
    c=ease(e*1.05)
    if TALL:
        # seen from the front and above, so the parts line up down the length of a phone
        look(cam,(mix(-8.6,-13.5,c),mix(-19.5,-31,c),mix(5.2,25,c)),(mix(.35,.5,c),mix(2.0,2.6,c),mix(-1.75,-1.5,c)),0);cam.data.sensor_fit='VERTICAL';cam.data.sensor_height=36;cam.data.lens=mix(55,51,c)
    else:
        look(cam,(mix(-9.4,-30,c),mix(-15.8,-11.5,c),mix(3.7,7.6,c)),(mix(.35,0,c),mix(2.6,3.9,c),mix(.35,.5,c)));cam.data.lens=mix(41,43,c)
    cam.data.dof.focus_distance=(cam.location-Vector((-1,mix(0,2,c),.4))).length;cam.data.dof.aperture_fstop=mix(9,14,c)
    bar.location=(-9.9,-13,5);bar.rotation_euler=(Vector((0,mix(0,2.5,c),0))-bar.location).to_track_quat('-Z','Y').to_euler()
    bar.data.energy=15000 if MODE.startswith('restB') else (0 if REST else 13000*c)
# the lights shape the camera only; the floor stays black and mirrors nothing but the object
rc=bpy.data.collections.new('lit')
for o in s.collection.objects:
    if o.type in('MESH','FONT','CURVE') and not o.name.startswith('floor'):rc.objects.link(o)
for o in s.collection.objects:
    if o.type=='LIGHT':o.light_linking.receiver_collection=rc
import lib
if REST:lib.N=1;go(f'{ORI}_{MODE}',lambda t:pose(0,0))
else:
    F=48 if TALL else 60;lib.N=F;go(f'{ORI}_x',lambda t:pose(t*F/(F-1),0))
