# films: 96 rendered frames at 24 fps, nothing synthesised
import cv2,numpy as np,subprocess,sys,glob
from PIL import Image
P='../public/films/';src,dst,size,crf=sys.argv[1:5]
w,h=map(int,size.split('x'))
def fx(p):
    x=cv2.imread(p).astype(np.float32)/255
    if (x.shape[1],x.shape[0])!=(w,h):x=cv2.resize(x,(w,h),interpolation=cv2.INTER_AREA)
    x=np.clip((x-.01)/.99,0,1)**.92;s=cv2.GaussianBlur(x,(0,0),1);x=x+(x-s)*.5;return (np.clip(x,0,1)*255+.5).astype(np.uint8)
g=lambda d:sorted(q for q in glob.glob(f'out/{d}/*.png') if 'part' not in q)
A,B=g(src),g(src+'_m');assert len(A)==len(B)==48,(len(A),len(B))
Image.fromarray(fx(A[0])[...,::-1]).save(P+dst+'.webp',quality=80,method=6)
q=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',size,'-r','24','-i','-','-c:v','libx264','-preset','slow','-crf',crf,'-pix_fmt','yuv420p','-g','48','-movflags','+faststart',P+dst+'.mp4'],stdin=subprocess.PIPE)
for a,b in zip(A,B):q.stdin.write(fx(a).tobytes());q.stdin.write(fx(b).tobytes())
q.stdin.close();q.wait();print(dst,q.returncode)
