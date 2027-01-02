# A film can, seen from a little above by a camera that keeps no perspective, so cans can be stacked as pictures.
# Photographed once for each light and each finish: python can.py <steel|enamel|worn|paper> <left|right|top> <width px> <samples> <out.png>
import sys,math,random
sys.path.insert(0,'/tmp/claude-0/s/801942449076/scratchpad/bl/f2')
import bpy,lib;from lib import *
from mathutils import Vector,noise
kind,light,px,spp,out=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]),sys.argv[5]
E=math.radians(11);HT=.5;VW=2.09;VH=HT*math.cos(E)+2*1.03*math.sin(E)+.04   # what the picture holds, in radii
s=reset();s.render.resolution_x=px;s.render.resolution_y=round(px*VH/VW);s.render.resolution_percentage=100;c=s.cycles;c.samples=spp;c.adaptive_threshold=.012;c.max_bounces=6;c.diffuse_bounces=2;c.glossy_bounces=5
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.render.film_transparent=True
s.world.node_tree.nodes['Background'].inputs[1].default_value=0
seed={'steel':3,'enamel':8,'worn':21,'paper':3}[kind];random.seed(seed)
# ---- shape: a base, and a lid whose skirt comes most of the way down over it
P=[(0,.455),(.40,.455),(.415,.463),(.44,.466),(.455,.457),(.70,.457),(.715,.466),(.745,.469),(.76,.458),(.895,.457),(.918,.463),(.935,.484),(.958,.497),(.982,.499),(1.004,.49),(1.016,.47),(1.014,.447),(1.008,.432)]
P+=[(1.008,.432-i*.0235) for i in range(1,13)]
P+=[(1.009,.142),(1.016,.134),(1.0235,.122),(1.0245,.11),(1.019,.099),(1.008,.094),(.998,.096),(.9955,.09),(.9955,.05),(1.002,.041),(1.0145,.034),(1.019,.022),(1.014,.008),(1.0,.0),(.97,-.002),(0,-.002)]
def skin(rz,j):return rz
SEG=720;v=[];f=[];n=len(P)
for i in range(SEG):
    a=TAU*i/SEG
    for j,(r,z) in enumerate(P):
        k=0
        if r>.9 and kind!='paper':   # dents: broad and shallow, a few of them sharper
            q=Vector((math.cos(a)*1.6+seed,math.sin(a)*1.6,z*2.2));k=(noise.noise(q)*.006+noise.noise(q*2.7)*.0028)*(1.9 if kind=='worn' else 1)
        v.append(((r+k)*math.cos(a),(r+k)*math.sin(a),z+k*.6))
for i in range(SEG):
    for j in range(n-1):a=i*n+j;b=((i+1)%SEG)*n+j;f.append((a,a+1,b+1,b))
# ---- finish
m=bpy.data.materials.new('can');m.use_nodes=True;N=m.node_tree;B=N.nodes['Principled BSDF'];L=N.links.new
def node(t,**k):
    x=N.nodes.new(t)
    for a,b in k.items():setattr(x,a,b)
    return x
def math_(op,a,b=None):
    x=node('ShaderNodeMath',operation=op)
    for i,q in enumerate((a,b)):
        if q is None:continue
        if isinstance(q,(int,float)):x.inputs[i].default_value=q
        else:L(q,x.inputs[i])
    return x.outputs[0]
def span(x,a,b,c_,d):
    r=node('ShaderNodeMapRange');r.inputs[1].default_value=a;r.inputs[2].default_value=b;r.inputs[3].default_value=c_;r.inputs[4].default_value=d;L(x,r.inputs[0]);return r.outputs[0]
def mixc(k,a,b):
    x=node('ShaderNodeMix',data_type='RGBA')
    for i,q in((0,k),(6,a),(7,b)):
        if isinstance(q,(int,float)):x.inputs[i].default_value=q
        elif isinstance(q,tuple):x.inputs[i].default_value=(*q,1)
        else:L(q,x.inputs[i])
    return x.outputs[2]
tc=node('ShaderNodeTexCoord').outputs['Object'];sep=node('ShaderNodeSeparateXYZ');L(tc,sep.inputs[0]);X,Y,Z=sep.outputs
ang=math_('ARCTAN2',Y,X);rad=math_('SQRT',math_('ADD',math_('MULTIPLY',X,X),math_('MULTIPLY',Y,Y)))
def vec(a,b,c_):
    x=node('ShaderNodeCombineXYZ')
    for i,q in enumerate((a,b,c_)):
        if isinstance(q,(int,float)):x.inputs[i].default_value=q
        else:L(q,x.inputs[i])
    return x.outputs[0]
def tex(vc,sc,det=6,ro=.5,dist=0):
    t=node('ShaderNodeTexNoise');t.inputs['Scale'].default_value=sc;t.inputs['Detail'].default_value=det;t.inputs['Roughness'].default_value=ro;t.inputs['Distortion'].default_value=dist;L(vc,t.inputs['Vector']);return t.outputs[0]
# the lathe's own fine lines run round the can: fast up the side and along the radius, slow round it
lines=tex(vec(math_('MULTIPLY',ang,.55),math_('MULTIPLY',Z,120),math_('MULTIPLY',rad,120)),1,4,.62)
blot=tex(tc,3.1,7,.6,.6);speck=tex(tc,26,5,.7);scr=tex(vec(math_('MULTIPLY',ang,9),math_('MULTIPLY',Z,3.2),math_('MULTIPLY',rad,3)),2.2,9,.72,1.4)
geo=node('ShaderNodeNewGeometry').outputs['Pointiness'];edge=span(geo,.505,.545,0,1)
metalc=mixc(span(blot,.35,.68,0,1),(.63,.635,.63),(.46,.455,.44));rough=math_('ADD',span(lines,.25,.75,.17,.36),span(blot,.4,.7,0,.12))
bump=node('ShaderNodeBump');bump.inputs['Strength'].default_value=.055;bump.inputs['Distance'].default_value=.01;L(lines,bump.inputs['Height'])
if kind=='paper':
    # the same can wrapped in white camera tape: how light falls on a label, wherever it is stuck
    B.inputs['Base Color'].default_value=(.8,.8,.8,1);B.inputs['Roughness'].default_value=.72;B.inputs['Specular IOR Level'].default_value=.28
    cr=node('ShaderNodeTexNoise');cr.inputs['Scale'].default_value=1;cr.inputs['Detail'].default_value=5;L(vec(math_('MULTIPLY',ang,70),math_('MULTIPLY',Z,22),0),cr.inputs['Vector'])
    bump.inputs['Strength'].default_value=.22;L(cr.outputs[0],bump.inputs['Height']);L(bump.outputs[0],B.inputs['Normal'])
else:
    B.inputs['Metallic'].default_value=1;L(bump.outputs[0],B.inputs['Normal']);B.inputs['Anisotropic'].default_value=.45
    tg=node('ShaderNodeTangent',direction_type='RADIAL',axis='Z');L(tg.outputs[0],B.inputs['Tangent'])
    if kind=='steel':L(metalc,B.inputs['Base Color']);L(rough,B.inputs['Roughness'])
    else:
        # black enamel, worn through to the metal on every edge and wherever it has been handled
        lo,hi=(.60,.66) if kind=='enamel' else (.555,.60)
        bare=math_('MAXIMUM',math_('MULTIPLY',edge,span(speck,.36,.6,.35,1)),span(math_('ADD',math_('MULTIPLY',scr,.62),math_('MULTIPLY',blot,.38)),lo,hi,0,1))
        paint=mixc(span(blot,.3,.7,0,1),(.018,.02,.019),(.036,.04,.037)) if kind=='enamel' else mixc(span(blot,.3,.7,0,1),(.05,.066,.056),(.1,.125,.108))
        L(mixc(bare,paint,metalc),B.inputs['Base Color']);L(bare,B.inputs['Metallic'])
        r=node('ShaderNodeMix',data_type='FLOAT');L(bare,r.inputs[0]);L(span(blot,.3,.7,.24,.42),r.inputs[2]);L(rough,r.inputs[3]);L(r.outputs[0],B.inputs['Roughness']);B.inputs['Coat Weight'].default_value=.25;B.inputs['Coat Roughness'].default_value=.12
o=mesh('can',v,f,m,smooth=True)
# ---- light: three sources, one at a time. What metal shows is what stands round it, so each is a shape worth seeing
def strip(loc,to,sx,sy,p):
    l=area(loc,to,sx,p,(1,1,1),sy);return l
C=(0,0,.25)
if light=='left':strip((-3.4,-2.6,1.5),C,.55,3.4,330);strip((-4.6,.6,.9),C,.35,2.6,210);strip((-1.5,-5,.5),C,.16,2.6,60)
if light=='right':strip((3.4,-2.5,1.3),C,.5,3.4,330);strip((4.6,.8,1.0),C,.4,2.6,230);strip((1.7,-5,.6),C,.12,2.4,48)
if light=='top':strip((0,1.9,3.4),C,3.4,1.1,330);strip((0,-4.4,3.9),C,2.4,.35,150)
cm=bpy.data.cameras.new('c');cm.type='ORTHO';cm.ortho_scale=VW;cam=bpy.data.objects.new('c',cm);mid=Vector((0,0,HT/2));cam.location=mid+Vector((0,-9*math.cos(E),9*math.sin(E)));cam.rotation_euler=(math.pi/2-E,0,0);s.collection.objects.link(cam);s.camera=cam
s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA';s.render.image_settings.color_depth='16';s.render.filepath=out;bpy.ops.render.render(write_still=True);print('SIZE',s.render.resolution_x,s.render.resolution_y,VW,VH)
