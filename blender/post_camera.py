import cv2,numpy as np,subprocess,glob,os
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
P='../public/camera/'
for d in('w','s'):os.makedirs(P+d,exist_ok=True)
yy,xx=np.mgrid[-1:1:720j,-1:1:1280j];vig=(1-.16*np.clip(xx**2+yy**2-.4,0,1))[...,None].astype(np.float32)
def fx(p):
    x=cv2.imread(p).astype(np.float32)/255;x=x**.93*1.06
    l=np.clip((x.max(2,keepdims=True)-.6)/.4,0,1)*x;h=cv2.resize(l,(640,360))
    b=cv2.resize(cv2.GaussianBlur(h,(0,0),5)*.3+cv2.GaussianBlur(h,(0,0),18)*.24+cv2.GaussianBlur(h,(0,0),46)*.14,(1280,720))
    x=1-(1-np.clip(x,0,1))*(1-np.clip(b,0,1));s=cv2.GaussianBlur(x,(0,0),1.1);x=(x+(x-s)*.55)*vig;return (np.clip(x,0,1)*255).astype(np.uint8)
def one(a):
    i,p=a;x=fx(p)[...,::-1];im=Image.fromarray(x);im.save(P+f'w/{i+1:02d}.webp',quality=64,method=5);im.resize((800,450),Image.LANCZOS).save(P+f's/{i+1:02d}.webp',quality=58,method=5)
with ThreadPoolExecutor(4) as e:list(e.map(one,enumerate(sorted(glob.glob('out/camx/*.png')))))
fr=sorted(glob.glob('out/camidle/*.png'))
if fr:
    im=Image.fromarray(fx(fr[0])[...,::-1]);im.save(P+'rest.webp',quality=74,method=6);im.resize((800,450),Image.LANCZOS).save(P+'rest-small.webp',quality=70,method=6)
    with ThreadPoolExecutor(4) as e:F=list(e.map(fx,fr))
    for n,w,c in(('rest','1280:720',22),('rest-small','800:450',24)):
        q=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','1280x720','-r','20','-i','-','-vf','scale='+w,'-c:v','libx264','-preset','slow','-crf',str(c),'-pix_fmt','yuv420p','-g','40','-movflags','+faststart',P+n+'.mp4'],stdin=subprocess.PIPE)
        for f in F:q.stdin.write(f.tobytes())
        q.stdin.close();q.wait()
