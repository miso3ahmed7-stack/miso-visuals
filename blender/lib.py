import bpy,math,sys,os,random
from mathutils import Vector
S='./';N=96;TAU=math.tau
TALL=os.environ.get('FILM')=='tall';TEST=os.environ.get('TEST')
def reset(w=0,h=0,spp=0):
    w,h,spp=(900,1600,13) if TALL else (1920,1080,11)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene;s.render.engine='CYCLES';c=s.cycles
    c.samples=spp;c.use_adaptive_sampling=True;c.adaptive_threshold=.03;c.use_denoising=True;c.denoiser='OPENIMAGEDENOISE'
    c.max_bounces=7;c.glossy_bounces=4;c.transmission_bounces=7;c.diffuse_bounces=2;c.caustics_reflective=False;c.caustics_refractive=False;c.sample_clamp_indirect=6
    s.render.use_persistent_data=True;s.render.resolution_x=w;s.render.resolution_y=h;s.render.fps=24;s.frame_start=1;s.frame_end=N
    s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
    s.render.use_motion_blur=False
    if TEST:s.render.resolution_percentage=40
    wd=bpy.data.worlds.new('w');s.world=wd;wd.use_nodes=True;bg=wd.node_tree.nodes['Background'];bg.inputs[0].default_value=(.0025,.0035,.003,1);bg.inputs[1].default_value=1
    return s
def mat(name,col=(.5,.5,.5),metal=0,rough=.4,emit=None,power=0,coat=0,trans=0,ior=1.5,film=0,bump=0,aniso=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree;b=n.nodes['Principled BSDF'];I=b.inputs
    I['Base Color'].default_value=(*col,1);I['Metallic'].default_value=metal;I['Roughness'].default_value=rough;I['IOR'].default_value=ior
    I['Coat Weight'].default_value=coat;I['Coat Roughness'].default_value=.06;I['Transmission Weight'].default_value=trans;I['Anisotropic'].default_value=aniso
    if film:I['Thin Film Thickness'].default_value=film;I['Thin Film IOR'].default_value=1.38
    if emit:I['Emission Color'].default_value=(*emit,1);I['Emission Strength'].default_value=power
    if bump:
        t=n.nodes.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=bump;t.inputs['Detail'].default_value=6
        r=n.nodes.new('ShaderNodeMapRange');r.inputs[3].default_value=max(0,rough-.1);r.inputs[4].default_value=rough+.14
        n.links.new(t.outputs[0],r.inputs[0]);n.links.new(r.outputs[0],I['Roughness'])
        u=n.nodes.new('ShaderNodeBump');u.inputs['Strength'].default_value=.05;n.links.new(t.outputs[0],u.inputs['Height']);n.links.new(u.outputs[0],I['Normal'])
    return m
def imgmat(name,path,seq=0,power=1.6,rough=.12):
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree;b=n.nodes['Principled BSDF']
    t=n.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(path);t.extension='EXTEND'
    if seq:t.image.source='SEQUENCE';t.image_user.frame_duration=seq;t.image_user.frame_start=1;t.image_user.use_auto_refresh=True;t.image_user.use_cyclic=True
    b.inputs['Base Color'].default_value=(.01,.01,.01,1);b.inputs['Roughness'].default_value=rough
    n.links.new(t.outputs[0],b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=power
    return m
def link(o,m=None,bevel=0,seg=3,smooth=True):
    if o.name not in bpy.context.scene.collection.objects:bpy.context.scene.collection.objects.link(o)
    if m:o.data.materials.clear();o.data.materials.append(m)
    if bevel:b=o.modifiers.new('b','BEVEL');b.width=bevel;b.segments=seg;b.limit_method='ANGLE'
    if smooth and o.type=='MESH':
        for p in o.data.polygons:p.use_smooth=True
        if bevel:o.modifiers.new('wn','WEIGHTED_NORMAL')
    return o
def mesh(name,v,f,m=None,**k):
    d=bpy.data.meshes.new(name);d.from_pydata(v,[],f);d.update();return link(bpy.data.objects.new(name,d),m,**k)
def box(name,s,loc=(0,0,0),m=None,bevel=.02,**k):
    x,y,z=[a/2 for a in s];v=[(a*x,b*y,c*z) for a in(-1,1) for b in(-1,1) for c in(-1,1)]
    f=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)];o=mesh(name,v,f,m,bevel=bevel,**k);o.location=loc;return o
def lathe(name,prof,m,seg=128,bevel=0,axis='Y',sharp=30):
    """profile (radius, along)"""
    v=[];f=[];n=len(prof)
    for i in range(seg):
        a=TAU*i/seg
        for r,y in prof:v.append((r*math.cos(a),y,r*math.sin(a)))
    for i in range(seg):
        for j in range(n-1):a=i*n+j;b=((i+1)%seg)*n+j;f.append((a,a+1,b+1,b))
    o=mesh(name,v,f,m,smooth=True)
    if sharp:
        bpy.context.view_layer.objects.active=o;o.data.set_sharp_from_angle(angle=math.radians(sharp))
    return o
def area(loc,to,size,power,col=(1,1,1),sy=None,spread=180):
    l=bpy.data.lights.new('a','AREA');l.energy=power;l.color=col;l.size=size;l.spread=math.radians(spread)
    if sy:l.shape='RECTANGLE';l.size_y=sy
    o=bpy.data.objects.new('a',l);o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();bpy.context.scene.collection.objects.link(o);return o
def camera(lens=50,f=2,sensor=36):
    c=bpy.data.cameras.new('c');c.lens=lens;c.sensor_width=sensor;f=f*2.6
    if TALL:c.sensor_fit='VERTICAL';c.sensor_height=36
    o=bpy.data.objects.new('c',c);bpy.context.scene.collection.objects.link(o);bpy.context.scene.camera=o
    if f:c.dof.use_dof=True;c.dof.aperture_fstop=f;c.dof.aperture_blades=9
    return o
def look(o,loc,to,roll=0):
    o.location=loc;q=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y');o.rotation_euler=q.to_euler();
    if roll:o.rotation_euler.rotate_axis('Z',roll)
def go(name,update):
    # lights shape the objects; the floor only mirrors them, so black stays black
    s=bpy.context.scene;name+='_tall' if TALL else '_hd'
    rc=bpy.data.collections.new('lit')
    for o in s.collection.objects:
        if o.type in('MESH','FONT','CURVE') and not o.name.startswith('floor'):rc.objects.link(o)
    for o in s.collection.objects:
        if o.type=='LIGHT':o.light_linking.receiver_collection=rc
    a=sys.argv[1:];every=a[0] in('all','mid','half');mid=a[0]=='mid';half=a[0]=='half'  # mid: the frames between, rendered for real; half: the ones between those, for 60 a second
    if mid:name+='_m'
    if half:name+='_h'
    if every:os.makedirs(S+f'out/{name}',exist_ok=True)
    for f in (range(1,N+1) if half else range(2 if mid else 1,N+1,2) if every else [int(x) for x in a[0].split(',')]):
        p=S+(f'out/{name}/{f if half else (f+1)//2:04d}.png' if every else f'{name}_{f}.png')
        if every and os.path.exists(p):continue
        tmp=p[:-4]+'.part.png'
        s.frame_set(f,subframe=.5 if half else 0);update((f-1+(.5 if half else 0))/N);s.render.filepath=tmp;bpy.ops.render.render(write_still=True);os.replace(tmp,p)
