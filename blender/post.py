# grade, soft bloom on the lights, a breath of grain, upscale to 1280x720 and encode
import cv2,numpy as np,subprocess,sys,glob
P='../public/films/';src,dst=sys.argv[1:3];only=len(sys.argv)>3
rng=np.random.default_rng(3)
def fx(p):
    x=cv2.imread(p).astype(np.float32)/255;x=cv2.resize(x,(1280,720),interpolation=cv2.INTER_LANCZOS4)
    l=np.clip((x.max(2,keepdims=True)-.62)/.38,0,1)*x
    b=cv2.GaussianBlur(l,(0,0),9)*.34+cv2.GaussianBlur(l,(0,0),34)*.3+cv2.GaussianBlur(l,(0,0),90)*.16
    x=1-(1-np.clip(x,0,1))*(1-np.clip(b,0,1));s=cv2.GaussianBlur(x,(0,0),1.1);x=x+(x-s)*.45
    yy,xx=np.mgrid[-1:1:720j,-1:1:1280j];x*=(1-.2*np.clip(xx**2+yy**2-.35,0,1))[...,None]
    x+=rng.normal(0,.006,(720,1280,1)).astype(np.float32);return (np.clip(x,0,1)*255).astype(np.uint8)
fr=sorted(glob.glob(src))
from PIL import Image
if only:
    Image.fromarray(fx(fr[0])[...,::-1]).save(P+dst+'.webp',quality=74,method=6);sys.exit()
w=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','1280x720','-r','24','-i','-','-c:v','libx264','-preset','slow','-crf','23','-pix_fmt','yuv420p','-g','48','-movflags','+faststart',P+dst+'.mp4'],stdin=subprocess.PIPE)
for i,f in enumerate(fr):
    a=fx(f);w.stdin.write(a.tobytes())
    if i==0:Image.fromarray(a[...,::-1]).save(P+dst+'.webp',quality=74,method=6)
w.stdin.close();w.wait()
