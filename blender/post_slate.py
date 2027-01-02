import cv2,numpy as np,sys,os
from PIL import Image
S='/tmp/claude-0/s/801942449076/scratchpad/bl/set/';O='/home/user/miso-visuals/public/shot/';T=sys.argv[1]
for k in('board','stick'):
    x=cv2.imread(S+f'{T}-{k}.png',cv2.IMREAD_UNCHANGED).astype(np.float32)/65535;w=1180;h=round(x.shape[0]*w/x.shape[1]);x=cv2.resize(x,(w,h),interpolation=cv2.INTER_AREA).clip(0,1)
    c=x[...,:3];b=cv2.GaussianBlur(c,(0,0),1.2);c=(c+(c-b)*.5).clip(0,1);c=1-(1-c)**1.18
    if k=='board':   # a soft box reflected across the smoked glass of the window
        u=w/3.12;X0,Y0=int((1.56-1.33)*u),int((1.2-.72)*u);X1,Y1=int((1.56+1.33)*u),int((1.2-.35)*u);yy,xx=np.mgrid[Y0:Y1,X0:X1];d=(xx-X0)/(X1-X0)+(yy-Y0)/(Y1-Y0)*.16
        g=(np.exp(-((d-.80)/.09)**2)*.07+np.exp(-((d-.97)/.03)**2)*.05+np.exp(-(yy-Y0)/(Y1-Y0)*5)*.03)[...,None]*np.array([.9,1,.94]);c[Y0:Y1,X0:X1]=1-(1-c[Y0:Y1,X0:X1])*(1-g)
    Image.fromarray((np.dstack([c[...,::-1],x[...,3]])*255+.5).clip(0,255).astype(np.uint8)).save(O+f'slate-{k}.webp',quality=86,method=6,alpha_quality=92);print(k,w,h,os.path.getsize(O+f'slate-{k}.webp')//1024,'KB')
