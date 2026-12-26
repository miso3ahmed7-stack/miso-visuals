# The editor's tools as real objects: 10 turntables of 24 frames with alpha, packed into sprite sheets.
from lib import *
s=reset(240,240,24);s.render.film_transparent=True;s.view_settings.look='AgX - Base Contrast'
steel=mat('st',(.62,.66,.64),1,.17,aniso=.5,bump=50);blk=mat('bk',(.018,.021,.02),.6,.3,bump=30);gre=mat('gr',(.0,.36,.11),.25,.18,coat=1);rub=mat('rb',(.02,.022,.021),0,.5);wh=mat('wh',(.8,.84,.81),0,.3,coat=.5);gl=mat('gl',(0,.6,.18),0,.3,(0,.9,.22),1.6)
def cut(pts,d,m,holes=(),bev=.02):
    c=bpy.data.curves.new('c','CURVE');c.dimensions='2D';c.fill_mode='BOTH';c.extrude=d/2;c.bevel_depth=bev;c.bevel_resolution=2
    for q in(pts,*holes):
        sp=c.splines.new('POLY');sp.points.add(len(q)-1)
        for p,(x,y) in zip(sp.points,q):p.co=(x,y,0,1)
        sp.use_cyclic_u=True
    o=bpy.data.objects.new('c',c);c.materials.append(m);s.collection.objects.link(o);return o
circ=lambda r,n=64,x=0,y=0:[(x+r*math.cos(TAU*i/n),y+r*math.sin(TAU*i/n)) for i in range(n)]
rect=lambda x,y,w,h:[(x,y),(x+w,y),(x+w,y+h),(x,y+h)]
def cyl(r,l,m,loc=(0,0,0),rot=(0,0,0)):
    o=lathe('cy',[(.0001,-l/2),(r*.93,-l/2),(r,-l/2+r*.07),(r,l/2-r*.07),(r*.93,l/2),(.0001,l/2)],m,32);o.location=loc;o.rotation_euler=rot;return o
def ball(r,m,loc):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,radius=r,location=loc);o=bpy.context.object;o.data.materials.append(m)
    for p in o.data.polygons:p.use_smooth=True
    return o
def torus(R,r,m,loc):
    bpy.ops.mesh.primitive_torus_add(major_radius=R,minor_radius=r,major_segments=40,minor_segments=12,location=loc);o=bpy.context.object;o.data.materials.append(m)
    for p in o.data.polygons:p.use_smooth=True
    return o
def scissors():
    r=[]
    for q in(1,-1):
        e=bpy.data.objects.new('e',None);s.collection.objects.link(e)
        b=cut([(-.06*q,-.12),(.085*q,-.05),(.07*q,.4),(.0,.78),(-.045*q,.4)],.035,steel,bev=.012);h=cut([(-.06*q,-.1),(.06*q,-.06),(-.1*q,-.36),(-.2*q,-.33)],.07,blk,bev=.02);t=torus(.17,.045,blk,(-.22*q,-.5,0))
        for o in(b,h,t):o.parent=e;o.location.z+=.03*q
        e.rotation_euler.z=.3*q;r.append(e)
    r.append(cyl(.055,.16,gre,rot=(math.pi/2,0,0)));return r
def key():return [cut([(0,.5),(.5,0),(0,-.5),(-.5,0)],.2,gre,bev=.05)]
def play():return [cut([(-.3,.62),(.3,.62),(.3,.3),(0,.02),(-.3,.3)],.2,gre,bev=.045),cyl(.03,1.0,steel,(0,-.35,0))]
def razor():return [cut([(-.62,-.24),(-.56,-.32),(.56,-.32),(.62,-.24),(.62,.24),(.56,.32),(-.56,.32),(-.62,.24)],.012,steel,[rect(-.4,-.04,.8,.08),circ(.1,40)][:1],.008)]
def clap():
    r=[box('b',(1.1,.68,.07),(0,-.2,0),blk,.02)]
    for y,ro in((.22,0),(.4,.27)):
        e=bpy.data.objects.new('e',None);s.collection.objects.link(e);e.location=(-.55,y,0);e.rotation_euler.z=ro
        o=box('b',(1.1,.14,.08),(.55,0,0),blk,.015);o.parent=e
        for i in range(5):p=cut([(-.06,-.06),(.05,-.06),(.11,.06),(0,.06)],.085,wh,bev=.002);p.location=(.1+i*.215,0,0);p.parent=e
        r.append(e)
    for y in(-.06,-.24,-.42):r.append(box('l',(.95,.012,.076),(0,y,0),wh,0))
    return r
def film():
    n=7;h=[q for i in range(n) for q in(rect(-.68+i*.2,.29,.1,.075),rect(-.68+i*.2,-.365,.1,.075))]+[rect(-.68+i*.46,-.2,.4,.4) for i in range(3)]
    return [cut(rect(-.75,-.43,1.5,.86),.02,blk,h,.006)]
def curve():
    r=[cyl(.02,1.3,steel,rot=(0,0,-1.1))]
    for q in(-1,1):r.append(ball(.1,gre,(q*.58,q*.295,0)))
    r.append(box('b',(.22,.22,.22),(0,0,0),steel,.03));return r
def wave():return [cyl(.045,h*.95,gl if i%3==1 else steel,((i-4)*.155,0,0)) for i,h in enumerate([.3,.6,.42,.95,.66,1.15,.5,.78,.34])]
def arrow():return [cut([(-.32,.6),(-.32,-.36),(-.1,-.17),(.05,-.52),(.2,-.455),(.06,-.11),(.36,-.09)],.13,wh,bev=.035)]
def wheel():
    r=[cut(circ(.62,64),.1,blk,[circ(.46,64)],.025),lathe('k',[(.0001,-.12),(.27,-.12),(.3,-.09),(.3,.09),(.27,.12),(.0001,.12)],steel,56)]
    r[1].rotation_euler.x=math.pi/2
    for i in range(48):a=TAU*i/48;o=box('t',(.012,.03,.2),(.302*math.cos(a),.302*math.sin(a),0),rub,0,smooth=False);o.rotation_euler.z=a+math.pi/2;r.append(o)
    r.append(ball(.075,gl,(.28,.46,.05)));return r
import addon_utils;addon_utils.enable('io_scene_gltf2')
for o in list(s.collection.objects):bpy.data.objects.remove(o)
roots=[]
for fn in(scissors,key,play,razor,clap,film,curve,wave,arrow,wheel):
    before=set(s.collection.objects);parts=fn();new=[o for o in s.collection.objects if o not in before]
    bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();got=[]
    for o in new:
        if o.type not in('MESH','CURVE'):continue
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));me.transform(o.matrix_world);q=bpy.data.objects.new('m',me);s.collection.objects.link(q);got.append(q)
        if not me.materials:me.materials.append(blk)
    for o in new:bpy.data.objects.remove(o)
    bpy.ops.object.select_all(action='DESELECT')
    for q in got:q.select_set(True)
    bpy.context.view_layer.objects.active=got[0];bpy.ops.object.join();q=bpy.context.object;q.name=fn.__name__;q.data.name=fn.__name__
    w=q.modifiers.new('w','WELD');w.merge_threshold=.0005
    if fn.__name__ in('clap',):pass
    bpy.ops.object.modifier_apply(modifier='w');bpy.ops.object.shade_auto_smooth(angle=math.radians(35)) if hasattr(bpy.ops.object,'shade_auto_smooth') else None
    for m in list(q.modifiers):bpy.ops.object.modifier_apply(modifier=m.name)
    roots.append(q);print('T',fn.__name__,len(q.data.vertices),len(q.data.polygons))
bpy.ops.export_scene.gltf(filepath=S+'out/tools.glb',export_format='GLB',export_yup=False,export_texcoords=False,export_apply=True,export_materials='EXPORT')
