from lib import *
s=reset()
R=15;pit=.56
gm=mat('pin',(.03,.036,.033),.5,.3,bump=22);cap=mat('cap',(.0,.45,.16),.15,.22,(.02,1,.32),.0,coat=.6);chrome=mat('ch',(.82,.86,.84),1,.03);lac=mat('lac',(.0,.36,.12),.1,.12,coat=1);wh=mat('wh',(.78,.82,.79),0,.25,coat=.7)
lat=lathe('p0',[(.001,-3),(.245,-3),(.245,-.035),(.21,0),(.001,0)],gm,48,axis='Z',sharp=30);lat.rotation_euler=(0,0,0)
import bmesh
for v in lat.data.vertices:v.co=Vector((v.co.x,v.co.z,v.co.y))
lat.data.flip_normals()
# caps glow by height: attribute from object colour
m=gm.copy();nt=m.node_tree;bs=nt.nodes['Principled BSDF'];oi=nt.nodes.new('ShaderNodeObjectInfo');nt.links.new(oi.outputs['Color'],bs.inputs['Emission Color']);bs.inputs['Emission Strength'].default_value=1
lat.data.materials.clear();lat.data.materials.append(m)
pins=[]
for i in range(-R,R+1):
    for j in range(-R,R+1):
        x=(i+(.5 if j%2 else 0))*pit;y=j*pit*.866
        if x*x+y*y>66:continue
        o=bpy.data.objects.new('p',lat.data);s.collection.objects.link(o);pins.append((o,x,y))
lat.hide_render=True;lat.location=(0,0,-50)
def sph(r,m):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96,ring_count=48,radius=r);o=bpy.context.object;o.data.materials.append(m)
    for p in o.data.polygons:p.use_smooth=True
    return o
balls=[(sph(1.02,chrome),1.02,0,2.75,1),(sph(.62,lac),.62,TAU*.36,2.5,1),(sph(.44,wh),.44,TAU*.66,2.95,1)]
area((-5,-5,7),(0,0,0),3,900,(1,.98,.95),3);area((6,3,3.2),(0,0,.3),1.4,700,(.3,1,.55),5);area((-3,7,5),(0,0,0),5,620,(.8,.95,1),1.4);area((0,0,9),(0,0,0),2,260)
cam=camera(52,1.6)
def up(t):
    a=TAU*t;pos=[]
    for o,r,ph,rad,k in balls:
        q=a+ph;p=Vector((rad*math.cos(q),rad*.86*math.sin(q),0));o.location=p+Vector((0,0,r-.42));o.rotation_euler=(q*2,q,0);pos.append((p,r))
    for o,x,y in pins:
        z=.2*math.sin(x*.75+a)*math.cos(y*.7)+.07*math.sin(math.hypot(x,y)*1.6-2*a);e=0
        for p,r in pos:
            d=math.hypot(x-p.x,y-p.y);f=math.exp(-(d/(r*1.25))**2);z=z*(1-f)+(-.46+min(.4,.5*d*d/r))*f
            ring=math.exp(-((d-r*1.75)/(.3*r+.12))**2);z+=.34*ring*r;e=max(e,ring*.85+f*.12)
        o.location=(x,y,z);e=max(0,e-.18)*.62;o.color=(0,.85*e,.2*e,1)
    (look(cam,(.8*math.sin(a),-9.4,8.6+.25*math.cos(a)),(0,.4,-1.75)) if TALL else look(cam,(1.1*math.sin(a),-9.2,6.3+.3*math.cos(a)),(0,.35,.1)));cam.data.dof.focus_distance=10.6
go('anim',up)
