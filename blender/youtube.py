from lib import *
s=reset();random.seed(5)
L=14.0;TR=5;tw=1.0
gr=mat('gr',(.03,.036,.033),.55,.36,bump=26);gl=mat('gl',(.25,.32,.28),0,.12,trans=.75,ior=1.35,coat=.4);steel=mat('st',(.5,.54,.52),1,.2);rail=mat('rail',(.01,.012,.011),.2,.2)
wav=mat('wav',(.012,.075,.034),.35,.28);hot=mat('hot',(0,.6,.2),0,.3,(0,.9,.22),4)
mesh('floor',[(-60,-60,-.06),(90,-60,-.06),(90,60,-.06),(-60,60,-.06)],[(0,1,2,3)],mat('fl',(.007,.009,.008),0,.06),smooth=False)
pics=[imgmat(f'w{i}',S+f'tex/w{i}.jpg',0,1.15,.1) for i in range(8)]
def clip(x,w,y,h,m,top=None):
    for k in range(-1,4):
        o=box('c',(w-.05,tw-.12,h),(x+w/2+k*L,y,h/2),m,.035,seg=3)
        if top is not None:
            n=max(1,round(w/1.5));cw=(w-.05-.1)/n
            for j in range(n):
                q=mesh('t',[(-cw/2+.012,-.39,0),(cw/2-.012,-.39,0),(cw/2-.012,.39,0),(-cw/2+.012,.39,0)],[(0,1,2,3)],pics[(top+j)%8],smooth=False);uv=q.data.uv_layers.new()
                asp=min(1,cw/(.78*16/9));vv=min(1,(.78*16/9)/cw)
                for l,u in zip(uv.data,[(.5-asp/2,.5-vv/2),(.5+asp/2,.5-vv/2),(.5+asp/2,.5+vv/2),(.5-asp/2,.5+vv/2)]):l.uv=u
                q.location=(x+.075+cw*(j+.5)+k*L,y,h+.003)
rows=[(0,[3.1,1.6,4.3,1.5,3.5],.34,'p'),(1,[1.2,2.0,1.4,2.7,1.1,3.0,2.6],.2,'g'),(-1,[14],.0,'w'),(2,[2.2,3.4,1.5,2.8,4.1],.2,'d'),(-2,[4.2,2.4,3.6,3.8],.18,'d')]
n=0
for r,ws,h,kind in rows:
    y=r*tw;x=0
    for w in ws:
        if kind=='w':break
        if not(kind!='p' and random.random()<.22):clip(x,w,y,h,{'p':gr,'g':gl,'d':gr}[kind],n if kind=='p' else None)
        n+=2;x+=w
# audio track, standing bars
bars=112
for i in range(bars):
    hh=.05+.62*abs(math.sin(i*TAU*3/bars)*math.cos(i*TAU*7/bars+.6))*(.55+.45*math.sin(i*TAU*19/bars)**2)
    for k in range(-1,4):box('b',(L/bars*.55,.56,hh),((i+.5)*L/bars+k*L,-tw,hh/2),wav,.012,seg=2)
for r in range(-3,4):box('rl',(90,.014,.012),(25,(r-.5)*tw if r>-3 else -2.5*tw,-.045),steel,0,smooth=False)
for i in range(-28,130):box('tk',(.012,.34 if i%5==0 else .16,.012),(i*.5,2.85,-.045),steel,0,smooth=False)
nt=wav.node_tree;oi=nt.nodes.new('ShaderNodeObjectInfo');bs=nt.nodes['Principled BSDF'];nt.links.new(oi.outputs['Color'],bs.inputs['Emission Color']);bs.inputs['Emission Strength'].default_value=1
BARS=[o for o in s.collection.objects if o.name.startswith('b') and o.name.split('.')[0]=='b']
ph=bpy.data.objects.new('ph',None);s.collection.objects.link(ph)
a=box('pl',(.028,5.7,.028),(0,.1,.86),hot,.008);b=box('pv',(.028,.028,.9),(0,-2.72,.42),hot,.008);b2=box('pv',(.028,.028,.9),(0,2.92,.42),hot,.008)
head=mesh('hd',[(x,y,z) for y in(2.8,3.04) for x,z in((-.2,1.32),(.2,1.32),(.2,1.06),(0,.86),(-.2,1.06))],[(0,1,2,3,4),(9,8,7,6,5)]+[(i,i+5,(i+1)%5+5,(i+1)%5) for i in range(5)],hot,bevel=.02)
sheet=mesh('sh',[(0,-2.72,0),(0,2.92,0),(0,2.92,.86),(0,-2.72,.86)],[(0,1,2,3)],None,smooth=False)
m=bpy.data.materials.new('sm');m.use_nodes=True;nt=m.node_tree;nt.nodes.clear();o_=nt.nodes.new('ShaderNodeOutputMaterial');mx=nt.nodes.new('ShaderNodeMixShader');tr=nt.nodes.new('ShaderNodeBsdfTransparent');em=nt.nodes.new('ShaderNodeEmission');em.inputs[0].default_value=(.03,1,.34,1);em.inputs[1].default_value=.5;mx.inputs[0].default_value=.13
nt.links.new(tr.outputs[0],mx.inputs[1]);nt.links.new(em.outputs[0],mx.inputs[2]);nt.links.new(mx.outputs[0],o_.inputs[0]);sheet.data.materials.append(m)
rigs=[a,b,b2,head,sheet]
for q in rigs:q.parent=ph
K=[area((0,-6,5.5),(4,0,0),2.2,620,(1,.98,.95),3),area((9,6,4),(4,0,0),1.4,560,(.55,.95,.75),5),area((16,0,7),(8,0,0),7,520,(.75,.9,1),2)]
kl=[Vector(k.location) for k in K]
cam=camera(40,1.7)
def up(t):
    x=L*t;a=TAU*t
    ph.location=(x+4.4,0,0)
    for o in BARS:
        d=o.location.x-(x+4.4);e=math.exp(-(d/.28)**2)*1.5+(.42*math.exp(d/2.2) if d<0 else 0);o.color=(0,.85*e,.2*e,1)
    for k,q in zip(K,kl):k.location=q+Vector((x,0,0))
    (look(cam,(x-1.0+.2*math.sin(a),-3.5,3.6+.12*math.cos(a)),(x+4.2,.2,-1.25)) if TALL else look(cam,(x-.2,-5.0+.25*math.sin(a),2.7+.15*math.cos(a)),(x+4.5,.1,.1)));cam.data.dof.focus_distance=(Vector((x+4.0,-.4,.3))-cam.location).length
go('long',up)
