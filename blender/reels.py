from lib import *
s=reset()
steel=mat('ti',(.42,.45,.44),1,.22,aniso=.3,bump=40);dark=mat('d',(.012,.014,.013),.3,.3);gre=mat('g',(0,.5,.17),.2,.3,(0,.9,.22),3);cam_=mat('lg',(.01,.01,.012),.2,.05,coat=1)
fl=mat('fl',(.012,.014,.013),0,.07)
mesh('floor',[(-40,-40,0),(40,-40,0),(40,40,0),(-40,40,0)],[(0,1,2,3)],fl,smooth=False)
W,H,D=1.3,2.38,.1
def rounded(w,h,r,n=10):
    p=[]
    for cx,cz,a0 in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
        for i in range(n+1):a=math.radians(a0+90*i/n);p.append((cx+r*math.cos(a),cz+r*math.sin(a)))
    return p
def slab(name,w,h,r,y0,y1,m,bev):
    p=rounded(w,h,r);n=len(p);v=[(x,y0,z) for x,z in p]+[(x,y1,z) for x,z in p]
    return mesh(name,v,[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)],m,bevel=bev,seg=4)
def phone(i,seq):
    e=bpy.data.objects.new('ph',None);s.collection.objects.link(e)
    a=slab('body',W,H,.17,-D/2,D/2,steel,.018);b=slab('gl',W-.035,H-.035,.155,-D/2-.006,-D/2+.02,dark,.004)
    w,h,r=W-.075,H-.075,.135;p=rounded(w,h,r);o=mesh('scr',[(x,-D/2-.0075,z) for x,z in p],[tuple(range(len(p)))],imgmat(f'm{i}',S+f'tex/r{seq}/0001.jpg',96,1.45),smooth=False)
    uv=o.data.uv_layers.new()
    ar=(w/h)/(9/16)
    for l,(x,z) in zip(uv.data,p):l.uv=(.5+x/w*min(1,ar)*1.0,.5+z/h*min(1,1/ar))
    btn=box('bt',(.012,.035,.26),(W/2+.004,0,.35),steel,.006)
    pill=slab('pill',.3,.075,.037,-D/2-.009,-D/2-.006,mat('blk',(0,0,0),0,.1),0);pill.location=(0,0,H/2-.13)
    for q in(a,b,o,btn,pill):q.parent=e
    return e
P=[phone(i,q) for i,q in enumerate([1,0,2,3,4])]
place=[(0,-1.0,1.52,0),(-1.72,.1,1.32,.42),(1.72,.1,1.32,-.42),(-3.3,1.4,1.26,.74),(3.3,1.4,1.26,-.74)]
area((-5,-3.5,6),(0,0,1),2,620,(1,.98,.95),5);area((6,1.5,4),(0,0,1.2),1,520,(.3,1,.55),6);area((-6.5,3,3),(0,0,1.2),.7,300,(.6,1,.8),6);area((0,7,6),(0,0,1.5),7,420,(.8,.95,1),1.2)
# light line on the floor behind
box('ln',(16,.03,.03),(0,3.6,.02),gre,0,smooth=False)
cam=camera(54 if TALL else 46,1.8)
def up(t):
    a=TAU*t
    for i,(e,(x,y,z,r)) in enumerate(zip(P,place)):
        k=i*1.25;e.location=(x,y,z+.075*math.sin(a+k));e.rotation_euler=(.03*math.sin(a+k),0,r+.07*math.sin(a+k*.7)+(.0 if i else .16*math.sin(a)))
    (look(cam,(.8*math.sin(a),-7.6+.25*math.cos(a),1.7+.14*math.cos(a)),(0,0,.82)) if TALL else look(cam,(1.25*math.sin(a),-8.0+.3*math.cos(a),1.75+.16*math.cos(a)),(.0,0,1.42)));cam.data.dof.focus_distance=(cam.location-P[0].location).length-.05
go('reels',up)
