# The twelve photographs of can.py on one sheet: a column for each light, a row for each finish, the paper-wrapped can last
import cv2,numpy as np,sys,os
from PIL import Image
S='/tmp/claude-0/s/801942449076/scratchpad/bl/set/';O='/home/user/miso-visuals/public/shot/';T=sys.argv[1]
K=dict(steel=(1.0,1.0,1.0),enamel=(.74,.74,.9),worn=(1.0,1.0,1.0),paper=(1,1,1.1));DEEP=dict(steel=1.28,enamel=1.3,worn=1.2,paper=1)
for name,w in(('cans',760),('cans-2x',1000)):
    rows=[]
    for k,g in K.items():
        r=[]
        for l,gg in zip(('left','right','top'),g):
            x=cv2.imread(S+f'{T}-{k}-{l}.png',cv2.IMREAD_UNCHANGED).astype(np.float32)/65535;h=round(x.shape[0]*w/x.shape[1]);x=cv2.resize(x,(w,h),interpolation=cv2.INTER_AREA).clip(0,1)
            y=x[...,1]*.6+x[...,2]*.25+x[...,0]*.15;y=(1-(1-y)**gg)**DEEP[k];b=cv2.GaussianBlur(y,(0,0),1.1);y=(y+(y-b)*.5).clip(0,1) if k!='paper' else y
            r.append(np.dstack([y,y,y,x[...,3]]))
        rows.append(np.hstack(r))
    a=np.vstack(rows);im=Image.fromarray((a*255+.5).clip(0,255).astype(np.uint8));im.save(O+name+'.webp',quality=84,method=6,alpha_quality=90);print(name,im.size,os.path.getsize(O+name+'.webp')//1024,'KB')
