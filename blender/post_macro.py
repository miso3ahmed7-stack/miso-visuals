import cv2,numpy as np,sys,os
from PIL import Image
S='/tmp/claude-0/s/801942449076/scratchpad/bl/set/';O='/home/user/miso-visuals/public/set/';T=sys.argv[1]
for way,w in(('tall',1000),('wide',2000)):
    for f in('far','mid','near'):
        p=S+f'{T}-{way}-{f}.png'
        if not os.path.exists(p):print('missing',p);continue
        x=cv2.imread(p,cv2.IMREAD_UNCHANGED)[...,:3].astype(np.float32)/65535;h=round(x.shape[0]*w/x.shape[1]);x=cv2.resize(x,(w,h),interpolation=cv2.INTER_AREA if x.shape[1]>=w else cv2.INTER_CUBIC).clip(0,1)
        g=cv2.GaussianBlur(np.clip(x-.7,0,1),(0,0),w*.012)*.5+cv2.GaussianBlur(np.clip(x-.6,0,1),(0,0),w*.04)*.3;x=1-(1-x)*(1-g);x=x+np.random.default_rng(3).normal(0,.006,(h,w,1))
        Image.fromarray((x[...,::-1]*255+.5).clip(0,255).astype(np.uint8)).save(O+f'pull-{way}-{f}.webp',quality=78,method=6);print(way,f,w,h,os.path.getsize(O+f'pull-{way}-{f}.webp')//1024,'KB')
