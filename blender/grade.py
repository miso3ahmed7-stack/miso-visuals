from lib import *
s=reset();import colorsys
panel=mat('panel',(.014,.016,.0155),.55,.42,bump=60,coat=.15);dark=mat('dk',(.006,.007,.007),.2,.5);steel=mat('steel',(.32,.35,.34),1,.24,aniso=.6);knurl=mat('kn',(.03,.034,.033),.8,.35);ball=mat('ball',(.004,.005,.005),0,.04,coat=1)
rub=mat('rub',(.02,.022,.022),0,.6)
mesh('floor',[(-90,-90,-1.2),(90,-90,-1.2),(90,90,-1.2),(-90,90,-1.2)],[(0,1,2,3)],mat('fl',(.0015,.002,.0018),0,.06),smooth=False)
box('deck',(13.2,6.4,.7),(0,0,-.36),panel,.12,seg=5)
def upz(o):o.rotation_euler=(math.pi/2,0,0);return o
HUE=[(.05,.55,1),(1,.62,.22),(.12,1,.45)];rings=[];leds=[];balls=[]
for i,x in enumerate((-4,0,4)):
    y=-.9
    def L(n,p,m,seg=128):
        o=lathe(n,p,m,seg);o.rotation_euler=(math.pi/2,0,0);o.location=(x,y,0);return o
    L('seat',[(.9,-.2),(.98,.02),(1.06,.08),(1.12,.08),(1.14,0)],dark)
    r=bpy.data.objects.new('r',None);s.collection.objects.link(r);r.location=(x,y,0);rings.append(r)
    o=lathe('ring',[(1.17,0),(1.17,.22),(1.2,.28),(1.42,.3),(1.47,.26),(1.48,.0)],steel,160);o.rotation_euler=(math.pi/2,0,0);o.parent=r
    for k in range(72):
        a=TAU*k/72;b=box('kn',(.05,.035,.2),(1.485*math.cos(a),1.485*math.sin(a),.13),knurl,.008);b.rotation_euler=(0,0,a);b.parent=r
    b=box('mk',(.2,.03,.02),(1.31,0,.305),mat('w',(.9,.9,.9),0,.3,(1,1,1),1.6),0);b.parent=r
    row=[]
    for k in range(60):
        a=TAU*k/60;m=bpy.data.materials.new('led');m.use_nodes=True;I=m.node_tree.nodes['Principled BSDF'].inputs;I['Base Color'].default_value=(.01,.01,.01,1);I['Emission Color'].default_value=(*HUE[i],1)
        q=box('led',(.085,.028,.02),(x+1.66*math.cos(a),y+1.66*math.sin(a),.012),m,0);q.rotation_euler=(0,0,a);row.append(I['Emission Strength'])
    leds.append(row)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96,ring_count=48,radius=.94);o=bpy.context.object;o.data.materials.append(ball);o.location=(x,y,.2)
    for p in o.data.polygons:p.use_smooth=True
    balls.append(o)
    for k in range(6):
        a=(k-2.5)*.5;o=lathe('knob',[(.0,.5),(.19,.5),(.215,.47),(.225,.05),(.25,0)],steel if k%2 else knurl,48);o.rotation_euler=(math.pi/2,0,0);o.location=(x+(k-2.5)*.62,1.75,0)
        t=box('kt',(.02,.16,.012),(x+(k-2.5)*.62+.07*math.sin(k*2),1.75+.09,.507),mat('kl',(0,.3,.1),0,.3,(.1,1,.4),3) if k%2 else rub,0);t.rotation_euler=(0,0,k*1.3)
for j in range(2):
    for k in range(26):box('key',(.36,.3,.12),(-6.0+k*.48,2.55+j*.0 if j==0 else -2.85,.05),rub if (k*7+j*3)%5 else mat('kg',(.01,.14,.05),0,.4,(.03,.6,.2),.8),.03)
# the picture being graded, wide as a cinema screen
w,h=15.5,15.5/2.39
scr=mesh('scr',[(-w/2,0,0),(w/2,0,0),(w/2,0,h),(-w/2,0,h)],[(0,1,2,3)],imgmat('show',S+'tex/gr/o/0001.jpg',96,1.9,.2),smooth=False);uv=scr.data.uv_layers.new();v0=0
for l,u in zip(uv.data,[(0,v0),(1,v0),(1,1-v0),(0,1-v0)]):l.uv=u
_b=scr.data.materials[0].node_tree.nodes['Principled BSDF'].inputs;_b['Specular IOR Level'].default_value=0;_b['Roughness'].default_value=1;scr.location=(0,6.6,.55);box('cs',(w+.16,.3,h+.16),(0,6.78,.55+h/2),dark,.04)
area((-7,-5,7),(0,0,0),3,520,(1,.96,.9),5);area((7,2,4),(0,0,0),1.2,300,(.3,1,.55),6);area((0,5,6),(0,0,0),6,420,(.85,.95,1),1.2);area((0,-8,5),(0,-1,0),5,110,(1,1,1),.6)
cam=camera(46 if TALL else 50,2.6)
def up(t):
    a=TAU*t
    for i,r in enumerate(rings):
        th=[.55*math.sin(a),-.7*math.sin(a+.8),.6*math.sin(a+2.1)][i];r.rotation_euler=(0,0,th);balls[i].rotation_euler=(.4*math.sin(a+i),.4*math.cos(a+i),0)
        for k,e in enumerate(leds[i]):
            d=abs((TAU*k/60-th+math.pi)%TAU-math.pi);e.default_value=.12+7*math.exp(-(d/.75)**2)
    (look(cam,(-3.6+.5*math.sin(a),-9.6,8.4+.3*math.cos(a)),(.5,1.5,-.2)) if TALL else look(cam,(-5.2+.6*math.sin(a),-10.2,4.6+.25*math.cos(a)),(.9,2.2,1.35)));cam.data.dof.focus_distance=(cam.location-Vector((-.6,-1,.4))).length
go('grade',up)
