# The opening: the editor's seat. A grading desk in front of a stage with one great screen, photographed once for each source of light:
#   python desk.py <wide|tall> <bg|fg> <studio|wall|desk> <percent> <samples> <out.png>
import sys,math,random,json
sys.path.insert(0,'/tmp/claude-0/s/801942449076/scratchpad/bl/f2')
import bpy,lib;from lib import *
from mathutils import Vector
way,layer,mode,pct,spp,out=sys.argv[1],sys.argv[2],sys.argv[3],int(sys.argv[4]),int(sys.argv[5]),sys.argv[6]
TALLV=way=='tall';random.seed(5);A,Wl,B=mode=='studio',mode=='wall',mode=='desk';S0='/tmp/claude-0/s/801942449076/scratchpad/bl/set/'
D=10
CF=dict(W=11.55,H=6.497,hz=.54,eye=1.42,cz=2.395,ch=4.25,sh=3.7,sz=2.2,ang=(16,31,46),px=2400,k=.172,py=2.02) if not TALLV else dict(W=4.7,H=10.17,hz=.585,eye=1.42,cz=3.02,ch=4.5,sh=3.7,sz=2.75,ang=(13.3,27),px=1100,k=.15,py=2.25)
W,H,EZ=CF['W'],CF['H'],CF['eye']
s=reset();s.render.resolution_x=CF['px'];s.render.resolution_y=round(CF['px']*H/W);s.render.resolution_percentage=pct;c=s.cycles;c.samples=spp;c.adaptive_threshold=.02;c.volume_bounces=0;c.max_bounces=6;c.diffuse_bounces=2;c.glossy_bounces=4;c.volume_step_rate=2;c.sample_clamp_indirect=4
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - High Contrast' if A else 'AgX - Base Contrast'
s.world.node_tree.nodes['Background'].inputs[1].default_value=1 if A else 0
on=lambda p,f:p if f else 0
Z0=.09;name='sign';HALL=True;PX=CF['px']
src=open(S0+'stage.py').read()
G=(.06,1,.33);WARM=(1,.62,.3)
def seg(a,b):return src[src.index(a):src.index(b)]
exec(seg("steel=mat(","# floor: painted"))
for m in(tubeG,tubeS,tubeW,lens,lensG):
    if not A:m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=0;m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.05,.05,.05,1)
exec(seg("fl=mat('floor'","def torus"));exec(seg("def rod(","def disc("));exec(seg("def truss(","BY=CY+R"))
if not A:
    _h=head
    def head(*a,**k):
        _h(*a,**k)
        for l in bpy.data.lights:
            if l.type=='SPOT':l.energy=0
# ---- the screens: one great one, and smaller ones turned towards the seat
mb=mat('bezel',(.012,.013,.013),.5,.3);ms=mat('screen',(0,0,0),0,.5,emit=(1,1,1),power=on(1.5,Wl));edge=mat('edge',(1,1,1),0,.5,emit=(.15,1,.45),power=on(7,A));screens=[]
def scr(px,py,pz,h,a):
    w=h*9/16;screens.append((round(px,4),round(py,4),pz,round(a,4),h))
    b=box('bez',(w+.1,.26,h+.1),(px+.14*math.sin(a),py+.14*math.cos(a),pz),mb,.025);b.rotation_euler[2]=-a
    p=box('pane',(w,.01,h),(px,py+.006,pz),ms,0,smooth=False);p.rotation_euler[2]=-a
    l=box('led',(w*.9,.03,.018),(px,py+.02,pz-h/2-.1),edge,0,smooth=False);l.rotation_euler[2]=-a
    for sx in(-1,1):rod((px+sx*w*.3*math.cos(a),py+.2,pz+h/2),(px+sx*w*.3*math.cos(a),py+.2,pz+h/2+4),.018,steel)
for a in reversed(CF['ang']):scr(-11*math.sin(math.radians(a)),11*math.cos(math.radians(a))-1,CF['sz'],CF['sh'],-math.radians(a))
scr(0,D,CF['cz'],CF['ch'],0)
for a in CF['ang']:scr(11*math.sin(math.radians(a)),11*math.cos(math.radians(a))-1,CF['sz'],CF['sh'],math.radians(a))
# ---- towers of lamps behind the gaps, looking past the seat; lamps overhead; fins far behind
hw=lambda y:W/2*y/D
cwx=CF['ch']*9/32+.16
gaps=[cwx+.14] if TALLV else [cwx+.34,5.0]
for g in gaps:
    for sx in(-1,1):
        y=D+1.5;x=sx*g*y/D*(1.0 if g<4 else .9);truss((x,y,0),(x,y,8),.24)
        for k,zz in enumerate((1.3,2.4,3.5,4.6,5.7) if TALLV else (1.1,2.2,3.3,4.4)):head((x,y-.3,zz+.2),(x*.35+sx*(.9+k*.5),0,1.2+k*.55),lensG if (k+int(g))%2 else lens,(.32,1,.6) if (k+int(g))%2 else (1,.76,.48),900 if (k+int(g))%2 else 1050,16)
nh=9 if not TALLV else 5
for i in range(nh):
    u_=(i/(nh-1)-.5)*2;head((u_*hw(8.4)*1.05,8.4,7.4),(u_*hw(8.4)*.5,7.6,0),lens,(.32,1,.6) if i%2 else (1,.78,.52),9000,13)
WY=14.5;xx=hw(WY)*1.15;px=-xx;i=0
while px<xx:
    w=random.choice((.3,.42,.6));dp=random.choice((.15,.3,.5));box('fin',(w-.04,dp,11),(px+w/2,WY-dp/2,4),black if random.random()<.7 else dark,.014,smooth=False)
    if i%6==3:box('strip',(.03,.03,9),(px-.02,WY-.2,3.4),tubeS if i%4 else tubeW,0,smooth=False)
    px+=w;i+=1
if A:
    for k in range(-4,5):area((k*xx/4,WY-1.4,.02),(k*xx/4,WY,3),.5,120,(.16,1,.48) if k%2 else (1,.6,.3),.2)
# ---- the desk
K=CF['k'];PY=CF['py'];TZ=.87 if not TALLV else .93
root=bpy.data.objects.new('deskroot',None);s.collection.objects.link(root);before=set(bpy.data.objects)
panel=mat('panel',(.02,.0225,.0215),.6,.38,bump=60,coat=.2);dk=mat('dk',(.006,.007,.007),.2,.5);al=mat('al',(.42,.45,.44),1,.2,aniso=.5);kn=mat('kn',(.03,.034,.033),.8,.32);ball=mat('ball',(.004,.005,.005),0,.035,coat=1);key=mat('key',(.022,.025,.024),.1,.5);leather=mat('lea',(.012,.012,.012),0,.55,bump=90)
def lit_(nm,col,p):return mat(nm,(.02,.022,.021),0,.35,emit=col,power=on(p,B))
led={c_:[lit_(f'led{j}{i}',HUE_,p) for i,p in enumerate((.5,2.5,9,22))] for j,(c_,HUE_) in enumerate((('b',(.06,1,.36)),('g',(.06,1,.36)),('r',(.06,1,.36))))}
kg=lit_('kg',(.05,1,.34),1.6);kw=lit_('kw',(.9,1,.95),.9);kv=lit_('kv',(.42,.16,1),2.2);mk=lit_('mk',(1,1,1),5)
box('deck',(13.2,6.4,.7),(0,0,-.36),panel,.12,seg=5);box('trim',(13.3,.05,.06),(0,3.16,.0),al,.015);box('trim',(13.3,.05,.06),(0,-3.16,.0),al,.015)
def turn(n,p,m,x,y,seg=128):
    o=lathe(n,p,m,seg);o.rotation_euler=(math.pi/2,0,0);o.location=(x,y,0);return o
for i,x in enumerate((-4,0,4)):
    y=-.75
    turn('seat',[(.9,-.2),(.98,.02),(1.06,.08),(1.12,.08),(1.14,0)],dk,x,y)
    th=(.9,-.5,1.7)[i];turn('ring',[(1.17,0),(1.17,.22),(1.2,.28),(1.42,.3),(1.47,.26),(1.48,.0)],al,x,y,192)
    for k in range(84):
        a=TAU*k/84;b=box('kn',(.05,.032,.2),(x+1.485*math.cos(a),y+1.485*math.sin(a),.13),kn,.008);b.rotation_euler=(0,0,a)
    b=box('mk',(.2,.03,.02),(x+1.31*math.cos(th),y+1.31*math.sin(th),.305),mk,0);b.rotation_euler=(0,0,th)
    for k in range(72):
        a=TAU*k/72;dd=abs((a-th+math.pi)%TAU-math.pi);q=box('led',(.1,.03,.024),(x+1.68*math.cos(a),y+1.68*math.sin(a),.012),led['bgr'[i]][3 if dd<.3 else 2 if dd<.7 else 1 if dd<1.3 else 0],0);q.rotation_euler=(0,0,a)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=128,ring_count=64,radius=.94);o=bpy.context.object;o.data.materials.append(ball);o.location=(x,y,.2)
    for p in o.data.polygons:p.use_smooth=True
    for k in range(6):
        xk=x+(k-2.5)*.62;turn('knob',[(.0,.5),(.17,.5),(.205,.47),(.22,.05),(.25,0)],al if k%2 else kn,xk,1.95,64);t=box('kt',(.022,.15,.012),(xk+.06*math.sin(k*2+i),1.95+.08,.507),mk if k%2 else kg,0);t.rotation_euler=(0,0,k*1.3)
        for q_ in range(9):
            a=-.75+q_*.19-.8;box('kd',(.03,.012,.01),(xk+.31*math.cos(a+math.pi),1.95+.31*math.sin(a+math.pi)*-1,.006),kg if q_<5+k%3 else dk,0,smooth=False)
for j,(yy,n) in enumerate(((2.72,30),(-2.72,30))):
    for k in range(n):
        m=kg if (k*7+j*3)%6==0 else kv if (k*5+j)%11==0 else kw if (k*3+j)%7==0 else key;box('key',(.34,.3,.14),(-6.1+k*.42,yy,.05),m,.035)
deskobjs=set(bpy.data.objects)-before
for o in list(deskobjs):
    if o.parent is None:o.parent=root
root.scale=(K,K,K);root.location=(0,PY,TZ);root.rotation_euler=(math.radians(9),0,0)
# the display along the far edge of the desk, with the timeline on it
hx=2.6;far=PY+3.2*K*math.cos(math.radians(9))+.02;zf=TZ+3.2*K*math.sin(math.radians(9))+.005;tilt=math.radians(52);th_=.30 if not TALLV else .27
mt=bpy.data.materials.new('tl');mt.use_nodes=True;nt=mt.node_tree;bs=nt.nodes['Principled BSDF'];t=nt.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(S0+'timeline.png');bs.inputs['Base Color'].default_value=(.01,.01,.01,1);bs.inputs['Roughness'].default_value=.08;bs.inputs['Coat Weight'].default_value=.3;nt.links.new(t.outputs[0],bs.inputs['Emission Color']);bs.inputs['Emission Strength'].default_value=on(2.0,B)
ww=3200/620*th_/2*1.0;n_=2 if ww<hx else 1
def strip(x0,x1,u0,u1):
    v=[(x0,far,zf),(x1,far,zf),(x1,far+th_*math.cos(tilt),zf+th_*math.sin(tilt)),(x0,far+th_*math.cos(tilt),zf+th_*math.sin(tilt))];o=mesh('tl',v,[(0,1,2,3)],mt,smooth=False);uv=o.data.uv_layers.new()
    for l,u in zip(uv.data,[(u0,0),(u1,0),(u1,1),(u0,1)]):l.uv=u
strip(-ww,ww,0,1);strip(-3*ww,-ww,0,1);strip(ww,3*ww,0,1)
fb=box('tlframe',(2*hx,.05,th_+.05),(0,far+th_/2*math.cos(tilt)+.022,zf+th_/2*math.sin(tilt)-.017),mb,.01);fb.rotation_euler=(-(math.pi/2-tilt),0,0)
box('arm',(6,.5,.09),(0,PY-3.2*K*math.cos(math.radians(9))-.27,TZ-3.2*K*math.sin(math.radians(9))-.035),leather,.045,seg=6)
box('body',(6,2.2,.8),(0,PY+.1,TZ-.75),black,.03)
fgset={o for o in s.collection.objects if o in deskobjs or o.name.split('.')[0] in('tl','tlframe','arm','body')}
if A:
    only=bpy.data.collections.new('only')
    for o in fgset:only.objects.link(o)
    for q_ in (area((-2.6,4.2,3.2),(0,PY,1),1.1,70,(1,.84,.64),sy=.35),area((2.8,4.0,3.0),(0,PY,1),1.1,62,(.42,1,.68),sy=.35),area((0,4.6,3.6),(0,PY,1),2.6,60,(.85,.95,1),sy=.25),area((0,.2,3.2),(0,PY,1),1.6,16,(1,.97,.92),sy=.6)):q_.light_linking.receiver_collection=only
if layer=='bg' and A:
    v=bpy.data.materials.new('air');v.use_nodes=True;nt=v.node_tree;nt.nodes.remove(nt.nodes['Principled BSDF']);vs=nt.nodes.new('ShaderNodeVolumeScatter');vs.inputs['Density'].default_value=.02;vs.inputs['Anisotropy'].default_value=.55;nt.links.new(vs.outputs[0],nt.nodes['Material Output'].inputs['Volume']);box('air',(60,24,12),(0,8,5.99),v,0,smooth=False)
for o in s.collection.objects:
    if o.type in('LIGHT','CAMERA','EMPTY'):continue
    o.visible_camera=(o in fgset)==(layer=='fg')
    if layer=='bg' and o in fgset:o.visible_shadow=False
s.render.film_transparent=layer=='fg'
cm=bpy.data.cameras.new('c');cm.sensor_fit='HORIZONTAL';cm.sensor_width=36;cm.lens=36*D/W;cm.shift_y=(CF['hz']-.5)*H/W
cm.clip_start=.05
if layer=='fg':cm.dof.use_dof=True;cm.dof.focus_distance=PY+.35;cm.dof.aperture_fstop=4.5
cam=bpy.data.objects.new('c',cm);cam.location=(0,0,EZ);cam.rotation_euler=(math.pi/2,0,0);s.collection.objects.link(cam);s.camera=cam
print('META',json.dumps(dict(way=way,D=D,W=W,H=H,eye=CF['hz'],zc=EZ,desk=PY,screens=screens)))
s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA' if layer=='fg' else 'RGB';s.render.image_settings.color_depth='16';s.render.filepath=out;bpy.ops.render.render(write_still=True)
