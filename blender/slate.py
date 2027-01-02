# The smart slate beside the brief. python slate.py <board|stick> <width px> <samples> <out.png>
import sys,math,random
sys.path.insert(0,'/tmp/claude-0/s/801942449076/scratchpad/bl/f2')
import bpy,lib;from lib import *
from mathutils import Vector
part,px,spp,out=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4];S0='/tmp/claude-0/s/801942449076/scratchpad/bl/set/'
BW,BH,ST=3.0,1.7,.29
VW=3.12;VH={'board':BH+ST+.10,'stick':ST+.10}[part];cy={'board':(ST+.02)/2,'stick':0}[part]
s=reset();s.render.resolution_x=px;s.render.resolution_y=round(px*VH/VW);s.render.resolution_percentage=100;c=s.cycles;c.samples=spp;c.adaptive_threshold=.012;c.max_bounces=6
s.view_settings.look='AgX - Medium High Contrast';s.render.film_transparent=True;s.world.node_tree.nodes['Background'].inputs[1].default_value=0
def rounded(w,h,r,z0,z1,m,bev=.012,n=10):
    pts=[]
    for cx,cy_,a0 in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
        for i in range(n+1):a=math.radians(a0+90*i/n);pts.append((cx+r*math.cos(a),cy_+r*math.sin(a)))
    k=len(pts);v=[(x,y,z) for z in(z0,z1) for x,y in pts];f=[tuple(range(k))[::-1],tuple(range(k,2*k))]+[(i,(i+1)%k,k+(i+1)%k,k+i) for i in range(k)]
    return mesh('r',v,f,m,bevel=bev,seg=4,smooth=False)
def worn(name,col,rough,metal=0,coat=0,sc=7,amt=.16,spec=.5):
    m=mat(name,col,metal,rough,coat=coat);n=m.node_tree;b=n.nodes['Principled BSDF'];t=n.nodes.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=sc;t.inputs['Detail'].default_value=9;t.inputs['Roughness'].default_value=.72;t.inputs['Distortion'].default_value=1.2
    tc=n.nodes.new('ShaderNodeTexCoord');mp=n.nodes.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(1,.35,1);mp.inputs['Rotation'].default_value=(0,0,.5);n.links.new(tc.outputs['Object'],mp.inputs[0]);n.links.new(mp.outputs[0],t.inputs['Vector'])
    r=n.nodes.new('ShaderNodeMapRange');r.inputs[1].default_value=.35;r.inputs[2].default_value=.7;r.inputs[3].default_value=max(.02,rough-amt*.4);r.inputs[4].default_value=rough+amt;n.links.new(t.outputs[0],r.inputs[0]);n.links.new(r.outputs[0],b.inputs['Roughness']);b.inputs['Specular IOR Level'].default_value=spec;return m
acr=worn('acr',(.016,.02,.0185),.26,coat=.25,sc=4,amt=.3);frame=worn('frame',(.30,.325,.315),.3,1);white=worn('wh',(.74,.75,.71),.33);black=worn('bl',(.012,.013,.013),.3);green=worn('gr',(.02,.62,.2),.3);steel=mat('steel',(.55,.57,.57),1,.2,aniso=.4)
def stick(y,z0,z1,lean=1):
    """Diagonal bars, painted on a bar of hard wood: each is its own inlay, so the edges catch the light."""
    rounded(BW,ST,.035,z0,z1,black,.014).location=(0,y,0);k=8;p=BW/k*1.0;sl=ST*.62*lean
    for i in range(-2,k+2):
        x0=-BW/2+i*p+p*.27;q=[(x0,-ST/2),(x0+p*.5,-ST/2),(x0+p*.5+sl,ST/2),(x0+sl,ST/2)]
        # cut to the bar
        def clip(poly,lim,sgn):
            r=[]
            for a,b in zip(poly,poly[1:]+poly[:1]):
                ia,ib=sgn*a[0]<=sgn*lim,sgn*b[0]<=sgn*lim
                if ia:r.append(a)
                if ia!=ib:t=(lim-a[0])/(b[0]-a[0]);r.append((lim,a[1]+t*(b[1]-a[1])))
            return r
        q=clip(clip(q,BW/2-.018,1),-BW/2+.018,-1)
        if len(q)<3:continue
        q=[(a,max(-ST/2+.014,min(ST/2-.014,b))) for a,b in q];mesh('bar',[(a,y+b,z1+.0015) for a,b in q],[tuple(range(len(q)))],green if i==(0 if lean>0 else 1) else white,smooth=False)
def screw(x,y,z,r):
    o=lathe('s',[(0,z+.03),(r*.72,z+.03),(r*.95,z+.018),(r,z)],steel,64);o.rotation_euler=(math.pi/2,0,0);o.location=(x,y,0)
    b=box('slot',(r*1.5,r*.2,.012),(x,y,z+.028),black,0,smooth=False);b.rotation_euler=(0,0,.7)
if part=='board':
    rounded(BW,BH,.09,-.05,.03,frame,.016);rounded(BW-.07,BH-.07,.07,.0,.034,acr,.006)
    # printed ink
    ink=bpy.data.materials.new('ink');ink.use_nodes=True;n=ink.node_tree;b=n.nodes['Principled BSDF'];t=n.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(S0+'slate-ink.png');t.image.colorspace_settings.name='Non-Color'
    b.inputs['Base Color'].default_value=(.62,.66,.63,1);b.inputs['Roughness'].default_value=.5;n.links.new(t.outputs[0],b.inputs['Alpha'])
    o=mesh('ink',[(-BW/2,-BH/2,.0352),(BW/2,-BH/2,.0352),(BW/2,BH/2,.0352),(-BW/2,BH/2,.0352)],[(0,1,2,3)],ink,smooth=False);uv=o.data.uv_layers.new()
    for l,u in zip(uv.data,[(0,0),(1,0),(1,1),(0,1)]):l.uv=u
    # the timecode window: a recess behind smoked glass
    wx,wy,ww,wh=-.0,BH/2-.315,BW-.34,.37
    rounded(ww+.05,wh+.05,.05,.03,.046,frame,.008).location=(wx,wy,0);gl=mat('glass',(.002,.0045,.003),0,.045,coat=1);rounded(ww,wh,.035,.03,.05,gl,.004).location=(wx,wy,0)
    stick(BH/2+ST/2+.01,-.04,.06)
    for x,y in((-BW/2+.075,-BH/2+.075),(BW/2-.075,-BH/2+.075)):screw(x,y,.03,.026)
    screw(-BW/2+.16,BH/2+ST/2+.01,.06,.055)
else:
    stick(0,-.04,.06,-1);screw(-BW/2+.16,0,.06,.055)
# light: warm from the left, the room's green from the right, a long soft box whose reflection crosses the glass
area((-4.2,2.6,3.6),(0,0,0),2.2,300,(1,.84,.62),2.2);area((4.6,-.6,2.2),(.4,0,0),1.2,210,(.36,1,.62),3);area((.6,5.2,4.6),(0,0,0),5,190,(.9,.97,1),.7);area((0,-5,5),(0,0,0),3,40,(1,1,1),1)
cm=bpy.data.cameras.new('c');cm.type='ORTHO';cm.ortho_scale=VW;cam=bpy.data.objects.new('c',cm);cam.location=(0,cy,8);s.collection.objects.link(cam);s.camera=cam
s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA';s.render.image_settings.color_depth='16';s.render.filepath=out;bpy.ops.render.render(write_still=True);print('SIZE',s.render.resolution_x,s.render.resolution_y)
