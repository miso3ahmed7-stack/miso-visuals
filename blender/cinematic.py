from lib import *
s=reset()
body=mat('body',(.018,.02,.019),.85,.34,bump=60);rub=mat('rub',(.012,.013,.013),0,.55);steel=mat('steel',(.62,.66,.64),1,.16,aniso=.6);inner=mat('inner',(.006,.007,.007),.2,.5)
gre=mat('gre',(.0,.5,.17),.2,.25,(0,.85,.2),2.2);white=mat('w',(.85,.9,.87),0,.4,(.85,.95,.9),.35)
# barrel, front towards -Y
lathe('front',[(1.18,.05),(1.2,-.02),(1.3,-.05),(1.34,.0),(1.34,.32),(1.3,.36),(1.3,.42)],steel)
lathe('hood',[(1.0,.5),(1.06,.22),(1.12,.14),(1.18,.05)],inner)
for i in range(7):lathe(f'thr{i}',[(1.165-.018*i,.06+.045*i),(1.13-.018*i,.075+.045*i),(1.147-.018*i,.105+.045*i)],body)
lathe('b1',[(1.3,.42),(1.42,.44),(1.44,.47),(1.44,1.0),(1.42,1.03),(1.3,1.05)],body)
lathe('b2',[(1.3,1.05),(1.3,1.12),(1.5,1.14),(1.52,1.17),(1.52,2.2),(1.5,2.23),(1.38,2.25)],body)
lathe('b3',[(1.38,2.25),(1.38,2.36),(1.6,2.38),(1.62,2.42),(1.62,3.6),(1.5,3.7),(1.2,3.8)],body)
lathe('line',[(1.445,.72),(1.452,.725),(1.452,.755),(1.445,.76)],gre)
ring=bpy.data.objects.new('ring',None);s.collection.objects.link(ring)
import bmesh
def teeth(y0,y1,r,n):
    v=[];f=[]
    for i in range(n):
        a=TAU*i/n;d=TAU/n*.27
        for q,rr in((-d,r),(-d*.62,r+.06),(d*.62,r+.06),(d,r)):
            for y in(y0,y1):v.append((rr*math.cos(a+q),y,rr*math.sin(a+q)))
        k=i*8;f+=[(k,k+2,k+3,k+1),(k+2,k+4,k+5,k+3),(k+4,k+6,k+7,k+5),(k,k+6,k+4,k+2),(k+1,k+3,k+5,k+7)]
    o=mesh('teeth',v,f,rub,bevel=.006,seg=2);o.parent=ring;return o
teeth(1.3,1.72,1.515,110);teeth(2.62,2.98,1.615,120)
F='./f.ttf';font=bpy.data.fonts.load(F)
def ringtext(t,r,y,size,arc,start,m,face=False,par=None):
    for i,ch in enumerate(t):
        if ch==' ':continue
        c=bpy.data.curves.new('t','FONT');c.body=ch;c.font=font;c.size=size;c.align_x='CENTER';c.align_y='CENTER';c.extrude=.004;o=bpy.data.objects.new('t',c);s.collection.objects.link(o);c.materials.append(m)
        a=start+arc*i
        from mathutils import Matrix
        p=Vector((r*math.cos(a),y,r*math.sin(a)));rad=Vector((math.cos(a),0,math.sin(a)));tan=Vector((math.sin(a),0,-math.cos(a)))
        if face:M=Matrix((tan,rad,Vector((0,-1,0)))).transposed()
        else:M=Matrix((tan,Vector((0,1,0)),rad)).transposed()
        o.matrix_world=Matrix.Translation(p)@M.to_4x4()
        if par:o.parent=par
lathe('front',[(1.165,-.02),(1.17,-.0625),(1.335,-.0625),(1.34,-.02)],mat('matt',(.006,.007,.007),0,.75))
ringtext('MISO_VISUALS     50 mm     T1.5',1.255,-.0665,.105,-.072,math.pi*.5+.072*15,white,True)
for i in range(24):
    ringtext(['3','4','5','7','10','15','30','∞'][i%8],1.527,1.98,.13,0,TAU*i/24,white,par=ring)
for i in range(120):
    a=TAU*i/120;o=box('m',(.008,.09 if i%5 else .17,.006),(1.522*math.cos(a),2.12,1.522*math.sin(a)),white,0,smooth=False);o.rotation_euler=(0,-a+math.pi/2,0);o.parent=ring
# glass
def dome(r,y,sag,m,seg=96,n=20):
    R=(r*r+sag*sag)/(2*sag);v=[(r*i/n,y+sag-(math.sqrt(R*R-(r*i/n)**2)-(R-sag))) for i in range(n+1)]
    return lathe('g',v[::-1],m,seg,sharp=0)
def element(r,y,sag,th,m):
    n=22;R=(r*r+sag*sag)/(2*sag);fr=[(r*i/n,y-(math.sqrt(max(0,R*R-(r*i/n)**2))-(R-sag))) for i in range(n+1)];bk=[(r*(n-i)/n,y+th+.12*sag*(1-((n-i)/n)**2)) for i in range(n+1)]
    return lathe('el',fr+bk,m,96,sharp=40)
g1=mat('g1',(.96,1,.98),0,.0,trans=1,ior=1.45,film=430);g2=mat('g2',(1,.96,.99),0,0,trans=1,ior=1.42,film=560);g3=mat('g3',(.95,1,.95),0,0,trans=1,ior=1.4,film=330)
element(1.02,.42,.3,.1,g1);element(.8,1.05,.16,.08,g2);element(.62,2.1,.2,.08,g3)
lathe('in',[(1.0,.5),(.98,.62),(.84,.7),(.84,1.2),(.7,1.3),(.7,1.55)],inner);lathe('in2',[(.7,1.62),(.64,1.7),(.64,2.3),(.5,2.4),(.5,3.4),(0.001,3.4)],inner)
glow=lathe('back',[(.46,3.3),(.001,3.3)],mat('bk',(0,0,0),0,.5,(0,.8,.2),5))
# iris: each blade is the part of a disc beyond one side of the opening, twisted like a propeller so they overlap in a ring
blade=mat('blade',(.16,.175,.168),.95,.26,aniso=.4);bl=[];NB=9;NV=26;RO=.67
for i in range(NB):
    o=mesh('bl',[(0,0,0)]*(NV*2),[(k,k+1,NV+k+1,NV+k) for k in range(NV-1)],blade,smooth=False);so=o.modifiers.new('s','SOLIDIFY');so.thickness=.007;bl.append(o)
def iris(rho):
    for i,o in enumerate(bl):
        th=TAU*i/NB+(.52-rho)*1.1;B=math.acos(rho/RO)
        for k in range(NV):
            q=-B+2*B*k/(NV-1);ox,oz=RO*math.cos(q),RO*math.sin(q);ix,iz=rho+.05*(1-(oz/RO)**2)*0,oz
            for idx,(x,z) in((k,(ix,iz)),(NV+k,(max(ox,ix),oz))):
                o.data.vertices[idx].co=(x*math.cos(th)-z*math.sin(th),1.6+.05*z,x*math.sin(th)+z*math.cos(th))
        o.data.update()
floor=mesh('floor',[(-30,-30,-1.75),(30,-30,-1.75),(30,30,-1.75),(-30,30,-1.75)],[(0,1,2,3)],mat('fl',(.008,.01,.009),0,.06),smooth=False)
k1=area((-4,-4.5,4.6),(0,0,0),1.3,900,(1,.98,.95),5);k2=area((5,-2,2.4),(0,1,0),.6,420,(.35,1,.6),6);k3=area((0,5,5),(0,1.5,0),6,420,(.8,.95,1),1);bar=area((0,-7,3),(0,0,0),.35,300,(1,1,1),6)
il=area((0,1.0,.0),(0,1.6,0),.1,0,(1,1,1))
for i in range(3):
    a=TAU*i/3+.5;area((.62*math.cos(a),1.22,.62*math.sin(a)),(0,1.6,0),.22,16,(1,1,1) if i else (.4,1,.6))
cam=camera(62,1.6);cam.data.dof.focus_distance=5
def up(t):
    a=TAU*t
    (look(cam,(-2.0+.45*math.sin(a),-6.7+.15*math.cos(a),1.0+.2*math.cos(a)),(.12,.5,-.62)) if TALL else look(cam,(-3.0+.55*math.sin(a),-5.1+.18*math.cos(a),.75+.22*math.cos(a)),(.42,.55,-.02)));cam.data.dof.focus_distance=(cam.location-Vector((-.4,-.1,.2))).length
    ring.rotation_euler=(0,.42*math.sin(a),0)
    iris(.36+.17*math.cos(a))
    x=4.8*math.sin(a+.6);bar.location=(x,-6.2,3.2+1.2*math.cos(a));bar.rotation_euler=(Vector((0,0,0))-bar.location).to_track_quat('-Z','Y').to_euler()
go('lens',up)
