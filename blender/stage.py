# The sound stage the reels stand in. Units: half the height of the screen in front. Camera and distances repeat the page's own perspective.
import sys,os,math,random
sys.path.insert(0,'/tmp/claude-0/s/801942449076/scratchpad/bl/f2')
import bpy,lib;from lib import *
from mathutils import Vector
name=sys.argv[1];pct=int(sys.argv[2]);spp=int(sys.argv[3]);out=sys.argv[4]
#            D     W    H    ring(r floor, r top, y centre) pixels
CFG={'takes-wide':(5.5,8.4,3.9,1.34,1.16,.56,2200),'takes-tall':(5.15,2.75,4.8,1.1,1.0,.56,1100),
     'hall-wide':(5.5,8.4,4.2,1.34,1.16,.56,2200),'hall-tall':(5.15,2.75,5.2,1.1,1.0,.56,1100),
     'work-wide':(5.02,7.0,3.9,3.5,2.72,2.9,2200),'work-tall':(4.25,2.3,4.5,1.95,1.55,1.74,1100)}
D,W,H,R,RT,CY,PX=CFG[name];TALLV=H>W;random.seed(7)
s=reset();s.render.resolution_x=PX;s.render.resolution_y=round(PX*H/W);s.render.resolution_percentage=pct;c=s.cycles;c.samples=spp;c.adaptive_threshold=.02;c.volume_bounces=0;c.max_bounces=5;c.diffuse_bounces=1;c.glossy_bounces=3;c.volume_step_rate=2;c.sample_clamp_indirect=4
s.view_settings.look='AgX - High Contrast'
G=(.06,1,.33);WARM=(1,.62,.3);Z0=-1.06;ZT=1.34
steel=mat('steel',(.42,.44,.45),1,.34);black=mat('black',(.012,.014,.013),.3,.42,bump=40);dark=mat('dark',(.02,.024,.022),.85,.3);rubber=mat('rub',(.01,.01,.01),0,.7)
tubeG=mat('tg',(1,1,1),0,.5,emit=(.13,1,.43),power=15);tubeS=mat('ts',(1,1,1),0,.5,emit=(.2,1,.5),power=5);tubeW=mat('tw',(1,1,1),0,.5,emit=WARM,power=9);lens=mat('ln',(1,1,1),0,.1,emit=(1,.8,.55),power=16);lensG=mat('lg',(1,1,1),0,.1,emit=(.3,1,.6),power=16)
# floor: painted black, worn and wet
fl=mat('floor',(.008,.0095,.009),0,.16,coat=.0);n=fl.node_tree;b=n.nodes['Principled BSDF']
def noise(sc,det=5,dist=0):
    t=n.nodes.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=sc;t.inputs['Detail'].default_value=det;t.inputs['Distortion'].default_value=dist;return t.outputs[0]
def rng(x,a,b_,c_,d):
    r=n.nodes.new('ShaderNodeMapRange');r.inputs[1].default_value=a;r.inputs[2].default_value=b_;r.inputs[3].default_value=c_;r.inputs[4].default_value=d;n.links.new(x,r.inputs[0]);return r.outputs[0]
tc=n.nodes.new('ShaderNodeTexCoord')
pud=noise(.55,4,.6);rough=rng(pud,.44,.56,.3,.035);fine=noise(38,8)
mx=n.nodes.new('ShaderNodeMath');mx.operation='ADD';n.links.new(rough,mx.inputs[0]);n.links.new(rng(fine,.3,.7,0,.07),mx.inputs[1]);n.links.new(mx.outputs[0],b.inputs['Roughness'])
bm=n.nodes.new('ShaderNodeBump');bm.inputs['Distance'].default_value=.004;n.links.new(rng(pud,.44,.56,.5,.02),bm.inputs['Strength']);n.links.new(fine,bm.inputs['Height']);n.links.new(bm.outputs[0],b.inputs['Normal'])
for nd in n.nodes:
    if nd.type=='TEX_NOISE':n.links.new(tc.outputs['Object'],nd.inputs['Vector'])
mesh('floor',[(-40,-8,Z0-.09),(40,-8,Z0-.09),(40,40,Z0-.09),(-40,40,Z0-.09)],[(0,1,2,3)],fl,smooth=False)
def torus(r,t,z,m,y=CY,seg=256):
    v=[];f=[];k=14
    for i in range(seg):
        a=TAU*i/seg
        for j in range(k):
            b_=TAU*j/k;v.append(((r+t*math.cos(b_))*math.cos(a),(r+t*math.cos(b_))*math.sin(a)+y,z+t*math.sin(b_)))
    for i in range(seg):
        for j in range(k):a=i*k+j;c_=((i+1)%seg)*k+j;f.append((a,i*k+(j+1)%k,((i+1)%seg)*k+(j+1)%k,c_))
    return mesh('t',v,f,m)
def rod(a,b,r,m,k=10):
    a,b=Vector(a),Vector(b);d=(b-a);q=d.to_track_quat('Z','Y');v=[];f=[]
    for e in(a,b):
        for j in range(k):t=TAU*j/k;v.append(e+q@Vector((r*math.cos(t),r*math.sin(t),0)))
    for j in range(k):f.append((j,(j+1)%k,k+(j+1)%k,k+j))
    return mesh('rod',[tuple(x) for x in v],f,m)
def disc(r,z0,z1,m,bev=.012):
    o=lathe('d',[(0,z1),(r-bev,z1),(r,z1-bev),(r,z0),(0,z0)],m,seg=256);o.rotation_euler=(math.pi/2,0,0);o.location=(0,CY,0)
    # lathe turns round Y; stand it up
    return o
HALL=name.startswith('hall')
top=mat('top',(.016,.019,.018),.55,.2,bump=26)
if not HALL:
  disc(R+.13,Z0-.085,Z0-.012,top);torus(R+.135,.006,Z0-.045,tubeS);torus(R,.011,Z0-.008,tubeG);torus(R-.055,.0035,Z0-.01,steel);torus(R*.62,.0022,Z0-.011,steel)
  for i in range(72):
      a=TAU*i/72;l=.05 if i%6 else .1;rod((math.cos(a)*(R-.08),CY+math.sin(a)*(R-.08),Z0-.0115),(math.cos(a)*(R-.08-l),CY+math.sin(a)*(R-.08-l),Z0-.0115),.0018,steel,4)
# the ring overhead: light tube under a round truss
  torus(RT,.013,ZT,tubeG);torus(RT,.024,ZT+.034,black)
  tt=.1*min(1.6,RT)
  for rr,zz in((RT-tt*.5,ZT+.1),(RT+tt*.5,ZT+.1),(RT,ZT+.1+tt*.85)):torus(rr,.0085,zz,steel)
  K=int(38*RT)
  for i in range(K):
      a,b_=TAU*i/K,TAU*(i+.5)/K;P=lambda r,z,t:(r*math.cos(t),CY+r*math.sin(t),z)
      rod(P(RT-tt*.5,ZT+.1,a),P(RT,ZT+.1+tt*.85,b_),.0042,steel,6);rod(P(RT+tt*.5,ZT+.1,a),P(RT,ZT+.1+tt*.85,b_),.0042,steel,6);rod(P(RT-tt*.5,ZT+.1,a),P(RT+tt*.5,ZT+.1,b_),.0042,steel,6)
  for i in range(6):
      a=TAU*(i+.5)/6;x,y=RT*math.cos(a),CY+RT*math.sin(a);rod((x,y,ZT+.1+tt*.85),(x*.8,CY+(y-CY)*.8,ZT+5),.004,steel,6);box('mot',(.07,.07,.12),(x*.985,y,ZT+.1+tt*.85+.16),black,.01)

hw=lambda y:W/2*(D+y)/D
def truss(a,b,w=.2,m=steel):
    a,b=Vector(a),Vector(b);d=(b-a);L=d.length;q=d.to_track_quat('Z','Y');c4=[q@Vector((sx*w/2,sy*w/2,0)) for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1))]
    for o in c4:rod(a+o,b+o,.016,m,8)
    k=max(2,round(L/w/1.1))
    for i in range(k):
        p,r=a+d*(i/k),a+d*((i+1)/k)
        for j in range(4):rod(p+c4[j],(r if i%2 else r)+c4[(j+1)%4],.0075,m,6);rod(p+c4[j],p+c4[(j+1)%4],.0075,m,6)
def head(p,to,m,col,power,spot=26,vis=True):
    """A moving lamp: clamp, yoke, barrel, lens, and its light."""
    p=Vector(p);d=(Vector(to)-p).normalized();q=d.to_track_quat('-Z','Y')
    box('base',(.2,.16,.07),p,black,.015);e=p+Vector((0,0,-.2))
    for sx in(-1,1):box('yoke',(.025,.06,.2),e+Vector((sx*.115,0,.08)),black,.008)
    bar=lathe('bar',[(0,.14),(.07,.13),(.092,.05),(.096,-.13),(.086,-.15),(.0,-.15)],black,48);bar.rotation_mode='QUATERNION';bar.rotation_quaternion=q@Vector((0,1,0)).rotation_difference(Vector((0,0,1)));bar.location=e
    le=lathe('le',[(0,-.149),(.076,-.149)],m,48);le.rotation_mode='QUATERNION';le.rotation_quaternion=bar.rotation_quaternion;le.location=e+d*.004
    l=bpy.data.lights.new('s','SPOT');l.energy=power;l.color=col;l.spot_size=math.radians(spot);l.spot_blend=.35;l.shadow_soft_size=.05
    o=bpy.data.objects.new('s',l);o.rotation_mode='QUATERNION';o.rotation_quaternion=q;o.location=e+d*.2;s.collection.objects.link(o)
BY=CY+R+2.2;x=hw(BY)
truss((-x*1.3,BY,2.55 if not TALLV else 2.9),(x*1.3,BY,2.55 if not TALLV else 2.9));zt=2.36 if not TALLV else 2.71
nh=5 if TALLV else 11
for i in range(nh):
    u=(i/(nh-1)-.5)*2;hx=u*x*(1.02 if TALLV else 1.04);m=i%3
    head((hx,BY,zt),(hx*.35+math.sin(i*2.1)*.5,CY*.6,Z0),lensG if m==1 else lens,(.35,1,.62) if m==1 else (1,.78,.52),(1500 if m==1 else 1900)*(1.0 if R<2 else 1.5),15)
for sx in(-1,1):
    tx=sx*hw(BY-.6)*(.93 if TALLV else .86);truss((tx,BY-.6,Z0-.09),(tx,BY-.6,4.4),.22);box('foot',(.5,.5,.05),(tx,BY-.6,Z0-.065),black,.01)
    for k,zz in enumerate((.2,.95)):head((tx-sx*.05,BY-.85,zz),(0,CY,-.4),lens if k else lensG,(1,.74,.46) if k else (.35,1,.62),700,20)
# back wall: tall acoustic fins with light between some of them
WY=BY+3.2;x=hw(WY)*1.25;i=0;px=-x
while px<x:
    w=random.choice((.22,.3,.42));dp=random.choice((.1,.22,.36));box('fin',(w-.03,dp,7),(px+w/2,WY-dp/2,2.3),black if random.random()<.7 else dark,.012,smooth=False)
    if i%5==2:box('strip',(.02,.02,5.2),(px-.014,WY-.13,1.55),tubeS if i%10==2 else tubeW,0,smooth=False)
    px+=w;i+=1
for k in range(-3,4):area((k*x/3.2,WY-.9,Z0-.02),(k*x/3.2,WY+.2,2.2),.5,46,(.16,1,.48) if k%2 else (1,.6,.3),.2)
# things people leave on a stage: cases, cable
def case(px,py,w,h,d,r=0):
    o=box('case',(w,d,h),(px,py,Z0-.09+h/2+.05),black,.012);o.rotation_euler[2]=r
    for a in(-1,1):
        for b_ in(-1,1):
            e=box('edge',(.02,.02,h),(0,0,0),steel,.004);e.parent=o;e.location=(a*w/2,b_*d/2,0)
        e=box('edge',(w,.02,.02),(0,0,0),steel,.004);e.parent=o;e.location=(0,-d/2,a*h/2)
q=hw(BY-1.2)
if not TALLV:case(q*.74,BY-1.1,.8,.5,.5,.2);case(q*.74+.1,BY-1.1,.6,.36,.45,.05).__class__;case(-q*.8,BY-1.3,.9,.62,.5,-.25)
def cable(pts,r=.012):
    cu=bpy.data.curves.new('cb','CURVE');cu.dimensions='3D';cu.bevel_depth=r;sp=cu.splines.new('NURBS');sp.points.add(len(pts)-1);sp.use_endpoint_u=True
    for p_,co in zip(sp.points,pts):p_.co=(*co,1)
    o=bpy.data.objects.new('cb',cu);s.collection.objects.link(o);cu.materials.append(rubber)
for sx in(() if HALL else (-1,1)):cable([(sx*(R+.12),CY+.2,Z0-.08),(sx*(R+.7),CY+.5,Z0-.08),(sx*(R+.9),CY+1.4,Z0-.08),(sx*hw(BY)*.8,BY-.9,Z0-.08),(sx*hw(BY)*.86,BY-.6,Z0-.06)])
# key from above on the platform, and the air itself
if not HALL:area((0,CY,ZT+.0),(0,CY,Z0),RT*1.3,34*RT,(.72,1,.84),RT*1.3,120)
area((0,-D*.5,3.6),(0,CY,-.6),2.4,50,(.85,.95,1),1)
v=bpy.data.materials.new('air');v.use_nodes=True;nt=v.node_tree;nt.nodes.remove(nt.nodes['Principled BSDF']);vs=nt.nodes.new('ShaderNodeVolumeScatter');vs.inputs['Density'].default_value=.015;vs.inputs['Anisotropy'].default_value=.35;nt.links.new(vs.outputs[0],nt.nodes['Material Output'].inputs['Volume'])
air=box('air',(60,24,9),(0,CY+6,3.3),v,0,smooth=False)
cm=bpy.data.cameras.new('c');cm.sensor_fit='HORIZONTAL';cm.sensor_width=36;cm.lens=36*D/W;cm.dof.use_dof=True;cm.dof.focus_distance=D+.3;cm.dof.aperture_fstop=5.6 if not TALLV else 9;cam=bpy.data.objects.new('c',cm);cam.location=(0,-D,0);cam.rotation_euler=(math.pi/2,0,0);s.collection.objects.link(cam);s.camera=cam
s.render.image_settings.file_format='PNG';s.render.image_settings.color_depth='16';s.render.filepath=out;bpy.ops.render.render(write_still=True)
