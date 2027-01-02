# Packs the twelve renders of sign.py for the page: colour for the studio light, plain brightness for the wall and the sign.
import cv2,numpy as np,json,sys,os
from PIL import Image
S='/tmp/claude-0/s/801942449076/scratchpad/bl/set/';O='/home/user/miso-visuals/public/set/'
T=sys.argv[1] if len(sys.argv)>1 else 'f'
def rd(f,w):
    x=cv2.imread(S+T+f+'.png',cv2.IMREAD_UNCHANGED).astype(np.float32)/65535
    return x if x.shape[1]==w else cv2.resize(x,(w,round(x.shape[0]*w/x.shape[1])),interpolation=cv2.INTER_CUBIC).clip(0,1)
lum=lambda x:x[...,0]*.1+x[...,1]*.62+x[...,2]*.28
def save(a,n,q=84):
    a=(np.clip(a,0,1)*255+.5).astype(np.uint8);im=Image.fromarray(a[...,[2,1,0,3]] if a.ndim==3 and a.shape[2]==4 else a[...,::-1] if a.ndim==3 else a)
    if a.ndim==2:im=im.convert('RGB')
    im.save(O+n+'.webp',quality=q,method=6);print(n,im.size,os.path.getsize(O+n+'.webp')//1024,'KB')
for way,w in(('tall',1100),('wide',2400)):
    if not os.path.exists(S+T+way+'-fg-sign.png'):continue
    bs,bw,bg=[rd(f'{way}-bg-{k}',w)[...,:3] for k in('studio','wall','sign')];fs,fw,fg=[rd(f'{way}-fg-{k}',w) for k in('studio','wall','sign')];h=bs.shape[0]
    al=fs[...,3]
    r=np.random.default_rng(2);nz=lambda s:r.normal(0,.0035,s)
    # a lens spreads the light of the faces over the air around them
    f=lum(fg)*al;halo=cv2.GaussianBlur(f,(0,0),w*.006)*.30+cv2.GaussianBlur(f,(0,0),w*.022)*.30+cv2.GaussianBlur(f,(0,0),w*.07)*.22
    b=cv2.GaussianBlur(np.clip(bs-.6,0,1),(0,0),w*.007)*.6+cv2.GaussianBlur(np.clip(bs-.5,0,1),(0,0),w*.025)*.4
    bs=1-(1-bs)*(1-b)
    save(bs+nz((h,w,1))*(bs.max(2,keepdims=True)>.01),f'end-{way}-bg');save(lum(bw),f'end-{way}-bg-wall',80);save(1-(1-lum(bg)*.8)*(1-halo)+nz((h,w))*.6,f'end-{way}-bg-sign',82)
    c=json.load(open(S+f'crop-{way}.json'));y0,y1=round(c[1]*h),round((c[1]+c[3])*h)
    save(fs[y0:y1],f'end-{way}-fg',88);save((lum(fw)*al)[y0:y1],f'end-{way}-fg-wall',84);save((lum(fg)*al)[y0:y1],f'end-{way}-fg-sign',88)
