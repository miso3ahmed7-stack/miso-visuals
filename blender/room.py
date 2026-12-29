# The cutting room of the opening. python room.py <tall|wide> <raw|fin> <bg|fg>: the room without the timeline, then the timeline alone.
from lib import *
def setup(w,h,spp,bg=(.0025,.0035,.003),look_='AgX - Medium High Contrast'):
    s=reset();s.render.resolution_x=w;s.render.resolution_y=h;s.cycles.samples=spp;s.cycles.adaptive_threshold=.02;s.view_settings.look=look_
    s.world.node_tree.nodes['Background'].inputs[0].default_value=(*bg,1);return s
def picture(name,w,h,loc,rz,path,power,rough=.15):
    o=mesh(name,[(-w/2,0,-h/2),(w/2,0,-h/2),(w/2,0,h/2),(-w/2,0,h/2)],[(0,1,2,3)],imgmat(name,path,0,power,rough),smooth=False)
    uv=o.data.uv_layers.new()
    for l,u in zip(uv.data,[(0,0),(1,0),(1,1),(0,1)]):l.uv=u
    o.location=loc;o.rotation_euler=(0,0,rz);return o
def shot(p):bpy.context.scene.render.filepath=S+'out/'+p;bpy.ops.render.render(write_still=True)
O,VAR,LAY=sys.argv[1:4];T=O=='tall';FIN=VAR=='fin';FG=LAY=='fg';E=S+'tex/room/';Q=os.environ.get('Q')
s=setup(*((1440,2880) if T else (2560,1440)),40,(0,0,0))
if Q:s.render.resolution_percentage=int(Q);s.cycles.samples=24
K='after' if FIN else 'before'
s.view_settings.view_transform='Standard';s.view_settings.look='None'
def screen(m,lit,seen=1.0):
    # the camera sees the video exactly as it is; only the floor and the desk get the extra light
    n=m.node_tree;b=n.nodes['Principled BSDF'];b.inputs['Specular IOR Level'].default_value=0;b.inputs['Roughness'].default_value=1;b.inputs['Base Color'].default_value=(0,0,0,1)
    p=n.nodes.new('ShaderNodeLightPath');x=n.nodes.new('ShaderNodeMix');x.data_type='FLOAT';x.inputs[2].default_value=lit;x.inputs[3].default_value=seen;n.links.new(p.outputs['Is Camera Ray'],x.inputs[0]);n.links.new(x.outputs[0],b.inputs['Emission Strength'])
fl=mat('fl',(.01,.011,.011),0,.13,bump=.9);fl.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=.6
mesh('floor',[(-80,-60,0),(80,-60,0),(80,60,0),(-80,60,0)],[(0,1,2,3)],fl,smooth=False)
dark=mat('dk',(.01,.011,.011),.6,.35);slab=mat('sl',(.022,.025,.024),.3,.3,coat=.4)
H=8.6;W=H*9/16;Y=9;Z=H/2+.9;PW=1.5 if FIN else .55
picture('mid',W,H,(0,Y,Z),0,E+f'muscle-guide-{K}.jpg',PW)
box('cs',(W+.12,.5,H+.12),(0,Y+.3,Z),dark,.03);box('ft',(W*.8,1.2,.9),(0,Y+.4,.45),dark,.03)
h=7.2;w=h*9/16
for i in range(3):
    a=(.352 if T else .40)+.335*i;R=14.2
    for sg,n in((-1,['shoulders','coach','full-body'][i]),(1,['full-body','shoulders2','coach'][i])):
        x=sg*R*math.sin(a);y=Y-14.2+R*math.cos(a)
        picture(f's{i}',w,h,(x,y,h/2+.9),-sg*a,E+f'{n}-{K}.jpg',PW*.92)
        c=box('c',(w+.12,.4,h+.12),(x+sg*.24*math.sin(a),y+.24*math.cos(a),h/2+.9),dark,.03);c.rotation_euler=(0,0,-sg*a)
for m in list(bpy.data.materials):
    if m.name.startswith(('mid','s0','s1','s2')):screen(m,PW,1.0 if FIN else .82)
tl=set(bpy.data.objects)
random.seed(4);TM=[imgmat(f'tm{i}',E+f'{"t" if FIN else "b"}{i}.jpg',0,1.6 if FIN else .75,.2) for i in range(12)]
for m in TM:screen(m,.8 if FIN else .3,.95 if FIN else .6)
x=-15;i=0;d=1.05
def clip(x0,x1,y,d,m,th):
    box('clip',(x1-x0-.07,d,.16),((x0+x1)/2,y,0),slab,.03)
    ww=x1-x0-.2;n=max(1,round(ww/1.75));cw=ww/n
    for q in range(n):
        o=mesh('t',[(-cw/2+.015,-d/2+.06,0),(cw/2-.015,-d/2+.06,0),(cw/2-.015,d/2-.06,0),(-cw/2+.015,d/2-.06,0)],[(0,1,2,3)],m,smooth=False);uv=o.data.uv_layers.new()
        for l,u in zip(uv.data,[(0,0),(1,0),(1,1),(0,1)]):l.uv=u
        o.location=(x0+.1+cw*(q+.5),y,.085)
while x<15:
    q=x+random.choice([2.0,3.7,3.7,5.4]);clip(x,q,0,d,TM[i%12],0);x=q;i+=1
g1=mat('fx1',(.0,.2,.08),.1,.35,(.008,.36,.12),.5,coat=.5);g2=mat('fx2',(.12,.045,.26),.1,.35,(.2,.05,.6),.5,coat=.5);g0=mat('fx0',(.03,.033,.032),.2,.45)
if FIN:
    for x0,x1,m in((-13,-9.5,g2),(-6.4,-3.1,g1),(-2.1,-.5,g2),(.9,4.4,g2),(5.2,7.4,g1),(9.2,13,g2)):box('fx',(x1-x0,.55,.12),((x0+x1)/2,.92,0),m,.03)
wv=mat('wv',(0,.3,.1),0,.35,(.014,.62,.2),1.0) if FIN else mat('wv',(.10,.115,.108),.3,.45,(.6,.7,.65),.13)
box('ab',(30,.95,.1),(0,-1.12,-.03),slab,.03)
for i in range(-190,191):
    v=.06+.8*abs(math.sin(i*.17)*math.sin(i*.043+1))*(.4+.6*random.random());box('w',(.042,v,.05),(i*.078,-1.12,.05),wv,0,smooth=False)
con=bpy.data.objects.new('console',None);s.collection.objects.link(con)
cons=set(bpy.data.objects)-tl-{con}
for o in cons:o.parent=con
con.location=(0,3.5,1.25);con.rotation_euler=(.62,0,0)
if FIN:area((-3,-6,6),(0,1,1),3,60,(.92,1,.96));area((4,4,5),(0,2.5,1),1.4,60,(.3,1,.55));area((-7,5,5),(-1,2,1),1.6,50,(.75,.5,1))
else:area((0,-6,8),(0,2,1),4,70,(.95,.97,1))
if FG:
    s.render.film_transparent=True
    for o in bpy.data.objects:
        if o.type=='MESH' and o not in cons:o.visible_camera=False
else:
    for o in cons:o.visible_camera=False
s.render.image_settings.color_mode='RGBA' if FG else 'RGB'
cam=camera(35 if T else 30,16);cam.data.dof.use_dof=False;cam.location=(0,-9.4,3.2);cam.rotation_euler=(math.pi/2,0,0)
if T:cam.data.sensor_fit='VERTICAL';cam.data.sensor_height=36;cam.data.shift_y=.053
else:cam.data.shift_y=.061
from bpy_extras.object_utils import world_to_camera_view as wc
bpy.context.view_layer.update()
a,b=wc(s,cam,Vector((-W/2,Y,Z+H/2))),wc(s,cam,Vector((W/2,Y,Z-H/2)));print('RECT',O,[round(v*100,3) for v in(a.x,1-a.y,b.x-a.x,a.y-b.y)])
g=wc(s,cam,Vector((0,1.2,0)));print('FLOOR',round((1-g.y)*100,2),'HEAD',round((1-wc(s,cam,Vector((0,1.2,2.2))).y)*100,2))
shot(f'room_{O}_{VAR}_{LAY}{"_q" if Q else ""}.png')
