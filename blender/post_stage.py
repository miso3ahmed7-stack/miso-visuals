# grade, fine grain against banding, and edges that fall off into the page's own black
import cv2,numpy as np,sys,os
from PIL import Image
S='/tmp/claude-0/s/801942449076/scratchpad/bl/set/';O='/home/user/miso-visuals/public/set/'
for n in ['takes-wide','takes-tall','hall-wide','hall-tall','work-wide','work-tall']:
    f=S+n+'.png'
    if not os.path.exists(f):f=S+'p-'+n+'.png'
    if not os.path.exists(f):continue
    x=cv2.imread(f,cv2.IMREAD_UNCHANGED)[...,:3].astype(np.float32);x/=65535 if x.max()>255 else 255
    w=2200 if 'wide' in n else 1100
    if x.shape[1]!=w:x=cv2.resize(x,(w,round(x.shape[0]*w/x.shape[1])),interpolation=cv2.INTER_CUBIC)
    x=np.clip(x,0,1);h=x.shape[0]
    # A lamp that points past the camera is a small hot point with a flare, not a white disc
    n_,lab,st,cen=cv2.connectedComponentsWithStats((x.min(2)>.62).astype(np.uint8));glow=np.zeros_like(x);hole=np.zeros(x.shape[:2],np.uint8);lamps=0
    for i in range(1,n_):
        a,b,cw,ch,ar=st[i]
        if 10<cw<w*.05 and .7<cw/ch<1.45 and ar>.6*cw*ch:
            lamps+=1;cx,cy=cen[i];q=max(cw,ch)/2;cv2.circle(hole,(int(cx),int(cy)),int(q*1.35)+2,1,-1)
            yy,xx=np.mgrid[:h,:w];d=np.hypot(xx-cx,yy-cy);warm=np.array([.62,.86,1.]);glow+=(np.exp(-(d/(q*.34))**2)*1.3+np.exp(-d/(q*.55))*.42+np.exp(-abs(yy-cy)/(q*.1))*np.exp(-abs(xx-cx)/(q*1.9))*.3)[...,None]*warm
    if lamps:
        x=(cv2.inpaint((x*255).astype(np.uint8),hole,5,cv2.INPAINT_TELEA).astype(np.float32)/255)*hole[...,None]+x*(1-hole[...,None]);x=1-(1-x)*(1-np.clip(glow,0,1))
    print(n,'lamps',lamps)
    b=cv2.GaussianBlur(np.clip(x-.55,0,1),(0,0),w*.008)*.5+cv2.GaussianBlur(np.clip(x-.5,0,1),(0,0),w*.03)*.35   # the glow a lens gives bright tubes
    x=1-(1-x)*(1-np.clip(b,0,1));x=np.clip((x-.012)/.988,0,1)
    yy,xx=np.mgrid[:h,:w];u=abs(xx/w-.5)*2;v=yy/h
    s=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1));m=s((1-u)/.16)*s(v/.14)*s((1-v)/.2);x*=m[...,None]
    x+=np.random.default_rng(1).normal(0,.0045,x.shape[:2])[...,None]*(x.max(2,keepdims=True)>.004)
    Image.fromarray((np.clip(x,0,1)*255+.5).astype(np.uint8)[...,::-1]).save(O+n+'.webp',quality=82,method=6);print(n,w,h,os.path.getsize(O+n+'.webp')//1024,'KB')
