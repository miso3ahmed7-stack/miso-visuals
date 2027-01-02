# The name as a real sign: metal channel letters with lit faces on a wet stage, in front of a wall of screens.
# One set, photographed once for each source of light, so the page can switch and mix the lights itself:
#   python sign.py <wide|tall> <bg|fg> <studio|wall|sign> <percent> <samples> <out.png>
import sys,math,random,json
sys.path.insert(0,'/tmp/claude-0/s/801942449076/scratchpad/bl/f2')
import bpy,lib;from lib import *
from mathutils import Vector
way,layer,mode,pct,spp,out=sys.argv[1],sys.argv[2],sys.argv[3],int(sys.argv[4]),int(sys.argv[5]),sys.argv[6]
TALLV=way=='tall';random.seed(5);A,Wl,B=mode=='studio',mode=='wall',mode=='sign'
CF=dict(D=12,W=13,H=7.3125,zc=.62,base=.66,SY=5.2,sh=4.3,sb=1.0,pitch=2.62,n=7,R=30,rows=['MISO_VISUALS'],lw=11.7,px=2400) if not TALLV else dict(D=11,W=4.55,H=9.846,zc=.9,base=.6,SY=4.5,sh=5.05,sb=1.95,pitch=3.05,n=5,R=30,rows=['VISUALS','MISO_'],lw=4.12,px=1100)
D,W,H,zc,SY=CF['D'],CF['W'],CF['H'],CF['zc'],CF['SY']
s=reset();s.render.resolution_x=CF['px'];s.render.resolution_y=round(CF['px']*H/W);s.render.resolution_percentage=pct;c=s.cycles;c.samples=spp;c.adaptive_threshold=.02;c.volume_bounces=0;c.max_bounces=6;c.diffuse_bounces=2;c.glossy_bounces=4;c.volume_step_rate=2;c.sample_clamp_indirect=4
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - High Contrast' if A else 'AgX - Base Contrast'
s.world.node_tree.nodes['Background'].inputs[1].default_value=1 if A else 0
on=lambda p,f:p if f else 0
Z0=.09;name='sign';HALL=True
src=open('/tmp/claude-0/s/801942449076/scratchpad/bl/set/stage.py').read()
G=(.06,1,.33);WARM=(1,.62,.3)
def seg(a,b):return src[src.index(a):src.index(b)]
PX=CF['px']
exec(seg("steel=mat(","# floor: painted"));
for m in(tubeG,tubeS,tubeW,lens,lensG):
    if not A:m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=0;m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.05,.05,.05,1)
exec(seg("fl=mat('floor'","def torus").replace("-40,-8","-40,-16").replace("40,-8","40,-16").replace(".56,.3,.035",".56,.34,.045")+"\nn.links.new(rng(pud,.44,.56,.06,.5),b.inputs['Specular IOR Level'])\n");exec(seg("def rod(","def disc("));exec(seg("def truss(","BY=CY+R"))
hw=lambda y:W/2*(D+y)/D
if not A:
    _h=head
    def head(*a,**k):
        _h(*a,**k)
        for l in bpy.data.lights:
            if l.type=='SPOT':l.energy=0
# ---- the letters
font=bpy.data.fonts.load('/tmp/claude-0/s/801942449076/scratchpad/bl/set/brand.ttf')
metal=mat('metal',(.5,.51,.52),1,.22);rim=mat('rim',(.72,.74,.75),1,.1)
def opal(nm,col):return mat(nm,(.035,.04,.038),0,.14,emit=col,power=on(2.6,B),coat=.6)
def lamp(m):   # brighter where the tubes sit, falling off to the edge of the can
    n=m.node_tree;b=n.nodes['Principled BSDF'];t=n.nodes.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=.9;t.inputs['Detail'].default_value=1;mr=n.nodes.new('ShaderNodeMapRange');mr.inputs[1].default_value=.3;mr.inputs[2].default_value=.7;mr.inputs[3].default_value=1.9;mr.inputs[4].default_value=3.1;n.links.new(t.outputs[0],mr.inputs[0]);n.links.new(mr.outputs[0],b.inputs['Emission Strength'])
    return m
white,green=opal('opal',(1,.985,.95)),opal('opalg',(.05,1,.3))
if B:lamp(white)
halo=mat('halo',(.02,.02,.02),0,.5,emit=(.5,1,.72),power=on(5,B))
def glyph(ch,size,off,ext,bev,m,loc):
    cu=bpy.data.curves.new('L','FONT');cu.body=ch;cu.font=font;cu.size=size;cu.offset=off;cu.extrude=ext;cu.bevel_depth=bev;cu.bevel_resolution=4;cu.resolution_u=24;cu.materials.append(m)
    o=bpy.data.objects.new('letter',cu);o.rotation_euler=(math.pi/2,0,0);o.location=loc;s.collection.objects.link(o);return o
bpy.context.view_layer.update()
adv=dict(M=1.062,I=.37,S=.799,O=.824,_=.768,V=.814,U=.826,A=.862,L=.613);letters=[]
ems=[CF['lw']/sum(adv[ch] for ch in row) for row in CF['rows']];em=ems[0];cap=.675*em;dp=.2*em
# Blender's own size of this face
t=glyph('M',1,0,0,0,metal,(0,0,0));bpy.context.view_layer.update();u=.675/max(v[1] for v in t.bound_box);bpy.data.objects.remove(t)
zr=Z0*0
for r,row in enumerate(CF['rows']):
    x=-CF['lw']/2;z=r*(cap+.085)
    em=ems[r]
    if r:
        box('letter-shelf',(CF['lw']*.985,dp*1.15,.05),(0,dp*.5,z-.043),metal,.01)
    for ch in row:
        zz=z
        o=glyph(ch,em*u,0,dp/2,.012*em,metal,(x,dp/2,z));bpy.context.view_layer.update()
        bb=[o.matrix_world@Vector(v) for v in o.bound_box];lo=min(v.z for v in bb);lift=0
        if ch=='_':lift=z-lo+.002;o.location.z+=lift
        else:lift=max(0,z-lo) ;o.location.z+=lift
        g2=green if ch=='_' else white
        glyph(ch,em*u,-.015*em,.004,0,g2,(x,-.0135*em,z+lift))
        glyph(ch,em*u,-.0035*em,.003,.0045*em,rim,(x,-.0095*em,z+lift))
        glyph(ch,em*u,-.01*em,.003,0,halo,(x,dp+.03*em,z+lift))
        bpy.context.view_layer.update();bb=[o.matrix_world@Vector(v) for v in o.bound_box]
        letters.append((ch,min(v.x for v in bb),max(v.x for v in bb),min(v.z for v in bb),max(v.z for v in bb)));x+=adv[ch]*em
em=ems[0]
for i in range(5 if not TALLV else 3):   # feet and a cable, as a rental company would leave them
    fx=(i-(2 if not TALLV else 1))*CF['lw']/(4.6 if not TALLV else 2.4);box('letter-foot',(.5*em,dp*2.1,.022),(fx,dp*.6,.011),black,.004)
# ---- the wall
mb=mat('bezel',(.01,.011,.011),.4,.35);ms=mat('screen',(0,0,0),0,.5,emit=(1,1,1),power=on(2.1,Wl));edge=mat('edge',(1,1,1),0,.5,emit=(.15,1,.45),power=on(5,A));sw=CF['sh']*9/16;wall=[]
for k in range(CF['n']):
    i=k-CF['n']//2;a=i*CF['pitch']/CF['R'];px,py=CF['R']*math.sin(a),SY-CF['R']*(1-math.cos(a));zc_=CF['sb']+CF['sh']/2;wall.append((px,py,zc_,a))
    b=box('bez',(sw+.11,.22,CF['sh']+.11),(px+.125*math.sin(a)*0,py+.125,zc_),mb,.02);b.rotation_euler[2]=-a
    p=box('pane',(sw,.01,CF['sh']),(px,py+.006,zc_),ms,0,smooth=False);p.rotation_euler[2]=-a
    l=box('led',(sw+.11,.03,.016),(px,py+.0,CF['sb']-.085),edge,0,smooth=False);l.rotation_euler[2]=-a
ry=SY-.2;xx=hw(SY)*1.5
box('riser',(xx*2,2.4,CF['sb']-.18),(0,ry+1.2,(CF['sb']-.18)/2),black,.02)
for i in range(int(xx*2/1.22)):box('seam',(.012,.01,CF['sb']-.2),(-xx+i*1.22,ry-.003,(CF['sb']-.18)/2),rubber,0,smooth=False)
box('lip',(xx*2,.02,.016),(0,ry-.012,CF['sb']-.2),edge,0,smooth=False)
# ---- lamps, trusses, columns
TY,TZ=SY-.9,(6.15 if not TALLV else 8.05);x=hw(TY)
truss((-x*1.3,TY,TZ),(x*1.3,TY,TZ),.26);nh=13 if not TALLV else 5
for i in range(nh):
    u_=(i/(nh-1)-.5)*2;m=i%3;head((u_*x*1.02,TY,TZ-.24),(u_*x*.55+math.sin(i*2.1)*.8,-.4+.5*math.cos(i),0),lensG if m==1 else lens,(.32,1,.6) if m==1 else (1,.78,.52),3600 if m==1 else 4200,13)
for sx in(-1,1):
    tx=sx*hw(2.6)*(.95 if not TALLV else .97);truss((tx,2.6,0),(tx,2.6,9),.26);box('foot',(.7,.7,.05),(tx,2.6,.025),black,.01)
    for k,zz in enumerate((1.5,2.7,3.9)):head((tx-sx*.04,2.3,zz),(-sx*W*.1,0,cap*.6),lens if k%2 else lensG,(1,.74,.46) if k%2 else (.32,1,.6),1500,17)
if A:
    # long soft boxes: they draw the metal
    only=bpy.data.collections.new('only')
    for o in s.collection.objects:
        if o.name.startswith('letter'):only.objects.link(o)
    for q_ in (area((-W*.42,-3.2,3.4),(0,0,cap*.5),.9,620,(1,.86,.68),sy=6),area((W*.42,-3.0,3.2),(0,0,cap*.5),.9,520,(.45,1,.7),sy=6),
        area((0,1.9,4.2),(0,.1,cap),W*.9,620,(.8,.93,1),sy=.5),area((0,-D*.55,5),(0,0,.4),W*.8,260,(.9,.96,1),sy=1)):q_.light_linking.receiver_collection=only
    for k in range(-4,5):area((k*hw(SY)/3.6,ry-.5,.03),(k*hw(SY)/3.6,ry+.1,1.2),.35,26,(.16,1,.48) if k%2 else (1,.6,.3),.15)
cable_pts=[(CF['lw']*.47,dp,.014),(CF['lw']*.53,1.0,.014),(CF['lw']*.44,2.1,.014),(CF['lw']*.5,ry-.1,.014)]
cu=bpy.data.curves.new('cb','CURVE');cu.dimensions='3D';cu.bevel_depth=.013;sp=cu.splines.new('NURBS');sp.points.add(3);sp.use_endpoint_u=True
for p_,co in zip(sp.points,cable_pts):p_.co=(*co,1)
o=bpy.data.objects.new('cb',cu);s.collection.objects.link(o);cu.materials.append(rubber)
if layer=='bg' and A:
    v=bpy.data.materials.new('air');v.use_nodes=True;nt=v.node_tree;nt.nodes.remove(nt.nodes['Principled BSDF']);vs=nt.nodes.new('ShaderNodeVolumeScatter');vs.inputs['Density'].default_value=.011;vs.inputs['Anisotropy'].default_value=.4;nt.links.new(vs.outputs[0],nt.nodes['Material Output'].inputs['Volume']);box('air',(60,26,12),(0,0,5.99),v,0,smooth=False)
for o in s.collection.objects:
    if o.type in('LIGHT','CAMERA'):continue
    if o.name.startswith('letter'):o.visible_camera=layer=='fg'
    else:o.visible_camera=layer=='bg'
s.render.film_transparent=layer=='fg'
cm=bpy.data.cameras.new('c');cm.sensor_fit='HORIZONTAL';cm.sensor_width=36;cm.lens=36*D/W;zt=CF['base']*H;cm.shift_y=(zt-H/2-zc)/W
if layer=='bg':cm.dof.use_dof=True;cm.dof.focus_distance=D+1.5;cm.dof.aperture_fstop=4
cam=bpy.data.objects.new('c',cm);cam.location=(0,-D,zc);cam.rotation_euler=(math.pi/2,0,0);s.collection.objects.link(cam);s.camera=cam
uv=lambda x,z,y=0:(round(.5+x*D/(D+y)/W,4),round((zt-(zc+(z-zc)*D/(D+y)))/H,4))
print('META',json.dumps(dict(way=way,D=D,W=W,H=H,eye=uv(0,zc)[1],SY=SY,screens=[[round(a,4) for a in w] for w in wall],sw=sw,sh=CF['sh'],letters=[[l[0],*uv((l[1]+l[2])/2,(l[3]+l[4])/2),round((l[2]-l[1])/W,4),round((l[4]-l[3])/H,4)] for l in letters])))
s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA' if layer=='fg' else 'RGB';s.render.image_settings.color_depth='16';s.render.filepath=out;bpy.ops.render.render(write_still=True)
