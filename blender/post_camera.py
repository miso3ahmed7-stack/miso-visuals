# opening: no haze, no bloom wash; only sharpening and a clean black
import numpy as np,glob,os,cv2
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
P='../public/camera/'
for d in('w','s'):os.makedirs(P+d,exist_ok=True)
def fx(p,size=None):
    x=cv2.imread(p).astype(np.float32)/255
    if size:x=cv2.resize(x,size,interpolation=cv2.INTER_AREA)
    x=np.clip((x-.012)/(1-.012),0,1)**.9
    s=cv2.GaussianBlur(x,(0,0),.9);x=x+(x-s)*.6
    return Image.fromarray((np.clip(x,0,1)*255+.5).astype(np.uint8)[...,::-1])
def seq(a):
    p,out,size,q=a;fx(p,size).save(out,quality=q,method=5)
jobs=[]
for src,d,size,q in(('tall_x','s',(1080,1920),58),('wide_x','w',(1920,1080),66)):
    for i,p in enumerate(sorted(glob.glob(f'out/{src}/*.png'))):jobs.append((p,P+f'{d}/{i+1:02d}.webp',size,q))
for k in'AB':
    for o,name,size,q in(('tall',f'rest-tall-{k.lower()}',(1080,1920),84),('wide',f'rest-{k.lower()}',(1920,1080),84),('wide',f'rest-{k.lower()}-2x',(2560,1440),80)):
        p=f'out/{o}_rest{k}/0001.png'
        if os.path.exists(p):jobs.append((p,P+name+'.webp',size,q))
for k in'AB':
    p=f'out/tall2x_rest{k}/0001.png'
    if os.path.exists(p):jobs.append((p,P+f'rest-tall-{k.lower()}-2x.webp',(1440,2560),80))
if len(__import__('sys').argv)>1:jobs=[j for j in jobs if __import__('sys').argv[1] in j[1]]
with ThreadPoolExecutor(3) as e:list(e.map(seq,jobs))
