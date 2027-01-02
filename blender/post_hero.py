# Packs the ten renders of desk.py for the page, composes the stills that are painted before the canvas is ready, and the sheet of raw and finished films.
import cv2,numpy as np,json,sys,os
from PIL import Image
S='/tmp/claude-0/s/801942449076/scratchpad/bl/set/';R='/home/user/miso-visuals/public/';O=R+'hero/';T=sys.argv[1]
def rd(f,w):
    x=cv2.imread(S+T+f+'.png',cv2.IMREAD_UNCHANGED).astype(np.float32)/65535
    return x if x.shape[1]==w else cv2.resize(x,(w,round(x.shape[0]*w/x.shape[1])),interpolation=cv2.INTER_CUBIC).clip(0,1)
lum=lambda x:x[...,0]*.1+x[...,1]*.62+x[...,2]*.28
def save(a,n,q=84):
    a=(np.clip(a,0,1)*255+.5).astype(np.uint8);im=Image.fromarray(a[...,[2,1,0,3]] if a.ndim==3 and a.shape[2]==4 else a[...,::-1] if a.ndim==3 else a)
    if a.ndim==2:im=im.convert('RGB')
    im.save(O+n+'.webp',quality=q,method=6);print(n,im.size,os.path.getsize(O+n+'.webp')//1024,'KB')
blur=lambda x,s:cv2.GaussianBlur(x,(0,0),s);
def scr(*a):
    o=1.
    for x in a:o=o*(1-np.clip(x,0,1))
    return 1-o
SL=['safer-lifts','coach','shoulders','full-body','muscle-guide','biceps']
def film(n,h=1280):
    im=Image.open(f'{R}videos/{n}-pair.webp').convert('RGB');w=im.width//2;return [np.asarray(im.crop((k*w,0,(k+1)*w,im.height)))[...,::-1] for k in(0,1)]
order=[3,1,0,2,4,5]   # left to right: a bright raw take beside the great screen, and the strongest finish on its other side
pics=[film(SL[i]) for i in order]
for size,(cw,ch) in(('',(270,480)),('-2x',(450,800))):
    at=Image.new('RGB',(cw*4,ch*4))
    for i,p in enumerate(pics):
        for k in(0,1):at.paste(Image.fromarray(p[k][...,::-1].copy()).resize((cw,ch),Image.LANCZOS),(((i+8*k)%4)*cw,((i+8*k)//4)*ch))
    at.save(O+f'reels{size}.webp',quality=78,method=6);print('reels',at.size,os.path.getsize(O+f'reels{size}.webp')//1024,'KB')
# upright only the two beside the great screen are ever seen, and seen closely
at=Image.new('RGB',(960,1706))
for i,p in enumerate((pics[2],pics[3])):
    for k in(0,1):at.paste(Image.fromarray(p[k][...,::-1].copy()).resize((480,853),Image.LANCZOS),(i*480,k*853))
at.save(O+'reels-tall.webp',quality=80,method=6);print('reels-tall',at.size,os.path.getsize(O+'reels-tall.webp')//1024,'KB')
mid=film('chest')
for way,w in(('tall',1100),('wide',2400)):
    if not os.path.exists(S+T+way+'-fg-desk.png'):continue
    m=json.load(open(S+f'hmeta-{way}.json'));bs,bw=[rd(f'{way}-bg-{k}',w)[...,:3] for k in('studio','wall')];fs,fw,fd=[rd(f'{way}-fg-{k}',w) for k in('studio','wall','desk')];h=bs.shape[0];al=fs[...,3]
    # a lamp is a hot point with a flare, not a white disc
    glow=np.zeros_like(bs);hole=np.zeros(bs.shape[:2],np.uint8);yy,xx=np.mgrid[:h,:w];found=[];cand=[]
    for thr in(.62,.74,.84,.92,.97):   # some lamps melt into their own beam until only the hottest part is looked at
        n_,lab,st,cen=cv2.connectedComponentsWithStats((bs.min(2)>thr).astype(np.uint8))
        cand+=[(max(st[i][2:4])/2,*cen[i]) for i in range(1,n_) if 8<st[i][2]<w*.06 and .6<st[i][2]/st[i][3]<1.6 and st[i][4]>.55*st[i][2]*st[i][3]]
    for q,cx,cy in sorted(cand,reverse=True):
        if all(np.hypot(cx-u,cy-v)>max(q,k)*1.8 for u,v,k in found):found.append((cx,cy,q))
    top=np.median(sorted([f[2] for f in found],reverse=True)[:6]) if found else 0;found=[f for f in found if f[2]>top*.55]
    size=np.median([f[2] for f in found]) if found else 0
    for cx,cy,q in found:
        q=max(q,size*.9);cv2.circle(hole,(int(cx),int(cy)),int(q*1.35)+2,1,-1);e=np.hypot(xx-cx,yy-cy);glow+=(np.exp(-(e/(q*.42))**2)*1.3+np.exp(-e/(q*.7))*.45+np.exp(-abs(yy-cy)/(q*.12))*np.exp(-abs(xx-cx)/(q*2.2))*.35)[...,None]*np.array([.66,.88,1.])
    print('lamps',len(found));bs=(cv2.inpaint((bs*255).astype(np.uint8),hole,5,cv2.INPAINT_TELEA).astype(np.float32)/255)*hole[...,None]+bs*(1-hole[...,None]);bs=scr(bs,glow)
    b=blur(np.clip(bs-.6,0,1),w*.007)*.6+blur(np.clip(bs-.5,0,1),w*.025)*.4;bs=scr(bs,b)
    r=np.random.default_rng(2)
    save(bs+r.normal(0,.0035,(h,w,1))*(bs.max(2,keepdims=True)>.01),f'{way}-bg',84);save(lum(bw),f'{way}-bg-wall',80)
    c={'wide':(.62,.38),'tall':(.63,.37)}[way];y0,y1=round(c[0]*h),h
    d=fd[...,:3]*fd[...,3:];g=blur(d,w*.004)*.35+blur(d,w*.014)*.25;d=scr(d,g*al[...,None])
    save(fs[y0:y1],f'{way}-fg',88);save((lum(fw)*al)[y0:y1],f'{way}-fg-wall',84);save(d[y0:y1],f'{way}-fg-desk',86)
    # stills
    for k,v in((0,'raw'),(1,'fin')):
        canvas=np.zeros((h,w,3),np.float32);kpx=w/m['W'];P=m['D']*kpx;ex,ey=w/2,m['eye']*h;n=len(m['screens'])
        for i,(px,py,pz,tn,sh) in enumerate(m['screens']):
            j=i-n//2;img=(mid[k] if j==0 else pics[(j+3 if j<0 else j+2)%6][k]).astype(np.float32)/255;sw=sh*9/16;q=[]
            for sx,sy in((-1,1),(1,1),(1,-1),(-1,-1)):
                X=px+sx*sw/2*np.cos(tn);Y=py-sx*sw/2*np.sin(tn);Z=pz+sy*sh/2;q.append((ex+X/Y*P,ey-(Z-m['zc'])/Y*P))
            a_=np.float32([(0,0),(img.shape[1],0),(img.shape[1],img.shape[0]),(0,img.shape[0])]);M=cv2.getPerspectiveTransform(a_,np.float32(q));wr=cv2.warpPerspective(img,M,(w,h),flags=cv2.INTER_AREA);mk=cv2.warpPerspective(np.ones(img.shape[:2],np.float32),M,(w,h));canvas=canvas*(1-mk[...,None])+wr*mk[...,None]*(1 if j==0 else .92)
        pane=np.clip((lum(bw)-.5)/.1,0,1)[...,None]
        if k:back=scr(bs,bw*.25*(1-pane));front=scr(fs[...,:3],fw[...,:3]*.5,d)
        else:back=scr(lum(bs)[...,None]*.42+.01,bw*.15*(1-pane));front=scr(lum(fs)[...,None]*.3+.01,fw[...,:3]*.6,lum(d)[...,None]*.1)
        o=scr(back,canvas*pane);o=o*(1-al[...,None])+front*al[...,None];save(o,f'{way}-{v}',76)
