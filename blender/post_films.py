# films: 48 rendered frames, half-steps synthesised for a 24 fps loop; crisp, no haze
import cv2,numpy as np,subprocess,sys,glob
P='../public/films/';src,dst,size,crf=sys.argv[1],sys.argv[2],sys.argv[3],sys.argv[4]
w,h=map(int,size.split('x'))
def fx(p):
    x=cv2.imread(p).astype(np.float32)/255
    if (x.shape[1],x.shape[0])!=(w,h):x=cv2.resize(x,(w,h),interpolation=cv2.INTER_AREA)
    x=np.clip((x-.01)/.99,0,1)**.92;s=cv2.GaussianBlur(x,(0,0),1);x=x+(x-s)*.5;return (np.clip(x,0,1)*255+.5).astype(np.uint8)
F=[fx(p) for p in sorted(glob.glob(f'out/{src}/*.png'))];n=len(F);print(src,n)
from PIL import Image
Image.fromarray(F[0][...,::-1]).save(P+dst+'.webp',quality=80,method=6)
flow=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
yy,xx=np.mgrid[0:h,0:w].astype(np.float32)
def mid(a,b):
    ga,gb=cv2.cvtColor(a,cv2.COLOR_BGR2GRAY),cv2.cvtColor(b,cv2.COLOR_BGR2GRAY)
    f=flow.calc(ga,gb,None);r=flow.calc(gb,ga,None)
    A=cv2.remap(a,xx-f[...,0]*.5,yy-f[...,1]*.5,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).astype(np.float32);B=cv2.remap(b,xx-r[...,0]*.5,yy-r[...,1]*.5,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
    # where the two guesses disagree (a cut on a screen, a moving highlight) keep the earlier frame
    d=cv2.GaussianBlur(np.abs(A-B).max(2),(0,0),5)[...,None];k=np.clip((d-14)/22,0,1);return ((A+B)/2*(1-k)+a*k).astype(np.uint8)
q=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',size,'-r','24','-i','-','-c:v','libx264','-preset','slow','-crf',crf,'-pix_fmt','yuv420p','-g','48','-movflags','+faststart',P+dst+'.mp4'],stdin=subprocess.PIPE)
for i,a in enumerate(F):
    q.stdin.write(a.tobytes());m=mid(a,F[(i+1)%n]);q.stdin.write(m.tobytes())
    if i==10:cv2.imwrite(f'mid_{src}.png',np.hstack([a,m,F[i+1]]))
q.stdin.close();q.wait()
